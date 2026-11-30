import Resource, { ResourceOptions } from './Resource';
import Renderer from './Renderer';
import { getShaderName } from '../utils';

const ERR_SOURCE = 'Shader: GLSL source code must be a JavaScript string';

const cachedIds = {};
function genShaderName(key = 'id') {
  cachedIds[key] = cachedIds[key] || 1;
  const idx = cachedIds[key];
  cachedIds[key] += 1;
  return ''.concat(key, '-').concat(idx);
}

type ShaderType = 'vertex-shader' | 'fragment-shader' | 'unknown';

const getTypeName = (ctx, shaderType: any): ShaderType => {
  switch (shaderType) {
    case ctx.VERTEX_SHADER:
      return 'vertex-shader';
    case ctx.FRAGMENT_SHADER:
      return 'fragment-shader';
    default:
      return 'unknown';
  }
};

const getShaderType = (ctx, type) => {
  switch (type) {
    case 'fragment':
      return ctx.FRAGMENT_SHADER;
    case 'vertex':
      return ctx.VERTEX_SHADER;
    default:
      return;
  }
};

function addLineNumbers(string: string) {
  const lines = string.split('\n');
  for (let i = 0; i < lines.length; i++) {
    lines[i] = i + 1 + ': ' + lines[i];
  }
  return lines.join('\n');
}

const INCLUDE_PATTERN = /^[\t ]*#include +<([\w.]+)>/gm;

export class Shader extends Resource<ResourceOptions> {
  #shaderType: ShaderType;

  #includes: {
    [key: string]: string;
  };

  public sourceCode: string;

  constructor(
    renderer: Renderer,
    sourceCode: string,
    type: string,
    includes: { [key: string]: string } = {},
    deferValidation = false,
  ) {
    const shaderType = getShaderType(renderer.gl, type);
    super(renderer, {
      name: getShaderName(sourceCode) || genShaderName(getTypeName(renderer.gl, shaderType)),
    });
    console.assert(typeof sourceCode === 'string', ERR_SOURCE);
    this.#includes = includes || {};
    this.#shaderType = shaderType;
    this.sourceCode = sourceCode;
    this.createShader(sourceCode, deferValidation);
  }

  injectShaderModule(
    shader: string,
    modules: { [key: string]: string } = {},
    stack: string[] = [],
  ): string {
    return shader.replace(INCLUDE_PATTERN, (_substring, name: string) => {
      const module = modules[name];
      if (module === undefined) {
        throw new Error(`Cannot resolve #include <${name}>`);
      }
      if (stack.includes(name)) {
        throw new Error(`Circular #include detected: ${[...stack, name].join(' -> ')}`);
      }
      return this.injectShaderModule(module, modules, [...stack, name]);
    });
  }

  createShader(source = this.source, deferValidation = false) {
    if (!this.handle) {
      throw new Error(`${this.toString()}: Cannot compile a disposed shader`);
    }
    const expanded = this.injectShaderModule(source, this.#includes || {}).replace(
      /\n\n+/gm,
      '\n\n',
    );
    this.sourceCode = expanded;
    this.gl.shaderSource(this.handle, expanded);
    this.gl.compileShader(this.handle);
    if (!deferValidation) {
      this.validate();
    }
  }

  /**
   * 校验着色器编译状态（支持延迟校验以便 VS/FS 并行编译后再统一检查）
   */
  validate() {
    if (!this.handle) return;
    if (!this.gl.getShaderParameter(this.handle, this.gl.COMPILE_STATUS)) {
      const log = this.gl.getShaderInfoLog(this.handle) || '(no driver log)';
      this.destroy();
      throw new Error(`${this.toString()}\n${log}\n${addLineNumbers(this.sourceCode)}`);
    }
  }

  get source() {
    return this.sourceCode;
  }

  get shaderType() {
    return this.#shaderType;
  }

  getSource() {
    return this.gl.getShaderSource(this.handle);
  }

  setSource(source: string) {
    const name = getShaderName(source);
    if (name) {
      this.name = genShaderName(name);
    }
    this.createShader(source, false);
  }

  // eslint-disable-next-line @typescript-eslint/no-empty-function
  removeStats() {}

  deleteHandle() {
    if (this.handle) {
      this.gl.deleteShader(this.handle);
    }
  }

  toString(): string {
    return `${getTypeName(this.gl, this.shaderType)}:${this.id}`;
  }
}

/**
 * 顶点着色器
 */
export class VertexShader extends Shader {
  constructor(
    renderer: Renderer,
    sourceCode: string,
    includes: { [key: string]: string } = {},
    deferValidation = false,
  ) {
    super(renderer, sourceCode, 'vertex', includes, deferValidation);
  }

  createHandle() {
    return this.gl.createShader(this.gl.VERTEX_SHADER);
  }
}

/**
 * 片段着色器
 */
export class FragmentShader extends Shader {
  constructor(
    renderer: Renderer,
    sourceCode: string,
    includes: { [key: string]: string } = {},
    deferValidation = false,
  ) {
    super(renderer, sourceCode, 'fragment', includes, deferValidation);
  }

  createHandle() {
    return this.gl.createShader(this.gl.FRAGMENT_SHADER);
  }
}
