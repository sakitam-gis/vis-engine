import Renderer from './Renderer';
import Texture, { TextureOptions } from './Texture';

/**
 * Zero-copy wrapper for a host-owned `WebGLTexture` (e.g. Mapbox/MapLibre DEM or depth textures).
 * Never allocates (`gl.createTexture`), configures (`texParameteri`/`texImage2D`), or frees (`gl.deleteTexture`)
 * the underlying GPU texture.
 */
export default class ExternalTexture extends Texture {
  constructor(
    renderer: Renderer,
    handle: WebGLTexture | null = null,
    width = 1,
    height = 1,
    target = renderer.gl.TEXTURE_2D,
  ) {
    super(
      renderer,
      {
        // Pass explicit non-undefined handle so vis-engine Resource skips createHandle().
        handle: (handle ?? null) as any,
        width,
        height,
        target,
        generateMipmaps: false,
      },
      false,
    );
    this.needsUpdate = false;
  }

  #clearCachedTextureUnits(): void {
    const units = this.rendererState?.textureUnits;
    if (!Array.isArray(units)) return;
    for (let i = 0; i < units.length; i++) {
      if (units[i] === this.id) {
        delete units[i];
      }
    }
  }

  setExternalHandle(handle: WebGLTexture | null, width?: number, height?: number): this {
    if (this.handle !== handle) {
      this.swapHandle(handle);
      this.#clearCachedTextureUnits();
    }
    if (typeof width === 'number' && width > 0) {
      this.width = width;
    }
    if (typeof height === 'number' && height > 0) {
      this.height = height;
    }
    this.needsUpdate = false;
    return this;
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  setData(_image: any, _width = this.width, _height = this.height): void {
    this.needsUpdate = false;
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  setOptions(_options: Partial<TextureOptions>): void {
    this.needsUpdate = false;
  }

  update(units = 0): void {
    this.needsUpdate = false;
    if (!this.handle) return;
    if (
      this.rendererState.textureUnits[units] !== this.id ||
      this.rendererState.activeTextureUnit !== units
    ) {
      this.bind(units);
    }
  }

  createHandle(): any {
    return null;
  }

  // eslint-disable-next-line @typescript-eslint/no-empty-function
  deleteHandle(): void {}

  destroy(): void {
    this.#clearCachedTextureUnits();
    this.swapHandle(null);
  }
}

export { ExternalTexture };
