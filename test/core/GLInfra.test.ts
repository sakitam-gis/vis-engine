import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import {
  Box,
  BufferAttribute,
  ExternalTexture,
  Geometry,
  GLStateScope,
  hasActiveGLStateScope,
  invalidateRendererState,
  Mesh,
  Program,
  ProgramCache,
  RenderBuffer,
  Renderer,
  RenderTarget,
  BlendType,
  Texture,
  Texture3D,
  upgradeFragmentShaderTo300,
  upgradeVertexShaderTo300,
  expandShaderIncludes,
} from '../../src';
import { FragmentShader, VertexShader } from '../../src/core/Shader';
import { parseShader } from '../../src/utils/shader';

function createMockGL(isWebGL2 = true) {
  let nextId = 1;
  const enabledCaps = new Set<number>();
  const boundTexturesByUnitTarget = new Map<string, any>();
  let activeTextureUnit = 0;
  let drawFbo: any = null;
  let readFbo: any = null;
  let currentRbo: any = null;
  let currentProgram: any = null;
  let currentVao: any = null;
  let arrayBuffer: any = null;
  let elementArrayBuffer: any = null;
  let viewportState = new Int32Array([0, 0, 256, 256]);
  let scissorBoxState = new Int32Array([0, 0, 256, 256]);
  let blendFuncState: [number, number, number, number] = [1, 0, 1, 0];
  let blendEqState: [number, number] = [0x8006, 0x8006];
  let blendColorState = new Float32Array([0, 0, 0, 0]);
  let clearColorState = new Float32Array([0, 0, 0, 0]);
  let clearDepthState = 1;
  let clearStencilState = 0;
  let depthMaskState = true;
  let depthFuncState = 0x0201;
  let depthRangeState = new Float32Array([0, 1]);
  let cullFaceMode = 0x0405;
  let frontFaceMode = 0x0901;
  let colorMaskState: [boolean, boolean, boolean, boolean] = [true, true, true, true];
  let polygonOffsetFactor = 0;
  let polygonOffsetUnits = 0;
  let flipYState = false;
  let premultiplyState = false;
  let unpackAlignmentState = 4;
  let contextLost = false;
  let maxTextureUnits = 16;

  const getTexBinding = (unit: number, target: number) =>
    boundTexturesByUnitTarget.get(`${unit}:${target}`) ?? null;
  const setTexBinding = (unit: number, target: number, tex: any) => {
    boundTexturesByUnitTarget.set(`${unit}:${target}`, tex);
  };

  const stencilFront = {
    func: 0x0207,
    ref: 0,
    mask: 0xff,
    writeMask: 0xff,
    fail: 0x1e00,
    zFail: 0x1e00,
    zPass: 0x1e00,
  };
  const stencilBack = {
    func: 0x0207,
    ref: 0,
    mask: 0xff,
    writeMask: 0xff,
    fail: 0x1e00,
    zFail: 0x1e00,
    zPass: 0x1e00,
  };

  let activeUniformDefs: Array<{ name: string; type: number; size: number }> = [
    { name: 'u_mat', type: 0x8b5c, size: 1 },
  ];
  let activeAttribDefs: Array<{ name: string; type: number; size: number }> = [
    { name: 'position', type: 0x8b51, size: 1 },
  ];

  const fboStatusChecks: Array<{ fbo: any; status: number }> = [];

  const gl: any = {
    _version: isWebGL2 ? 2 : 1,
    canvas: {
      width: 256,
      height: 256,
      clientWidth: 256,
      clientHeight: 256,
    },
    TEXTURE_2D: 0x0de1,
    TEXTURE_3D: 0x806f,
    TEXTURE_CUBE_MAP: 0x8513,
    TEXTURE_2D_ARRAY: 0x8c1a,
    TEXTURE0: 0x84c0,
    ACTIVE_TEXTURE: 0x84e0,
    MAX_COMBINED_TEXTURE_IMAGE_UNITS: 0x8b4d,
    TEXTURE_BINDING_2D: 0x8069,
    TEXTURE_BINDING_3D: 0x806a,
    TEXTURE_BINDING_CUBE_MAP: 0x8514,
    TEXTURE_BINDING_2D_ARRAY: 0x8c1d,
    TEXTURE_MIN_FILTER: 0x2801,
    TEXTURE_MAG_FILTER: 0x2800,
    TEXTURE_WRAP_S: 0x2802,
    TEXTURE_WRAP_T: 0x2803,
    TEXTURE_WRAP_R: 0x8072,
    NEAREST: 0x2600,
    LINEAR: 0x2601,
    NEAREST_MIPMAP_NEAREST: 0x2700,
    LINEAR_MIPMAP_NEAREST: 0x2701,
    NEAREST_MIPMAP_LINEAR: 0x2702,
    LINEAR_MIPMAP_LINEAR: 0x2703,
    CLAMP_TO_EDGE: 0x812f,
    RGBA: 0x1908,
    RED: 0x1903,
    R32F: 0x822e,
    UNSIGNED_BYTE: 0x1401,
    UNSIGNED_SHORT: 0x1403,
    UNSIGNED_INT: 0x1405,
    FLOAT: 0x1406,
    FLOAT_MAT2: 0x8b5a,
    FLOAT_MAT3: 0x8b5b,
    FLOAT_MAT4: 0x8b5c,
    ARRAY_BUFFER: 0x8892,
    ELEMENT_ARRAY_BUFFER: 0x8893,
    STATIC_DRAW: 0x88e4,
    ARRAY_BUFFER_BINDING: 0x8894,
    ELEMENT_ARRAY_BUFFER_BINDING: 0x8895,
    VERTEX_ARRAY_BINDING: 0x85b5,
    FRAMEBUFFER: 0x8d40,
    ...(isWebGL2 ? { DRAW_FRAMEBUFFER: 0x8ca9, READ_FRAMEBUFFER: 0x8ca8 } : {}),
    RENDERBUFFER: 0x8d41,
    RENDERBUFFER_BINDING: 0x8ca7,
    NONE: 0,
    FRAMEBUFFER_BINDING: 0x8ca6,
    ...(isWebGL2 ? { DRAW_FRAMEBUFFER_BINDING: 0x8ca6, READ_FRAMEBUFFER_BINDING: 0x8caa } : {}),
    COLOR_ATTACHMENT0: 0x8ce0,
    COLOR_ATTACHMENT1: 0x8ce1,
    COLOR_ATTACHMENT2: 0x8ce2,
    DEPTH_ATTACHMENT: 0x8d00,
    STENCIL_ATTACHMENT: 0x8d20,
    DEPTH_STENCIL_ATTACHMENT: 0x821a,
    DEPTH_COMPONENT: 0x1902,
    DEPTH_COMPONENT16: 0x81a5,
    STENCIL_INDEX8: 0x8d48,
    DEPTH_STENCIL: 0x84f9,
    DEPTH24_STENCIL8: 0x88f0,
    FRAMEBUFFER_COMPLETE: 0x8cd5,
    FRAMEBUFFER_INCOMPLETE_ATTACHMENT: 0x8cd6,
    FRAMEBUFFER_INCOMPLETE_MISSING_ATTACHMENT: 0x8cd7,
    FRAMEBUFFER_INCOMPLETE_DIMENSIONS: 0x8cd9,
    FRAMEBUFFER_UNSUPPORTED: 0x8cdd,
    COLOR_CLEAR_VALUE: 0x0c22,
    DEPTH_CLEAR_VALUE: 0x0b73,
    STENCIL_CLEAR_VALUE: 0x0b91,
    COLOR_BUFFER_BIT: 0x4000,
    DEPTH_BUFFER_BIT: 0x0100,
    STENCIL_BUFFER_BIT: 0x0400,
    VERTEX_SHADER: 0x8b31,
    FRAGMENT_SHADER: 0x8b30,
    COMPILE_STATUS: 0x8b81,
    LINK_STATUS: 0x8b82,
    ACTIVE_UNIFORMS: 0x8b86,
    ACTIVE_ATTRIBUTES: 0x8b89,
    CURRENT_PROGRAM: 0x8b8d,
    TRIANGLES: 0x0004,
    LINES: 0x0001,
    FRONT: 0x0404,
    BACK: 0x0405,
    FRONT_AND_BACK: 0x0408,
    CW: 0x0900,
    CCW: 0x0901,
    BLEND: 0x0be2,
    BLEND_SRC_RGB: 0x80c9,
    BLEND_DST_RGB: 0x80c8,
    BLEND_SRC_ALPHA: 0x80cb,
    BLEND_DST_ALPHA: 0x80ca,
    BLEND_EQUATION_RGB: 0x8009,
    BLEND_EQUATION_ALPHA: 0x883d,
    BLEND_COLOR: 0x8005,
    FUNC_ADD: 0x8006,
    ONE: 1,
    ZERO: 0,
    SRC_ALPHA: 0x0302,
    ONE_MINUS_SRC_ALPHA: 0x0303,
    DEPTH_TEST: 0x0b71,
    DEPTH_WRITEMASK: 0x0b72,
    DEPTH_FUNC: 0x0b74,
    DEPTH_RANGE: 0x0b70,
    LESS: 0x0201,
    LEQUAL: 0x0203,
    ALWAYS: 0x0207,
    EQUAL: 0x0202,
    GEQUAL: 0x0206,
    STENCIL_TEST: 0x0b90,
    STENCIL_FUNC: 0x0b92,
    STENCIL_VALUE_MASK: 0x0b93,
    STENCIL_FAIL: 0x0b94,
    STENCIL_PASS_DEPTH_FAIL: 0x0b95,
    STENCIL_PASS_DEPTH_PASS: 0x0b96,
    STENCIL_REF: 0x0b97,
    STENCIL_WRITEMASK: 0x0b98,
    STENCIL_BACK_FUNC: 0x8800,
    STENCIL_BACK_FAIL: 0x8801,
    STENCIL_BACK_PASS_DEPTH_FAIL: 0x8802,
    STENCIL_BACK_PASS_DEPTH_PASS: 0x8803,
    STENCIL_BACK_REF: 0x8ca3,
    STENCIL_BACK_VALUE_MASK: 0x8ca4,
    STENCIL_BACK_WRITEMASK: 0x8ca5,
    KEEP: 0x1e00,
    REPLACE: 0x1e01,
    CULL_FACE: 0x0b44,
    CULL_FACE_MODE: 0x0b45,
    FRONT_FACE: 0x0b46,
    COLOR_WRITEMASK: 0x0c23,
    SCISSOR_TEST: 0x0c11,
    SCISSOR_BOX: 0x0c10,
    POLYGON_OFFSET_FILL: 0x8037,
    POLYGON_OFFSET_FACTOR: 0x8038,
    POLYGON_OFFSET_UNITS: 0x2a00,
    VIEWPORT: 0x0ba2,
    UNPACK_ALIGNMENT: 0x0cf5,
    UNPACK_FLIP_Y_WEBGL: 0x9240,
    UNPACK_PREMULTIPLY_ALPHA_WEBGL: 0x9241,
    getContextAttributes: () => ({
      alpha: true,
      depth: true,
      stencil: true,
      antialias: false,
      premultipliedAlpha: false,
      preserveDrawingBuffer: false,
    }),
    isContextLost: () => contextLost,
    getExtension: vi.fn(() => null),
    isEnabled: vi.fn((cap: number) => enabledCaps.has(cap)),
    enable: vi.fn((cap: number) => enabledCaps.add(cap)),
    disable: vi.fn((cap: number) => enabledCaps.delete(cap)),
    viewport: vi.fn((x: number, y: number, w: number, h: number) => {
      viewportState = new Int32Array([x, y, w, h]);
    }),
    scissor: vi.fn((x: number, y: number, w: number, h: number) => {
      scissorBoxState = new Int32Array([x, y, w, h]);
    }),
    blendFunc: vi.fn((s: number, d: number) => {
      blendFuncState = [s, d, s, d];
    }),
    blendFuncSeparate: vi.fn((sr: number, dr: number, sa: number, da: number) => {
      blendFuncState = [sr, dr, sa, da];
    }),
    blendEquation: vi.fn((m: number) => {
      blendEqState = [m, m];
    }),
    blendEquationSeparate: vi.fn((mr: number, ma: number) => {
      blendEqState = [mr, ma];
    }),
    blendColor: vi.fn((r: number, g: number, b: number, a: number) => {
      blendColorState = new Float32Array([r, g, b, a]);
    }),
    depthMask: vi.fn((m: boolean) => {
      depthMaskState = m;
    }),
    depthFunc: vi.fn((f: number) => {
      depthFuncState = f;
    }),
    depthRange: vi.fn((n: number, f: number) => {
      depthRangeState = new Float32Array([n, f]);
    }),
    cullFace: vi.fn((m: number) => {
      cullFaceMode = m;
    }),
    frontFace: vi.fn((m: number) => {
      frontFaceMode = m;
    }),
    colorMask: vi.fn((r: boolean, g: boolean, b: boolean, a: boolean) => {
      colorMaskState = [r, g, b, a];
    }),
    polygonOffset: vi.fn((f: number, u: number) => {
      polygonOffsetFactor = f;
      polygonOffsetUnits = u;
    }),
    stencilFunc: vi.fn((func: number, ref: number, mask: number) => {
      stencilFront.func = func;
      stencilFront.ref = ref;
      stencilFront.mask = mask;
      stencilBack.func = func;
      stencilBack.ref = ref;
      stencilBack.mask = mask;
    }),
    stencilFuncSeparate: vi.fn((face: number, func: number, ref: number, mask: number) => {
      if (face === 0x0404 || face === 0x0408) {
        stencilFront.func = func;
        stencilFront.ref = ref;
        stencilFront.mask = mask;
      }
      if (face === 0x0405 || face === 0x0408) {
        stencilBack.func = func;
        stencilBack.ref = ref;
        stencilBack.mask = mask;
      }
    }),
    stencilOp: vi.fn((fail: number, zFail: number, zPass: number) => {
      stencilFront.fail = fail;
      stencilFront.zFail = zFail;
      stencilFront.zPass = zPass;
      stencilBack.fail = fail;
      stencilBack.zFail = zFail;
      stencilBack.zPass = zPass;
    }),
    stencilOpSeparate: vi.fn((face: number, fail: number, zFail: number, zPass: number) => {
      if (face === 0x0404 || face === 0x0408) {
        stencilFront.fail = fail;
        stencilFront.zFail = zFail;
        stencilFront.zPass = zPass;
      }
      if (face === 0x0405 || face === 0x0408) {
        stencilBack.fail = fail;
        stencilBack.zFail = zFail;
        stencilBack.zPass = zPass;
      }
    }),
    stencilMask: vi.fn((mask: number) => {
      stencilFront.writeMask = mask;
      stencilBack.writeMask = mask;
    }),
    stencilMaskSeparate: vi.fn((face: number, mask: number) => {
      if (face === 0x0404 || face === 0x0408) stencilFront.writeMask = mask;
      if (face === 0x0405 || face === 0x0408) stencilBack.writeMask = mask;
    }),
    pixelStorei: vi.fn((pname: number, param: any) => {
      if (pname === 0x9240) flipYState = Boolean(param);
      else if (pname === 0x9241) premultiplyState = Boolean(param);
      else if (pname === 0x0cf5) unpackAlignmentState = Number(param);
    }),
    createFramebuffer: vi.fn(() => ({ id: `fbo-${nextId++}` })),
    deleteFramebuffer: vi.fn(),
    bindFramebuffer: vi.fn((t: number, fb: any) => {
      if (t === 0x8ca9) {
        drawFbo = fb;
      } else if (t === 0x8ca8) {
        readFbo = fb;
      } else {
        drawFbo = fb;
        readFbo = fb;
      }
    }),
    drawBuffers: vi.fn(),
    createRenderbuffer: vi.fn(() => ({ id: `rbo-${nextId++}` })),
    deleteRenderbuffer: vi.fn(),
    bindRenderbuffer: vi.fn((_t: number, rbo: any) => {
      currentRbo = rbo;
    }),
    renderbufferStorage: vi.fn(),
    framebufferRenderbuffer: vi.fn(),
    framebufferTexture2D: vi.fn(),
    checkFramebufferStatus: vi.fn(() => {
      const status = drawFbo ? 0x8cd5 : 0x8cd7;
      fboStatusChecks.push({ fbo: drawFbo, status });
      return status;
    }),
    createTexture: vi.fn(() => ({ id: `tex-${nextId++}` })),
    deleteTexture: vi.fn(),
    activeTexture: vi.fn((u: number) => {
      activeTextureUnit = u - 0x84c0;
    }),
    bindTexture: vi.fn((t: number, tex: any) => {
      setTexBinding(activeTextureUnit, t, tex);
    }),
    generateMipmap: vi.fn(),
    texParameteri: vi.fn(),
    texParameterf: vi.fn(),
    texImage2D: vi.fn(),
    texImage3D: vi.fn(),
    createBuffer: vi.fn(() => ({ id: `buf-${nextId++}` })),
    deleteBuffer: vi.fn(),
    bindBuffer: vi.fn((t: number, buf: any) => {
      if (t === 0x8892) arrayBuffer = buf;
      else if (t === 0x8893) elementArrayBuffer = buf;
    }),
    bufferData: vi.fn(),
    createVertexArray: vi.fn(() => ({ id: `vao-${nextId++}` })),
    bindVertexArray: vi.fn((vao: any) => {
      currentVao = vao;
    }),
    deleteVertexArray: vi.fn(),
    createShader: vi.fn((type: number) => ({ id: `shader-${nextId++}`, type })),
    shaderSource: vi.fn((s: any, src: string) => {
      s.src = src;
    }),
    compileShader: vi.fn(),
    getShaderParameter: vi.fn(() => true),
    getShaderInfoLog: vi.fn(() => ''),
    deleteShader: vi.fn(),
    createProgram: vi.fn(() => ({ id: `prog-${nextId++}` })),
    attachShader: vi.fn(),
    detachShader: vi.fn(),
    linkProgram: vi.fn(),
    validateProgram: vi.fn(),
    getProgramParameter: vi.fn((_p: any, pname: number) => {
      if (pname === 0x8b82) return true;
      if (pname === 0x8b86) return activeUniformDefs.length;
      if (pname === 0x8b89) return activeAttribDefs.length;
      return true;
    }),
    getProgramInfoLog: vi.fn(() => ''),
    getActiveUniform: vi.fn((_p: any, idx: number) => activeUniformDefs[idx] || null),
    getActiveAttrib: vi.fn((_p: any, idx: number) => activeAttribDefs[idx] || null),
    getUniformLocation: vi.fn((_p: any, name: string) => ({ uniformName: name })),
    getAttribLocation: vi.fn((_p: any, name: string) => (name === 'position' ? 0 : 1)),
    uniformMatrix4fv: vi.fn(),
    uniform1f: vi.fn(),
    uniform1i: vi.fn(),
    useProgram: vi.fn((p: any) => {
      currentProgram = p;
    }),
    deleteProgram: vi.fn(),
    clearColor: vi.fn((r: number, g: number, b: number, a: number) => {
      clearColorState = new Float32Array([r, g, b, a]);
    }),
    clearDepth: vi.fn((d: number) => {
      clearDepthState = d;
    }),
    clearStencil: vi.fn((s: number) => {
      clearStencilState = s;
    }),
    clear: vi.fn(),
    enableVertexAttribArray: vi.fn(),
    vertexAttribPointer: vi.fn(),
    vertexAttribDivisor: vi.fn(),
    drawArrays: vi.fn(),
    drawElements: vi.fn(),
    getParameter: vi.fn((pname: number) => {
      switch (pname) {
        case 0x8ca6:
          return drawFbo;
        case 0x8caa:
          return readFbo;
        case 0x8ca7:
          return currentRbo;
        case 0x0ba2:
          return viewportState;
        case 0x0c10:
          return scissorBoxState;
        case 0x8b8d:
          return currentProgram;
        case 0x85b5:
          return currentVao;
        case 0x8894:
          return arrayBuffer;
        case 0x8895:
          return elementArrayBuffer;
        case 0x84e0:
          return 0x84c0 + activeTextureUnit;
        case 0x8069:
          return getTexBinding(activeTextureUnit, 0x0de1);
        case 0x806a:
          return getTexBinding(activeTextureUnit, 0x806f);
        case 0x8514:
          return getTexBinding(activeTextureUnit, 0x8513);
        case 0x8c1d:
          return getTexBinding(activeTextureUnit, 0x8c1a);
        case 0x8b4d:
          return maxTextureUnits;
        case 0x0c22:
          return clearColorState;
        case 0x0b73:
          return clearDepthState;
        case 0x0b91:
          return clearStencilState;
        case 0x80c9:
          return blendFuncState[0];
        case 0x80c8:
          return blendFuncState[1];
        case 0x80cb:
          return blendFuncState[2];
        case 0x80ca:
          return blendFuncState[3];
        case 0x8009:
          return blendEqState[0];
        case 0x883d:
          return blendEqState[1];
        case 0x8005:
          return blendColorState;
        case 0x0b72:
          return depthMaskState;
        case 0x0b74:
          return depthFuncState;
        case 0x0b70:
          return depthRangeState;
        case 0x0b45:
          return cullFaceMode;
        case 0x0901:
        case 0x0b46:
          return frontFaceMode;
        case 0x0c23:
          return colorMaskState;
        case 0x8038:
          return polygonOffsetFactor;
        case 0x2a00:
          return polygonOffsetUnits;
        case 0x9240:
          return flipYState;
        case 0x9241:
          return premultiplyState;
        case 0x0cf5:
          return unpackAlignmentState;
        case 0x0b92:
          return stencilFront.func;
        case 0x0b97:
          return stencilFront.ref;
        case 0x0b93:
          return stencilFront.mask;
        case 0x0b98:
          return stencilFront.writeMask;
        case 0x0b94:
          return stencilFront.fail;
        case 0x0b95:
          return stencilFront.zFail;
        case 0x0b96:
          return stencilFront.zPass;
        case 0x8800:
          return stencilBack.func;
        case 0x8ca3:
          return stencilBack.ref;
        case 0x8ca4:
          return stencilBack.mask;
        case 0x8ca5:
          return stencilBack.writeMask;
        case 0x8801:
          return stencilBack.fail;
        case 0x8802:
          return stencilBack.zFail;
        case 0x8803:
          return stencilBack.zPass;
        default:
          return 0;
      }
    }),
  };

  return {
    gl,
    fboStatusChecks,
    getTexBinding,
    setContextLost: (lost: boolean) => {
      contextLost = lost;
    },
    setMaxTextureUnits: (n: number) => {
      maxTextureUnits = n;
    },
    setUniformDefs: (defs: Array<{ name: string; type: number; size: number }>) => {
      activeUniformDefs = defs;
    },
    setAttribDefs: (defs: Array<{ name: string; type: number; size: number }>) => {
      activeAttribDefs = defs;
    },
  };
}

