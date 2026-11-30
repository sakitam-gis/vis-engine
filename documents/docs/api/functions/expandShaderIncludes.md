---
id: "expandShaderIncludes"
title: "Function: expandShaderIncludes"
sidebar_label: "expandShaderIncludes"
sidebar_position: 0
custom_edit_url: null
---

▸ **expandShaderIncludes**(`source`, `includes?`, `depth?`, `stack?`): `string`

Recursively expand `#include <name>` chunks prior to GLSL 300 es upgrades so included
helpers (`texture2D`, `decodeFloat`, `particlePos`, etc.) are upgraded uniformly.

#### Parameters

| Name | Type | Default value |
| :------ | :------ | :------ |
| `source` | `string` | `undefined` |
| `includes` | `Record`\<`string`, `string`\> | `{}` |
| `depth` | `number` | `0` |
| `stack` | `string`[] | `[]` |

#### Returns

`string`

#### Defined in

[src/core/ProgramCache.ts:123](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/ProgramCache.ts#L123)
