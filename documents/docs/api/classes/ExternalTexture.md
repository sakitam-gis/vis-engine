---
id: "ExternalTexture"
title: "Class: ExternalTexture"
sidebar_label: "ExternalTexture"
sidebar_position: 0
custom_edit_url: null
---

Zero-copy wrapper for a host-owned `WebGLTexture` (e.g. Mapbox/MapLibre DEM or depth textures).
Never allocates (`gl.createTexture`), configures (`texParameteri`/`texImage2D`), or frees (`gl.deleteTexture`)
the underlying GPU texture.

## Hierarchy

- [`Texture`](Texture.md)

  ↳ **`ExternalTexture`**

## Constructors

### constructor

• **new ExternalTexture**(`renderer`, `handle?`, `width?`, `height?`, `target?`): [`ExternalTexture`](ExternalTexture.md)

#### Parameters

| Name | Type | Default value |
| :------ | :------ | :------ |
| `renderer` | [`Renderer`](Renderer.md) | `undefined` |
| `handle` | ``null`` \| `WebGLTexture` | `null` |
| `width` | `number` | `1` |
| `height` | `number` | `1` |
| `target` | `number` | `renderer.gl.TEXTURE_2D` |

#### Returns

[`ExternalTexture`](ExternalTexture.md)

#### Overrides

