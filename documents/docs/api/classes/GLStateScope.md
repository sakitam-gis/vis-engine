---
id: "GLStateScope"
title: "Class: GLStateScope"
sidebar_label: "GLStateScope"
sidebar_position: 0
custom_edit_url: null
---

Isolates host WebGL state (e.g. Mapbox, MapLibre, Maptalks GroupGLLayer) around render passes.
Outermost scope captures real GL state once (using lazy texture tracking by default) and
restores the host state on exit. Nested scopes reuse the outer snapshot without querying
`gl.getParameter`, capture/restore local shadow state, and unbind VAOs when geometry changes.

Note: On WebGL1 contexts without `OES_vertex_array_object`, buffer bindings are restored,
while per-attribute `vertexAttribPointer` / enable / divisor state is not restored.

## Constructors

### constructor

• **new GLStateScope**(`renderer`, `options?`): [`GLStateScope`](GLStateScope.md)

#### Parameters

| Name | Type |
| :------ | :------ |
| `renderer` | [`Renderer`](Renderer.md) |
| `options` | [`GLStateScopeOptions`](../interfaces/GLStateScopeOptions.md) |

#### Returns

[`GLStateScope`](GLStateScope.md)

#### Defined in

[src/core/GLStateScope.ts:1373](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/GLStateScope.ts#L1373)

## Accessors

### isRoot

• `get` **isRoot**(): `boolean`

#### Returns

`boolean`

#### Defined in

[src/core/GLStateScope.ts:1382](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/GLStateScope.ts#L1382)

## Methods

### run

▸ **run**\<`T`\>(`renderer`, `fn`, `options?`): `T`

#### Type parameters

| Name |
| :------ |
| `T` |

#### Parameters

| Name | Type |
| :------ | :------ |
| `renderer` | [`Renderer`](Renderer.md) |
| `fn` | () => `T` |
| `options?` | [`GLStateScopeOptions`](../interfaces/GLStateScopeOptions.md) |

#### Returns

`T`

#### Defined in

[src/core/GLStateScope.ts:1386](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/GLStateScope.ts#L1386)

___

### enter

▸ **enter**(): `this`

#### Returns

`this`

#### Defined in

[src/core/GLStateScope.ts:1396](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/GLStateScope.ts#L1396)

___

### exit

▸ **exit**(): `void`

#### Returns

`void`

#### Defined in

[src/core/GLStateScope.ts:1483](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/GLStateScope.ts#L1483)

___

### restore

▸ **restore**(): `void`

#### Returns

`void`

#### Defined in

[src/core/GLStateScope.ts:1542](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/GLStateScope.ts#L1542)
