import type Renderer from './Renderer';

export type TextureCaptureMode = 'lazy' | 'strict';

export interface GLStateScopeOptions {
  /**
   * How texture bindings are captured when entering the outermost scope.
   * - `'lazy'` (default): wraps `gl.bindTexture` / `gl.activeTexture` for the lifetime of the
   *   outermost scope and reads the previous binding only for `(unit, target)` pairs actually
   *   mutated (supporting 2D, 3D, CUBE_MAP, and 2D_ARRAY without truncating unit count).
   *   Automatically falls back to `'strict'` if GL methods cannot be wrapped.
   * - `'strict'`: eagerly snapshots bindings across all texture units (or up to `trackedTextureUnits`
   *   when explicitly provided).
   */
  textureCapture?: TextureCaptureMode;
  /**
   * Optional upper bound on texture units when `textureCapture === 'strict'`.
   * When omitted in strict mode, `MAX_COMBINED_TEXTURE_IMAGE_UNITS` is used without truncation.
   */
  trackedTextureUnits?: number;
  /**
   * Whether to neutralize host GL hazards (scissor, cullFace, stencilTest, colorMask, VAO)
   * upon outermost enter. Default: true.
   */
  resetHostHazards?: boolean;
}

interface StencilSnapshot {
  func: number;
  ref: number;
  mask: number;
  writeMask: number;
  fail: number;
  zFail: number;
  zPass: number;
}

type TextureTargetBindings = Map<number, WebGLTexture | null>;

interface TextureMutationTracker {
  readonly bindings: Map<number, TextureTargetBindings>;
  uninstall(): void;
}

interface GLSnapshot {
  framebuffer?: WebGLFramebuffer | null;
  drawFramebuffer?: WebGLFramebuffer | null;
  readFramebuffer?: WebGLFramebuffer | null;
  renderbuffer?: WebGLRenderbuffer | null;
  viewport?: [number, number, number, number];
  scissorTest?: boolean;
  scissorBox?: [number, number, number, number];
  program?: WebGLProgram | null;
  vao?: WebGLVertexArrayObject | WebGLVertexArrayObjectOES | null;
  arrayBuffer?: WebGLBuffer | null;
  elementArrayBuffer?: WebGLBuffer | null;
  activeTexture?: number;
  activeTextureUnit?: number;
  textureBindings?: Map<number, TextureTargetBindings>;
  lazyTextureBindings?: Map<number, TextureTargetBindings>;
  blendEnabled?: boolean;
  blendFunc?: [number, number, number, number];
  blendEquation?: [number, number];
  blendColor?: [number, number, number, number];
  depthTest?: boolean;
  depthMask?: boolean;
  depthFunc?: number;
  depthRange?: [number, number];
  stencilTest?: boolean;
  stencilFront?: StencilSnapshot;
  stencilBack?: StencilSnapshot;
  cullFaceEnabled?: boolean;
  cullFaceMode?: number;
  frontFace?: number;
  colorMask?: [boolean, boolean, boolean, boolean];
  polygonOffsetEnabled?: boolean;
  polygonOffset?: [number, number];
  clearColor?: [number, number, number, number];
  clearDepth?: number;
  clearStencil?: number;
  flipY?: boolean;
  premultiplyAlpha?: boolean;
  unpackAlignment?: number;
}

interface ShadowSnapshot {
  framebuffer?: WebGLFramebuffer | null;
  drawFramebuffer?: WebGLFramebuffer | null;
  readFramebuffer?: WebGLFramebuffer | null;
  viewport?: { x: number; y: number; width: number; height: number };
  scissorTest?: boolean;
  blendEnabled?: boolean;
  blendFunc?: { src: number; dst: number; srcAlpha?: number; dstAlpha?: number };
  blendEquation?: { modeRGB: number; modeAlpha?: number };
  depthTest?: boolean;
  depthMask?: boolean;
  depthFunc?: number;
  depthRange?: [number, number];
  stencilTest?: boolean;
  stencilMaskFront?: number;
  stencilMaskBack?: number;
  stencilFuncFront?: { cmp?: number; ref?: number; mask?: number };
  stencilFuncBack?: { cmp?: number; ref?: number; mask?: number };
  stencilOpFront?: { fail?: number; zFail?: number; zPass?: number };
  stencilOpBack?: { fail?: number; zFail?: number; zPass?: number };
  colorMask?: [boolean, boolean, boolean, boolean];
  cullEnabled?: boolean;
  cullFace?: number;
  frontFace?: number;
  polygonOffsetEnabled?: boolean;
  polygonOffsetFactor?: number;
  polygonOffsetUnits?: number;
  clearColor?: { r: number; g: number; b: number; a?: number };
  clearAlpha?: number;
  clearDepth?: number;
  clearStencil?: number;
  activeTextureUnit?: number;
  textureUnits?: (number | string)[];
  currentProgramId?: string | number;
  activeGeometryId?: string | number;
  flipY?: boolean;
  premultiplyAlpha?: boolean;
  unpackAlignment?: number;
}

interface ScopeEntry {
  depth: number;
  snapshot?: GLSnapshot;
  textureTracker?: TextureMutationTracker;
}

const VERTEX_ARRAY_BINDING_PNAME = 0x85b5;
const activeScopes = new WeakMap<object, ScopeEntry>();

function isContextLost(gl: any): boolean {
  try {
    return typeof gl?.isContextLost === 'function' && gl.isContextLost() === true;
  } catch {
    return false;
  }
}

function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function isPositiveEnum(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v) && v > 0;
}

function isArrayLikeOfNumbers(v: unknown, minLen: number): v is ArrayLike<number> {
  if (!v || (typeof v !== 'object' && !Array.isArray(v))) return false;
  const len = (v as ArrayLike<number>).length;
  if (typeof len !== 'number' || len < minLen) return false;
  for (let i = 0; i < minLen; i++) {
    if (!isFiniteNumber((v as ArrayLike<number>)[i])) return false;
  }
  return true;
}

