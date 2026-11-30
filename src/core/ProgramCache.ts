import Program, { ProgramOptions } from './Program';
import type Renderer from './Renderer';
import { Shader } from './Shader';

const INCLUDE_REGEXP = /^[\t ]*#include\s+<([\w.]+)>/gm;
const COMMENT_SPLIT_REGEXP = /(\/\*[\s\S]*?\*\/|\/\/[^\n]*)/g;
const VERSION_LINE_REGEXP = /^[\t ]*#version[^\r\n]*/gm;
const VALID_VERSION_REGEXP = /^\s*#version\s+(100|300\s+es)\s*$/;
const EXTENSION_STRIP_REGEXP =
  /^[\t ]*#extension\s+GL_(?:OES_standard_derivatives|EXT_frag_depth|EXT_draw_buffers|EXT_shader_texture_lod)[^\r\n]*(?:\r?\n|$)/gim;
const ANY_EXTENSION_REGEXP = /^[\t ]*#extension\b[^\r\n]*(?:\r?\n|$)/gm;
const PRECISION_FLOAT_REGEXP =
  /^[\t ]*precision\s+(highp|mediump|lowp)\s+float\s*;\s*(?:\r?\n|$)/gm;
const PRECISION_RANK: Record<string, number> = { lowp: 1, mediump: 2, highp: 3 };
const DEFINES_PLACEHOLDER_REGEXP = /^[\t ]*#defines\b[^\r\n]*(?:\r?\n|$)/gm;

const COMMON_GLSL300_REPLACEMENTS: Record<string, string> = {
  texture2D: 'texture',
  textureCube: 'texture',
  texture2DProj: 'textureProj',
  texture2DLodEXT: 'textureLod',
  textureCubeLodEXT: 'textureLod',
  texture2DProjLodEXT: 'textureProjLod',
  texture2DGradEXT: 'textureGrad',
  textureCubeGradEXT: 'textureGrad',
  texture2DProjGradEXT: 'textureProjGrad',
};

const VERTEX_GLSL300_REPLACEMENTS: Record<string, string> = {
  ...COMMON_GLSL300_REPLACEMENTS,
  attribute: 'in',
  varying: 'out',
};

const FRAGMENT_GLSL300_REPLACEMENTS: Record<string, string> = {
  ...COMMON_GLSL300_REPLACEMENTS,
  varying: 'in',
  gl_FragColor: 'fragColor',
  gl_FragDepthEXT: 'gl_FragDepth',
};

/** Mask GLSL comments while preserving exact offsets and line numbers. */
function maskComments(source: string): string {
  return source.replace(COMMENT_SPLIT_REGEXP, (comment) => comment.replace(/[^\n]/g, ' '));
}

/** Apply `transform` strictly to non-comment GLSL code segments. */
function transformCode(source: string, transform: (code: string) => string): string {
  return source
    .split(COMMENT_SPLIT_REGEXP)
    .map((part, index) => (index % 2 === 1 ? part : transform(part)))
    .join('');
}

function formatDefines(defines: string[] = []): string[] {
  return defines
    .filter((d) => typeof d === 'string' && d.trim().length > 0)
    .map((d) => {
      const trimmed = d.trim();
      return trimmed.startsWith('#') ? trimmed : `#define ${trimmed}`;
    });
}

function validateAndStripVersion(source: string): string {
  const cleaned = source.replace(/^\uFEFF/, '');
  const visible = maskComments(cleaned);
  const versions = [...visible.matchAll(VERSION_LINE_REGEXP)];
  if (versions.length > 1 || (versions[0] && !VALID_VERSION_REGEXP.test(versions[0][0]))) {
    throw new Error('Expected GLSL ES 100 or 300 es with at most a single #version directive');
  }
  if (!versions[0]) return cleaned;

  const start = versions[0].index as number;
  let end = start + versions[0][0].length;
  if (cleaned[end] === '\r') end += 1;
  if (cleaned[end] === '\n') end += 1;
  return cleaned.slice(0, start) + cleaned.slice(end);
}

function extractSurvivingExtensions(source: string): { extensionsBlock: string; body: string } {
  const extensions: string[] = [];
  const seen = new Set<string>();
  const body = transformCode(source, (code) =>
    code.replace(EXTENSION_STRIP_REGEXP, '').replace(ANY_EXTENSION_REGEXP, (line) => {
      const trimmed = line.trim();
      if (trimmed && !seen.has(trimmed)) {
        seen.add(trimmed);
        extensions.push(trimmed);
      }
      return '';
    }),
  );
  return { extensionsBlock: extensions.join('\n'), body };
}

function extractPrecisionAndStrip(source: string): { precision: string; body: string } {
  let precision = '';
  const body = transformCode(source, (code) =>
    code.replace(PRECISION_FLOAT_REGEXP, (_match, level: string) => {
      if (!precision || (PRECISION_RANK[level] ?? 0) > (PRECISION_RANK[precision] ?? 0)) {
        precision = level;
      }
      return '';
    }),
  );
  return { precision: precision || 'highp', body };
}

