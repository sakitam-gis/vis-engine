---
id: "upgradeVertexShaderTo300"
title: "Function: upgradeVertexShaderTo300"
sidebar_label: "upgradeVertexShaderTo300"
sidebar_position: 0
custom_edit_url: null
---

▸ **upgradeVertexShaderTo300**(`source`, `prelude?`, `defines?`, `includes?`): `string`

Upgrade a GLSL ES 1.00 vertex shader to GLSL ES 3.00 (`#version 300 es`),
skipping comments, validating `#version`, and optionally injecting a host prelude
(such as MapLibre v5 `shaderData.vertexShaderPrelude`).

#### Parameters

| Name | Type | Default value |
| :------ | :------ | :------ |
| `source` | `string` | `undefined` |
| `prelude` | `string` | `''` |
| `defines` | `string`[] | `[]` |
| `includes?` | `Record`\<`string`, `string`\> | `undefined` |

#### Returns

`string`

#### Defined in

[src/core/ProgramCache.ts:147](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/ProgramCache.ts#L147)