function sameArray(a: unknown[] | undefined, b: unknown[] | undefined): boolean {
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function readParam(gl: any, pname: unknown): any {
  if (typeof pname !== 'number' || typeof gl?.getParameter !== 'function') return undefined;
  try {
    return gl.getParameter(pname);
  } catch {
    return undefined;
  }
}

function readEnabled(gl: any, cap: unknown): boolean | undefined {
  if (typeof cap !== 'number' || typeof gl?.isEnabled !== 'function') return undefined;
  try {
    const val = gl.isEnabled(cap);
    return typeof val === 'boolean' ? val : Boolean(val);
  } catch {
    return undefined;
  }
}

function bindVao(
  renderer: any,
  gl: any,
  vao: WebGLVertexArrayObject | WebGLVertexArrayObjectOES | null,
): void {
  if (typeof gl?.bindVertexArray === 'function') {
    gl.bindVertexArray(vao);
  } else if (typeof renderer?.bindVertexArray === 'function') {
    renderer.bindVertexArray(vao);
  }
}

function textureBindingParameter(gl: any, target: number): number | undefined {
  if (target === gl.TEXTURE_2D) return gl.TEXTURE_BINDING_2D;
  if (target === gl.TEXTURE_3D) return gl.TEXTURE_BINDING_3D;
  if (target === gl.TEXTURE_CUBE_MAP) return gl.TEXTURE_BINDING_CUBE_MAP;
  if (target === gl.TEXTURE_2D_ARRAY) return gl.TEXTURE_BINDING_2D_ARRAY;
  return undefined;
}

function supportedTextureTargets(gl: any): number[] {
  return [gl.TEXTURE_2D, gl.TEXTURE_3D, gl.TEXTURE_CUBE_MAP, gl.TEXTURE_2D_ARRAY].filter(
    (target): target is number =>
      isPositiveEnum(target) && isPositiveEnum(textureBindingParameter(gl, target)),
  );
}

function captureStrictTextureBindings(
  gl: any,
  validActive: number | undefined,
  trackedTextureUnits?: number,
): Map<number, TextureTargetBindings> | undefined {
  const texture0 = gl.TEXTURE0;
  if (
    !isFiniteNumber(texture0) ||
    typeof gl.activeTexture !== 'function' ||
    typeof gl.bindTexture !== 'function'
  ) {
    return undefined;
  }

  const targets = supportedTextureTargets(gl);
  if (targets.length === 0) return undefined;

  const maxUnitsParam =
    typeof gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS === 'number'
      ? readParam(gl, gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS)
      : undefined;

  let unitLimit = 0;
  if (isFiniteNumber(trackedTextureUnits) && trackedTextureUnits > 0) {
    unitLimit =
      isFiniteNumber(maxUnitsParam) && maxUnitsParam > 0
        ? Math.min(trackedTextureUnits, maxUnitsParam)
        : trackedTextureUnits;
  } else if (isFiniteNumber(maxUnitsParam) && maxUnitsParam > 0) {
    unitLimit = maxUnitsParam;
  } else {
    return undefined;
  }

  const bindings: Map<number, TextureTargetBindings> = new Map();
  try {
    for (let unit = 0; unit < unitLimit; unit++) {
      gl.activeTexture(texture0 + unit);
      const unitBindings: TextureTargetBindings = new Map();
      for (let t = 0; t < targets.length; t++) {
        const target = targets[t];
        const pname = textureBindingParameter(gl, target);
        if (pname === undefined) continue;
        const tex = readParam(gl, pname);
        if (tex !== undefined) {
          unitBindings.set(target, tex as WebGLTexture | null);
        }
      }
      if (unitBindings.size > 0) {
        bindings.set(unit, unitBindings);
      }
    }
  } finally {
    if (validActive !== undefined) {
      gl.activeTexture(validActive);
    }
  }

  return bindings;
}

/**
 * Lazily capture only `(unit, target)` texture bindings actually overwritten while the root
 * scope is active. Wraps `gl.bindTexture` and `gl.activeTexture` for the scope lifetime and
 * uninstalls before restoring. Returns `undefined` when GL methods cannot be wrapped so callers
 * can fall back to strict full-unit capture.
 */
function installTextureMutationTracker(
  gl: any,
  initialActiveUnit?: number,
): TextureMutationTracker | undefined {
  const originalBindTexture = gl.bindTexture;
  const originalActiveTexture = gl.activeTexture;
  const texture0 = gl.TEXTURE0;
  if (
    typeof originalBindTexture !== 'function' ||
    typeof originalActiveTexture !== 'function' ||
    !isFiniteNumber(texture0)
  ) {
    return undefined;
  }

  const hadOwnBind = Object.prototype.hasOwnProperty.call(gl, 'bindTexture');
  const hadOwnActive = Object.prototype.hasOwnProperty.call(gl, 'activeTexture');
  const bindings: Map<number, TextureTargetBindings> = new Map();
  let active = true;
  let activeUnit = initialActiveUnit;
  let maxUnits: number | null | undefined;

  const restoreMethod = (
    prop: 'bindTexture' | 'activeTexture',
    wrapper: unknown,
    original: unknown,
    hadOwn: boolean,
  ): void => {
    try {
      if (gl[prop] !== wrapper) return;
      if (hadOwn) {
        gl[prop] = original;
      } else {
        delete gl[prop];
      }
    } catch {
      // best effort rollback
    }
  };

  const capture = (target: number): void => {
    if (!active) return;
    let unit = activeUnit;
    if (!isFiniteNumber(unit)) {
      const raw = readParam(gl, gl.ACTIVE_TEXTURE);
      if (isFiniteNumber(raw) && raw >= texture0) {
        unit = raw - texture0;
        activeUnit = unit;
      }
    }
    if (!isFiniteNumber(unit) || unit < 0) return;

    const existing = bindings.get(unit);
    if (existing?.has(target)) return;

    const pname = textureBindingParameter(gl, target);
    if (!isPositiveEnum(pname)) return;

    const prevTex = readParam(gl, pname);
    if (prevTex === undefined) return;

    const unitBindings = existing ?? new Map<number, WebGLTexture | null>();
    unitBindings.set(target, prevTex as WebGLTexture | null);
    if (!existing) {
      bindings.set(unit, unitBindings);
    }
  };

  const activeTextureWrapper = function (this: any, texture: number): void {
    originalActiveTexture.call(this, texture);
    if (!active || this !== gl || !isFiniteNumber(texture)) return;
    const unit = texture - texture0;
    if (unit < 0) return;
    if (maxUnits === undefined) {
      const rawMax =
        typeof gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS === 'number'
          ? readParam(gl, gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS)
          : undefined;
      maxUnits = isFiniteNumber(rawMax) && rawMax > 0 ? rawMax : null;
    }
    if (typeof maxUnits === 'number' && unit >= maxUnits) return;
    activeUnit = unit;
  };

  const bindTextureWrapper = function (
    this: any,
    target: number,
    texture: WebGLTexture | null,
  ): void {
    if (active && this === gl && isPositiveEnum(target)) {
      capture(target);
    }
    originalBindTexture.call(this, target, texture);
  };

  try {
    gl.bindTexture = bindTextureWrapper;
    gl.activeTexture = activeTextureWrapper;
    if (gl.bindTexture !== bindTextureWrapper || gl.activeTexture !== activeTextureWrapper) {
      throw new Error('GL texture methods are not writable');
    }
  } catch {
    active = false;
    restoreMethod('bindTexture', bindTextureWrapper, originalBindTexture, hadOwnBind);
    restoreMethod('activeTexture', activeTextureWrapper, originalActiveTexture, hadOwnActive);
    return undefined;
  }

  return {
    bindings,
    uninstall(): void {
      active = false;
      restoreMethod('bindTexture', bindTextureWrapper, originalBindTexture, hadOwnBind);
      restoreMethod('activeTexture', activeTextureWrapper, originalActiveTexture, hadOwnActive);
    },
  };
}

function captureStencilSide(gl: any, side: '' | 'BACK_'): StencilSnapshot | undefined {
  const prefix = side === 'BACK_' ? 'STENCIL_BACK_' : 'STENCIL_';
  const func = readParam(gl, gl[`${prefix}FUNC`]);
  const ref = readParam(gl, gl[`${prefix}REF`]);
  const mask = readParam(gl, gl[`${prefix}VALUE_MASK`]);
  const writeMask = readParam(gl, gl[`${prefix}WRITEMASK`]);
  const fail = readParam(gl, gl[`${prefix}FAIL`]);
  const zFail = readParam(gl, gl[`${prefix}PASS_DEPTH_FAIL`]);
  const zPass = readParam(gl, gl[`${prefix}PASS_DEPTH_PASS`]);

  if (
    !isPositiveEnum(func) ||
    !isFiniteNumber(ref) ||
    !isFiniteNumber(mask) ||
    !isFiniteNumber(writeMask) ||
    !isPositiveEnum(fail) ||
    !isPositiveEnum(zFail) ||
    !isPositiveEnum(zPass)
  ) {
    return undefined;
  }
  return { func, ref, mask, writeMask, fail, zFail, zPass };
}

function captureSnapshot(
  renderer: any,
  gl: any,
  textureCapture: TextureCaptureMode,
  trackedTextureUnits?: number,
): GLSnapshot {
  const hasStateQuery = typeof gl.isEnabled === 'function';
  const snapshot: GLSnapshot = {};

  if (typeof gl.FRAMEBUFFER_BINDING === 'number') {
    const fb = readParam(gl, gl.FRAMEBUFFER_BINDING);
    if (fb !== undefined) snapshot.framebuffer = fb;
  }
  if (typeof gl.DRAW_FRAMEBUFFER_BINDING === 'number') {
    const drawFb = readParam(gl, gl.DRAW_FRAMEBUFFER_BINDING);
    if (drawFb === null || typeof drawFb === 'object') snapshot.drawFramebuffer = drawFb;
  }
  if (typeof gl.READ_FRAMEBUFFER_BINDING === 'number') {
    const readFb = readParam(gl, gl.READ_FRAMEBUFFER_BINDING);
    if (readFb === null || typeof readFb === 'object') snapshot.readFramebuffer = readFb;
  }
  if (typeof gl.RENDERBUFFER_BINDING === 'number') {
    const rbo = readParam(gl, gl.RENDERBUFFER_BINDING);
    if (rbo !== undefined) snapshot.renderbuffer = rbo;
  }

  if (typeof gl.VIEWPORT === 'number') {
    const vp = readParam(gl, gl.VIEWPORT);
    if (isArrayLikeOfNumbers(vp, 4)) {
      snapshot.viewport = [vp[0], vp[1], vp[2], vp[3]];
    }
  }

  snapshot.scissorTest = readEnabled(gl, gl.SCISSOR_TEST);
  if (typeof gl.SCISSOR_BOX === 'number') {
    const sb = readParam(gl, gl.SCISSOR_BOX);
    if (isArrayLikeOfNumbers(sb, 4)) {
      snapshot.scissorBox = [sb[0], sb[1], sb[2], sb[3]];
    }
  }

  if (typeof gl.CURRENT_PROGRAM === 'number') {
    const prog = readParam(gl, gl.CURRENT_PROGRAM);
    if (prog !== undefined) snapshot.program = prog;
  }

  if (typeof gl.bindVertexArray === 'function' || typeof renderer?.bindVertexArray === 'function') {
    const vaoPname =
      typeof gl.VERTEX_ARRAY_BINDING === 'number'
        ? gl.VERTEX_ARRAY_BINDING
        : VERTEX_ARRAY_BINDING_PNAME;
    const vao = readParam(gl, vaoPname);
    if (vao !== undefined) snapshot.vao = vao;
  }

  if (typeof gl.ARRAY_BUFFER_BINDING === 'number') {
    const ab = readParam(gl, gl.ARRAY_BUFFER_BINDING);
    if (ab !== undefined) snapshot.arrayBuffer = ab;
  }
  if (typeof gl.ELEMENT_ARRAY_BUFFER_BINDING === 'number') {
    const eab = readParam(gl, gl.ELEMENT_ARRAY_BUFFER_BINDING);
    if (eab !== undefined) snapshot.elementArrayBuffer = eab;
  }

  const texture0 = gl.TEXTURE0;
  const rawActive =
    typeof gl.ACTIVE_TEXTURE === 'number' ? readParam(gl, gl.ACTIVE_TEXTURE) : undefined;
  const validActive =
    isFiniteNumber(rawActive) && isFiniteNumber(texture0) && rawActive >= texture0
      ? rawActive
      : undefined;
  if (validActive !== undefined) {
    snapshot.activeTexture = validActive;
    snapshot.activeTextureUnit = validActive - texture0;
  }

  if (textureCapture === 'strict') {
    const strictBindings = captureStrictTextureBindings(gl, validActive, trackedTextureUnits);
    if (strictBindings) {
      snapshot.textureBindings = strictBindings;
    }
  }

  snapshot.blendEnabled = readEnabled(gl, gl.BLEND);
  if (
    hasStateQuery &&
    typeof gl.BLEND_SRC_RGB === 'number' &&
    typeof gl.BLEND_DST_RGB === 'number'
  ) {
    const srcRgb = readParam(gl, gl.BLEND_SRC_RGB);
    const dstRgb = readParam(gl, gl.BLEND_DST_RGB);
    const srcAlpha = readParam(gl, gl.BLEND_SRC_ALPHA);
    const dstAlpha = readParam(gl, gl.BLEND_DST_ALPHA);
    if (
      isFiniteNumber(srcRgb) &&
      isFiniteNumber(dstRgb) &&
      isFiniteNumber(srcAlpha) &&
      isFiniteNumber(dstAlpha)
    ) {
      snapshot.blendFunc = [srcRgb, dstRgb, srcAlpha, dstAlpha];
    }
  }
  if (typeof gl.BLEND_EQUATION_RGB === 'number') {
    const modeRgb = readParam(gl, gl.BLEND_EQUATION_RGB);
    const modeAlpha = readParam(gl, gl.BLEND_EQUATION_ALPHA);
    if (isPositiveEnum(modeRgb)) {
      snapshot.blendEquation = [modeRgb, isPositiveEnum(modeAlpha) ? modeAlpha : modeRgb];
    }
  }
  if (typeof gl.BLEND_COLOR === 'number') {
    const bc = readParam(gl, gl.BLEND_COLOR);
    if (isArrayLikeOfNumbers(bc, 4)) {
      snapshot.blendColor = [bc[0], bc[1], bc[2], bc[3]];
    }
  }

  snapshot.depthTest = readEnabled(gl, gl.DEPTH_TEST);
  if (hasStateQuery && typeof gl.DEPTH_WRITEMASK === 'number') {
    const dm = readParam(gl, gl.DEPTH_WRITEMASK);
    if (typeof dm === 'boolean') snapshot.depthMask = dm;
  }
  if (typeof gl.DEPTH_FUNC === 'number') {
    const df = readParam(gl, gl.DEPTH_FUNC);
    if (isPositiveEnum(df)) snapshot.depthFunc = df;
  }
  if (typeof gl.DEPTH_RANGE === 'number') {
    const dr = readParam(gl, gl.DEPTH_RANGE);
    if (isArrayLikeOfNumbers(dr, 2)) {
      snapshot.depthRange = [dr[0], dr[1]];
    }
  }

  snapshot.stencilTest = readEnabled(gl, gl.STENCIL_TEST);
  snapshot.stencilFront = captureStencilSide(gl, '');
  snapshot.stencilBack = captureStencilSide(gl, 'BACK_');

  snapshot.cullFaceEnabled = readEnabled(gl, gl.CULL_FACE);
  if (typeof gl.CULL_FACE_MODE === 'number') {
    const cf = readParam(gl, gl.CULL_FACE_MODE);
    if (isPositiveEnum(cf)) snapshot.cullFaceMode = cf;
  }
  if (typeof gl.FRONT_FACE === 'number') {
    const ff = readParam(gl, gl.FRONT_FACE);
    if (isPositiveEnum(ff)) snapshot.frontFace = ff;
  }

  if (typeof gl.COLOR_WRITEMASK === 'number') {
    const cm = readParam(gl, gl.COLOR_WRITEMASK);
    if (
      Array.isArray(cm) &&
      cm.length >= 4 &&
      typeof cm[0] === 'boolean' &&
      typeof cm[1] === 'boolean' &&
      typeof cm[2] === 'boolean' &&
      typeof cm[3] === 'boolean'
    ) {
      snapshot.colorMask = [cm[0], cm[1], cm[2], cm[3]];
    }
  }

  snapshot.polygonOffsetEnabled = readEnabled(gl, gl.POLYGON_OFFSET_FILL);
  if (
    hasStateQuery &&
    typeof gl.POLYGON_OFFSET_FACTOR === 'number' &&
    typeof gl.POLYGON_OFFSET_UNITS === 'number'
  ) {
    const factor = readParam(gl, gl.POLYGON_OFFSET_FACTOR);
    const units = readParam(gl, gl.POLYGON_OFFSET_UNITS);
    if (isFiniteNumber(factor) && isFiniteNumber(units)) {
      snapshot.polygonOffset = [factor, units];
    }
  }

  if (typeof gl.COLOR_CLEAR_VALUE === 'number') {
    const cc = readParam(gl, gl.COLOR_CLEAR_VALUE);
    if (isArrayLikeOfNumbers(cc, 4)) {
      snapshot.clearColor = [cc[0], cc[1], cc[2], cc[3]];
    }
  }
  if (hasStateQuery && typeof gl.DEPTH_CLEAR_VALUE === 'number') {
    const cd = readParam(gl, gl.DEPTH_CLEAR_VALUE);
    if (isFiniteNumber(cd)) snapshot.clearDepth = cd;
  }
  if (hasStateQuery && typeof gl.STENCIL_CLEAR_VALUE === 'number') {
    const cs = readParam(gl, gl.STENCIL_CLEAR_VALUE);
    if (isFiniteNumber(cs)) snapshot.clearStencil = cs;
  }

  if (hasStateQuery && typeof gl.UNPACK_FLIP_Y_WEBGL === 'number') {
    const fy = readParam(gl, gl.UNPACK_FLIP_Y_WEBGL);
    if (typeof fy === 'boolean') snapshot.flipY = fy;
  }
  if (hasStateQuery && typeof gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL === 'number') {
    const pa = readParam(gl, gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL);
    if (typeof pa === 'boolean') snapshot.premultiplyAlpha = pa;
  }
  if (typeof gl.UNPACK_ALIGNMENT === 'number') {
    const ua = readParam(gl, gl.UNPACK_ALIGNMENT);
    if (isFiniteNumber(ua) && ua > 0) snapshot.unpackAlignment = ua;
  }

  return snapshot;
}

/**
 * Invalidate vis-engine State shadow caches WITHOUT issuing any mutating WebGL calls
 * (critically never calling `gl.bindFramebuffer(null)`).
 */
export function invalidateRendererState(renderer: Renderer): void {
  if (typeof (renderer as any)?.invalidateState === 'function') {
    (renderer as any).invalidateState();
    return;
  }

  const shadow = (renderer?.state?.state as any) ?? undefined;
  if (!shadow || typeof shadow !== 'object') return;

  const keys = Object.keys(shadow);
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    if (!Number.isNaN(Number(key))) {
      delete shadow[key];
    }
  }

  shadow.currentProgramId = -1;
  shadow.activeGeometryId = -1;
  shadow.activeTextureUnit = -1;
  shadow.textureUnits = [];
  shadow.boundBuffer = null;
  shadow.framebuffer = undefined;
  shadow.drawFramebuffer = undefined;
  shadow.readFramebuffer = undefined;
  shadow.viewport = { x: -1, y: -1, width: -1, height: -1 };
  shadow.colorMask = undefined;
  shadow.clearColor = undefined;
  shadow.clearAlpha = undefined;
  shadow.clearDepth = undefined;
  shadow.clearStencil = undefined;
  shadow.blending = undefined;
  shadow.blendFunc = {};
  shadow.blendEquation = {};
  shadow.cullFace = undefined;
  shadow.frontFace = undefined;
  shadow.depthMask = undefined;
  shadow.depthWrite = undefined;
  shadow.depthFunc = undefined;
  shadow.depthTest = undefined;
  shadow.depthRange = undefined;
  shadow.flipY = undefined;
  shadow.premultiplyAlpha = undefined;
  shadow.unpackAlignment = undefined;
  shadow.anisotropy = undefined;
  shadow.lineWidth = undefined;
  shadow.polygonOffset = undefined;
  shadow.polygonOffsetFactor = undefined;
  shadow.polygonOffsetUnits = undefined;
  shadow.stencil = {
    func: {},
    funcFront: {},
    funcBack: {},
    opFront: {},
    opBack: {},
  };
}

