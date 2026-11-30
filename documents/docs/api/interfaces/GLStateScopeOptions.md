---
id: "GLStateScopeOptions"
title: "Interface: GLStateScopeOptions"
sidebar_label: "GLStateScopeOptions"
sidebar_position: 0
custom_edit_url: null
---

## Properties

### textureCapture

• `Optional` **textureCapture**: [`TextureCaptureMode`](../types/TextureCaptureMode.md)

How texture bindings are captured when entering the outermost scope.
- `'lazy'` (default): wraps `gl.bindTexture` / `gl.activeTexture` for the lifetime of the
  outermost scope and reads the previous binding only for `(unit, target)` pairs actually
  mutated (supporting 2D, 3D, CUBE_MAP, and 2D_ARRAY without truncating unit count).
  Automatically falls back to `'strict'` if GL methods cannot be wrapped.
- `'strict'`: eagerly snapshots bindings across all texture units (or up to `trackedTextureUnits`
  when explicitly provided).

#### Defined in

[src/core/GLStateScope.ts:15](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/GLStateScope.ts#L15)

___

### trackedTextureUnits

• `Optional` **trackedTextureUnits**: `number`

Optional upper bound on texture units when `textureCapture === 'strict'`.
When omitted in strict mode, `MAX_COMBINED_TEXTURE_IMAGE_UNITS` is used without truncation.

#### Defined in

[src/core/GLStateScope.ts:20](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/GLStateScope.ts#L20)

___

### resetHostHazards

• `Optional` **resetHostHazards**: `boolean`

Whether to neutralize host GL hazards (scissor, cullFace, stencilTest, colorMask, VAO)
upon outermost enter. Default: true.

#### Defined in

[src/core/GLStateScope.ts:25](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/GLStateScope.ts#L25)
