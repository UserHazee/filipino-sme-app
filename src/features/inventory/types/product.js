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
    id: crypto.randomUUID(),
    sku: '',
    name: '',
    description: '',
    category: 'General',
    unit: 'pcs',
    unitType: 'piece',
    costPrice: 0,
    sellingPrice: 0,
    stock: 0,
    lowStockThreshold: 5,
    branchId: 'main',
    supplierId: null,
    imageUrl: null,
    isArchived: false,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  }
}