/**
 * Synchronize vis-engine's shadow state with a captured real GL snapshot.
 * External resource handles (textures, program, VAO) cannot be reverse-mapped to
 * vis-engine resource IDs, so those shadow keys are explicitly invalidated.
 */
function applySnapshotToShadow(renderer: any, snapshot: GLSnapshot): void {
  const shadow = renderer?.state?.state as Record<string, any> | undefined;
  const gl = renderer?.gl as any;
  if (!shadow || typeof shadow !== 'object' || !gl) return;

  invalidateRendererState(renderer);

  if ('framebuffer' in snapshot || 'drawFramebuffer' in snapshot || 'readFramebuffer' in snapshot) {
    const draw = 'drawFramebuffer' in snapshot ? snapshot.drawFramebuffer : snapshot.framebuffer;
    const read = 'readFramebuffer' in snapshot ? snapshot.readFramebuffer : snapshot.framebuffer;
    shadow.drawFramebuffer = draw ?? null;
    shadow.readFramebuffer = read ?? null;
    shadow.framebuffer = draw === read ? draw ?? null : undefined;
  }

  if (snapshot.viewport) {
    shadow.viewport = {
      x: snapshot.viewport[0],
      y: snapshot.viewport[1],
      width: snapshot.viewport[2],
      height: snapshot.viewport[3],
    };
  }

  if (snapshot.scissorTest !== undefined && typeof gl.SCISSOR_TEST === 'number') {
    shadow[gl.SCISSOR_TEST] = snapshot.scissorTest;
  }

  if (snapshot.blendEnabled !== undefined && typeof gl.BLEND === 'number') {
    shadow[gl.BLEND] = snapshot.blendEnabled;
  }
  if (snapshot.blendFunc) {
    shadow.blendFunc = {
      src: snapshot.blendFunc[0],
      dst: snapshot.blendFunc[1],
      srcAlpha: snapshot.blendFunc[2],
      dstAlpha: snapshot.blendFunc[3],
    };
  }
  if (snapshot.blendEquation) {
    shadow.blendEquation = {
      modeRGB: snapshot.blendEquation[0],
      modeAlpha: snapshot.blendEquation[1],
    };
  }

  if (snapshot.depthTest !== undefined) {
    shadow.depthTest = snapshot.depthTest;
    if (typeof gl.DEPTH_TEST === 'number') shadow[gl.DEPTH_TEST] = snapshot.depthTest;
  }
  if (snapshot.depthMask !== undefined) {
    shadow.depthMask = snapshot.depthMask;
    shadow.depthWrite = snapshot.depthMask;
  }
  if (snapshot.depthFunc !== undefined) shadow.depthFunc = snapshot.depthFunc;
  if (snapshot.depthRange) shadow.depthRange = [snapshot.depthRange[0], snapshot.depthRange[1]];

  if (snapshot.stencilTest !== undefined && typeof gl.STENCIL_TEST === 'number') {
    shadow[gl.STENCIL_TEST] = snapshot.stencilTest;
  }
  if (snapshot.stencilFront || snapshot.stencilBack) {
    const front = snapshot.stencilFront;
    const back = snapshot.stencilBack;
    shadow.stencil = {
      mask: front && back && front.writeMask === back.writeMask ? front.writeMask : undefined,
      maskFront: front?.writeMask,
      maskBack: back?.writeMask,
      func: front ? { cmp: front.func, ref: front.ref, mask: front.mask } : {},
      funcFront: front ? { cmp: front.func, ref: front.ref, mask: front.mask } : {},
      funcBack: back ? { cmp: back.func, ref: back.ref, mask: back.mask } : {},
      opFront: front ? { fail: front.fail, zFail: front.zFail, zPass: front.zPass } : {},
      opBack: back ? { fail: back.fail, zFail: back.zFail, zPass: back.zPass } : {},
    };
  }

  if (snapshot.cullFaceEnabled !== undefined && typeof gl.CULL_FACE === 'number') {
    shadow[gl.CULL_FACE] = snapshot.cullFaceEnabled;
    if (snapshot.cullFaceEnabled) {
      shadow.cullFace = snapshot.cullFaceMode;
    } else {
      shadow.cullFace = 0;
    }
  }
  if (snapshot.frontFace !== undefined) shadow.frontFace = snapshot.frontFace;

  if (snapshot.colorMask) {
    shadow.colorMask = [
      snapshot.colorMask[0],
      snapshot.colorMask[1],
      snapshot.colorMask[2],
      snapshot.colorMask[3],
    ];
  }

  if (snapshot.polygonOffsetEnabled !== undefined) {
    shadow.polygonOffset = snapshot.polygonOffsetEnabled;
    if (typeof gl.POLYGON_OFFSET_FILL === 'number') {
      shadow[gl.POLYGON_OFFSET_FILL] = snapshot.polygonOffsetEnabled;
    }
  }
  if (snapshot.polygonOffset) {
    shadow.polygonOffsetFactor = snapshot.polygonOffset[0];
    shadow.polygonOffsetUnits = snapshot.polygonOffset[1];
  }

  if (snapshot.clearColor) {
    shadow.clearColor = {
      r: snapshot.clearColor[0],
      g: snapshot.clearColor[1],
      b: snapshot.clearColor[2],
      a: snapshot.clearColor[3],
    };
    shadow.clearAlpha = snapshot.clearColor[3];
  }
  if (snapshot.clearDepth !== undefined) shadow.clearDepth = snapshot.clearDepth;
  if (snapshot.clearStencil !== undefined) shadow.clearStencil = snapshot.clearStencil;

  if (snapshot.activeTextureUnit !== undefined) {
    shadow.activeTextureUnit = snapshot.activeTextureUnit;
  }

  if (snapshot.flipY !== undefined) shadow.flipY = snapshot.flipY;
  if (snapshot.premultiplyAlpha !== undefined) shadow.premultiplyAlpha = snapshot.premultiplyAlpha;
  if (snapshot.unpackAlignment !== undefined) shadow.unpackAlignment = snapshot.unpackAlignment;
}

