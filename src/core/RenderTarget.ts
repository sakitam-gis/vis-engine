import Resource, { ResourceOptions } from './Resource';
import Vector4 from '../math/Vector4';
import Texture, { TextureOptions } from './Texture';
import DataTexture from './DataTexture';
import RenderBuffer from './RenderBuffer';
import Renderer from './Renderer';
import { hasActiveGLStateScope } from './GLStateScope';
import { isNumber, omit } from '../utils';

export type Attachment = [GLenum, Texture | DataTexture | RenderBuffer];

export interface RenderTargetOptions extends ResourceOptions {
  /**
   * 非图片和 canvas 数据，传入的是一组结构化数组，这里我们先不去指定数据类型
   */
  data: any;

  /**
   * 设置此 `RenderTarget` 的名称，方便我们区分不同的 `RenderTarget`。
   */
  name: string;

  /**
   * `RenderTarget` 的宽度
   */
  width: number;

  /**
   * `RenderTarget` 的高度
   */
  height: number;

  /**
   * 颜色关联对象的数量，默认是`1`。
   * 可以理解为整个帧缓存对象就是一张纹理，这个纹理的颜色就保存在`color attachment`中。
   */
  color: number;

  /**
   * 关联对象，此参数是一个数组，可以指定多组关联对象
   */
  attachments: Attachment[];

  /**
   * 是否包含深度关联对象
   */
  depth: boolean;

  /**
   * 是否包含模版关联对象
   */
  stencil: boolean;

  /**
   * 是否是深度纹理，默认是`false`。
   */
  depthTexture: boolean;
}

/**
 * `RenderTarget` 是一种用于将场景渲染到纹理的方法，主要用于做离屏渲染和后处理等效果。
 *
 * 示例代码：
 * ```ts
 * const options = {
 *   width: 256,
 *   height: 256,
 *   minFilter: renderer.gl.NEAREST,
 *   magFilter: renderer.gl.NEAREST
 * };
 * const current = new RenderTarget(renderer, options);
 *
 * current.resize(width, height);
 * current.bind();
 * renderer.setViewport(0, 0, width, height);
 * mesh.updateMatrixWorld();
 * mesh.draw();
 * current.unbind();
 * ```
 */
export default class RenderTarget extends Resource<RenderTargetOptions> {
  #textures: Map<any, any>;

  #renderBuffers: Map<any, any>;

  /** 本 RenderTarget 自行创建的附件；外部传入的附件仅借用，销毁或失败清理时不会误删 */
  #ownedResources: Set<Texture | RenderBuffer>;

  #hasDepthAttachment = false;

  #hasStencilAttachment = false;

  public depth: boolean;

  /**
   * `RenderTarget` 宽度
   */
  public width: number;

  /**
   * `RenderTarget` 高度
   */
  public height: number;

  /**
   * `RenderTarget` 视图大小，默认是一个四维向量
   */
  public viewport: Vector4;

  /**
   * 绘制对象是否变化
   */
  public drawBuffersChanged: boolean;

  /**
   * 绘制缓存(绘制缓存设置了上一次绑定帧缓存状态，如果没有帧缓存可用的话，则用绘制缓存)
   */
  public drawBuffers: number[];

  /**
   * 清屏颜色配置；因为在我们在指定多个关联对象时，可能每个关联对象需要的清屏颜色不一致。
   */
  #clearColors: [number, number, number, number][];

  /**
   * 清除深度缓冲区，深度值默认是 `1`。
   */
  #clearDepth: number;

  /**
   * 清除模版缓冲区，默认值为`0`。
   */
  #clearStencil: number;