[Texture](Texture.md).[constructor](Texture.md#constructor)

#### Defined in

[src/core/ExternalTexture.ts:10](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/ExternalTexture.ts#L10)

## Properties

### renderer

• **renderer**: [`Renderer`](Renderer.md)

#### Inherited from

[Texture](Texture.md).[renderer](Texture.md#renderer)

#### Defined in

[src/core/Base.ts:7](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Base.ts#L7)

___

### id

• **id**: `string`

#### Inherited from

[Texture](Texture.md).[id](Texture.md#id)

#### Defined in

[src/core/Resource.ts:21](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Resource.ts#L21)

___

### name

• **name**: `WithUndef`\<`string`\>

#### Inherited from

[Texture](Texture.md).[name](Texture.md#name)

#### Defined in

[src/core/Resource.ts:23](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Resource.ts#L23)

___

### userData

• **userData**: `any`

#### Inherited from

[Texture](Texture.md).[userData](Texture.md#userdata)

#### Defined in

[src/core/Resource.ts:25](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Resource.ts#L25)

___

### byteLength

• **byteLength**: `number`

#### Inherited from

[Texture](Texture.md).[byteLength](Texture.md#bytelength)

#### Defined in

[src/core/Resource.ts:28](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Resource.ts#L28)

___

### options

• **options**: `Partial`\<[`TextureOptions`](../interfaces/TextureOptions.md)\>

#### Inherited from

[Texture](Texture.md).[options](Texture.md#options)

#### Defined in

[src/core/Resource.ts:30](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Resource.ts#L30)

___

### needsUpdate

• **needsUpdate**: `boolean` = `false`

设置纹理是否需要更新，一般我们会在纹理数据或者配置变更时将此配置项设置为 `true`
这样会在下一次渲染时应用对应的纹理数据和配置。

#### Inherited from

[Texture](Texture.md).[needsUpdate](Texture.md#needsupdate)

#### Defined in

[src/core/Texture.ts:275](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Texture.ts#L275)

___

### textureUnit

• **textureUnit**: `number` = `0`

设置纹理单位

#### Inherited from

[Texture](Texture.md).[textureUnit](Texture.md#textureunit)

#### Defined in

[src/core/Texture.ts:280](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Texture.ts#L280)

___

### image

• **image**: `any`

纹理数据

#### Inherited from

[Texture](Texture.md).[image](Texture.md#image)

#### Defined in

[src/core/Texture.ts:285](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Texture.ts#L285)

___

### width

• **width**: `number`

纹理宽度

#### Inherited from

[Texture](Texture.md).[width](Texture.md#width)

#### Defined in

[src/core/Texture.ts:290](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Texture.ts#L290)

___

### height

• **height**: `number`

纹理高度

#### Inherited from

[Texture](Texture.md).[height](Texture.md#height)

#### Defined in

[src/core/Texture.ts:295](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Texture.ts#L295)

___

### target

• **target**: `number`

`texImage2D` target

#### Inherited from

[Texture](Texture.md).[target](Texture.md#target)

#### Defined in

[src/core/Texture.ts:300](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Texture.ts#L300)

## Accessors

### gl

• `get` **gl**(): `WebGLRenderingContext` \| `WebGL2RenderingContext`

获取 `webgl` 实例

#### Returns

`WebGLRenderingContext` \| `WebGL2RenderingContext`

#### Inherited from

Texture.gl

#### Defined in

[src/core/Base.ts:16](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Base.ts#L16)

___

### rendererState

• `get` **rendererState**(): [`State`](State.md)

获取渲染状态

#### Returns

[`State`](State.md)

#### Inherited from

Texture.rendererState

#### Defined in

[src/core/Base.ts:23](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Base.ts#L23)

___

### handle

• `get` **handle**(): `any`

#### Returns

`any`

#### Inherited from

Texture.handle

#### Defined in

[src/core/Resource.ts:47](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Resource.ts#L47)

## Methods

### setExternalHandle

▸ **setExternalHandle**(`handle`, `width?`, `height?`): `this`

#### Parameters

| Name | Type |
| :------ | :------ |
| `handle` | ``null`` \| `WebGLTexture` |
| `width?` | `number` |
| `height?` | `number` |

#### Returns

`this`

#### Defined in

[src/core/ExternalTexture.ts:42](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/ExternalTexture.ts#L42)

___

### setData

▸ **setData**(`_image`, `_width?`, `_height?`): `void`

设置纹理数据

#### Parameters

| Name | Type | Description |
| :------ | :------ | :------ |
| `_image` | `any` | 纹理数据 |
| `_width` | `number` | 纹理宽度，默认为原始宽度 |
| `_height` | `number` | 纹理高度，默认为原始高度 |

#### Returns

`void`

#### Overrides

[Texture](Texture.md).[setData](Texture.md#setdata)

#### Defined in

[src/core/ExternalTexture.ts:58](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/ExternalTexture.ts#L58)

___

### setOptions

▸ **setOptions**(`_options`): `void`

设置纹理配置（默认进行合并）

#### Parameters

| Name | Type | Description |
| :------ | :------ | :------ |
| `_options` | `Partial`\<[`TextureOptions`](../interfaces/TextureOptions.md)\> | 配置项 |

#### Returns

`void`

#### Overrides

[Texture](Texture.md).[setOptions](Texture.md#setoptions)

#### Defined in

[src/core/ExternalTexture.ts:63](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/ExternalTexture.ts#L63)

___

### update

▸ **update**(`units?`): `void`

更新纹理数据或者纹理相关配置

#### Parameters

| Name | Type | Default value | Description |
| :------ | :------ | :------ | :------ |
| `units` | `number` | `0` | 纹理单位，默认为 0 |

#### Returns

`void`

#### Overrides

[Texture](Texture.md).[update](Texture.md#update)

#### Defined in

[src/core/ExternalTexture.ts:67](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/ExternalTexture.ts#L67)

___

### createHandle

▸ **createHandle**(): `any`

#### Returns

`any`

#### Overrides

Texture.createHandle

#### Defined in

[src/core/ExternalTexture.ts:78](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/ExternalTexture.ts#L78)

___

### deleteHandle

▸ **deleteHandle**(): `void`

#### Returns

`void`

#### Overrides

Texture.deleteHandle

#### Defined in

[src/core/ExternalTexture.ts:83](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/ExternalTexture.ts#L83)

___

### destroy

▸ **destroy**(): `void`

销毁纹理（仅清理影子缓存槽位并交由 `gl.deleteTexture` 自动解绑自身，避免切纹理单元误解绑其他或宿主纹理）

#### Returns

`void`

#### Overrides

[Texture](Texture.md).[destroy](Texture.md#destroy)

#### Defined in

[src/core/ExternalTexture.ts:85](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/ExternalTexture.ts#L85)

___

### swapHandle

▸ **swapHandle**(`handle`): `void`

交换为新的 `handle`（一般我们会用在虚拟 webgl 环境中）

#### Parameters

| Name | Type |
| :------ | :------ |
| `handle` | `any` |

#### Returns

`void`

#### Inherited from

[Texture](Texture.md).[swapHandle](Texture.md#swaphandle)

#### Defined in

[src/core/Resource.ts:55](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Resource.ts#L55)

___

### restoreHandle

▸ **restoreHandle**(): `void`

恢复为原有 `handle`

#### Returns

`void`

#### Inherited from

[Texture](Texture.md).[restoreHandle](Texture.md#restorehandle)

#### Defined in

[src/core/Resource.ts:63](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Resource.ts#L63)

___

### delete

▸ **delete**(`«destructured»?`): [`ExternalTexture`](ExternalTexture.md)

#### Parameters

| Name | Type | Default value |
| :------ | :------ | :------ |
| `«destructured»` | `Object` | `{}` |
| › `deleteChildren` | `undefined` \| `boolean` | `false` |

#### Returns

[`ExternalTexture`](ExternalTexture.md)

#### Inherited from

[Texture](Texture.md).[delete](Texture.md#delete)

#### Defined in

[src/core/Resource.ts:74](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Resource.ts#L74)

___

### fromSrc

▸ **fromSrc**(`url`): `Promise`\<`unknown`\>

从 Url 设置纹理对象的数据，会默认标记为需要更新 `needsUpdate = true`

#### Parameters

| Name | Type |
| :------ | :------ |
| `url` | `string` |

#### Returns

`Promise`\<`unknown`\>

#### Inherited from

[Texture](Texture.md).[fromSrc](Texture.md#fromsrc)

#### Defined in

[src/core/Texture.ts:371](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Texture.ts#L371)

___

### bind

▸ **bind**(`unit?`): `void`

绑定纹理

#### Parameters

| Name | Type | Description |
| :------ | :------ | :------ |
| `unit` | `number` | 纹理单位，默认为 `this.textureUnit` |

#### Returns

`void`

#### Inherited from

[Texture](Texture.md).[bind](Texture.md#bind)

#### Defined in

[src/core/Texture.ts:627](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Texture.ts#L627)

___

### unbind

▸ **unbind**(): `void`

解绑纹理（经影子状态机切换活动纹理单元，避免 activeTextureUnit 与真实状态失步）

#### Returns

`void`

#### Inherited from

[Texture](Texture.md).[unbind](Texture.md#unbind)

#### Defined in

[src/core/Texture.ts:644](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Texture.ts#L644)

___

### removeStats

▸ **removeStats**(): `void`

移除相关状态

#### Returns

`void`

#### Inherited from

[Texture](Texture.md).[removeStats](Texture.md#removestats)

#### Defined in

[src/core/Texture.ts:669](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Texture.ts#L669)

___

### toString

▸ **toString**(): `string`

获取字符串数据

#### Returns

`string`

#### Inherited from

[Texture](Texture.md).[toString](Texture.md#tostring)

#### Defined in

[src/core/Texture.ts:696](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Texture.ts#L696)