function captureShadowState(renderer: any): ShadowSnapshot | undefined {
  const shadow = renderer?.state?.state as Record<string, any> | undefined;
  const gl = renderer?.gl as any;
  if (!shadow || typeof shadow !== 'object' || !gl) return undefined;

  const snap: ShadowSnapshot = {};
  if (shadow.framebuffer !== undefined) snap.framebuffer = shadow.framebuffer;
  if (shadow.drawFramebuffer !== undefined) snap.drawFramebuffer = shadow.drawFramebuffer;
  if (shadow.readFramebuffer !== undefined) snap.readFramebuffer = shadow.readFramebuffer;
  if (shadow.viewport && shadow.viewport.width >= 0 && shadow.viewport.height >= 0) {
    snap.viewport = {
      x: shadow.viewport.x ?? 0,
      y: shadow.viewport.y ?? 0,
      width: shadow.viewport.width,
      height: shadow.viewport.height,
    };
  }
  if (typeof gl.SCISSOR_TEST === 'number' && typeof shadow[gl.SCISSOR_TEST] === 'boolean') {
    snap.scissorTest = shadow[gl.SCISSOR_TEST];
  }
  if (typeof gl.BLEND === 'number' && typeof shadow[gl.BLEND] === 'boolean') {
    snap.blendEnabled = shadow[gl.BLEND];
  }
  if (shadow.blendFunc?.src !== undefined && shadow.blendFunc?.dst !== undefined) {
    snap.blendFunc = { ...shadow.blendFunc };
  }
  if (shadow.blendEquation?.modeRGB !== undefined) {
    snap.blendEquation = { ...shadow.blendEquation };
  }
  if (typeof shadow.depthTest === 'boolean') snap.depthTest = shadow.depthTest;
  if (typeof shadow.depthMask === 'boolean') snap.depthMask = shadow.depthMask;
  if (isPositiveEnum(shadow.depthFunc)) snap.depthFunc = shadow.depthFunc;
  if (Array.isArray(shadow.depthRange) && shadow.depthRange.length >= 2) {
    snap.depthRange = [shadow.depthRange[0], shadow.depthRange[1]];
  }
  if (typeof gl.STENCIL_TEST === 'number' && typeof shadow[gl.STENCIL_TEST] === 'boolean') {
    snap.stencilTest = shadow[gl.STENCIL_TEST];
  }
  if (shadow.stencil) {
    if (shadow.stencil.maskFront !== undefined) snap.stencilMaskFront = shadow.stencil.maskFront;
    if (shadow.stencil.maskBack !== undefined) snap.stencilMaskBack = shadow.stencil.maskBack;
    if (shadow.stencil.funcFront?.cmp !== undefined) {
      snap.stencilFuncFront = { ...shadow.stencil.funcFront };
    }
    if (shadow.stencil.funcBack?.cmp !== undefined) {
      snap.stencilFuncBack = { ...shadow.stencil.funcBack };
    }
    if (shadow.stencil.opFront?.fail !== undefined) {
      snap.stencilOpFront = { ...shadow.stencil.opFront };
    }
    if (shadow.stencil.opBack?.fail !== undefined) {
      snap.stencilOpBack = { ...shadow.stencil.opBack };
    }
  }
  if (Array.isArray(shadow.colorMask) && shadow.colorMask.length >= 4) {
    snap.colorMask = [
      shadow.colorMask[0],
      shadow.colorMask[1],
      shadow.colorMask[2],
      shadow.colorMask[3],
    ];
  }
  if (typeof gl.CULL_FACE === 'number' && typeof shadow[gl.CULL_FACE] === 'boolean') {
    snap.cullEnabled = shadow[gl.CULL_FACE];
  }
  if (shadow.cullFace !== undefined) snap.cullFace = shadow.cullFace;
  if (isPositiveEnum(shadow.frontFace)) snap.frontFace = shadow.frontFace;
  if (
    typeof gl.POLYGON_OFFSET_FILL === 'number' &&
    typeof shadow[gl.POLYGON_OFFSET_FILL] === 'boolean'
  ) {
    snap.polygonOffsetEnabled = shadow[gl.POLYGON_OFFSET_FILL];
  }
  if (isFiniteNumber(shadow.polygonOffsetFactor)) {
    snap.polygonOffsetFactor = shadow.polygonOffsetFactor;
  }
  if (isFiniteNumber(shadow.polygonOffsetUnits)) {
    snap.polygonOffsetUnits = shadow.polygonOffsetUnits;
  }
  if (shadow.clearColor && isFiniteNumber(shadow.clearColor.r)) {
    snap.clearColor = {
      r: shadow.clearColor.r,
      g: shadow.clearColor.g,
      b: shadow.clearColor.b,
      a: shadow.clearColor.a,
    };
  }
  if (isFiniteNumber(shadow.clearAlpha)) snap.clearAlpha = shadow.clearAlpha;
  if (isFiniteNumber(shadow.clearDepth)) snap.clearDepth = shadow.clearDepth;
  if (isFiniteNumber(shadow.clearStencil)) snap.clearStencil = shadow.clearStencil;
  if (isFiniteNumber(shadow.activeTextureUnit) && shadow.activeTextureUnit >= 0) {
    snap.activeTextureUnit = shadow.activeTextureUnit;
  }
  if (Array.isArray(shadow.textureUnits)) snap.textureUnits = [...shadow.textureUnits];
  if (shadow.currentProgramId !== undefined) snap.currentProgramId = shadow.currentProgramId;
  if (shadow.activeGeometryId !== undefined) snap.activeGeometryId = shadow.activeGeometryId;
  if (typeof shadow.flipY === 'boolean') snap.flipY = shadow.flipY;
  if (typeof shadow.premultiplyAlpha === 'boolean') snap.premultiplyAlpha = shadow.premultiplyAlpha;
  if (isFiniteNumber(shadow.unpackAlignment)) snap.unpackAlignment = shadow.unpackAlignment;

  return snap;
}