  /**
   * @param renderer `Renderer` 对象
   * @param options 配置项，详见 #RenderTargetOptions
   */
  constructor(renderer: Renderer, options: Partial<RenderTargetOptions> = {}) {
    super(renderer, {
      color: 1,
      depth: true,
      depthTexture: false,
      stencil: false,
      ...options,
    });

    this.#renderBuffers = new Map();
    this.#textures = new Map();
    this.#ownedResources = new Set();
    this.depth = Boolean(this.options.depth);
    /**
     * 在 `webgl1` 需要开启 `WEBGL_draw_buffers` 扩展
     */
    this.drawBuffers = [];
    this.drawBuffersChanged = false;
    this.width = this.options.width as number;
    this.height = this.options.height as number;
    this.viewport = new Vector4(0, 0, this.width, this.height);
    this.name = this.options.name;
    // 复制外部数组，避免原地 push 污染调用方数组
    const attachments: Attachment[] = [...(this.options.attachments || [])];

    try {
      if (!this.handle) {
        throw new Error(
          `RenderTarget(${
            this.name || this.id
          }): failed to allocate WebGLFramebuffer; refusing to attach to default framebuffer`,
        );
      }

      /**
       * 此处注意如果配置中未传入指定的关联对象，那么在这里我们会内部进行创建
       */
      if (attachments.length === 0) {
        const colorCount = this.options.color ?? 0;
        for (let i = 0; i < colorCount; i++) {
          const opt: any = {
            wrapS: this.gl.CLAMP_TO_EDGE,
            wrapT: this.gl.CLAMP_TO_EDGE,
            minFilter: this.gl.LINEAR,
            magFilter: this.gl.LINEAR,
            type: this.gl.UNSIGNED_BYTE,
            format: this.gl.RGBA,
            flipY: false,
            generateMipmaps: false,
            ...options,
          };
          let texture: Texture;
          if (opt.data) {
            texture = new DataTexture(renderer, opt);
          } else {
            texture = new Texture(
              renderer,
              omit<TextureOptions & RenderTargetOptions, keyof RenderTargetOptions>(opt, [
                'data',
                'name',
                'attachments',
                'depthTexture',
              ]),
            );
          }
          this.#ownedResources.add(texture);
          attachments.push([this.gl.COLOR_ATTACHMENT0 + i, texture]);
        }
        if (
          options.depthTexture &&
          (renderer.isWebGL2 ||
            // 此扩展仅适用于WebGL1上下文。在WebGL2 中，此扩展的功能默认在 WebGL2 上下文中可用。WebGL2 中的常量是 gl.UNSIGNED_INT_24_8
            // @link https://developer.mozilla.org/en-US/docs/Web/API/WEBGL_depth_texture
            (!renderer.isWebGL2 && renderer.gl.getExtension('WEBGL_depth_texture')))
        ) {
          const texture = new Texture(renderer, {
            width: this.width,
            height: this.height,
            minFilter: this.gl.NEAREST,
            magFilter: this.gl.NEAREST,
            format: this.gl.DEPTH_COMPONENT,
            internalFormat: renderer.isWebGL2 ? this.gl.DEPTH_COMPONENT16 : this.gl.DEPTH_COMPONENT,
            type: this.gl.UNSIGNED_INT,
            generateMipmaps: false,
          });
          this.#ownedResources.add(texture);
          attachments.push([this.gl.DEPTH_ATTACHMENT, texture]);
        } else {
          const { depth, stencil } = options;
          if (depth && !stencil) {
            const renderBuffer = new RenderBuffer(renderer, {
              format: this.gl.DEPTH_COMPONENT16,
              width: this.width,
              height: this.height,
            });
            this.#ownedResources.add(renderBuffer);
            attachments.push([this.gl.DEPTH_ATTACHMENT, renderBuffer]);
          } else if (stencil && !depth) {
            const renderBuffer = new RenderBuffer(renderer, {
              format: this.gl.STENCIL_INDEX8,
              width: this.width,
              height: this.height,
            });
            this.#ownedResources.add(renderBuffer);
            attachments.push([this.gl.STENCIL_ATTACHMENT, renderBuffer]);
          } else if (depth && stencil) {
            const format =
              renderer.isWebGL2 && (this.gl as WebGL2RenderingContext).DEPTH24_STENCIL8
                ? (this.gl as WebGL2RenderingContext).DEPTH24_STENCIL8
                : this.gl.DEPTH_STENCIL;
            const renderBuffer = new RenderBuffer(renderer, {
              format,
              width: this.width,
              height: this.height,
            });
            this.#ownedResources.add(renderBuffer);
            attachments.push([this.gl.DEPTH_STENCIL_ATTACHMENT, renderBuffer]);
          }
        }
      }
      this.create(attachments);
    } catch (error) {
      this.#releaseFailedConstruction();
      throw error;
    }
  }