function applyDefines(
  source: string,
  defines: string[] = [],
): { definesBlock: string; body: string } {
  const formatted = formatDefines(defines);
  const definesBlock = formatted.join('\n');
  const body = transformCode(source, (code) => code.replace(DEFINES_PLACEHOLDER_REGEXP, ''));
  return { definesBlock, body };
}

/**
 * Recursively expand `#include <name>` chunks prior to GLSL 300 es upgrades so included
 * helpers (`texture2D`, `decodeFloat`, `particlePos`, etc.) are upgraded uniformly.
 */
export function expandShaderIncludes(
  source: string,
  includes: Record<string, string> = {},
  depth = 0,
  stack: string[] = [],
): string {
  if (!source || !includes || depth > 16) return source;
  return transformCode(source, (code) =>
    code.replace(INCLUDE_REGEXP, (match, name: string) => {
      const chunk = includes[name];
      if (chunk === undefined) return match;
      if (stack.includes(name)) {
        throw new Error(`Circular #include detected: ${[...stack, name].join(' -> ')}`);
      }
      return expandShaderIncludes(chunk, includes, depth + 1, [...stack, name]);
    }),
  );
}

/**
 * Upgrade a GLSL ES 1.00 vertex shader to GLSL ES 3.00 (`#version 300 es`),
 * skipping comments, validating `#version`, and optionally injecting a host prelude
 * (such as MapLibre v5 `shaderData.vertexShaderPrelude`).
 */
export function upgradeVertexShaderTo300(
  source: string,
  prelude = '',
  defines: string[] = [],
  includes?: Record<string, string>,
): string {
  const expanded = includes ? expandShaderIncludes(source, includes) : source;
  const noVersion = validateAndStripVersion(expanded);
  const { extensionsBlock, body: withoutExt } = extractSurvivingExtensions(noVersion);
  const { definesBlock, body: withoutDefines } = applyDefines(withoutExt, defines);
  const { precision, body: strippedBody } = extractPrecisionAndStrip(withoutDefines);

  const upgradedBody = transformCode(strippedBody, (code) =>
    code.replace(/\b[A-Za-z_]\w*\b/g, (token) => VERTEX_GLSL300_REPLACEMENTS[token] ?? token),
  ).trimStart();

  const sections: string[] = ['#version 300 es'];
  if (extensionsBlock) sections.push(extensionsBlock);
  sections.push(`precision ${precision} float;`);
  if (definesBlock) sections.push(definesBlock);
  if (prelude && prelude.trim().length > 0) sections.push(prelude.trim());
  sections.push(upgradedBody);

  return sections.join('\n') + '\n';
}

/**
 * Upgrade a GLSL ES 1.00 fragment shader to GLSL ES 3.00 (`#version 300 es`),
 * skipping comments, validating `#version`, stripping legacy `#extension` lines,
 * hoisting remaining `#extension` directives right after `#version 300 es`,
 * upgrading constant `gl_FragData[n]` outputs, declaring `out vec4 fragColor;`,
 * and rewriting `gl_FragColor` -> `fragColor`.
 */
export function upgradeFragmentShaderTo300(
  source: string,
  defines: string[] = [],
  includes?: Record<string, string>,
): string {
  const expanded = includes ? expandShaderIncludes(source, includes) : source;
  const noVersion = validateAndStripVersion(expanded);
  const { extensionsBlock, body: withoutExt } = extractSurvivingExtensions(noVersion);
  const { definesBlock, body: withoutDefines } = applyDefines(withoutExt, defines);
  const { precision, body: strippedBody } = extractPrecisionAndStrip(withoutDefines);

  let upgradedBody = transformCode(strippedBody, (code) =>
    code.replace(/\b[A-Za-z_]\w*\b/g, (token) => FRAGMENT_GLSL300_REPLACEMENTS[token] ?? token),
  ).trimStart();

  const fragDataIndices = new Set<number>();
  upgradedBody = transformCode(upgradedBody, (code) =>
    code.replace(/\bgl_FragData\s*\[\s*(\d+)\s*\]/g, (_match, idxStr: string) => {
      const idx = Number(idxStr);
      fragDataIndices.add(idx);
      return `fragData_${idx}`;
    }),
  );

  const visibleUpgraded = maskComments(upgradedBody);
  if (/\bgl_FragData\b/.test(visibleUpgraded)) {
    throw new Error(
      'upgradeFragmentShaderTo300: dynamic gl_FragData[...] indexing cannot be upgraded automatically',
    );
  }

  const fragDataDecls = Array.from(fragDataIndices)
    .sort((a, b) => a - b)
    .map((idx) => `layout(location = ${idx}) out vec4 fragData_${idx};`);

  const hasFragColorDecl =
    /\b(?:layout\s*\([^)]*\)\s*)?out\s+(?:(?:lowp|mediump|highp)\s+)?vec4\s+fragColor\s*;/.test(
      visibleUpgraded,
    );
  const hasAnyCustomOut =
    /\b(?:layout\s*\([^)]*\)\s*)?out\s+(?:(?:lowp|mediump|highp)\s+)?(?:float|vec[234]|int|ivec[234]|uint|uvec[234])\s+[A-Za-z_]\w*(?:\s*\[\s*\d+\s*\])?\s*;/.test(
      visibleUpgraded,
    );
  const usesFragColor = /\bfragColor\b/.test(visibleUpgraded);
  const needsFragColorDecl =
    !hasFragColorDecl && (usesFragColor || (fragDataDecls.length === 0 && !hasAnyCustomOut));

  const sections: string[] = ['#version 300 es'];
  if (extensionsBlock) sections.push(extensionsBlock);
  sections.push(`precision ${precision} float;`);
  if (definesBlock) sections.push(definesBlock);
  if (fragDataDecls.length > 0) sections.push(...fragDataDecls);
  if (needsFragColorDecl) sections.push('out vec4 fragColor;');
  sections.push(upgradedBody);

  return sections.join('\n') + '\n';
}