function restoreShadowState(renderer: any, snap: ShadowSnapshot | undefined): void {
  if (!snap) return;
  const gl = renderer?.gl as any;
  const state = renderer?.state as any;
  const shadow = state?.state as Record<string, any> | undefined;
  if (!gl || !state || !shadow || isContextLost(gl)) return;

  if (
    snap.framebuffer !== undefined ||
    snap.drawFramebuffer !== undefined ||
    snap.readFramebuffer !== undefined
  ) {
    const draw = snap.drawFramebuffer !== undefined ? snap.drawFramebuffer : snap.framebuffer;
    const read = snap.readFramebuffer !== undefined ? snap.readFramebuffer : snap.framebuffer;
    const hasSeparate = isPositiveEnum(gl.DRAW_FRAMEBUFFER) && isPositiveEnum(gl.READ_FRAMEBUFFER);
    if (hasSeparate && draw !== read) {
      if (draw !== undefined) state.bindFramebuffer({ target: gl.DRAW_FRAMEBUFFER, buffer: draw });
      if (read !== undefined) state.bindFramebuffer({ target: gl.READ_FRAMEBUFFER, buffer: read });
    } else if (draw !== undefined) {
      state.bindFramebuffer({ target: gl.FRAMEBUFFER, buffer: draw });
    }
  }

  if (snap.viewport) {
    state.setViewport(snap.viewport.width, snap.viewport.height, snap.viewport.x, snap.viewport.y);
  }

  if (snap.scissorTest !== undefined && typeof gl.SCISSOR_TEST === 'number') {
    if (snap.scissorTest) state.enable(gl.SCISSOR_TEST);
    else state.disable(gl.SCISSOR_TEST);
  }

  if (snap.blendEnabled !== undefined && typeof gl.BLEND === 'number') {
    if (snap.blendEnabled) state.enable(gl.BLEND);
    else state.disable(gl.BLEND);
  }
  if (snap.blendFunc) {
    state.setBlendFunc(
      snap.blendFunc.src,
      snap.blendFunc.dst,
      snap.blendFunc.srcAlpha,
      snap.blendFunc.dstAlpha,
    );
  }
  if (snap.blendEquation) {
    state.setBlendEquation(snap.blendEquation.modeRGB, snap.blendEquation.modeAlpha);
  }

  if (snap.depthTest !== undefined) state.setDepthTest(snap.depthTest);
  if (snap.depthMask !== undefined) state.setDepthMask(snap.depthMask);
  if (snap.depthFunc !== undefined) state.setDepthFunc(snap.depthFunc);
  if (snap.depthRange) state.setDepthRange(snap.depthRange[0], snap.depthRange[1]);

  if (snap.stencilTest !== undefined && typeof gl.STENCIL_TEST === 'number') {
    if (snap.stencilTest) state.enable(gl.STENCIL_TEST);
    else state.disable(gl.STENCIL_TEST);
  }
  if (snap.stencilMaskFront !== undefined && typeof gl.FRONT === 'number') {
    state.setStencilMask(snap.stencilMaskFront, gl.FRONT);
  }
  if (snap.stencilMaskBack !== undefined && typeof gl.BACK === 'number') {
    state.setStencilMask(snap.stencilMaskBack, gl.BACK);
  }
  if (
    snap.stencilFuncFront &&
    snap.stencilFuncFront.cmp !== undefined &&
    snap.stencilFuncFront.ref !== undefined &&
    snap.stencilFuncFront.mask !== undefined &&
    typeof gl.FRONT === 'number'
  ) {
    state.setStencilFunc(
      snap.stencilFuncFront.cmp,
      snap.stencilFuncFront.ref,
      snap.stencilFuncFront.mask,
      gl.FRONT,
    );
  }
  if (
    snap.stencilFuncBack &&
    snap.stencilFuncBack.cmp !== undefined &&
    snap.stencilFuncBack.ref !== undefined &&
    snap.stencilFuncBack.mask !== undefined &&
    typeof gl.BACK === 'number'
  ) {
    state.setStencilFunc(
      snap.stencilFuncBack.cmp,
      snap.stencilFuncBack.ref,
      snap.stencilFuncBack.mask,
      gl.BACK,
    );
  }
  if (
    snap.stencilOpFront &&
    snap.stencilOpFront.fail !== undefined &&
    snap.stencilOpFront.zFail !== undefined &&
    snap.stencilOpFront.zPass !== undefined &&
    typeof gl.FRONT === 'number'
  ) {
    state.setStencilOp(
      snap.stencilOpFront.fail,
      snap.stencilOpFront.zFail,
      snap.stencilOpFront.zPass,
      gl.FRONT,
    );
  }
  if (
    snap.stencilOpBack &&
    snap.stencilOpBack.fail !== undefined &&
    snap.stencilOpBack.zFail !== undefined &&
    snap.stencilOpBack.zPass !== undefined &&
    typeof gl.BACK === 'number'
  ) {
    state.setStencilOp(
      snap.stencilOpBack.fail,
      snap.stencilOpBack.zFail,
      snap.stencilOpBack.zPass,
      gl.BACK,
    );
  }

  if (snap.colorMask) {
    state.setColorMask(snap.colorMask[0], snap.colorMask[1], snap.colorMask[2], snap.colorMask[3]);
  }
  if (snap.cullFace !== undefined) {
    state.setCullFace(snap.cullFace);
  } else if (snap.cullEnabled !== undefined && typeof gl.CULL_FACE === 'number') {
    if (snap.cullEnabled) state.enable(gl.CULL_FACE);
    else state.disable(gl.CULL_FACE);
  }
  if (snap.frontFace !== undefined) state.setFrontFace(snap.frontFace);

  if (snap.polygonOffsetEnabled !== undefined) {
    state.setPolygonOffset(
      snap.polygonOffsetEnabled,
      snap.polygonOffsetFactor ?? 0,
      snap.polygonOffsetUnits ?? 0,
    );
  }

  if (snap.clearColor) state.setClearColor(snap.clearColor, snap.clearAlpha);
  if (snap.clearDepth !== undefined) state.setClearDepth(snap.clearDepth);
  if (snap.clearStencil !== undefined) state.setClearStencil(snap.clearStencil);

  if (snap.activeTextureUnit !== undefined) state.setActiveTexture(snap.activeTextureUnit);
  if (snap.textureUnits) {
    if (sameArray(shadow.textureUnits, snap.textureUnits)) {
      shadow.textureUnits = [...snap.textureUnits];
    } else {
      shadow.textureUnits = [];
    }
  }
  if (shadow.currentProgramId !== snap.currentProgramId) {
    shadow.currentProgramId = -1;
  }
  if (shadow.activeGeometryId !== snap.activeGeometryId) {
    bindVao(renderer, gl, null);
    shadow.activeGeometryId = -1;
  }

  if (
    snap.flipY !== undefined &&
    shadow.flipY !== snap.flipY &&
    typeof gl.UNPACK_FLIP_Y_WEBGL === 'number'
  ) {
    gl.pixelStorei?.(gl.UNPACK_FLIP_Y_WEBGL, snap.flipY);
    shadow.flipY = snap.flipY;
  }
  if (
    snap.premultiplyAlpha !== undefined &&
    shadow.premultiplyAlpha !== snap.premultiplyAlpha &&
    typeof gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL === 'number'
  ) {
    gl.pixelStorei?.(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, snap.premultiplyAlpha);
    shadow.premultiplyAlpha = snap.premultiplyAlpha;
  }
  if (
    snap.unpackAlignment !== undefined &&
    shadow.unpackAlignment !== snap.unpackAlignment &&
    typeof gl.UNPACK_ALIGNMENT === 'number'
  ) {
    gl.pixelStorei?.(gl.UNPACK_ALIGNMENT, snap.unpackAlignment);
    shadow.unpackAlignment = snap.unpackAlignment;
  }
}

