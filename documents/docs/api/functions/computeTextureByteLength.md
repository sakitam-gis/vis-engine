---
id: "computeTextureByteLength"
title: "Function: computeTextureByteLength"
sidebar_label: "computeTextureByteLength"
sidebar_position: 0
custom_edit_url: null
---

▸ **computeTextureByteLength**(`gl`, `width`, `height`, `depth`, `format`, `internalFormat`, `type`, `hasMipmaps?`): `number`

估算纹理占用的 GPU 显存字节数（含可选 mipmap 链开销）

#### Parameters

| Name | Type | Default value |
| :------ | :------ | :------ |
| `gl` | `WebGLRenderingContext` \| `WebGL2RenderingContext` | `undefined` |
| `width` | `number` | `undefined` |
| `height` | `number` | `undefined` |
| `depth` | `number` | `undefined` |
| `format` | `number` | `undefined` |
| `internalFormat` | `number` | `undefined` |
| `type` | `number` | `undefined` |
| `hasMipmaps` | `boolean` | `false` |

#### Returns

`number`

#### Defined in

[src/core/Texture.ts:140](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Texture.ts#L140)
