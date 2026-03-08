/**
 * seedData.js — Dev-only seed script for the Filipino SME POS system.
 *
 * Usage (browser console, development only):
 *   await seedPOS()
 *
 * Registered automatically on window when NODE_ENV === 'development'.
 * Safe to import in production — the window assignment is guarded.
 */

import { createProduct, getProducts } from '../features/inventory/services/productService'
import { recordSale } from '../features/sales/services/salesService'
import { recordExpense } from '../features/expenses/services/expenseService'
import { dbPromise } from '../lib/db'

// ─── Product catalogue ────────────────────────────────────────────────────────

const PRODUCT_CATALOGUE = [
  // Cigarettes
  { name: 'Marlboro Red',          category: 'Cigarettes', unitType: 'pack',   costPrice: 100, sellingPrice: 115, stock: 20, lowStockThreshold: 5 },
  { name: 'Marlboro Lights',       category: 'Cigarettes', unitType: 'pack',   costPrice: 100, sellingPrice: 115, stock: 3,  lowStockThreshold: 5 },
  { name: 'Mighty Regular',        category: 'Cigarettes', unitType: 'pack',   costPrice: 65,  sellingPrice: 75,  stock: 15, lowStockThreshold: 5 },
  { name: 'Fortune',               category: 'Cigarettes', unitType: 'pack',   costPrice: 55,  sellingPrice: 65,  stock: 4,  lowStockThreshold: 5 },

  // Beverages
  { name: 'Coca-Cola 500ml',       category: 'Beverages',  unitType: 'bottle', costPrice: 28,  sellingPrice: 35,  stock: 48, lowStockThreshold: 10 },
  { name: 'Sprite 500ml',          category: 'Beverages',  unitType: 'bottle', costPrice: 28,  sellingPrice: 35,  stock: 36, lowStockThreshold: 10 },
  { name: 'Pepsi 500ml',           category: 'Beverages',  unitType: 'bottle', costPrice: 26,  sellingPrice: 33,  stock: 24, lowStockThreshold: 10 },
  { name: 'Wilkins Water 500ml',   category: 'Beverages',  unitType: 'bottle', costPrice: 10,  sellingPrice: 15,  stock: 60, lowStockThreshold: 10 },

  // Food
  { name: 'Lucky Me Pancit Canton', category: 'Food',      unitType: 'pack',   costPrice: 13,  sellingPrice: 15,  stock: 50, lowStockThreshold: 10 },
  { name: 'Lucky Me Beef na Beef',  category: 'Food',      unitType: 'pack',   costPrice: 13,  sellingPrice: 15,  stock: 40, lowStockThreshold: 10 },
  { name: 'Gardenia White Bread',   category: 'Food',      unitType: 'piece',  costPrice: 55,  sellingPrice: 65,  stock: 8,  lowStockThreshold: 3 },
  { name: 'Century Tuna Hot&Spicy', category: 'Food',      unitType: 'piece',  costPrice: 28,  sellingPrice: 35,  stock: 30, lowStockThreshold: 5 },

  // Chips
  { name: 'Boy Bawang Cornick',    category: 'Chips',      unitType: 'pack',   costPrice: 10,  sellingPrice: 12,  stock: 60, lowStockThreshold: 10 },
  { name: 'Piattos Cheese',        category: 'Chips',      unitType: 'pack',   costPrice: 22,  sellingPrice: 26,  stock: 2,  lowStockThreshold: 5 },

  // Beer
  { name: 'Red Horse Beer 500ml',  category: 'Beer',       unitType: 'bottle', costPrice: 48,  sellingPrice: 60,  stock: 24, lowStockThreshold: 6 },
]

// ─── Expense entries ──────────────────────────────────────────────────────────

const EXPENSE_ENTRIES = [
  { description: 'Electricity bill',          amount: 1800 },
  { description: 'Water bill',                amount: 350  },
  { description: 'Restock cigarettes',        amount: 2500 },
  { description: 'Restock beverages',         amount: 1200 },
  { description: 'Ice supply',                amount: 150  },
  { description: 'Plastic bags',              amount: 80   },
  { description: 'Transportation (delivery)', amount: 200  },
  { description: 'Cleaning supplies',         amount: 120  },
  { description: 'Snack restock',             amount: 900  },
  { description: 'Internet / WiFi bill',      amount: 999  },
]