function restoreStencilSide(gl: any, face: number, stencil: StencilSnapshot): void {
  if (typeof gl.stencilFuncSeparate === 'function') {
    gl.stencilFuncSeparate(face, stencil.func, stencil.ref, stencil.mask);
  } else if (face === gl.FRONT) {
    gl.stencilFunc?.(stencil.func, stencil.ref, stencil.mask);
  }

  if (typeof gl.stencilMaskSeparate === 'function') {
    gl.stencilMaskSeparate(face, stencil.writeMask);
  } else if (face === gl.FRONT) {
    gl.stencilMask?.(stencil.writeMask);
  }

  if (typeof gl.stencilOpSeparate === 'function') {
    gl.stencilOpSeparate(face, stencil.fail, stencil.zFail, stencil.zPass);
  } else if (face === gl.FRONT) {
    gl.stencilOp?.(stencil.fail, stencil.zFail, stencil.zPass);
  }
}

function restoreTextureBindingMap(gl: any, bindings: Map<number, TextureTargetBindings>): void {
  const texture0 = gl.TEXTURE0;
  if (!isFiniteNumber(texture0) || typeof gl.activeTexture !== 'function') return;
  bindings.forEach((targets, unit) => {
    gl.activeTexture(texture0 + unit);
    targets.forEach((tex, target) => {
      if (isPositiveEnum(target)) {
        gl.bindTexture?.(target, tex ?? null);
      }
    });
  });
}

