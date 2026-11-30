---
id: "Geometry"
title: "Class: Geometry"
sidebar_label: "Geometry"
sidebar_position: 0
custom_edit_url: null
---

几何体对象，包含了顶点位置，面片索引、法向量、颜色值、UV 坐标和自定义缓存属性值等，这些数据最终会上传到`GPU`中。

示例代码：

```ts
const geometry = new ve.Geometry(renderer, {
    position: {
      size: 3,
      data: new Float32Array([
        -0.5, 0.5, 0,
        -0.5, -0.5, 0,
        0.5, 0.5, 0,
        0.5, -0.5, 0
      ])
    },
    uv: {
      size: 2,
      data: new Float32Array([0, 1, 1, 1, 0, 0, 1, 0])
    },
    index: {
      data: new Uint16Array([0, 1, 2, 1, 3, 2])
    },
  });
```

## Hierarchy

- `default`

  ↳ **`Geometry`**

  ↳↳ [`Box`](Box.md)

  ↳↳ [`Plane`](Plane.md)

## Constructors

### constructor

• **new Geometry**(`renderer`, `attributes?`): [`Geometry`](Geometry.md)

#### Parameters

| Name | Type | Description |
| :------ | :------ | :------ |
| `renderer` | [`Renderer`](Renderer.md) | 渲染器 |
| `attributes` | [`Attributes`](../interfaces/Attributes.md) | 属性信息（顶点数据） |

#### Returns

[`Geometry`](Geometry.md)

#### Overrides

Base.constructor

#### Defined in

