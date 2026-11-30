---
id: "upgradeFragmentShaderTo300"
title: "Function: upgradeFragmentShaderTo300"
sidebar_label: "upgradeFragmentShaderTo300"
sidebar_position: 0
custom_edit_url: null
---

▸ **upgradeFragmentShaderTo300**(`source`, `defines?`, `includes?`): `string`

Upgrade a GLSL ES 1.00 fragment shader to GLSL ES 3.00 (`#version 300 es`),
skipping comments, validating `#version`, stripping legacy `#extension` lines,
hoisting remaining `#extension` directives right after `#version 300 es`,
upgrading constant `gl_FragData[n]` outputs, declaring `out vec4 fragColor;`,
and rewriting `gl_FragColor` -> `fragColor`.

#### Parameters

| Name | Type | Default value |
| :------ | :------ | :------ |
| `source` | `string` | `undefined` |
| `defines` | `string`[] | `[]` |
| `includes?` | `Record`\<`string`, `string`\> | `undefined` |

#### Returns

`string`

#### Defined in

[src/core/ProgramCache.ts:180](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/ProgramCache.ts#L180)