export interface ProgramCacheStats {
  hits: number;
  misses: number;
}

/**
 * Cache compiled shader `Program` variants keyed by explicit variant key or exact shader content
 * identity, supporting hit/miss stats, optional ref-counted sharing (`acquire`/`release`), and
 * clean disposal.
 */
export default class ProgramCache {
  readonly renderer: Renderer;
  readonly stats: ProgramCacheStats = { hits: 0, misses: 0 };
  readonly #programs: Map<string, Program> = new Map();
  readonly #refCounts: Map<string, number> = new Map();
  readonly #sourceIds: Map<string, number> = new Map();

  constructor(renderer: Renderer) {
    this.renderer = renderer;
  }

  get size(): number {
    return this.#programs.size;
  }

  has(key: string): boolean {
    return this.#programs.has(key);
  }

  get(key: string): Program | undefined {
    return this.#programs.get(key);
  }

  getRefCount(key: string): number {
    return this.#refCounts.get(key) ?? 0;
  }

  getOrCreate(key: string, factory: () => Program): Program {
    const existing = this.#programs.get(key);
    if (existing) {
      this.stats.hits += 1;
      return existing;
    }
    const created = factory();
    this.#programs.set(key, created);
    this.stats.misses += 1;
    return created;
  }

  /**
   * Acquire a shared cached `Program` and increment its reference count.
   * Pair with `release(key)` so the program is destroyed only when the last consumer releases it.
   */
  acquire(key: string, factory: () => Program): Program {
    const program = this.getOrCreate(key, factory);
    this.#refCounts.set(key, (this.#refCounts.get(key) ?? 0) + 1);
    return program;
  }

  /**
   * Decrement reference count for `key`. Destroys and evicts the program when count reaches 0.
   * Returns `true` if the program was evicted and destroyed.
   */
  release(key: string): boolean {
    if (!this.#programs.has(key)) return false;
    const next = (this.#refCounts.get(key) ?? 1) - 1;
    if (next > 0) {
      this.#refCounts.set(key, next);
      return false;
    }
    return this.delete(key);
  }

  /**
   * Build an exact content-identity key from a `ProgramOptions` specification (avoiding
   * string hash collisions) and return a shared cached `Program`.
   * Note: `options.uniforms` is intentionally excluded from the cache key; callers sharing a
   * cached `Program` share its mutable `program.uniforms` map and should update uniform values
   * before drawing.
   */
  buildSpecKey(name: string, options: Partial<ProgramOptions>): string {
    const vs = options.vertexShader;
    const fs = options.fragmentShader;
    const vsKey =
      vs instanceof Shader ? [vs.id, this.#sourceId(vs.source)] : this.#sourceId(vs || '');
    const fsKey =
      fs instanceof Shader ? [fs.id, this.#sourceId(fs.source)] : this.#sourceId(fs || '');
    const includesKey = Object.entries(options.includes || {})
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([incName, src]) => [incName, this.#sourceId(src)]);

    return JSON.stringify([
      name,
      vsKey,
      fsKey,
      includesKey,
      formatDefines(options.defines),
      Boolean(options.transparent),
      options.blending,
      options.cullFace,
      options.frontFace,
      options.depthTest,
      options.depthWrite,
      options.depthFunc,
      options.blendFunc,
      options.blendEquation,
    ]);
  }

  getOrCreateBySpec(
    name: string,
    options: Partial<ProgramOptions>,
    factory?: (opts: Partial<ProgramOptions>) => Program,
  ): Program {
    const key = this.buildSpecKey(name, options);
    return this.getOrCreate(key, () =>
      factory ? factory(options) : new Program(this.renderer, options),
    );
  }

  #sourceId(source: string): number {
    let id = this.#sourceIds.get(source);
    if (id === undefined) {
      id = this.#sourceIds.size + 1;
      this.#sourceIds.set(source, id);
    }
    return id;
  }

  delete(key: string): boolean {
    const existing = this.#programs.get(key);
    if (!existing) return false;
    this.#programs.delete(key);
    this.#refCounts.delete(key);
    existing.destroy?.();
    return true;
  }

  clear(): void {
    this.#programs.forEach((program) => {
      program?.destroy?.();
    });
    this.#programs.clear();
    this.#refCounts.clear();
    this.#sourceIds.clear();
  }

  destroy(): void {
    this.clear();
  }
}

export { ProgramCache };
