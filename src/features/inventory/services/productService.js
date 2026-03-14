import { dbPromise } from '../../../lib/db'
import { createProductModel } from '../types/product'
import { enqueueSync } from './syncService'
import { recordInventoryEvent } from './inventoryEventService'
import { getCurrentUserId } from '../../../lib/authService'
import { pushSingleProduct } from '../../../services/productSyncService'

export async function createProduct(data) {
  const db = await dbPromise
  const userId = await getCurrentUserId()
  const initialStock = Number(data.stock) || 0
  const product = createProductModel({ ...data, stock: 0, user_id: userId })
  await db.put('products', product)
  await enqueueSync({ action: 'CREATE', entity: 'product', payload: product })
  if (initialStock > 0) {
    await adjustStock(product.id, initialStock, 'restock')
  }
  // Fire-and-forget cloud push — never blocks POS
  pushSingleProduct({ ...product, stock: initialStock })
  return { ...product, stock: initialStock }
}

export async function updateProduct(id, changes) {
  const db = await dbPromise
  const existing = await db.get('products', id)
  if (!existing) throw new Error(`Product ${id} not found`)

  // Stock must only change via adjustStock() — strip it from any direct update
  const { stock: _stock, ...safeChanges } = changes

  const updated = {
    ...existing,
    ...safeChanges,
    id,
    updatedAt: new Date().toISOString(),
  }
  await db.put('products', updated)
  await enqueueSync({ action: 'UPDATE', entity: 'product', payload: updated })
  // Fire-and-forget cloud push
  pushSingleProduct(updated)
  return updated
}

export async function deleteProduct(id) {
  return updateProduct(id, { isArchived: true })
}

export async function adjustStock(id, delta, reason = 'correction') {
  console.log('adjustStock called:', { productId: id, delta })
  const db = await dbPromise
  const product = await db.get('products', id)
  if (!product) throw new Error(`Product ${id} not found`)
  console.log('Loaded product:', product)

  const newStock = product.stock + delta
  if (newStock < 0) throw new Error('Insufficient stock')

  const updated = {
    ...product,
    stock: newStock,
    version: (product.version ?? 0) + 1,
    updatedAt: new Date().toISOString(),
  }
  await db.put('products', updated)
  await enqueueSync({
    action: 'UPDATE',
    entity: 'product',
    payload: updated,
    baseVersion: product.version ?? 0,
  })
  // Fire-and-forget cloud push for stock changes
  pushSingleProduct(updated)

  await recordInventoryEvent({
    productId:   id,
    productName: product.name ?? null,
    eventType:   reason,   // inventoryEventService maps this to canonical MOVEMENT_TYPE
    quantity:    delta,
    reason,
  })

  if (delta > 0) {
    if (product.costPrice == null) throw new Error(`Product ${id} is missing costPrice`)
    console.log('Writing inventory expense:', {
      quantity: delta,
      costPrice: product.costPrice,
      amount: delta * product.costPrice,
    })
    const userId = await getCurrentUserId()
    await db.put('expenses', {
      id: crypto.randomUUID(),
      type: 'inventory',
      productId: id,
      productName: product.name,
      quantity: delta,
      amount: delta * product.costPrice,
      user_id: userId,
      createdAt: new Date().toISOString(),
    })
    console.log('Expense written successfully')
  }

  return updated
}

export async function getProducts(filters = {}) {
  const db = await dbPromise
  const userId = await getCurrentUserId()
  let products = await db.getAll('products')

  // Migrate legacy records that predate user_id
  if (userId) {
    const toMigrate = products.filter(p => !p.user_id)
    for (const p of toMigrate) {
      const migrated = { ...p, user_id: userId }
      await db.put('products', migrated)
    }
    products = products.map(p => p.user_id ? p : { ...p, user_id: userId })
  }

  // Backwards-compatible defaults for products created before schema upgrade
  products = products.map(p => ({
    ...p,
    costPrice: p.costPrice ?? 0,
    category: p.category || 'General',
    unitType: p.unitType || 'piece',
  }))

  // Filter to current user's records only
  if (userId) {
    products = products.filter(p => p.user_id === userId)
  }

  if (!filters.includeArchived) {
    products = products.filter(p => !p.isArchived)
  }
  if (filters.branchId) {
    products = products.filter(p => p.branchId === filters.branchId)
  }
  return products
}