function runGuarded(errors: unknown[], fn: () => void): void {
  try {
    fn();
  } catch (err) {
    errors.push(err);
  }
}

function restoreSnapshot(renderer: any, gl: any, snapshot: GLSnapshot, errors: unknown[]): void {
  if (!gl || isContextLost(gl)) return;

  runGuarded(errors, () => {
    const draw = 'drawFramebuffer' in snapshot ? snapshot.drawFramebuffer : snapshot.framebuffer;
    const read = 'readFramebuffer' in snapshot ? snapshot.readFramebuffer : snapshot.framebuffer;
    const hasSeparate = isPositiveEnum(gl.DRAW_FRAMEBUFFER) && isPositiveEnum(gl.READ_FRAMEBUFFER);
    if (hasSeparate && draw !== read) {
      if (draw !== undefined) gl.bindFramebuffer?.(gl.DRAW_FRAMEBUFFER, draw ?? null);
      if (read !== undefined) gl.bindFramebuffer?.(gl.READ_FRAMEBUFFER, read ?? null);
    } else if (draw !== undefined && typeof gl.FRAMEBUFFER === 'number') {
      gl.bindFramebuffer?.(gl.FRAMEBUFFER, draw ?? null);
    }
    if ('renderbuffer' in snapshot && typeof gl.RENDERBUFFER === 'number') {
      gl.bindRenderbuffer?.(gl.RENDERBUFFER, snapshot.renderbuffer ?? null);
    }
  });

  runGuarded(errors, () => {
    if (snapshot.viewport) {
      gl.viewport?.(
        snapshot.viewport[0],
        snapshot.viewport[1],
        snapshot.viewport[2],
        snapshot.viewport[3],
      );
    }

    if (snapshot.scissorTest !== undefined && typeof gl.SCISSOR_TEST === 'number') {
      if (snapshot.scissorTest) gl.enable?.(gl.SCISSOR_TEST);
      else gl.disable?.(gl.SCISSOR_TEST);
    }
    if (snapshot.scissorBox) {
      gl.scissor?.(
        snapshot.scissorBox[0],
        snapshot.scissorBox[1],
        snapshot.scissorBox[2],
        snapshot.scissorBox[3],
      );
    }
  });

  runGuarded(errors, () => {
    // Restore VAO BEFORE elementArrayBuffer / arrayBuffer so binding EBO does not mutate the wrong VAO.
    if ('vao' in snapshot) {
      bindVao(renderer, gl, snapshot.vao ?? null);
    }
    if ('arrayBuffer' in snapshot && typeof gl.ARRAY_BUFFER === 'number') {
      gl.bindBuffer?.(gl.ARRAY_BUFFER, snapshot.arrayBuffer ?? null);
    }
    if ('elementArrayBuffer' in snapshot && typeof gl.ELEMENT_ARRAY_BUFFER === 'number') {
      gl.bindBuffer?.(gl.ELEMENT_ARRAY_BUFFER, snapshot.elementArrayBuffer ?? null);
    }
    if ('program' in snapshot) {
      gl.useProgram?.(snapshot.program ?? null);
    }
  });

  runGuarded(errors, () => {
    if (snapshot.textureBindings) {
      restoreTextureBindingMap(gl, snapshot.textureBindings);
    }
    if (snapshot.lazyTextureBindings) {
      restoreTextureBindingMap(gl, snapshot.lazyTextureBindings);
    }
    if (snapshot.activeTexture !== undefined && typeof gl.activeTexture === 'function') {
      gl.activeTexture(snapshot.activeTexture);
    }
  });

  runGuarded(errors, () => {
    if (snapshot.colorMask) {
      gl.colorMask?.(
        snapshot.colorMask[0],
        snapshot.colorMask[1],
        snapshot.colorMask[2],
        snapshot.colorMask[3],
      );
    }

    if (snapshot.blendEnabled !== undefined && typeof gl.BLEND === 'number') {
      if (snapshot.blendEnabled) gl.enable?.(gl.BLEND);
      else gl.disable?.(gl.BLEND);
    }
    if (snapshot.blendFunc) {
      gl.blendFuncSeparate?.(
        snapshot.blendFunc[0],
        snapshot.blendFunc[1],
        snapshot.blendFunc[2],
        snapshot.blendFunc[3],
      );
    }
    if (snapshot.blendEquation) {
      gl.blendEquationSeparate?.(snapshot.blendEquation[0], snapshot.blendEquation[1]);
    }
    if (snapshot.blendColor) {
      gl.blendColor?.(
        snapshot.blendColor[0],
        snapshot.blendColor[1],
        snapshot.blendColor[2],
        snapshot.blendColor[3],
      );
    }
  });

  runGuarded(errors, () => {
    if (snapshot.depthTest !== undefined && typeof gl.DEPTH_TEST === 'number') {
      if (snapshot.depthTest) gl.enable?.(gl.DEPTH_TEST);
      else gl.disable?.(gl.DEPTH_TEST);
    }
    if (snapshot.depthMask !== undefined) {
      gl.depthMask?.(snapshot.depthMask);
    }
    if (snapshot.depthFunc !== undefined) {
      gl.depthFunc?.(snapshot.depthFunc);
    }
    if (snapshot.depthRange) {
      gl.depthRange?.(snapshot.depthRange[0], snapshot.depthRange[1]);
    }

    if (snapshot.stencilTest !== undefined && typeof gl.STENCIL_TEST === 'number') {
      if (snapshot.stencilTest) gl.enable?.(gl.STENCIL_TEST);
      else gl.disable?.(gl.STENCIL_TEST);
    }
    if (snapshot.stencilFront && typeof gl.FRONT === 'number') {
      restoreStencilSide(gl, gl.FRONT, snapshot.stencilFront);
    }
    if (snapshot.stencilBack && typeof gl.BACK === 'number') {
      restoreStencilSide(gl, gl.BACK, snapshot.stencilBack);
    }
  });

  runGuarded(errors, () => {
    if (snapshot.cullFaceEnabled !== undefined && typeof gl.CULL_FACE === 'number') {
      if (snapshot.cullFaceEnabled) gl.enable?.(gl.CULL_FACE);
      else gl.disable?.(gl.CULL_FACE);
    }
    if (snapshot.cullFaceMode !== undefined) {
      gl.cullFace?.(snapshot.cullFaceMode);
    }
    if (snapshot.frontFace !== undefined) {
      gl.frontFace?.(snapshot.frontFace);
    }

    if (snapshot.polygonOffsetEnabled !== undefined && typeof gl.POLYGON_OFFSET_FILL === 'number') {
      if (snapshot.polygonOffsetEnabled) gl.enable?.(gl.POLYGON_OFFSET_FILL);
      else gl.disable?.(gl.POLYGON_OFFSET_FILL);
    }
    if (snapshot.polygonOffset) {
      gl.polygonOffset?.(snapshot.polygonOffset[0], snapshot.polygonOffset[1]);
    }

    if (snapshot.clearColor) {
      gl.clearColor?.(
        snapshot.clearColor[0],
        snapshot.clearColor[1],
        snapshot.clearColor[2],
        snapshot.clearColor[3],
      );
    }
    if (snapshot.clearDepth !== undefined) {
      gl.clearDepth?.(snapshot.clearDepth);
    }
    if (snapshot.clearStencil !== undefined) {
      gl.clearStencil?.(snapshot.clearStencil);
    }
  });

  runGuarded(errors, () => {
    if (snapshot.flipY !== undefined && typeof gl.UNPACK_FLIP_Y_WEBGL === 'number') {
      gl.pixelStorei?.(gl.UNPACK_FLIP_Y_WEBGL, snapshot.flipY);
    }
    if (
      snapshot.premultiplyAlpha !== undefined &&
      typeof gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL === 'number'
    ) {
      gl.pixelStorei?.(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, snapshot.premultiplyAlpha);
    }
    if (snapshot.unpackAlignment !== undefined && typeof gl.UNPACK_ALIGNMENT === 'number') {
      gl.pixelStorei?.(gl.UNPACK_ALIGNMENT, snapshot.unpackAlignment);
    }
  });
}