// ─── Helpers ──────────────────────────────────────────────────────────────────

function rand(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

function pick(arr) {
  return arr[rand(0, arr.length - 1)]
}

/** Returns an ISO timestamp for N days ago at a random time between 7 AM – 9 PM. */
function isoAgo(daysAgo) {
  const d = new Date()
  d.setDate(d.getDate() - daysAgo)
  d.setHours(rand(7, 21), rand(0, 59), rand(0, 59), 0)
  return d.toISOString()
}

// ─── Step 1: Seed products ────────────────────────────────────────────────────

async function seedProducts() {
  console.log('[seed] Seeding products…')
  const existing = await getProducts()
  if (existing.length > 0) {
    console.log(`[seed] ${existing.length} products already exist — skipping product seed.`)
    return existing
  }

  for (const data of PRODUCT_CATALOGUE) {
    await createProduct(data)
  }

  const created = await getProducts()
  console.log(`[seed] Created ${created.length} products.`)
  return created
}

// ─── Step 2: Seed sales ───────────────────────────────────────────────────────
//
// recordSale() always uses new Date() internally. To produce historical records
// spread across the last 3 days we call recordSale() for the current day, then
// write backdated sale records directly to IndexedDB for earlier days.
// The record shape matches exactly what recordSale() produces.

async function seedSales(products) {
  console.log('[seed] Seeding sales…')

  const eligible = products.filter(p => p.stock > 0)
  if (eligible.length === 0) {
    console.warn('[seed] No products with stock — skipping sales seed.')
    return
  }

  const db = await dbPromise
  let count = 0

  // Today: use the real service so stock deduction and inventory events work correctly
  const todaySaleCount = rand(6, 10)
  for (let i = 0; i < todaySaleCount; i++) {
    const product = pick(eligible)
    const qty = rand(1, Math.min(3, product.stock))
    try {
      await recordSale({ productId: product.id, quantity: qty, branchId: 'main' })
      // Reduce local stock counter so subsequent picks don't overshoot
      product.stock -= qty
      count++
    } catch {
      // Insufficient stock on this pick — skip silently
    }
  }

  // Yesterday and 2 days ago: write directly to DB with backdated timestamps.
  // Stock has already been reduced when products were created via createProduct,
  // so we don't deduct again — these represent already-happened historical sales.
  for (const daysAgo of [1, 2]) {
    const historicalCount = rand(5, 9)
    for (let i = 0; i < historicalCount; i++) {
      const product = pick(products)
      const unitPrice = Number(product.sellingPrice)
      const costPrice = Number(product.costPrice ?? 0)
      const qty = rand(1, 3)
      const record = {
        id:          crypto.randomUUID(),
        productId:   product.id,
        productName: product.name,
        quantity:    qty,
        unitPrice,
        total:       unitPrice * qty,
        profit:      (unitPrice - costPrice) * qty,
        branchId:    'main',
        createdAt:   isoAgo(daysAgo),
        version:     1,
      }
      await db.put('sales', record)
      count++
    }
  }

  console.log(`[seed] Created ${count} sale records.`)
}

// ─── Step 3: Seed expenses ────────────────────────────────────────────────────

async function seedExpenses() {
  console.log('[seed] Seeding expenses…')
  let count = 0

  for (const entry of EXPENSE_ENTRIES) {
    await recordExpense({ ...entry, branchId: 'main' })
    count++
  }

  console.log(`[seed] Created ${count} expense records.`)
}

// ─── Main export ──────────────────────────────────────────────────────────────

export async function seedTestData() {
  console.log('[seed] ── Starting POS seed ──')
  try {
    const products = await seedProducts()
    await seedSales(products)
    await seedExpenses()
    console.log('[seed] ── Seed complete. Reload the page to see data. ──')
  } catch (err) {
    console.error('[seed] Seed failed:', err)
    throw err
  }
}

// ─── Dev-only window registration ────────────────────────────────────────────

if (import.meta.env.DEV) {
  window.seedPOS = seedTestData
  console.log('[seed] Dev mode: run `await seedPOS()` in console to seed the database.')
}
