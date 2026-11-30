---
id: "Raf"
title: "Class: Raf"
sidebar_label: "Raf"
sidebar_position: 0
custom_edit_url: null
---

优化的 raf 管理
```ts
const raf = new Raf();
```

## Constructors

### constructor

• **new Raf**(`cb`, `options?`): [`Raf`](Raf.md)

#### Parameters

| Name | Type |
| :------ | :------ |
| `cb` | `any` |
| `options` | `Partial`\<[`RafOptions`](../interfaces/RafOptions.md)\> |

#### Returns

[`Raf`](Raf.md)

#### Defined in

[src/animation/Raf.ts:34](https://github.com/sakitam-gis/vis-engine/blob/master/src/animation/Raf.ts#L34)

## Properties

### options

• **options**: `Partial`\<[`RafOptions`](../interfaces/RafOptions.md)\>

#### Defined in

[src/animation/Raf.ts:25](https://github.com/sakitam-gis/vis-engine/blob/master/src/animation/Raf.ts#L25)

## Accessors

### visible

• `get` **visible**(): `boolean`

获取当前页面是否可见

#### Returns

`boolean`

#### Defined in

[src/animation/Raf.ts:57](https://github.com/sakitam-gis/vis-engine/blob/master/src/animation/Raf.ts#L57)

___

### animating

• `get` **animating**(): `boolean`

获取当前`raf` 状态

#### Returns

`boolean`

#### Defined in

[src/animation/Raf.ts:64](https://github.com/sakitam-gis/vis-engine/blob/master/src/animation/Raf.ts#L64)

___

### elapsedTime

• `get` **elapsedTime**(): `number`

获取总时长

#### Returns

`number`

#### Defined in

[src/animation/Raf.ts:82](https://github.com/sakitam-gis/vis-engine/blob/master/src/animation/Raf.ts#L82)

## Methods

### reset

▸ **reset**(): `void`

重置当前 `raf` 状态

#### Returns

`void`

#### Defined in

[src/animation/Raf.ts:71](https://github.com/sakitam-gis/vis-engine/blob/master/src/animation/Raf.ts#L71)

___

### start

▸ **start**(): `void`

启动 `raf`

#### Returns

`void`

#### Defined in

[src/animation/Raf.ts:89](https://github.com/sakitam-gis/vis-engine/blob/master/src/animation/Raf.ts#L89)

___

### stop

▸ **stop**(): `void`

停止 `raf`

#### Returns

`void`

#### Defined in

[src/animation/Raf.ts:105](https://github.com/sakitam-gis/vis-engine/blob/master/src/animation/Raf.ts#L105)

___

### tick

▸ **tick**(): `void`

#### Returns

`void`

#### Defined in

[src/animation/Raf.ts:113](https://github.com/sakitam-gis/vis-engine/blob/master/src/animation/Raf.ts#L113)