export async function getLowStockProducts(branchId = null) {
  const products = await getProducts({ branchId: branchId ?? undefined })
  return products.filter(p => p.stock <= p.lowStockThreshold)
}

export async function seedProductsIfEmpty() {
  const db = await dbPromise
  const existing = await db.getAll('products')
  if (existing.length > 0) return

  const starters = [
    { name: 'Lucky Me Pancit Canton',       category: 'Food',       unitType: 'pack',   costPrice: 13,  sellingPrice: 15,  stock: 50 },
    { name: 'Lucky Me Beef na Beef',         category: 'Food',       unitType: 'pack',   costPrice: 13,  sellingPrice: 15,  stock: 40 },
    { name: 'Nissin Cup Noodles',            category: 'Food',       unitType: 'pack',   costPrice: 18,  sellingPrice: 22,  stock: 30 },
    { name: 'Boy Bawang Cornick',            category: 'Chips',      unitType: 'pack',   costPrice: 10,  sellingPrice: 12,  stock: 60 },
    { name: 'Piattos Cheese',               category: 'Chips',      unitType: 'pack',   costPrice: 22,  sellingPrice: 26,  stock: 35 },
    { name: 'Nova Country Cheddar',          category: 'Chips',      unitType: 'pack',   costPrice: 10,  sellingPrice: 13,  stock: 45 },
    { name: 'Coca-Cola 500ml',               category: 'Beverages',  unitType: 'bottle', costPrice: 28,  sellingPrice: 35,  stock: 48 },
    { name: 'Sprite 500ml',                  category: 'Beverages',  unitType: 'bottle', costPrice: 28,  sellingPrice: 35,  stock: 36 },
    { name: 'Wilkins Purified Water 500ml',  category: 'Beverages',  unitType: 'bottle', costPrice: 10,  sellingPrice: 15,  stock: 72 },
    { name: 'Red Horse Beer 500ml',          category: 'Beer',       unitType: 'bottle', costPrice: 48,  sellingPrice: 60,  stock: 24 },
    { name: 'San Miguel Pale Pilsen 330ml',  category: 'Beer',       unitType: 'bottle', costPrice: 40,  sellingPrice: 50,  stock: 24 },
    { name: 'Tanduay Rhum Bilog',            category: 'Alcohol',    unitType: 'bottle', costPrice: 55,  sellingPrice: 70,  stock: 15 },
    { name: 'Safeguard Bar Soap',            category: 'Hygiene',    unitType: 'piece',  costPrice: 28,  sellingPrice: 35,  stock: 30 },
    { name: 'Colgate Toothpaste 40g',        category: 'Hygiene',    unitType: 'piece',  costPrice: 22,  sellingPrice: 28,  stock: 25 },
    { name: 'Marlboro Red',                  category: 'Cigarettes', unitType: 'pack',   costPrice: 100, sellingPrice: 115, stock: 20 },
    { name: 'Mighty Regular',               category: 'Cigarettes', unitType: 'pack',   costPrice: 65,  sellingPrice: 75,  stock: 20 },
    { name: 'Lego-Style Building Blocks',    category: 'Kids Toys',  unitType: 'pack',   costPrice: 45,  sellingPrice: 60,  stock: 10 },
  ]

  for (const data of starters) {
    await db.add('products', createProductModel(data))
  }
}

export async function updateProductVersion(productId, newVersion) {
  if (!productId) return
  const db = await dbPromise
  const product = await db.get('products', productId)
  if (!product) return
  await db.put('products', {
    ...product,
    version: newVersion,
    updatedAt: new Date().toISOString(),
  })
}
