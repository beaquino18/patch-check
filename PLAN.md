# StillSafe Data Plan

## Types

- **Owner**: `name`
- **Model**: `company`, `product`, `version`, `supportEndsOn` (status is computed, not stored)
- **Device**: `nickname`, `purchasedOn`, `ownerId`, `modelId`

## Relationships

| Relationship | Choice | Why |
|---|---|---|
| Device → Model | **Reference** (`modelId`) | Many devices share one model. If a vendor changes a support date, we update one Model document instead of every device copy. |
| Device → Owner | **Reference** (`ownerId`) | Owners exist independently of devices and are queried on their own (`allOwners`, `getOwner`). |
| Owner → [Device] | **Reference** (resolved by `Owner.devices`) | An owner can have an unbounded number of devices, so embedding would grow the Owner document. Instead the Device stores `ownerId` and we query for it. |

## Indexes

`Device.ownerId` and `Device.modelId` are indexed because every nested resolver and
filter (`Owner.devices`, `getDevicesByOwner`, `getDevicesByStatus`) searches Device by those fields.

## Validation

Required: `name`, `company`, `product`, `version`, `nickname`, `ownerId`, `modelId`.
Length limits (`maxlength: 60`) on text fields. Dates must match `YYYY-MM-DD`.
