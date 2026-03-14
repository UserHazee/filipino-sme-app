export const UNITS = ['pcs', 'kg', 'liter', 'box', 'dozen', 'pack']

export const UNIT_TYPES = ['piece', 'pack', 'bottle', 'box', 'case', 'sachet']

export const CATEGORIES = [
  'Food', 'Chips', 'Beverages', 'Beer', 'Alcohol',
  'Hygiene', 'Household', 'Kids Toys', 'Cigarettes', 'General',
]

export const STOCK_ADJUST_REASONS = ['restock', 'damaged', 'spoiled', 'correction', 'transfer']

export function createProductModel(overrides = {}) {
  const now = new Date().toISOString()

  return {
    id:                overrides.id                ?? crypto.randomUUID(),
    sku:               overrides.sku               ?? '',
    name:              overrides.name              ?? '',
    description:       overrides.description       ?? '',
    category:          overrides.category          || 'General',
    unit:              overrides.unit              ?? 'pcs',
    unitType:          overrides.unitType          ?? 'piece',
    costPrice:         overrides.costPrice         ?? 0,
    sellingPrice:      overrides.sellingPrice      ?? 0,
    stock:             overrides.stock             ?? 0,
    lowStockThreshold: overrides.lowStockThreshold ?? 5,
    user_id:           overrides.user_id           ?? null,
    branchId:          overrides.branchId          ?? 'main',
    supplierId:        overrides.supplierId        ?? null,
    imageUrl:          overrides.imageUrl          ?? null,
    isArchived:        overrides.isArchived        ?? false,
    createdAt:         overrides.createdAt         ?? now,
    updatedAt:         overrides.updatedAt         ?? now,
    version:           overrides.version           ?? 1,
  }
}