[src/core/Geometry.ts:65](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Geometry.ts#L65)

## Properties

### renderer

• **renderer**: [`Renderer`](Renderer.md)

#### Inherited from

Base.renderer

#### Defined in

[src/core/Base.ts:7](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Base.ts#L7)

___

### drawRange

• **drawRange**: `any`

#### Defined in

[src/core/Geometry.ts:53](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Geometry.ts#L53)

___

### instancedCount

• **instancedCount**: `number`

#### Defined in

[src/core/Geometry.ts:55](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Geometry.ts#L55)

___

### isInstanced

• **isInstanced**: `boolean`

#### Defined in

[src/core/Geometry.ts:57](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Geometry.ts#L57)

___

### drawMode

• **drawMode**: `number`

#### Defined in

[src/core/Geometry.ts:59](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Geometry.ts#L59)

## Accessors

### gl

• `get` **gl**(): `WebGLRenderingContext` \| `WebGL2RenderingContext`

获取 `webgl` 实例

#### Returns

`WebGLRenderingContext` \| `WebGL2RenderingContext`

#### Inherited from

Base.gl

#### Defined in

[src/core/Base.ts:16](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Base.ts#L16)

___

### rendererState

• `get` **rendererState**(): [`State`](State.md)

获取渲染状态

#### Returns

[`State`](State.md)

#### Inherited from

Base.rendererState

#### Defined in

[src/core/Base.ts:23](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Base.ts#L23)

___

### id

• `get` **id**(): `string`

获取当前几何体数据的唯一标识

#### Returns

`string`

#### Defined in

[src/core/Geometry.ts:105](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Geometry.ts#L105)

___

### attributes

• `get` **attributes**(): `Map`\<`string`, [`BufferAttribute`](BufferAttribute.md)\>

获取全部的属性信息

#### Returns

`Map`\<`string`, [`BufferAttribute`](BufferAttribute.md)\>

#### Defined in

[src/core/Geometry.ts:112](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Geometry.ts#L112)

___

### attributesData

• `get` **attributesData**(): [`Attributes`](../interfaces/Attributes.md)

获取属性数据

#### Returns

[`Attributes`](../interfaces/Attributes.md)

#### Defined in

[src/core/Geometry.ts:119](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Geometry.ts#L119)

___

### index

• `get` **index**(): `undefined` \| [`BufferAttribute`](BufferAttribute.md)

获取顶点索引属性

#### Returns

`undefined` \| [`BufferAttribute`](BufferAttribute.md)

#### Defined in

[src/core/Geometry.ts:136](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Geometry.ts#L136)

___

### bounds

• `get` **bounds**(): `any`

获取当前几何体的包围盒

#### Returns

`any`

#### Defined in

[src/core/Geometry.ts:143](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Geometry.ts#L143)

• `set` **bounds**(`bounds`): `void`

手动设置包围盒，一般我们只需要内部计算

#### Parameters

| Name | Type |
| :------ | :------ |
| `bounds` | `any` |

#### Returns

`void`

#### Defined in

[src/core/Geometry.ts:151](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Geometry.ts#L151)

## Methods

### addAttribute

▸ **addAttribute**(`name`, `attribute`): `void`

添加对应的属性信息（顶点数据）

#### Parameters

| Name | Type |
| :------ | :------ |
| `name` | `string` |
| `attribute` | [`BufferAttribute`](BufferAttribute.md) |

#### Returns

`void`

#### Defined in

[src/core/Geometry.ts:189](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Geometry.ts#L189)

___

### getAttribute

▸ **getAttribute**(`name`): `undefined` \| [`BufferAttribute`](BufferAttribute.md)

获取对应的属性信息（顶点数据）

#### Parameters

| Name | Type |
| :------ | :------ |
| `name` | `any` |

#### Returns

`undefined` \| [`BufferAttribute`](BufferAttribute.md)

#### Defined in

[src/core/Geometry.ts:227](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Geometry.ts#L227)

___

### setAttributeData

▸ **setAttributeData**(`name`, `data`): `void`

设置对应的属性数据

#### Parameters

| Name | Type |
| :------ | :------ |
| `name` | `any` |
| `data` | `any` |

#### Returns

`void`

#### Defined in

[src/core/Geometry.ts:236](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Geometry.ts#L236)

___

### updateAttribute

▸ **updateAttribute**(`attribute`): `void`

更新顶点属性数据

#### Parameters

| Name | Type |
| :------ | :------ |
| `attribute` | `any` |

#### Returns

`void`

#### Defined in

[src/core/Geometry.ts:248](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Geometry.ts#L248)

___

### removeAttribute

▸ **removeAttribute**(`attribute`): `void`

移除属性信息

#### Parameters

| Name | Type |
| :------ | :------ |
| `attribute` | `any` |

#### Returns

`void`

#### Defined in

[src/core/Geometry.ts:276](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Geometry.ts#L276)

___

### setIndex

▸ **setIndex**(`index`): `void`

设置顶点索引数据

#### Parameters

| Name | Type |
| :------ | :------ |
| `index` | `any` |

#### Returns

`void`

#### Defined in

[src/core/Geometry.ts:289](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Geometry.ts#L289)

___

### setVertices

▸ **setVertices**(`data`): `void`

设置顶点数据

#### Parameters

| Name | Type |
| :------ | :------ |
| `data` | `any` |

#### Returns

`void`

#### Defined in

[src/core/Geometry.ts:308](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Geometry.ts#L308)

___

### setNormals

▸ **setNormals**(`data`): `void`

设置顶点法向量数据

#### Parameters

| Name | Type |
| :------ | :------ |
| `data` | `any` |

#### Returns

`void`

#### Defined in

[src/core/Geometry.ts:328](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Geometry.ts#L328)

___

### setUVs

▸ **setUVs**(`data`): `void`

设置纹理 UV 数据

#### Parameters

| Name | Type |
| :------ | :------ |
| `data` | `any` |

#### Returns

`void`

#### Defined in

[src/core/Geometry.ts:342](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Geometry.ts#L342)

___

### setColors

▸ **setColors**(`colors`): `void`

设置顶点颜色数据

#### Parameters

| Name | Type |
| :------ | :------ |
| `colors` | (`Float32Array` \| `Float64Array` \| `number`[] \| [`Vector3`](Vector3.md) \| [`Vector4`](Vector4.md))[] |

#### Returns

`void`

#### Defined in

[src/core/Geometry.ts:356](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Geometry.ts#L356)

___

### setDrawRange

▸ **setDrawRange**(`start`, `count`): `void`

设置顶点渲染的开始索引和数量

#### Parameters

| Name | Type | Description |
| :------ | :------ | :------ |
| `start` | `number` | 开始索引 |
| `count` | `number` | 数量 |

#### Returns

`void`

#### Defined in

[src/core/Geometry.ts:379](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Geometry.ts#L379)

___

### setInstancedCount

▸ **setInstancedCount**(`count`): `void`

设置实例化渲染的数量

#### Parameters

| Name | Type | Description |
| :------ | :------ | :------ |
| `count` | `number` | 数量 |

#### Returns

`void`

#### Defined in

[src/core/Geometry.ts:388](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Geometry.ts#L388)

___

### createVAO

▸ **createVAO**(`program`): ``null`` \| `WebGLVertexArrayObject`

创建 Vao

#### Parameters

| Name | Type |
| :------ | :------ |
| `program` | [`Program`](Program.md) |

#### Returns

``null`` \| `WebGLVertexArrayObject`

#### Defined in

[src/core/Geometry.ts:396](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Geometry.ts#L396)

___

### bindAttributes

▸ **bindAttributes**(`program`): `void`

绑定顶点属性数据
https://devdocs.io/dom/webgl2renderingcontext/vertexattribipointer

#### Parameters

| Name | Type |
| :------ | :------ |
| `program` | [`Program`](Program.md) |

#### Returns

`void`

#### Defined in

[src/core/Geometry.ts:416](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Geometry.ts#L416)

___

### computeBoundingBox

▸ **computeBoundingBox**(`vertices?`): `any`

计算当前几何体的的矩形边界（立方体包围盒）

#### Parameters

| Name | Type | Description |
| :------ | :------ | :------ |
| `vertices?` | `number`[] \| [`DataType`](../types/DataType.md) | 外部传入的顶点数据 |

#### Returns

`any`

#### Defined in

[src/core/Geometry.ts:460](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Geometry.ts#L460)

___

### computeBoundingSphere

▸ **computeBoundingSphere**(`vertices?`): `void`

计算当前几何体的的球形边界（球形包围盒）

#### Parameters

| Name | Type | Description |
| :------ | :------ | :------ |
| `vertices?` | `number`[] \| [`DataType`](../types/DataType.md) | 外部传入的顶点数据 |

#### Returns

`void`

#### Defined in

[src/core/Geometry.ts:495](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Geometry.ts#L495)

___

### draw

▸ **draw**(`program`, `drawMode?`): `boolean`

执行绘制

#### Parameters

| Name | Type | Description |
| :------ | :------ | :------ |
| `program` | `any` | Program 对象 |
| `drawMode` | `number` | 绘制模式 |

#### Returns

`boolean`

#### Defined in

[src/core/Geometry.ts:516](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Geometry.ts#L516)

___

### copy

▸ **copy**(`source`, `shareBuffers?`): [`Geometry`](Geometry.md)

将传入的几何体对象的属性值拷贝到此对象

#### Parameters

| Name | Type | Default value | Description |
| :------ | :------ | :------ | :------ |
| `source` | [`Geometry`](Geometry.md) | `undefined` | 源几何体对象 |
| `shareBuffers` | `boolean` | `false` | 是否共享底层 `BufferAttribute` 与 WebGLBuffer（默认 `false` 创建独立缓冲区，传 `true` 时按引用计数共享） |

#### Returns

[`Geometry`](Geometry.md)

#### Defined in

[src/core/Geometry.ts:589](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Geometry.ts#L589)

___

### clone

▸ **clone**(`shareBuffers?`): [`Geometry`](Geometry.md)

克隆此几何体对象

#### Parameters

| Name | Type | Default value | Description |
| :------ | :------ | :------ | :------ |
| `shareBuffers` | `boolean` | `false` | 是否共享底层 `BufferAttribute` 与 WebGLBuffer，默认 `false` |

#### Returns

[`Geometry`](Geometry.md)

#### Defined in

[src/core/Geometry.ts:631](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Geometry.ts#L631)

___

### destroy

▸ **destroy**(): `void`

销毁几何体对象（共享 BufferAttribute 按引用计数释放）

#### Returns

`void`

#### Defined in

[src/core/Geometry.ts:640](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/Geometry.ts#L640)
