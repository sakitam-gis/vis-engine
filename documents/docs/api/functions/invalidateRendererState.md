---
id: "invalidateRendererState"
title: "Function: invalidateRendererState"
sidebar_label: "invalidateRendererState"
sidebar_position: 0
custom_edit_url: null
---

▸ **invalidateRendererState**(`renderer`): `void`

Invalidate vis-engine State shadow caches WITHOUT issuing any mutating WebGL calls
(critically never calling `gl.bindFramebuffer(null)`).

#### Parameters

| Name | Type |
| :------ | :------ |
| `renderer` | [`Renderer`](../classes/Renderer.md) |

#### Returns

`void`

#### Defined in

[src/core/GLStateScope.ts:632](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/GLStateScope.ts#L632)