  #releaseFailedConstruction() {
    try {
      this.delete();
    } catch {
      // preserve original construction error
    }
    this.#ownedResources.forEach((resource) => {
      try {
        resource.destroy();
      } catch {
        // preserve original construction error
      }
    });
    this.#ownedResources.clear();
    this.#textures.clear();
    this.#renderBuffers.clear();
    this.drawBuffers = [];
  }

  get texture() {
    return this.#textures.values().next().value;
  }

  /**
   * 设置清屏颜色值
   * @param colors
   */
  set clearColors(colors) {
    this.#clearColors = colors;
  }

  /**
   * 获取清屏颜色值
   */
  get clearColors() {
    return this.#clearColors;
  }

  /**
   * 设置清除深度缓冲区的深度值
   * @param depth 深度值
   */
  set clearDepth(depth) {
    this.#clearDepth = depth;
  }

  /**
   * 获取深度缓冲区的深度值
   */
  get clearDepth() {
    return this.#clearDepth;
  }

  /**
   * 设置清除模版缓冲区的默认值
   * @param stencil 模版缓冲区默认值
   */
  set clearStencil(stencil) {
    this.#clearStencil = stencil;
  }

  /**
   * 获取缓冲区的默认值
   */
  get clearStencil() {
    return this.#clearStencil;
  }

  /**
   * 读取当前绑定的 FBO（在作用域内影子状态可信时直接复用，否则查询真实 GL 绑定；WebGL2 区分 DRAW/READ 避免重复查询）
   */
  #readPreviousFramebuffers(): {
    draw: WebGLFramebuffer | null;
    read: WebGLFramebuffer | null;
    hasSeparate: boolean;
  } {
    const gl = this.gl as any;
    const hasSeparate =
      typeof gl.DRAW_FRAMEBUFFER === 'number' && typeof gl.READ_FRAMEBUFFER === 'number';
    const st = this.rendererState.state;

    if (
      hasActiveGLStateScope(this.renderer) &&
      st.drawFramebuffer !== undefined &&
      (!hasSeparate || st.readFramebuffer !== undefined)
    ) {
      const draw = st.drawFramebuffer ?? null;
      const read = hasSeparate ? st.readFramebuffer ?? null : draw;
      return { draw, read, hasSeparate };
    }

    if (typeof gl.getParameter === 'function') {
      if (
        hasSeparate &&
        typeof gl.DRAW_FRAMEBUFFER_BINDING === 'number' &&
        typeof gl.READ_FRAMEBUFFER_BINDING === 'number'
      ) {
        const rawDraw = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING);
        const rawRead = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
        const draw = rawDraw === null || typeof rawDraw === 'object' ? rawDraw : null;
        const read = rawRead === null || typeof rawRead === 'object' ? rawRead : null;
        return { draw, read, hasSeparate };
      }

      const fb = gl.getParameter(gl.FRAMEBUFFER_BINDING);
      const bound: WebGLFramebuffer | null = fb === null || typeof fb === 'object' ? fb : null;
      return { draw: bound, read: bound, hasSeparate };
    }

    const draw = (st.drawFramebuffer !== undefined ? st.drawFramebuffer : st.framebuffer) ?? null;
    const read = (st.readFramebuffer !== undefined ? st.readFramebuffer : st.framebuffer) ?? null;
    return { draw, read, hasSeparate };
  }

  #restorePreviousFramebuffers(prev: {
    draw: WebGLFramebuffer | null;
    read: WebGLFramebuffer | null;
    hasSeparate: boolean;
  }) {
    const gl = this.gl as any;
    if (prev.hasSeparate && prev.draw !== prev.read) {
      this.rendererState.bindFramebuffer({ target: gl.DRAW_FRAMEBUFFER, buffer: prev.draw });
      this.rendererState.bindFramebuffer({ target: gl.READ_FRAMEBUFFER, buffer: prev.read });
    } else {
      this.rendererState.bindFramebuffer({ target: gl.FRAMEBUFFER, buffer: prev.draw });
    }
  }

  /**
   * 创建帧缓冲关联对象
   * @param attachments
   */
  create(attachments: Attachment[]) {
    if (!this.handle) {
      throw new Error(
        `RenderTarget(${
          this.name || this.id
        }): no framebuffer handle; refusing to attach to default framebuffer`,
      );
    }

    this.#clearColors = [];
    this.#clearDepth = 1;
    this.#clearStencil = 0;
    this.#hasDepthAttachment = false;
    this.#hasStencilAttachment = false;
    this.drawBuffers = [];

    const colorAttachBase = this.gl.COLOR_ATTACHMENT0;
    const colorAttachMax = colorAttachBase + 15;
    const colorSlots: Array<number | undefined> = [];

    for (const attachment of attachments) {
      const attach = attachment[0];
      const target = attachment[1];
      const isColorAttachment = attach >= colorAttachBase && attach <= colorAttachMax;
      if (attach === this.gl.DEPTH_ATTACHMENT || attach === this.gl.DEPTH_STENCIL_ATTACHMENT) {
        this.#hasDepthAttachment = true;
      }
      if (attach === this.gl.STENCIL_ATTACHMENT || attach === this.gl.DEPTH_STENCIL_ATTACHMENT) {
        this.#hasStencilAttachment = true;
      }
      if (target instanceof RenderBuffer) {
        this.#renderBuffers.set(attach, target);
      } else if (target instanceof Texture) {
        this.#textures.set(attach, target);
      }
      if (isColorAttachment) {
        const slot = attach - colorAttachBase;
        colorSlots[slot] = attach;
        this.#clearColors[slot] = [0, 0, 0, 0];
      }
    }

    const noneEnum = typeof this.gl.NONE === 'number' ? this.gl.NONE : 0;
    for (let i = 0; i < colorSlots.length; i++) {
      this.drawBuffers.push(colorSlots[i] !== undefined ? (colorSlots[i] as number) : noneEnum);
    }

    this.drawBuffersChanged = true;
    const prevFbos = this.#readPreviousFramebuffers();
    this.bind();

    try {
      /**
       * 将渲染缓冲区关联到帧缓冲区
       */
      this.#renderBuffers.forEach((rbo, attachment) => {
        this.gl.framebufferRenderbuffer(
          this.gl.FRAMEBUFFER,
          attachment,
          this.gl.RENDERBUFFER,
          rbo.handle,
        );
      });

      /**
       * 将纹理缓冲区与帧缓冲区关联
       */
      this.#textures.forEach((texture, attachment) => {
        this.gl.framebufferTexture2D(
          this.gl.FRAMEBUFFER,
          attachment,
          this.gl.TEXTURE_2D,
          texture.handle,
          0,
        );
      });

      if (
        this.drawBuffers.length > 1 ||
        (this.drawBuffers.length === 1 && this.drawBuffers[0] !== colorAttachBase)
      ) {
        // drawBuffers 必须在绑定当前 FBO 之后调用，避免改写宿主 FBO 的绘制缓冲配置
        if (this.renderer.isWebGL2) {
          (this.gl as WebGL2RenderingContext).drawBuffers(this.drawBuffers);
        } else {
          const ext = (this.renderer.extension('WEBGL_draw_buffers') ||
            this.gl.getExtension('WEBGL_draw_buffers')) as WEBGL_draw_buffers;
          if (ext && ext.drawBuffersWEBGL) {
            ext.drawBuffersWEBGL(this.drawBuffers);
          } else {
            throw new Error(
              'Please open the corresponding extension [WEBGL_draw_buffers](https://developer.mozilla.org/en-US/docs/Web/API/WEBGL_draw_buffers#browser_compatibility) and check whether the browser supports it',
            );
          }
        }
      }

      const status = this.gl.checkFramebufferStatus(this.gl.FRAMEBUFFER);
      if (status !== this.gl.FRAMEBUFFER_COMPLETE) {
        const details = attachments
          .map(([point, resource]) => {
            if (resource instanceof Texture) {
              return `0x${point.toString(16)}:Texture(format=0x${Number(
                resource.options.format,
              ).toString(16)}, internalFormat=0x${Number(resource.options.internalFormat).toString(
                16,
              )}, type=0x${Number(resource.options.type).toString(16)}, size=${resource.width}x${
                resource.height
              })`;
            }
            return `0x${point.toString(16)}:RenderBuffer(${resource.width}x${resource.height})`;
          })
          .join(', ');

        let reason = `Framebuffer is incomplete (status 0x${status.toString(16)})`;
        switch (status) {
          case this.gl.FRAMEBUFFER_INCOMPLETE_ATTACHMENT:
            reason =
              'The attachment types are mismatched or not all framebuffer attachment points are framebuffer attachment complete';
            break;
          case this.gl.FRAMEBUFFER_INCOMPLETE_MISSING_ATTACHMENT:
            reason = 'There is no attachment';
            break;
          case this.gl.FRAMEBUFFER_INCOMPLETE_DIMENSIONS:
            reason = 'Height and width of the attachment are not the same.';
            break;
          case this.gl.FRAMEBUFFER_UNSUPPORTED:
            reason =
              'The format of the attachment is not supported or if depth and stencil attachments are not the same renderbuffer';
            break;
        }
        throw new Error(
          `RenderTarget(${this.name || this.id}): ${reason} (status 0x${status.toString(
            16,
          )}). Attachments: ${details}`,
        );
      }
    } finally {
      this.#restorePreviousFramebuffers(prevFbos);
    }

    return this.handle;
  }

  /**
   * 清空此帧缓冲区（确保写掩码可用并在结束后恢复原 FBO 与写掩码）
   */
  clear() {
    const prevFbos = this.#readPreviousFramebuffers();
    const state = this.rendererState;
    const prevColorMask = Array.isArray(state.state.colorMask)
      ? ([...state.state.colorMask] as [boolean, boolean, boolean, boolean])
      : undefined;
    const prevDepthMask = state.state.depthMask;
    const prevStencilMaskFront = state.state.stencil?.maskFront;
    const prevStencilMaskBack = state.state.stencil?.maskBack;

    this.bind();
    let touchedColorMask = false;
    let touchedDepthMask = false;
    let touchedStencilMask = false;

    try {
      let flags = 0;

      if (this.clearColors.length > 0 && this.clearColors[0]) {
        const color = this.clearColors[0];
        if (
          !prevColorMask ||
          !prevColorMask[0] ||
          !prevColorMask[1] ||
          !prevColorMask[2] ||
          !prevColorMask[3]
        ) {
          state.setColorMask(true, true, true, true);
          touchedColorMask = true;
        }
        state.setClearColor({ r: color[0], g: color[1], b: color[2], a: color[3] }, color[3]);
        flags |= this.gl.COLOR_BUFFER_BIT;
      }
      if (this.#hasDepthAttachment && isNumber(this.#clearDepth)) {
        if (prevDepthMask !== true) {
          state.setDepthMask(true);
          touchedDepthMask = true;
        }
        state.setClearDepth(this.#clearDepth);
        flags |= this.gl.DEPTH_BUFFER_BIT;
      }
      if (this.#hasStencilAttachment && isNumber(this.#clearStencil)) {
        if (prevStencilMaskFront !== 0xff || prevStencilMaskBack !== 0xff) {
          state.setStencilMask(0xff);
          touchedStencilMask = true;
        }
        state.setClearStencil(this.#clearStencil);
        flags |= this.gl.STENCIL_BUFFER_BIT;
      }

      if (flags) {
        this.gl.clear(flags);
      }
    } finally {
      if (touchedColorMask && prevColorMask) {
        state.setColorMask(prevColorMask[0], prevColorMask[1], prevColorMask[2], prevColorMask[3]);
      }
      if (touchedDepthMask && typeof prevDepthMask === 'boolean') {
        state.setDepthMask(prevDepthMask);
      }
      if (touchedStencilMask) {
        if (prevStencilMaskFront !== undefined && prevStencilMaskFront === prevStencilMaskBack) {
          state.setStencilMask(prevStencilMaskFront);
        } else {
          if (prevStencilMaskFront !== undefined && typeof this.gl.FRONT === 'number') {
            state.setStencilMask(prevStencilMaskFront, this.gl.FRONT);
          }
          if (prevStencilMaskBack !== undefined && typeof this.gl.BACK === 'number') {
            state.setStencilMask(prevStencilMaskBack, this.gl.BACK);
          }
        }
      }
      this.#restorePreviousFramebuffers(prevFbos);
    }
  }

  getTexture(key) {
    return this.#textures.get(key);
  }

  /**
   * 重新设置此帧缓冲区的大小
   * @param width 宽度
   * @param height 高度
   */
  resize(width: number, height: number) {
    if (this.width !== width || this.height !== height) {
      this.width = width;
      this.height = height;
      this.#textures.forEach((texture: Texture) => {
        if (texture.width !== width || texture.height !== height) {
          texture.width = width;
          texture.height = height;
          texture.needsUpdate = true;
          texture.update();
        }
      });
      this.#renderBuffers.forEach((rbo) => {
        rbo.resize(width, height);
      });
      this.viewport.set(0, 0, width, height);
    }
  }

  /**
   * 绑定帧缓冲区
   * @param fbo 如果未传入 `fbo`，默认是 `gl.FRAMEBUFFER`
   */
  bind(fbo = this.gl.FRAMEBUFFER) {
    this.rendererState.bindFramebuffer({
      target: fbo,
      buffer: this.handle,
    });
  }

  /**
   * 解绑帧缓冲区
   * @param fbo 如果未传入 `fbo`，默认是 `gl.FRAMEBUFFER`
   */
  unbind(fbo = this.gl.FRAMEBUFFER) {
    this.rendererState.bindFramebuffer({
      target: fbo,
      buffer: null,
    });
  }

  // eslint-disable-next-line @typescript-eslint/no-empty-function
  removeStats() {}

  /**
   * 销毁此 `RenderTarget`
   * - 仅销毁内部自有创建的纹理和渲染缓冲区（外部传入的借用附件不销毁）
   * - 销毁帧缓冲区
   */
  destroy() {
    const handle = this.handle;
    this.#ownedResources.forEach((resource) => {
      resource.destroy();
    });
    this.#ownedResources.clear();
    this.#textures.clear();
    this.#renderBuffers.clear();
    this.#hasDepthAttachment = false;
    this.#hasStencilAttachment = false;
    this.delete();

    if (handle && this.rendererState?.state) {
      const st = this.rendererState.state;
      let cleared = false;
      if (st.drawFramebuffer === handle) {
        st.drawFramebuffer = null;
        cleared = true;
      }
      if (st.readFramebuffer === handle) {
        st.readFramebuffer = null;
        cleared = true;
      }
      if (st.framebuffer === handle || cleared) {
        st.framebuffer =
          st.drawFramebuffer === st.readFramebuffer
            ? st.drawFramebuffer ?? null
            : (undefined as any);
      }
    }
  }

  /**
   * 创建帧缓冲区
   */
  createHandle() {
    return this.gl.createFramebuffer();
  }

  /**
   * 移除帧缓冲区
   */
  deleteHandle() {
    if (this.handle) {
      this.gl.deleteFramebuffer(this.handle);
    }
  }

  /**
   * 将此实例转换为字符串标识
   */
  toString(): string {
    return `RenderTarget(${this.id},${this.width}x${this.height})`;
  }
}