const origWebGLRenderingContext = (globalThis as any).WebGLRenderingContext;

beforeAll(() => {
  if (!(globalThis as any).WebGLRenderingContext) {
    class MockWebGLRenderingContext {
      static FLOAT = 5126;
      static FLOAT_VEC2 = 35664;
      static FLOAT_VEC3 = 35665;
      static FLOAT_VEC4 = 35666;
      static BOOL = 35670;
      static INT = 5124;
      static SAMPLER_2D = 35678;
      static SAMPLER_CUBE = 35680;
      static BOOL_VEC2 = 35671;
      static INT_VEC2 = 35667;
      static BOOL_VEC3 = 35672;
      static INT_VEC3 = 35668;
      static BOOL_VEC4 = 35673;
      static INT_VEC4 = 35669;
      static FLOAT_MAT2 = 35674;
      static FLOAT_MAT3 = 35675;
      static FLOAT_MAT4 = 35676;
    }
    (globalThis as any).WebGLRenderingContext = MockWebGLRenderingContext;
  }
});

afterAll(() => {
  if (origWebGLRenderingContext === undefined) {
    delete (globalThis as any).WebGLRenderingContext;
  } else {
    (globalThis as any).WebGLRenderingContext = origWebGLRenderingContext;
  }
});

describe('vis-engine core GL fixes & infrastructure', () => {
  test('State fixes: setStencilOp, setViewport(x,y), setCullFace(0), setDepthRange, invalidate()', () => {
    const { gl } = createMockGL();
    const renderer = new Renderer(gl, { autoClear: false });

    // setViewport must react to origin (x, y) changes even when width/height match
    renderer.state.setViewport(256, 256, 10, 20);
    expect(gl.viewport).toHaveBeenLastCalledWith(10, 20, 256, 256);

    // setCullFace(0) disables CULL_FACE without invalid gl.cullFace(0)
    renderer.state.setCullFace(gl.BACK);
    expect(gl.cullFace).toHaveBeenCalledWith(gl.BACK);
    gl.cullFace.mockClear();
    renderer.state.setCullFace(0);
    expect(gl.disable).toHaveBeenCalledWith(gl.CULL_FACE);
    expect(gl.cullFace).not.toHaveBeenCalled();

    // setDepthRange tracks changes
    renderer.state.setDepthRange(0.1, 0.9);
    expect(gl.depthRange).toHaveBeenCalledWith(0.1, 0.9);

    // setStencilOp must invoke gl.stencilOp and gl.stencilOpSeparate (was previously broken by early return)
    renderer.state.setStencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
    expect(gl.stencilOp).toHaveBeenCalledWith(gl.KEEP, gl.KEEP, gl.REPLACE);
    renderer.state.setStencilOp(gl.REPLACE, gl.KEEP, gl.KEEP, gl.FRONT);
    expect(gl.stencilOpSeparate).toHaveBeenCalledWith(gl.FRONT, gl.REPLACE, gl.KEEP, gl.KEEP);

    // invalidate() resets shadow cache without binding null framebuffer
    const hostFbo = { id: 'host-fbo' } as unknown as WebGLFramebuffer;
    gl.bindFramebuffer(gl.FRAMEBUFFER, hostFbo);
    gl.bindFramebuffer.mockClear();
    renderer.invalidateState();
    expect(gl.bindFramebuffer).not.toHaveBeenCalled();
    expect(gl.getParameter(gl.FRAMEBUFFER_BINDING)).toBe(hostFbo);
    expect(renderer.state.currentProgramId).toBe(-1);
    expect(renderer.state.viewport).toEqual({ x: -1, y: -1, width: -1, height: -1 });
  });

  test('RenderTarget checks framebuffer completeness before unbinding and restores host FBO + uses DEPTH24_STENCIL8 on WebGL2', () => {
    const { gl, fboStatusChecks } = createMockGL(true);
    const renderer = new Renderer(gl, { autoClear: false });
    const hostFbo = { id: 'host-fbo' } as unknown as WebGLFramebuffer;
    gl.bindFramebuffer(gl.FRAMEBUFFER, hostFbo);

    const rt = new RenderTarget(renderer, {
      width: 64,
      height: 64,
      depth: true,
      stencil: true,
    });

    expect(fboStatusChecks).toHaveLength(1);
    expect(fboStatusChecks[0].fbo).toBe(rt.handle);
    expect(gl.renderbufferStorage).toHaveBeenCalledWith(gl.RENDERBUFFER, gl.DEPTH24_STENCIL8, 64, 64);
    // Creation must restore previously bound host FBO
    expect(gl.getParameter(gl.FRAMEBUFFER_BINDING)).toBe(hostFbo);
    rt.destroy();
  });

  test('Program converts Float64Array matrix uniforms to Float32Array and parseShader handles #version 300 es', () => {
    const { gl } = createMockGL(true);
    const renderer = new Renderer(gl, { autoClear: false });

    const mat64 = new Float64Array([1, 0, 0, 0, 0, 2, 0, 0, 0, 0, 3, 0, 0, 0, 0, 1]);
    const prog = new Program(renderer, {
      vertexShader: 'attribute vec3 position; uniform mat4 u_mat; void main() { gl_Position = u_mat * vec4(position, 1.0); }',
      fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }',
      uniforms: {
        u_mat: { value: mat64 },
      },
    });
    prog.use();

    expect(gl.uniformMatrix4fv).toHaveBeenCalledTimes(1);
    const passedMat = gl.uniformMatrix4fv.mock.calls[0][2];
    expect(passedMat).toBeInstanceOf(Float32Array);
    expect(Array.from(passedMat)).toEqual([1, 0, 0, 0, 0, 2, 0, 0, 0, 0, 3, 0, 0, 0, 0, 1]);

    const parsed300 = parseShader('#version 300 es\nvoid main() {}', ['#define FOO 1']);
    expect(parsed300.startsWith('#version 300 es\n#define FOO 1\n')).toBe(true);
    const parsedNoPlaceholder = parseShader('void main() {}', ['#define BAR 1']);
    expect(parsedNoPlaceholder).toBe('#define BAR 1\nvoid main() {}');

    prog.destroy();
  });

  test('Mesh skips redundant wireframe allocation and supports non-destructive geometry/program swaps', () => {
    const { gl } = createMockGL(true);
    const renderer = new Renderer(gl, { autoClear: false });

    const geom1 = new Geometry(renderer, {
      position: { size: 2, data: new Float32Array([0, 0, 1, 0, 0, 1]) },
    });
    const geom2 = new Geometry(renderer, {
      position: { size: 2, data: new Float32Array([0, 0, 2, 0, 0, 2]) },
    });
    const prog1 = new Program(renderer, {
      vertexShader: 'attribute vec2 position; void main() { gl_Position = vec4(position, 0.0, 1.0); }',
      fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }',
    });
    const prog2 = new Program(renderer, {
      vertexShader: 'attribute vec2 position; void main() { gl_Position = vec4(position, 0.0, 1.0); }',
      fragmentShader: 'void main() { gl_FragColor = vec4(0.5); }',
    });

    const mesh = new Mesh(renderer, { geometry: geom1, program: prog1, wireframe: false });
    const createBufBefore = gl.createBuffer.mock.calls.length;
    mesh.updateGeometry(geom2, false);
    // No new wireframe buffers allocated when wireframe is false
    expect(gl.createBuffer.mock.calls.length).toBe(createBufBefore);
    expect(mesh.geometry).toBe(geom2);

    mesh.updateProgram(prog2, false);
    expect(mesh.program).toBe(prog2);
    expect(gl.deleteProgram).not.toHaveBeenCalled();

    geom1.destroy();
    geom2.destroy();
    prog1.destroy();
    prog2.destroy();
  });

  test('GLStateScope, ExternalTexture, ProgramCache, and GLSL 300 es upgraders work end-to-end', () => {
    const { gl } = createMockGL(true);
    const renderer = new Renderer(gl, { autoClear: false });

    const hostFbo = { id: 'host-fbo' } as unknown as WebGLFramebuffer;
    gl.bindFramebuffer(gl.FRAMEBUFFER, hostFbo);
    gl.viewport(4, 8, 200, 100);

    GLStateScope.run(renderer, () => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, 64, 64);
    });
    expect(gl.getParameter(gl.FRAMEBUFFER_BINDING)).toBe(hostFbo);
    expect(Array.from(gl.getParameter(gl.VIEWPORT))).toEqual([4, 8, 200, 100]);

    invalidateRendererState(renderer);
    expect(renderer.state.currentProgramId).toBe(-1);

    // ExternalTexture
    const extHandle = { id: 'ext-tex' } as unknown as WebGLTexture;
    gl.createTexture.mockClear();
    gl.texImage2D.mockClear();
    const ext = new ExternalTexture(renderer, extHandle, 128, 128);
    expect(ext).toBeInstanceOf(Texture);
    expect(gl.createTexture).not.toHaveBeenCalled();
    ext.update(1);
    expect(gl.texImage2D).not.toHaveBeenCalled();
    expect(gl.getParameter(gl.TEXTURE_BINDING_2D)).toBe(extHandle);
    ext.destroy();
    expect(gl.deleteTexture).not.toHaveBeenCalled();

    // ProgramCache + GLSL 300 es
    const cache = new ProgramCache(renderer);
    const dummyProg = { destroy: vi.fn() } as unknown as Program;
    expect(cache.getOrCreate('v1', () => dummyProg)).toBe(dummyProg);
    expect(cache.getOrCreate('v1', () => dummyProg)).toBe(dummyProg);
    cache.destroy();
    expect(dummyProg.destroy).toHaveBeenCalledTimes(1);

    const includes = { helper: 'vec4 s(sampler2D t, vec2 p) { return texture2D(t, p); }' };
    const expanded = expandShaderIncludes('#include <helper>', includes);
    expect(expanded).toContain('texture2D(t, p)');
    const vs300 = upgradeVertexShaderTo300(
      'attribute vec2 position;\nvarying vec2 vUv;\nvoid main(){ vUv = position; }',
      'vec4 projectTile(vec2 p){ return vec4(p, 0.0, 1.0); }',
      ['MAPLIBRE_SHADER 1'],
      includes,
    );
    expect(vs300.startsWith('#version 300 es\n')).toBe(true);
    expect(vs300).toContain('in vec2 position;');
    expect(vs300).toContain('out vec2 vUv;');
    const fs300 = upgradeFragmentShaderTo300(
      'precision highp float;\nvarying vec2 vUv;\nuniform sampler2D u_t;\n#include <helper>\nvoid main(){ gl_FragColor = s(u_t, vUv); }',
      ['MAPLIBRE_SHADER 1'],
      includes,
    );
    expect(fs300).toContain('out vec4 fragColor;');
    expect(fs300).toContain('texture(t, p)');
    expect(fs300).toContain('fragColor = s(u_t, vUv);');
  });

  test('Texture.unbind and bind route through State.setActiveTexture, default generateMipmaps=false, and track byteLength', () => {
    const { gl, getTexBinding } = createMockGL(true);
    const renderer = new Renderer(gl, { autoClear: false });

    const texA = new Texture(renderer, { width: 16, height: 16, image: new Uint8Array(16 * 16 * 4) });
    expect(gl.generateMipmap).not.toHaveBeenCalled();
    expect(texA.options.generateMipmaps).toBe(false);
    expect(texA.byteLength).toBe(16 * 16 * 4);

    const texB = new Texture(renderer, {
      width: 8,
      height: 8,
      format: gl.RED,
      internalFormat: gl.R32F,
      type: gl.FLOAT,
      image: new Float32Array(8 * 8),
    });
    expect(texB.byteLength).toBe(8 * 8 * 4);

    const texC = new Texture(renderer, { width: 4, height: 4 });

    texA.update(0);
    texB.update(2);
    expect(renderer.state.activeTextureUnit).toBe(2);
    expect(getTexBinding(0, gl.TEXTURE_2D)).toBe(texA.handle);
    expect(getTexBinding(2, gl.TEXTURE_2D)).toBe(texB.handle);

    // Unbinding texA switches activeTextureUnit via State (0), never desyncing shadow state
    texA.unbind();
    expect(renderer.state.activeTextureUnit).toBe(0);
    expect(getTexBinding(0, gl.TEXTURE_2D)).toBeNull();
    expect(getTexBinding(2, gl.TEXTURE_2D)).toBe(texB.handle);

    // Subsequent update on unit 2 must properly activate unit 2 and bind there (not unit 0!)
    texC.update(2);
    expect(renderer.state.activeTextureUnit).toBe(2);
    expect(getTexBinding(2, gl.TEXTURE_2D)).toBe(texC.handle);
    expect(getTexBinding(0, gl.TEXTURE_2D)).toBeNull();

    // Explicit direct bind(unit) switches active unit as well
    texA.bind(3);
    expect(renderer.state.activeTextureUnit).toBe(3);
    expect(getTexBinding(3, gl.TEXTURE_2D)).toBe(texA.handle);

    // Explicit generateMipmaps: true uses LINEAR_MIPMAP_LINEAR by default & includes mipmap overhead in byteLength
    const mipTex = new Texture(renderer, {
      width: 16,
      height: 16,
      image: new Uint8Array(16 * 16 * 4),
      generateMipmaps: true,
    });
    expect(gl.generateMipmap).toHaveBeenCalledTimes(1);
    expect(mipTex.options.minFilter).toBe(gl.LINEAR_MIPMAP_LINEAR);
    expect(mipTex.byteLength).toBe(Math.ceil((16 * 16 * 4 * 4) / 3));

    texA.destroy();
    expect(texA.byteLength).toBe(0);
    texB.destroy();
    texC.destroy();
    mipTex.destroy();
  });

  test('GLStateScope supports lazy texture tracking (multi-target, high units), strict fallback, DRAW/READ FBO, clear values, nested shadow restore, and error aggregation', () => {
    const { gl, getTexBinding, setMaxTextureUnits, setContextLost } = createMockGL(true);
    setMaxTextureUnits(32);
    const renderer = new Renderer(gl, { autoClear: false });

    const hostDraw = { id: 'host-draw' } as unknown as WebGLFramebuffer;
    const hostRead = { id: 'host-read' } as unknown as WebGLFramebuffer;
    const hostTex1 = { id: 'host-tex-1' } as unknown as WebGLTexture;
    const hostTex17 = { id: 'host-tex-17-3d' } as unknown as WebGLTexture;
    const hostVao = { id: 'host-vao' } as unknown as WebGLVertexArrayObject;

    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, hostDraw);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, hostRead);
    gl.clearColor(0.1, 0.2, 0.3, 0.4);
    gl.clearDepth(0.5);
    gl.clearStencil(7);
    gl.activeTexture(gl.TEXTURE0 + 1);
    gl.bindTexture(gl.TEXTURE_2D, hostTex1);
    gl.activeTexture(gl.TEXTURE0 + 17);
    gl.bindTexture(gl.TEXTURE_3D, hostTex17);
    gl.activeTexture(gl.TEXTURE0 + 1);
    gl.bindVertexArray(hostVao);

    gl.getParameter.mockClear();
    const origBindTex = gl.bindTexture;
    const origActiveTex = gl.activeTexture;

    const outer = new GLStateScope(renderer).enter();
    expect(outer.isRoot).toBe(true);
    expect(hasActiveGLStateScope(renderer)).toBe(true);
    const callsAfterOuter = gl.getParameter.mock.calls.length;
    // Lazy capture must NOT query MAX_COMBINED_TEXTURE_IMAGE_UNITS or TEXTURE_BINDING_* on enter
    expect(
      gl.getParameter.mock.calls.some(([p]: [number]) =>
        [gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS, gl.TEXTURE_BINDING_2D, gl.TEXTURE_BINDING_3D].includes(p),
      ),
    ).toBe(false);
    expect(gl.bindTexture).not.toBe(origBindTex);

    // Mutate unit 2 (2D) and unit 17 (3D) - each queried exactly once
    gl.activeTexture(gl.TEXTURE0 + 2);
    gl.bindTexture(gl.TEXTURE_2D, { id: 'child-2d' });
    gl.activeTexture(gl.TEXTURE0 + 17);
    gl.bindTexture(gl.TEXTURE_3D, { id: 'child-3d-a' });
    gl.bindTexture(gl.TEXTURE_3D, { id: 'child-3d-b' });
    expect(gl.getParameter.mock.calls.filter(([p]: [number]) => p === gl.TEXTURE_BINDING_2D)).toHaveLength(1);
    expect(gl.getParameter.mock.calls.filter(([p]: [number]) => p === gl.TEXTURE_BINDING_3D)).toHaveLength(1);

    // Nested scope: zero getParameter calls, local shadow restore + VAO unbind on geometry change
    renderer.state.setViewport(100, 80, 2, 3);
    renderer.state.setActiveGeometry('outer_geo');
    const callsBeforeInner = gl.getParameter.mock.calls.length;
    const inner = new GLStateScope(renderer).enter();
    expect(inner.isRoot).toBe(false);
    expect(gl.getParameter.mock.calls.length).toBe(callsBeforeInner);

    renderer.state.setViewport(32, 32, 0, 0);
    gl.bindVertexArray({ id: 'inner-vao' });
    renderer.state.setActiveGeometry('inner_geo');
    gl.clearColor(1, 0, 0, 1);
    gl.clearDepth(0.9);
    gl.clearStencil(0);

    inner.exit();
    expect(hasActiveGLStateScope(renderer)).toBe(true);
    expect(Array.from(gl.getParameter(gl.VIEWPORT))).toEqual([2, 3, 100, 80]);
    expect(gl.getParameter(gl.VERTEX_ARRAY_BINDING)).toBeNull();
    expect(renderer.state.activeGeometryId).toBe(-1);

    outer.exit();
    expect(hasActiveGLStateScope(renderer)).toBe(false);
    expect(gl.bindTexture).toBe(origBindTex);
    expect(gl.activeTexture).toBe(origActiveTex);
    expect(gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)).toBe(hostDraw);
    expect(gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)).toBe(hostRead);
    expect(Array.from(gl.getParameter(gl.COLOR_CLEAR_VALUE)).map((v: number) => Number(v.toFixed(1)))).toEqual([
      0.1, 0.2, 0.3, 0.4,
    ]);
    expect(gl.getParameter(gl.DEPTH_CLEAR_VALUE)).toBe(0.5);
    expect(gl.getParameter(gl.STENCIL_CLEAR_VALUE)).toBe(7);
    expect(gl.getParameter(gl.ACTIVE_TEXTURE)).toBe(gl.TEXTURE0 + 1);
    expect(getTexBinding(1, gl.TEXTURE_2D)).toBe(hostTex1);
    expect(getTexBinding(2, gl.TEXTURE_2D)).toBeNull();
    expect(getTexBinding(17, gl.TEXTURE_3D)).toBe(hostTex17);
    expect(gl.getParameter(gl.VERTEX_ARRAY_BINDING)).toBe(hostVao);
    expect(callsAfterOuter).toBeGreaterThan(0);

    // Strict mode enumerates all MAX_COMBINED_TEXTURE_IMAGE_UNITS without truncation
    setMaxTextureUnits(40);
    gl.getParameter.mockClear();
    GLStateScope.run(renderer, () => {}, { textureCapture: 'strict' });
    expect(gl.getParameter).toHaveBeenCalledWith(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS);
    expect(gl.getParameter.mock.calls.filter(([p]: [number]) => p === gl.TEXTURE_BINDING_2D)).toHaveLength(40);
    expect(gl.getParameter.mock.calls.filter(([p]: [number]) => p === gl.TEXTURE_BINDING_3D)).toHaveLength(40);

    // Non-writable bindTexture falls back to strict capture cleanly
    setMaxTextureUnits(8);
    const desc = Object.getOwnPropertyDescriptor(gl, 'bindTexture')!;
    Object.defineProperty(gl, 'bindTexture', { ...desc, writable: false });
    gl.getParameter.mockClear();
    try {
      GLStateScope.run(renderer, () => {
        gl.activeTexture(gl.TEXTURE0 + 1);
        gl.bindTexture(gl.TEXTURE_2D, { id: 'override-tex' });
      });
      expect(gl.getParameter).toHaveBeenCalledWith(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS);
      expect(getTexBinding(1, gl.TEXTURE_2D)).toBe(hostTex1);
    } finally {
      Object.defineProperty(gl, 'bindTexture', desc);
    }

    // Context lost during enter/exit does not throw
    setContextLost(true);
    expect(() => GLStateScope.run(renderer, () => {})).not.toThrow();
    setContextLost(false);
    expect(hasActiveGLStateScope(renderer)).toBe(false);

    // Segmented restore error aggregation: a failing GL call does not skip restoring FBO/viewport/tracker
    gl.bindFramebuffer(gl.FRAMEBUFFER, hostDraw);
    gl.viewport(5, 6, 120, 90);
    const origViewport = gl.viewport;
    let shouldFailViewport = false;
    gl.viewport = vi.fn((x: number, y: number, w: number, h: number) => {
      if (shouldFailViewport) throw new Error('viewport boom');
      origViewport(x, y, w, h);
    });
    const errScope = new GLStateScope(renderer).enter();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    shouldFailViewport = true;
    expect(() => errScope.exit()).toThrow('viewport boom');
    gl.viewport = origViewport;
    expect(hasActiveGLStateScope(renderer)).toBe(false);
    expect(gl.bindTexture).toBe(origBindTex);
    expect(gl.getParameter(gl.FRAMEBUFFER_BINDING)).toBe(hostDraw);

    // Missing VAO support (WebGL1 without OES_vertex_array_object) works cleanly
    const { gl: gl1 } = createMockGL(false);
    delete gl1.createVertexArray;
    delete gl1.bindVertexArray;
    delete gl1.deleteVertexArray;
    const renderer1 = new Renderer(gl1, { autoClear: false });
    expect(() =>
      GLStateScope.run(renderer1, () => {
        const p = new Program(renderer1, {
          vertexShader: 'attribute vec3 position; void main(){ gl_Position = vec4(position, 1.0); }',
          fragmentShader: 'void main(){ gl_FragColor = vec4(1.0); }',
        });
        const g = new Geometry(renderer1, { position: { size: 3, data: new Float32Array(9) } });
        expect(g.draw(p)).toBe(true);
        g.destroy();
        p.destroy();
      }),
    ).not.toThrow();
  });

  test('Program releases owned shaders, skips validateProgram, caches uniforms, and cleans up on link failure', () => {
    const { gl, setUniformDefs } = createMockGL(true);
    setUniformDefs([{ name: 'u_mat', type: 0x8b5c, size: 1 }]);
    const renderer = new Renderer(gl, { autoClear: false });

    const mat = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    const prog = new Program(renderer, {
      vertexShader: 'attribute vec3 position; uniform mat4 u_mat; void main(){ gl_Position = u_mat * vec4(position, 1.0); }',
      fragmentShader: 'void main(){ gl_FragColor = vec4(1.0); }',
      uniforms: { u_mat: { value: mat } },
    });

    expect(gl.validateProgram).not.toHaveBeenCalled();
    expect(gl.detachShader).toHaveBeenCalledTimes(2);
    expect(gl.deleteShader).toHaveBeenCalledTimes(2);

    // Uniform caching: second use() with identical values skips redundant upload
    expect(prog.use()).toBe(true);
    expect(prog.use()).toBe(true);
    expect(gl.uniformMatrix4fv).toHaveBeenCalledTimes(1);

    // In-place array mutation invalidates cache and uploads
    mat[0] = 5;
    prog.use();
    expect(gl.uniformMatrix4fv).toHaveBeenCalledTimes(2);

    // Borrowed Shader instances must NOT be deleted by Program
    gl.deleteShader.mockClear();
    const sharedVs = new VertexShader(renderer, 'void main(){ gl_Position = vec4(0.0); }');
    const sharedFs = new FragmentShader(renderer, 'void main(){ gl_FragColor = vec4(1.0); }');
    const borrowedProg = new Program(renderer, { vertexShader: sharedVs, fragmentShader: sharedFs });
    expect(gl.deleteShader).not.toHaveBeenCalled();
    borrowedProg.destroy();
    expect(gl.deleteShader).not.toHaveBeenCalled();
    sharedVs.destroy();
    sharedFs.destroy();

    // Link failure cleans up program handle + owned shaders and surfaces compile error
    gl.deleteProgram.mockClear();
    gl.deleteShader.mockClear();
    gl.getProgramParameter.mockImplementationOnce(() => false);
    gl.getShaderParameter.mockImplementationOnce(() => false);
    gl.getShaderInfoLog.mockImplementationOnce(() => 'ERROR: 0:1: syntax error');
    expect(
      () =>
        new Program(renderer, {
          vertexShader: 'bad glsl',
          fragmentShader: 'void main() {}',
        }),
    ).toThrow(/syntax error/);
    expect(gl.deleteProgram).toHaveBeenCalledTimes(1);
    expect(gl.deleteShader).toHaveBeenCalledTimes(2);

    prog.destroy();
  });

  test('RenderTarget cleans up owned attachments on failure, preserves borrowed attachments, binds before drawBuffers, and restores host FBO in clear()', () => {
    const { gl } = createMockGL(true);
    const renderer = new Renderer(gl, { autoClear: false });
    const hostDraw = { id: 'host-draw' } as unknown as WebGLFramebuffer;
    const hostRead = { id: 'host-read' } as unknown as WebGLFramebuffer;

    // MRT drawBuffers called AFTER binding the RT's FBO, and depthTexture excluded from drawBuffers
    const callOrder: string[] = [];
    const origBindFb = gl.bindFramebuffer;
    gl.bindFramebuffer = vi.fn((t: number, fb: any) => {
      callOrder.push(`bind:${fb?.id ?? 'null'}`);
      origBindFb(t, fb);
    });
    gl.drawBuffers.mockImplementation((bufs: number[]) => {
      callOrder.push(`drawBuffers:${bufs.join(',')}`);
    });
    const mrt = new RenderTarget(renderer, {
      width: 32,
      height: 32,
      color: 2,
      depthTexture: true,
    });
    const drawBufIdx = callOrder.findIndex((c) => c.startsWith('drawBuffers:'));
    const bindSelfIdx = callOrder.indexOf(`bind:${(mrt.handle as any).id}`);
    expect(bindSelfIdx).toBeGreaterThanOrEqual(0);
    expect(drawBufIdx).toBeGreaterThan(bindSelfIdx);
    expect(mrt.drawBuffers).toEqual([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT0 + 1]);
    mrt.destroy();

    // Restore mock implementation for subsequent assertions
    const { gl: gl2 } = createMockGL(true);
    const renderer2 = new Renderer(gl2, { autoClear: false });

    // Borrowed attachment is NOT destroyed on failure or destroy()
    const borrowedTex = new Texture(renderer2, { width: 16, height: 16 });
    const callerAttachments: any = [[gl2.COLOR_ATTACHMENT0, borrowedTex]];
    const rtBorrowed = new RenderTarget(renderer2, {
      width: 16,
      height: 16,
      attachments: callerAttachments,
    });
    expect(callerAttachments).toHaveLength(1);
    gl2.deleteTexture.mockClear();
    rtBorrowed.destroy();
    expect(gl2.deleteTexture).not.toHaveBeenCalled();

    // Incomplete FBO cleans up owned attachments & FBO handle
    gl2.deleteFramebuffer.mockClear();
    gl2.deleteTexture.mockClear();
    gl2.deleteRenderbuffer.mockClear();
    gl2.checkFramebufferStatus.mockImplementationOnce(() => gl2.FRAMEBUFFER_UNSUPPORTED);
    expect(
      () =>
        new RenderTarget(renderer2, {
          width: 16,
          height: 16,
          depth: true,
        }),
    ).toThrow(/Attachments: 0x8ce0:Texture/);
    expect(gl2.deleteFramebuffer).toHaveBeenCalledTimes(1);
    expect(gl2.deleteTexture).toHaveBeenCalledTimes(1);
    expect(gl2.deleteRenderbuffer).toHaveBeenCalledTimes(1);

    // clear() preserves host DRAW/READ FBOs and restores depthMask
    const rtOk = new RenderTarget(renderer2, { width: 16, height: 16, depth: true });
    gl2.bindFramebuffer(gl2.DRAW_FRAMEBUFFER, hostDraw);
    gl2.bindFramebuffer(gl2.READ_FRAMEBUFFER, hostRead);
    renderer2.state.setDepthMask(false);
    rtOk.clear();
    expect(gl2.getParameter(gl2.DRAW_FRAMEBUFFER_BINDING)).toBe(hostDraw);
    expect(gl2.getParameter(gl2.READ_FRAMEBUFFER_BINDING)).toBe(hostRead);
    expect(gl2.getParameter(gl2.DEPTH_WRITEMASK)).toBe(false);
    rtOk.destroy();
    borrowedTex.destroy();
  });

  test('Geometry computes Uint32 index byte offset, ref-counts shared BufferAttributes, fixes matrix attribute offsets, and Mesh defaults destroy=false', () => {
    const { gl, setAttribDefs } = createMockGL(true);
    const renderer = new Renderer(gl, { autoClear: false });

    // Uint32 index offset
    const prog = new Program(renderer, {
      vertexShader: 'attribute vec3 position; void main(){ gl_Position = vec4(position, 1.0); }',
      fragmentShader: 'void main(){ gl_FragColor = vec4(1.0); }',
    });
    const geom = new Geometry(renderer, {
      position: { size: 3, data: new Float32Array(27) },
      index: { data: new Uint32Array([0, 1, 2, 3, 4, 5, 6, 7, 8]) },
    });
    geom.setDrawRange(3, 6);
    expect(geom.draw(prog)).toBe(true);
    expect(gl.drawElements).toHaveBeenLastCalledWith(gl.TRIANGLES, 6, gl.UNSIGNED_INT, 3 * 4);

    // Default clone creates independent BufferAttribute; clone(true) shares BufferAttribute via refCount
    const sharedPos = new BufferAttribute(renderer, {
      size: 3,
      data: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]),
    });
    const g1 = new Geometry(renderer, { position: sharedPos });
    const gIso = g1.clone();
    expect(gIso.getAttribute('position')).not.toBe(sharedPos);
    expect(sharedPos.refCount).toBe(1);
    const g2 = g1.clone(true);
    expect(sharedPos.refCount).toBe(2);

    // setAttributeData followed immediately by clone(true) preserves needsUpdate and uploads on draw
    const updatedPos = new Float32Array([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    gl.bufferData.mockClear();
    g1.setAttributeData('position', updatedPos);
    expect(sharedPos.needsUpdate).toBe(true);
    const g3 = g1.clone(true);
    expect(sharedPos.refCount).toBe(3);
    expect(sharedPos.needsUpdate).toBe(true);
    expect(g3.draw(prog)).toBe(true);
    expect(gl.bufferData).toHaveBeenCalledWith(gl.ARRAY_BUFFER, updatedPos, gl.STATIC_DRAW);
    expect(sharedPos.needsUpdate).toBe(false);

    // index.needsUpdate uploads on draw
    const nextIdx = new Uint16Array([0, 2, 1]);
    geom.setAttributeData('index', nextIdx);
    geom.setDrawRange(0, 3);
    gl.bufferData.mockClear();
    expect(geom.draw(prog)).toBe(true);
    expect(gl.bufferData).toHaveBeenCalledWith(gl.ELEMENT_ARRAY_BUFFER, nextIdx, gl.STATIC_DRAW);

    gl.deleteBuffer.mockClear();
    gIso.destroy();
    expect(gl.deleteBuffer).toHaveBeenCalledTimes(1);
    gl.deleteBuffer.mockClear();
    g1.destroy();
    expect(sharedPos.refCount).toBe(2);
    expect(gl.deleteBuffer).not.toHaveBeenCalled();
    g2.destroy();
    g3.destroy();
    expect(sharedPos.refCount).toBe(0);
    expect(gl.deleteBuffer).toHaveBeenCalledTimes(1);

    // Matrix attribute mat4 column stride=64, offsets=0,16,32,48
    setAttribDefs([{ name: 'a_mat', type: gl.FLOAT_MAT4, size: 1 }]);
    const matProg = new Program(renderer, {
      vertexShader: 'attribute mat4 a_mat; void main(){ gl_Position = a_mat * vec4(1.0); }',
      fragmentShader: 'void main(){ gl_FragColor = vec4(1.0); }',
    });
    const matGeom = new Geometry(renderer, {
      a_mat: { size: 16, data: new Float32Array(16) },
    });
    gl.vertexAttribPointer.mockClear();
    matGeom.bindAttributes(matProg);
    expect(gl.vertexAttribPointer.mock.calls.map((c: any[]) => [c[0], c[1], c[4], c[5]])).toEqual([
      [1, 4, 64, 0],
      [2, 4, 64, 16],
      [3, 4, 64, 32],
      [4, 4, 64, 48],
    ]);

    // Mesh.updateGeometry & updateProgram default destroy = false
    const geomA = new Geometry(renderer, { position: { size: 3, data: new Float32Array(9) } });
    const geomB = new Geometry(renderer, { position: { size: 3, data: new Float32Array(9) } });
    const mesh = new Mesh(renderer, { geometry: geomA, program: prog });
    gl.deleteBuffer.mockClear();
    gl.deleteProgram.mockClear();
    mesh.updateGeometry(geomB);
    mesh.updateProgram(matProg);
    expect(gl.deleteBuffer).not.toHaveBeenCalled();
    expect(gl.deleteProgram).not.toHaveBeenCalled();

    geom.destroy();
    geomA.destroy();
    geomB.destroy();
    matGeom.destroy();
    prog.destroy();
    matProg.destroy();
  });

  test('GLSL 300 es upgrader skips comments, validates #version, maps EXT functions, and ProgramCache supports stats/acquire/release/bySpec + Renderer utilities', () => {
    const { gl } = createMockGL(true);
    const renderer = new Renderer(gl, { autoClear: false });

    // Comments untouched, EXT functions upgraded
    const fs = `
      // attribute varying texture2D gl_FragColor #version 999
      /* #extension GL_OES_standard_derivatives : enable
         texture2D(u_tex, vUv) gl_FragColor */
      #version 100
      #extension GL_EXT_frag_depth : enable
      #extension GL_EXT_shader_texture_lod : enable
      precision mediump float;
      varying vec2 vUv;
      uniform sampler2D u_tex;
      uniform samplerCube u_cube;
      void main() {
        vec4 a = texture2DProj(u_tex, vec3(vUv, 1.0));
        vec4 b = textureCubeLodEXT(u_cube, vec3(vUv, 1.0), 0.0);
        gl_FragDepthEXT = 0.5;
        gl_FragColor = a + b;
      }
    `;
    const upgraded = upgradeFragmentShaderTo300(fs);
    expect(upgraded.startsWith('#version 300 es\nprecision mediump float;\nout vec4 fragColor;\n')).toBe(true);
    expect(upgraded).toContain('// attribute varying texture2D gl_FragColor #version 999');
    expect(upgraded).toContain('texture2D(u_tex, vUv) gl_FragColor */');
    expect(upgraded).toContain('in vec2 vUv;');
    expect(upgraded).toContain('textureProj(u_tex, vec3(vUv, 1.0))');
    expect(upgraded).toContain('textureLod(u_cube, vec3(vUv, 1.0), 0.0)');
    expect(upgraded).toContain('gl_FragDepth = 0.5;');
    expect(upgraded).toContain('fragColor = a + b;');
    expect(upgraded).not.toContain('#extension GL_EXT_frag_depth');

    // Invalid / duplicate #version throws
    expect(() => upgradeVertexShaderTo300('#version 150\nvoid main(){}')).toThrow(/#version/);
    expect(() => upgradeFragmentShaderTo300('#version 100\n#version 300 es\nvoid main(){}')).toThrow(/#version/);

    // Circular #include throws
    expect(() =>
      expandShaderIncludes('#include <a>', { a: '#include <b>', b: '#include <a>' }),
    ).toThrow(/Circular #include/);

    // ProgramCache stats, acquire/release, getOrCreateBySpec & renderer.programCache
    const pCache = renderer.programCache;
    expect(pCache).toBeInstanceOf(ProgramCache);
    const p1 = pCache.getOrCreateBySpec('test', {
      vertexShader: 'attribute vec3 position; void main(){ gl_Position = vec4(position, 1.0); }',
      fragmentShader: 'void main(){ gl_FragColor = vec4(1.0); }',
    });
    const p2 = pCache.getOrCreateBySpec('test', {
      vertexShader: 'attribute vec3 position; void main(){ gl_Position = vec4(position, 1.0); }',
      fragmentShader: 'void main(){ gl_FragColor = vec4(1.0); }',
    });
    expect(p1).toBe(p2);
    expect(pCache.stats).toEqual({ hits: 1, misses: 1 });

    const shared = { destroy: vi.fn() } as unknown as Program;
    pCache.acquire('shared', () => shared);
    pCache.acquire('shared', () => shared);
    expect(pCache.getRefCount('shared')).toBe(2);
    expect(pCache.release('shared')).toBe(false);
    expect(shared.destroy).not.toHaveBeenCalled();
    expect(pCache.release('shared')).toBe(true);
    expect(shared.destroy).toHaveBeenCalledTimes(1);
    pCache.destroy();

    // Renderer.getExtension returns null when extension exists without fallback method
    gl.getExtension.mockReturnValueOnce({});
    expect(renderer.getExtension('FAKE_EXT', 'missingNative', 'missingFallback')).toBeNull();

    // Renderer.size fallback when clientWidth === 0 & setDpr
    gl.canvas.clientWidth = 0;
    gl.canvas.clientHeight = 0;
    renderer.setDpr(2);
    expect(renderer.dpr).toBe(2);
    expect(renderer.size).toEqual({ width: 128, height: 128 });
  });

  test('v1.6.0 audit regressions: State.apply nested blend restore, GLSL 300 es edge cases, safe Texture.destroy & ExternalTexture, GLStateScope tracker/RBO hygiene, and RenderTarget color-only/MRT/destroy', () => {
    const { gl, getTexBinding, setMaxTextureUnits } = createMockGL(true);
    setMaxTextureUnits(16);

    // Prototype-inherited bindTexture/activeTexture: scope exit deletes own wrapper properties cleanly
    const proto = {
      bindTexture: gl.bindTexture,
      activeTexture: gl.activeTexture,
    };
    const origProtoBind = proto.bindTexture;
    const origProtoActive = proto.activeTexture;
    Object.setPrototypeOf(gl, proto);
    delete gl.bindTexture;
    delete gl.activeTexture;

    const renderer = new Renderer(gl, { autoClear: false });

    // 1. State.apply preserves NormalBlending blendFunc/blendEquation in shadow state for nested GLStateScope
    const vs = 'attribute vec3 position; void main(){ gl_Position = vec4(position, 1.0); }';
    const fs = 'void main(){ gl_FragColor = vec4(1.0); }';
    const outerProg = new Program(renderer, { vertexShader: vs, fragmentShader: fs, transparent: true });
    const innerProg = new Program(renderer, {
      vertexShader: vs,
      fragmentShader: fs,
      blending: BlendType.AdditiveBlending,
    });

    GLStateScope.run(renderer, () => {
      outerProg.use();
      gl.blendFuncSeparate.mockClear();
      gl.blendEquationSeparate.mockClear();
      outerProg.use();
      expect(gl.blendFuncSeparate).not.toHaveBeenCalled();
      expect(gl.blendEquationSeparate).not.toHaveBeenCalled();

      GLStateScope.run(renderer, () => {
        innerProg.use();
        expect(gl.getParameter(gl.BLEND_SRC_RGB)).toBe(gl.SRC_ALPHA);
        expect(gl.getParameter(gl.BLEND_DST_RGB)).toBe(gl.ONE);
      });

      // Restored back to outerProg NormalBlending
      expect(gl.getParameter(gl.BLEND_SRC_RGB)).toBe(gl.SRC_ALPHA);
      expect(gl.getParameter(gl.BLEND_DST_RGB)).toBe(gl.ONE_MINUS_SRC_ALPHA);
      expect(gl.getParameter(gl.BLEND_SRC_ALPHA)).toBe(gl.ONE);
    });

    // Prototype cleanliness & third-party wrapper deactivation after scope exit
    expect(Object.prototype.hasOwnProperty.call(gl, 'bindTexture')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(gl, 'activeTexture')).toBe(false);

    let thirdPartyWrapper: any;
    GLStateScope.run(renderer, () => {
      const prevBind = gl.bindTexture;
      thirdPartyWrapper = vi.fn((t: number, tex: any) => prevBind.call(gl, t, tex));
      gl.bindTexture = thirdPartyWrapper;
      // Out-of-range activeTexture should not throw or poison tracker
      gl.activeTexture(gl.TEXTURE0 + 999);
      gl.activeTexture(gl.TEXTURE0 + 1);
      gl.bindTexture(gl.TEXTURE_2D, { id: 'scoped-tex' });
    });
    gl.getParameter.mockClear();
    gl.bindTexture(gl.TEXTURE_2D, { id: 'post-exit-tex' });
    expect(
      gl.getParameter.mock.calls.some(([p]: [number]) => p === gl.TEXTURE_BINDING_2D),
    ).toBe(false);

    // Restore own methods on mock gl
    gl.bindTexture = origProtoBind;
    gl.activeTexture = origProtoActive;

    // 2. GLStateScope restores RENDERBUFFER_BINDING
    const hostRbo = { id: 'host-rbo' } as unknown as WebGLRenderbuffer;
    gl.bindRenderbuffer(gl.RENDERBUFFER, hostRbo);
    GLStateScope.run(renderer, () => {
      const rb = new RenderBuffer(renderer, { width: 8, height: 8 });
      expect(gl.getParameter(gl.RENDERBUFFER_BINDING)).toBeNull();
      rb.destroy();
    });
    expect(gl.getParameter(gl.RENDERBUFFER_BINDING)).toBe(hostRbo);

    // 3. GLSL 300 es edge cases
    const conditionalPrec = upgradeFragmentShaderTo300(`
      #extension GL_OES_texture_float : enable
      #ifdef GL_FRAGMENT_PRECISION_HIGH
        precision highp float;
      #else
        precision mediump float;
      #endif
      void main(){ gl_FragColor = vec4(1.0); }
    `);
    expect(conditionalPrec).toMatch(/^#version 300 es\n#extension GL_OES_texture_float : enable\nprecision highp float;/);

    const uintOut = upgradeFragmentShaderTo300(`
      precision highp float;
      layout(location = 0) out uvec4 fragId;
      void main(){ fragId = uvec4(1u); }
    `);
    expect(uintOut).not.toContain('out vec4 fragColor;');

    const mrtShader = upgradeFragmentShaderTo300(`
      #extension GL_EXT_draw_buffers : require
      precision highp float;
      void main(){
        gl_FragData[1] = vec4(0.0);
        gl_FragData[0] = vec4(1.0);
      }
    `);
    expect(mrtShader).toContain('layout(location = 0) out vec4 fragData_0;');
    expect(mrtShader).toContain('layout(location = 1) out vec4 fragData_1;');
    expect(mrtShader).toContain('fragData_1 = vec4(0.0);');
    expect(mrtShader).not.toContain('gl_FragData');
    expect(mrtShader).not.toContain('out vec4 fragColor;');

    expect(() =>
      upgradeFragmentShaderTo300('void main(){ int i = 0; gl_FragData[i] = vec4(1.0); }'),
    ).toThrow(/dynamic gl_FragData/);

    // 4. Texture.destroy() never clobbers another texture bound on its last unit
    const texA = new Texture(renderer, { width: 4, height: 4 });
    const texB = new Texture(renderer, { width: 4, height: 4 });
    texA.bind(0);
    texB.bind(0);
    expect(getTexBinding(0, gl.TEXTURE_2D)).toBe(texB.handle);
    texA.destroy();
    expect(getTexBinding(0, gl.TEXTURE_2D)).toBe(texB.handle);
    expect(renderer.state.textureUnits[0]).toBe(texB.id);
    texB.destroy();

    // 5. ExternalTexture no-op guards never mutate host-owned WebGLTexture
    const hostTexHandle = { id: 'host-dem' } as unknown as WebGLTexture;
    const extTex = new ExternalTexture(renderer, hostTexHandle, 64, 64);
    gl.texImage2D.mockClear();
    gl.texParameteri.mockClear();
    extTex.setData(new Uint8Array(4), 2, 2);
    extTex.setOptions({ width: 128 });
    extTex.needsUpdate = true;
    extTex.update(1);
    expect(gl.texImage2D).not.toHaveBeenCalled();
    expect(gl.texParameteri).not.toHaveBeenCalled();
    expect(getTexBinding(1, gl.TEXTURE_2D)).toBe(hostTexHandle);
    extTex.destroy();

    // 6. RenderTarget color-only clear, sparse/RBO MRT drawBuffers, and destroy() shadow clearing
    const colorOnly = new RenderTarget(renderer, { width: 16, height: 16, depth: false });
    renderer.state.setDepthMask(false);
    gl.clear.mockClear();
    gl.depthMask.mockClear();
    colorOnly.clear();
    expect(gl.clear).toHaveBeenCalledWith(gl.COLOR_BUFFER_BIT);
    expect(gl.depthMask).not.toHaveBeenCalled();
    colorOnly.bind();
    expect(renderer.state.state.drawFramebuffer).toBe(colorOnly.handle);
    colorOnly.destroy();
    expect(renderer.state.state.drawFramebuffer).toBeNull();
    expect(renderer.state.state.readFramebuffer).toBeNull();

    const rboColor1 = new RenderBuffer(renderer, { format: gl.RGBA, width: 16, height: 16 });
    const texColor2 = new Texture(renderer, { width: 16, height: 16 });
    const sparseMrt = new RenderTarget(renderer, {
      width: 16,
      height: 16,
      attachments: [
        [gl.COLOR_ATTACHMENT2, texColor2],
        [gl.COLOR_ATTACHMENT1, rboColor1],
      ],
    });
    expect(sparseMrt.drawBuffers).toEqual([gl.NONE, gl.COLOR_ATTACHMENT1, gl.COLOR_ATTACHMENT2]);
    sparseMrt.destroy();
    rboColor1.destroy();
    texColor2.destroy();

    outerProg.destroy();
    innerProg.destroy();
  });

  test('Texture/Texture3D auto-enable mipmaps for mipmap minFilter, Renderer guards null GL, and Box top/bottom use width/depth segments cleanly', () => {
    const { gl } = createMockGL(true);
    const renderer = new Renderer(gl);

    // Default options keep generateMipmaps=false & minFilter=LINEAR
    const defaultTex = new Texture(renderer, { width: 16, height: 16 });
    expect(defaultTex.options.generateMipmaps).toBe(false);
    expect(defaultTex.options.minFilter).toBe(gl.LINEAR);

    // minFilter: LINEAR_MIPMAP_LINEAR without generateMipmaps auto-enables mipmaps and generates mip levels
    gl.generateMipmap.mockClear();
    const autoMipTex = new Texture(renderer, {
      width: 16,
      height: 16,
      minFilter: gl.LINEAR_MIPMAP_LINEAR,
      image: new Uint8Array(16 * 16 * 4),
    });
    expect(autoMipTex.options.generateMipmaps).toBe(true);
    expect(gl.generateMipmap).toHaveBeenCalledTimes(1);

    // Explicit generateMipmaps: false overrides auto-enable even with mipmap minFilter
    gl.generateMipmap.mockClear();
    const explicitFalseTex = new Texture(renderer, {
      width: 16,
      height: 16,
      minFilter: gl.LINEAR_MIPMAP_LINEAR,
      generateMipmaps: false,
      image: new Uint8Array(16 * 16 * 4),
    });
    expect(explicitFalseTex.options.generateMipmaps).toBe(false);
    expect(gl.generateMipmap).not.toHaveBeenCalled();

    // Texture3D behaves identically
    gl.generateMipmap.mockClear();
    const tex3dDefault = new Texture3D(renderer, { width: 4, height: 4, depth: 4 });
    expect(tex3dDefault.options.generateMipmaps).toBe(false);
    expect(tex3dDefault.options.minFilter).toBe(gl.LINEAR);

    gl.generateMipmap.mockClear();
    const tex3dAutoMip = new Texture3D(renderer, {
      width: 4,
      height: 4,
      depth: 4,
      minFilter: gl.LINEAR_MIPMAP_LINEAR,
      image: new Uint8Array(4 * 4 * 4 * 4),
    });
    expect(tex3dAutoMip.options.generateMipmaps).toBe(true);
    expect(gl.generateMipmap).toHaveBeenCalledTimes(1);

    gl.generateMipmap.mockClear();
    const tex3dExplicitFalse = new Texture3D(renderer, {
      width: 4,
      height: 4,
      depth: 4,
      minFilter: gl.LINEAR_MIPMAP_LINEAR,
      generateMipmaps: false,
      image: new Uint8Array(4 * 4 * 4 * 4),
    });
    expect(tex3dExplicitFalse.options.generateMipmaps).toBe(false);
    expect(gl.generateMipmap).not.toHaveBeenCalled();

    // Renderer throws explicit error when canvas fails to create a WebGL context
    const brokenCanvas = {
      width: 100,
      height: 100,
      getContext: () => null,
    } as unknown as HTMLCanvasElement;
    expect(() => new Renderer(brokenCanvas)).toThrow('Renderer: failed to create WebGL context');

    // Box top and bottom planes subdivide along X by widthSegments (3 X coords) and Z by depthSegments (2 Z coords)
    const box = new Box(renderer, {
      width: 2,
      height: 2,
      depth: 2,
      widthSegments: 2,
      heightSegments: 1,
      depthSegments: 1,
    });
    const pos = box.getAttribute('position')!.data as Float32Array;
    const topStart = 2 * (2 * 2); // after left & right planes (gridZ1*gridY1 = 2*2 each)
    const topCount = 3 * 2; // top plane: (widthSegments+1)*(depthSegments+1)
    const topXs = new Set<number>();
    const topZs = new Set<number>();
    for (let i = topStart; i < topStart + topCount; i++) {
      topXs.add(Number(pos[i * 3].toFixed(5)));
      topZs.add(Number(pos[i * 3 + 2].toFixed(5)));
    }
    expect(topXs.size).toBe(3);
    expect(topZs.size).toBe(2);

    defaultTex.destroy();
    autoMipTex.destroy();
    explicitFalseTex.destroy();
    tex3dDefault.destroy();
    tex3dAutoMip.destroy();
    tex3dExplicitFalse.destroy();
    box.destroy();
  });
});
