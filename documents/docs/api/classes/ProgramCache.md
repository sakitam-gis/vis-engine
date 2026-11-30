---
id: "ProgramCache"
title: "Class: ProgramCache"
sidebar_label: "ProgramCache"
sidebar_position: 0
custom_edit_url: null
---

Cache compiled shader `Program` variants keyed by explicit variant key or exact shader content
identity, supporting hit/miss stats, optional ref-counted sharing (`acquire`/`release`), and
clean disposal.

## Constructors

### constructor

• **new ProgramCache**(`renderer`): [`ProgramCache`](ProgramCache.md)

#### Parameters

| Name | Type |
| :------ | :------ |
| `renderer` | [`Renderer`](Renderer.md) |

#### Returns

[`ProgramCache`](ProgramCache.md)

#### Defined in

[src/core/ProgramCache.ts:255](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/ProgramCache.ts#L255)

## Properties

### renderer

• `Readonly` **renderer**: [`Renderer`](Renderer.md)

#### Defined in

[src/core/ProgramCache.ts:249](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/ProgramCache.ts#L249)

___

### stats

• `Readonly` **stats**: [`ProgramCacheStats`](../interfaces/ProgramCacheStats.md)

#### Defined in

[src/core/ProgramCache.ts:250](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/ProgramCache.ts#L250)

## Accessors

### size

• `get` **size**(): `number`

#### Returns

`number`

#### Defined in

[src/core/ProgramCache.ts:259](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/ProgramCache.ts#L259)

## Methods

### has

▸ **has**(`key`): `boolean`

#### Parameters

| Name | Type |
| :------ | :------ |
| `key` | `string` |

#### Returns

`boolean`

#### Defined in

[src/core/ProgramCache.ts:263](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/ProgramCache.ts#L263)

___

### get

▸ **get**(`key`): `undefined` \| [`Program`](Program.md)

#### Parameters

| Name | Type |
| :------ | :------ |
| `key` | `string` |

#### Returns

`undefined` \| [`Program`](Program.md)

#### Defined in

[src/core/ProgramCache.ts:267](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/ProgramCache.ts#L267)

___

### getRefCount

▸ **getRefCount**(`key`): `number`

#### Parameters

| Name | Type |
| :------ | :------ |
| `key` | `string` |

#### Returns

`number`

#### Defined in

[src/core/ProgramCache.ts:271](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/ProgramCache.ts#L271)

___

### getOrCreate

▸ **getOrCreate**(`key`, `factory`): [`Program`](Program.md)

#### Parameters

| Name | Type |
| :------ | :------ |
| `key` | `string` |
| `factory` | () => [`Program`](Program.md) |

#### Returns

[`Program`](Program.md)

#### Defined in

[src/core/ProgramCache.ts:275](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/ProgramCache.ts#L275)

___

### acquire

▸ **acquire**(`key`, `factory`): [`Program`](Program.md)

Acquire a shared cached `Program` and increment its reference count.
Pair with `release(key)` so the program is destroyed only when the last consumer releases it.

#### Parameters

| Name | Type |
| :------ | :------ |
| `key` | `string` |
| `factory` | () => [`Program`](Program.md) |

#### Returns

[`Program`](Program.md)

#### Defined in

[src/core/ProgramCache.ts:291](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/ProgramCache.ts#L291)

___

### release

▸ **release**(`key`): `boolean`

Decrement reference count for `key`. Destroys and evicts the program when count reaches 0.
Returns `true` if the program was evicted and destroyed.

#### Parameters

| Name | Type |
| :------ | :------ |
| `key` | `string` |

#### Returns

`boolean`

#### Defined in

[src/core/ProgramCache.ts:301](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/ProgramCache.ts#L301)

___

### buildSpecKey

▸ **buildSpecKey**(`name`, `options`): `string`

Build an exact content-identity key from a `ProgramOptions` specification (avoiding
string hash collisions) and return a shared cached `Program`.
Note: `options.uniforms` is intentionally excluded from the cache key; callers sharing a
cached `Program` share its mutable `program.uniforms` map and should update uniform values
before drawing.

#### Parameters

| Name | Type |
| :------ | :------ |
| `name` | `string` |
| `options` | `Partial`\<[`ProgramOptions`](../interfaces/ProgramOptions.md)\> |

#### Returns

`string`

#### Defined in

[src/core/ProgramCache.ts:318](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/ProgramCache.ts#L318)

___

### getOrCreateBySpec

▸ **getOrCreateBySpec**(`name`, `options`, `factory?`): [`Program`](Program.md)

#### Parameters

| Name | Type |
| :------ | :------ |
| `name` | `string` |
| `options` | `Partial`\<[`ProgramOptions`](../interfaces/ProgramOptions.md)\> |
| `factory?` | (`opts`: `Partial`\<[`ProgramOptions`](../interfaces/ProgramOptions.md)\>) => [`Program`](Program.md) |

#### Returns

[`Program`](Program.md)

#### Defined in

[src/core/ProgramCache.ts:347](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/ProgramCache.ts#L347)

___

### delete

▸ **delete**(`key`): `boolean`

#### Parameters

| Name | Type |
| :------ | :------ |
| `key` | `string` |

#### Returns

`boolean`

#### Defined in

[src/core/ProgramCache.ts:367](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/ProgramCache.ts#L367)

___

### clear

▸ **clear**(): `void`

#### Returns

`void`

#### Defined in

[src/core/ProgramCache.ts:376](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/ProgramCache.ts#L376)

___

### destroy

▸ **destroy**(): `void`

#### Returns

`void`

#### Defined in

[src/core/ProgramCache.ts:385](https://github.com/sakitam-gis/vis-engine/blob/master/src/core/ProgramCache.ts#L385)
