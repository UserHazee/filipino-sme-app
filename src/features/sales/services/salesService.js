import { dbPromise } from '../../../lib/db'
import { adjustStock } from '../../inventory/services/productService'
import { enqueueSync } from '../../inventory/services/syncService'

export async function recordSale({ productId, quantity: inputQuantity, branchId }) {
  const quantity = Number(inputQuantity)
  if (!quantity || quantity <= 0) throw new Error('Quantity must be greater than 0')

  const db = await dbPromise
  const product = await db.get('products', productId)
  if (!product) throw new Error(`Product ${productId} not found`)
  if (quantity > product.stock) throw new Error('Insufficient stock')

  const unitPrice = Number(product.sellingPrice)
  const costPrice = Number(product.costPrice ?? 0)
  const today = new Date().toISOString().slice(0, 10)

  const allSales = await db.getAll('sales')
  const existing = allSales.find(
    s => s.productId === productId && (s.createdAt ?? '').slice(0, 10) === today && (s.type ?? 'SALE') === 'SALE'
  )

  let sale
  if (existing) {
    const newQty = existing.quantity + quantity
    sale = {
      ...existing,
      quantity: newQty,
      total: newQty * unitPrice,
      profit: (unitPrice - costPrice) * newQty,
    }
    await db.put('sales', sale)
    await enqueueSync({ action: 'UPDATE', entity: 'SALE', payload: sale, baseVersion: sale.version ?? 1 })
  } else {
    sale = {
      id: crypto.randomUUID(),
      productId,
      productName: product.name,
      quantity,
      unitPrice,
      total: unitPrice * quantity,
      profit: (unitPrice - costPrice) * quantity,
      branchId,
      createdAt: new Date().toISOString(),
      version: 1,
    }
    await db.put('sales', sale)
    await enqueueSync({ action: 'CREATE', entity: 'SALE', payload: sale, baseVersion: 1 })
  }

  await adjustStock(productId, -quantity, 'sale')
  return sale
}

export async function cleanCorruptedSales() {
  const db = await dbPromise
  const all = await db.getAll('sales')

  for (const sale of all) {
    if (isNaN(Number(sale.total)) || isNaN(Number(sale.profit))) {
      await db.delete('sales', sale.id)
    }
  }

  console.log('Corrupted sales cleaned')
}

export async function reverseSale(saleId) {
  const db = await dbPromise
  const original = await db.get('sales', saleId)
  if (!original) throw new Error(`Sale ${saleId} not found`)
  if (original.status === 'voided') throw new Error('Sale is already voided')

  const reversal = {
    id: crypto.randomUUID(),
    productId: original.productId,
    productName: original.productName,
    quantity: -original.quantity,
    unitPrice: original.unitPrice,
    total: -original.total,
    profit: -original.profit,
    branchId: original.branchId,
    type: 'reversal',
    reversalOf: saleId,
    createdAt: new Date().toISOString(),
    version: 1,
  }
  await db.put('sales', reversal)
  await db.put('sales', { ...original, status: 'voided' })
  await adjustStock(original.productId, original.quantity, 'reversal')
}

export async function isDayClosed(dateString) {
  const db = await dbPromise
  const record = await db.get('daily_closings', dateString)
  return record?.closed === true
}

export async function voidSaleQuantity(saleId, voidQty) {
  const today = new Date().toISOString().slice(0, 10)
  if (await isDayClosed(today)) throw new Error('Cannot void. Day already closed.')
  const db = await dbPromise
  const original = await db.get('sales', saleId)
  if (!original) throw new Error(`Sale ${saleId} not found`)
  if (voidQty <= 0) throw new Error('Void quantity must be greater than 0')
  if (voidQty > original.quantity) throw new Error(`Cannot void more than sold quantity (${original.quantity})`)

  const unitPrice = Number(original.unitPrice)
  const costPrice = Number(original.costPrice ?? 0)
  const total = unitPrice * voidQty
  const profit = (unitPrice - costPrice) * voidQty

  const voidRecord = {
    id: crypto.randomUUID(),
    productId: original.productId,
    productName: original.productName,
    quantity: -voidQty,
    unitPrice,
    costPrice,
    total: -total,
    profit: -profit,
    branchId: original.branchId,
    type: 'VOID',
    voidOf: saleId,
    createdAt: new Date().toISOString(),
    version: 1,
  }
  await db.put('sales', voidRecord)
  await adjustStock(original.productId, voidQty, 'void')
}

export async function getSales({ branchId } = {}) {
  const db = await dbPromise
  let sales = await db.getAll('sales')

  if (branchId) {
    sales = sales.filter(s => s.branchId === branchId)
  }

  return sales.sort((a, b) => new Date(b.createdAt ?? 0) - new Date(a.createdAt ?? 0))
}
