---
id: "RendererOptions"
title: "Interface: RendererOptions"
sidebar_label: "RendererOptions"
sidebar_position: 0
custom_edit_url: null
---

## Properties

### dpr

• **dpr**: `number`

指定 `devicePixelRatio`

#### Defined in

[src/core/Renderer.ts:80](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Renderer.ts#L80)

___

### autoClear

• **autoClear**: `boolean`

指定是否开启自动清除

#### Defined in

[src/core/Renderer.ts:85](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Renderer.ts#L85)

___

### depth

• **depth**: `boolean`

指定是否开启深度检测

#### Defined in

[src/core/Renderer.ts:90](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Renderer.ts#L90)

___

### alpha

• **alpha**: `boolean`

指定画布是否包含alpha缓冲区，仅在传入的是 `canvas` 对象时有用

#### Defined in

[src/core/Renderer.ts:95](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Renderer.ts#L95)

___

### antialias

• **antialias**: `boolean`

指定是否开启抗锯齿，仅在传入的是 `canvas` 对象时有用

#### Defined in

[src/core/Renderer.ts:100](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Renderer.ts#L100)

___

### stencil

• **stencil**: `boolean`

指定是否开启模板缓冲区

#### Defined in

[src/core/Renderer.ts:105](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Renderer.ts#L105)

___

### powerPreference

• **powerPreference**: `WebGLPowerPreference`

指定GPU的性能配置，仅在传入的是 `canvas` 对象时有用

#### Defined in

[src/core/Renderer.ts:110](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Renderer.ts#L110)

___

### premultipliedAlpha

• **premultipliedAlpha**: `boolean`

指定是否开启预乘alpha

#### Defined in

[src/core/Renderer.ts:115](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Renderer.ts#L115)

___

### preserveDrawingBuffer

• **preserveDrawingBuffer**: `boolean`

是否开启绘制缓冲区，仅在传入的是 `canvas` 对象时有用

#### Defined in

[src/core/Renderer.ts:120](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Renderer.ts#L120)

___

### requestWebGl2

• **requestWebGl2**: `boolean`

获取 `webgl2` 实例，仅在传入的是 `canvas` 对象时有用

#### Defined in

[src/core/Renderer.ts:125](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Renderer.ts#L125)

___

### frustumCull

• **frustumCull**: `boolean`

是否开启视锥剔除，默认不开启

#### Defined in

[src/core/Renderer.ts:129](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Renderer.ts#L129)

___

### extensions

• **extensions**: `ExternalExtensionKeys`[]

WebGL 上下文支持的扩展列表。默认 []

#### Defined in

[src/core/Renderer.ts:134](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Renderer.ts#L134)