function throwAggregatedErrors(errors: unknown[]): void {
  if (errors.length === 0) return;
  if (errors.length === 1) throw errors[0];
  if (typeof AggregateError === 'function') {
    throw new AggregateError(errors, `GLStateScope restore failed with ${errors.length} errors`);
  }
  const err: any = new Error(`GLStateScope restore failed with ${errors.length} errors`);
  err.errors = errors;
  throw err;
}

/**
 * Whether the renderer's GL context currently has an active `GLStateScope`.
 */
export function hasActiveGLStateScope(renderer: Renderer): boolean {
  const gl = (renderer as any)?.gl;
  return Boolean(gl && typeof gl === 'object' && activeScopes.has(gl));
}

/**
 * Isolates host WebGL state (e.g. Mapbox, MapLibre, Maptalks GroupGLLayer) around render passes.
 * Outermost scope captures real GL state once (using lazy texture tracking by default) and
 * restores the host state on exit. Nested scopes reuse the outer snapshot without querying
 * `gl.getParameter`, capture/restore local shadow state, and unbind VAOs when geometry changes.
 *
 * Note: On WebGL1 contexts without `OES_vertex_array_object`, buffer bindings are restored,
 * while per-attribute `vertexAttribPointer` / enable / divisor state is not restored.
 */
export default class GLStateScope {
  readonly #renderer: Renderer;
  readonly #options: {
    textureCapture: TextureCaptureMode;
    trackedTextureUnits?: number;
    resetHostHazards: boolean;
  };
  #entered = false;
  #isRoot = false;
  #localShadow?: ShadowSnapshot;

  constructor(renderer: Renderer, options: GLStateScopeOptions = {}) {
    this.#renderer = renderer;
    this.#options = {
      textureCapture: options.textureCapture ?? 'lazy',
      trackedTextureUnits: options.trackedTextureUnits,
      resetHostHazards: options.resetHostHazards ?? true,
    };
  }

  get isRoot(): boolean {
    return this.#isRoot;
  }

  static run<T>(renderer: Renderer, fn: () => T, options?: GLStateScopeOptions): T {
    const scope = new GLStateScope(renderer, options);
    scope.enter();
    try {
      return fn();
    } finally {
      scope.exit();
    }
  }

  enter(): this {
    if (this.#entered) return this;
    this.#entered = true;

    const gl = (this.#renderer as any)?.gl;
    if (!gl || typeof gl !== 'object') return this;

    const existing = activeScopes.get(gl);
    if (existing) {
      this.#isRoot = false;
      existing.depth += 1;
      this.#localShadow = captureShadowState(this.#renderer);
      return this;
    }

    this.#isRoot = true;
    const entry: ScopeEntry = { depth: 1 };

    try {
      if (!isContextLost(gl)) {
        const snapshot = captureSnapshot(
          this.#renderer,
          gl,
          this.#options.textureCapture,
          this.#options.trackedTextureUnits,
        );
        entry.snapshot = snapshot;

        if (this.#options.textureCapture === 'lazy') {
          const tracker = installTextureMutationTracker(gl, snapshot.activeTextureUnit);
          if (tracker) {
            entry.textureTracker = tracker;
          } else {
            const fallbackBindings = captureStrictTextureBindings(
              gl,
              snapshot.activeTexture,
              this.#options.trackedTextureUnits,
            );
            if (fallbackBindings) {
              snapshot.textureBindings = fallbackBindings;
            }
          }
        }

        applySnapshotToShadow(this.#renderer, snapshot);

        if (this.#options.resetHostHazards) {
          const shadow = (this.#renderer as any)?.state?.state as Record<string, any> | undefined;
          if (typeof gl.SCISSOR_TEST === 'number') {
            gl.disable?.(gl.SCISSOR_TEST);
            if (shadow) shadow[gl.SCISSOR_TEST] = false;
          }
          if (typeof gl.CULL_FACE === 'number') {
            gl.disable?.(gl.CULL_FACE);
            if (shadow) {
              shadow[gl.CULL_FACE] = false;
              shadow.cullFace = 0;
            }
          }
          if (typeof gl.STENCIL_TEST === 'number') {
            gl.disable?.(gl.STENCIL_TEST);
            if (shadow) shadow[gl.STENCIL_TEST] = false;
          }
          gl.colorMask?.(true, true, true, true);
          if (shadow) shadow.colorMask = [true, true, true, true];
          bindVao(this.#renderer, gl, null);
          if (shadow) shadow.activeGeometryId = -1;
        }
      } else {
        invalidateRendererState(this.#renderer);
      }

      activeScopes.set(gl, entry);
      return this;
    } catch (err) {
      try {
        entry.textureTracker?.uninstall();
      } catch {
        // best effort rollback
      }
      entry.textureTracker = undefined;
      this.#entered = false;
      this.#isRoot = false;
      throw err;
    }
  }

  exit(): void {
    if (!this.#entered) return;
    this.#entered = false;

    const gl = (this.#renderer as any)?.gl;
    if (!gl || typeof gl !== 'object') return;

    const entry = activeScopes.get(gl);
    if (!entry) return;

    const errors: unknown[] = [];

    if (!this.#isRoot) {
      runGuarded(errors, () => {
        restoreShadowState(this.#renderer, this.#localShadow);
      });
    }
    this.#localShadow = undefined;

    entry.depth = Math.max(0, entry.depth - 1);
    if (entry.depth > 0) {
      throwAggregatedErrors(errors);
      return;
    }

    activeScopes.delete(gl);

    const tracker = entry.textureTracker;
    if (tracker) {
      try {
        tracker.uninstall();
      } catch (err) {
        errors.push(err);
      } finally {
        if (entry.snapshot) {
          entry.snapshot.lazyTextureBindings = tracker.bindings;
        }
        entry.textureTracker = undefined;
      }
    }

    const errorsBeforeRestore = errors.length;
    const snapshot = entry.snapshot;
    if (snapshot) {
      restoreSnapshot(this.#renderer, gl, snapshot, errors);
      if (errors.length === errorsBeforeRestore && !isContextLost(gl)) {
        runGuarded(errors, () => {
          applySnapshotToShadow(this.#renderer, snapshot);
        });
      } else {
        invalidateRendererState(this.#renderer);
      }
    } else {
      invalidateRendererState(this.#renderer);
    }

    throwAggregatedErrors(errors);
  }

  restore(): void {
    this.exit();
  }
}

export { GLStateScope };
