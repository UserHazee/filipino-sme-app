# Filipino SME App — Project State Document

> **Purpose**: This document is the authoritative architectural reference for the Filipino SME App. It is intended to allow future AI agents or developers to safely extend the system, fork it into a different domain, or onboard without reading every source file.

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Technology Stack](#2-technology-stack)
3. [Folder Architecture](#3-folder-architecture)
4. [Data Architecture](#4-data-architecture)
5. [Application Logic](#5-application-logic)
6. [Sync System](#6-sync-system)
7. [UI System](#7-ui-system)
8. [PWA Behavior](#8-pwa-behavior)
9. [Known Limitations](#9-known-limitations)
10. [Extension Points](#10-extension-points)
11. [Domain Adaptation Guide](#11-domain-adaptation-guide)
12. [Future Architecture Options](#12-future-architecture-options)

---

## 1. Project Overview

### What it is

A **mobile-first Progressive Web App (PWA)** designed for Filipino sari-sari store (small retail shop) owners. It functions as an offline-first Point-of-Sale (POS) and inventory management system, intended to run entirely in the mobile browser — no native app installation required.

### Core user workflow

```
Owner opens the app on their phone
  → Views dashboard: today's revenue, profit, low-stock alerts
  → Goes to Sales page: taps products to add to cart → checks out
  → Goes to Inventory: sees stock levels, adjusts stock when restocking
  → Goes to Expenses: logs daily operational costs (electricity, supplies)
  → Goes to Reports: reviews today's sales breakdown
  → Goes to History: reviews or voids past sales
  → Goes to Stock Movements: audits all stock changes over time
```

### Business context

- Currency: Philippine Peso (₱)
- Target user: solo operator of a small convenience store
- Usage pattern: frequent short interactions throughout the day (recording each sale)
- Connectivity: designed to work offline; syncs product data to Supabase when online
- Data isolation: all transactional data (sales, expenses) is **device-local only** — this is a single-device system by design

---

## 2. Technology Stack

| Technology | Version | Purpose |
|---|---|---|
| **React** | 19.x | UI framework — component model, hooks, state |
| **Vite** | 7.x | Build tool — dev server, HMR, production bundling |
| **Tailwind CSS v4** | via `@tailwindcss/vite` | Utility-first styling — no config file, integrated via Vite plugin |
| **React Router v7** | 7.x | Client-side routing — `BrowserRouter`, `Routes`, `Link` |
| **idb** | 8.x | IndexedDB wrapper — promise-based API over browser storage |
| **@supabase/supabase-js** | 2.x | Remote database client — used only for product sync |
| **Recharts** | 3.x | Chart library — used in Dashboard for revenue trend line |
| **vite-plugin-pwa** | 1.x | PWA manifest + service worker generation |
| **Zustand** | 5.x | Installed but **not actively used** in current pages |

### Why each technology

- **React 19**: Latest stable; used for `useCallback`, `useMemo`, `useState`, `useEffect` — no server components, pure CSR
- **Vite**: Near-instant HMR, native ESM, first-class PWA plugin support
- **Tailwind v4**: No config file needed; `@tailwindcss/vite` plugin integrates directly
- **idb**: Thin promise wrapper over IndexedDB; chosen over Dexie for smaller bundle size
- **Supabase**: PostgreSQL-backed BaaS; used as the eventual sync target for product inventory — `upsert` on the `products` table
- **vite-plugin-pwa**: Auto-generates service worker with Workbox; handles manifest injection and caching strategies

---

## 3. Folder Architecture

```
filipino-sme-app/
├── public/                          # Static assets served as-is
│   └── favicon.svg                  # App icon (PWA icons pwa-192x192.png / pwa-512x512.png are MISSING — needed for install prompt)
│
├── docs/
│   └── app-state.md                 # ← This file
│
├── src/
│   ├── main.jsx                     # Entry point — mounts React, loads dev seed in DEV mode
│   ├── App.jsx                      # Root component: BrowserRouter, TopNav, BottomNav, Routes
│   ├── index.css                    # Global styles (minimal — Tailwind handles most)
│   │
│   ├── lib/
│   │   └── db.js                    # IndexedDB setup via idb — single dbPromise export
│   │
│   ├── services/
│   │   ├── syncEngine.js            # Core sync orchestrator — processes queue, batching, retries
│   │   ├── syncTransport.js         # Supabase transport layer — sendBatchSyncJobs(), fetchServerUpdates()
│   │   └── ledgerService.js         # Pure utility — builds unified ledger from sales+expenses arrays
│   │
│   ├── components/
│   │   ├── Pagination.jsx           # Reusable dark-theme pagination footer (used by all list pages)
│   │   └── SyncIndicator.jsx        # Fixed top-right status dot (Online/Syncing/Offline)
│   │
│   ├── hooks/
│   │   ├── usePagination.js         # Client-side pagination hook — accepts filtered array, returns page slice
│   │   ├── useSyncEngine.js         # Mounts sync loop on app start + on 'online' event
│   │   └── useSyncStatus.js         # Subscribes to syncEngine events + navigator.online → returns status string
│   │
│   ├── dev/
│   │   └── seedData.js              # DEV-only: populates IndexedDB with 15 products, sales, expenses
│   │                                # Registered as window.seedPOS() in browser console (DEV only)
│   │
│   ├── pages/
│   │   └── InventoryPage.jsx        # LEGACY — superseded by features/inventory/pages/InventoryPage.jsx
│   │
│   ├── app/
│   │   ├── router.jsx               # UNUSED — legacy router file, not imported anywhere
│   │   └── features/Inventory/
│   │       └── inventoryService.js  # UNUSED — legacy service, not imported anywhere
│   │
│   └── features/                    # Primary feature modules (domain-driven structure)
│       │
│       ├── dashboard/
│       │   └── pages/
│       │       └── DashboardPage.jsx    # KPI cards, revenue chart, activity feed, low-stock list
│       │
│       ├── sales/
│       │   ├── pages/
│       │   │   ├── SalesPage.jsx        # POS grid — product cards, cart, checkout
│       │   │   └── SalesHistoryPage.jsx # Sales log — list, void operations, detail sheet
│       │   └── services/
│       │       └── salesService.js      # recordSale(), reverseSale(), voidSaleQuantity(), getSales()
│       │
│       ├── expenses/
│       │   ├── pages/
│       │   │   └── ExpensesPage.jsx     # Expense log, add form, void modal, summary cards
│       │   └── services/
│       │       └── expenseService.js    # recordExpense(), recordReversal(), getExpenses()
│       │
│       ├── inventory/
│       │   ├── pages/
│       │   │   ├── InventoryPage.jsx    # Product list, stock summary, sync controls
│       │   │   └── StockMovementsPage.jsx # Full audit log of all stock changes
│       │   ├── components/
│       │   │   ├── InventoryTable.jsx   # Desktop table + mobile card grid for products
│       │   │   ├── StockAdjustmentModal.jsx # Modal to add/remove stock with reason
│       │   │   ├── ProductFormModal.jsx # Modal to create/edit a product
│       │   │   ├── SyncControls.jsx     # Sync button + status display
│       │   │   ├── InventoryHistoryPanel.jsx # (component exists, check usage)
│       │   │   └── ProductList.jsx      # (component exists, check usage)
│       │   ├── services/
│       │   │   ├── productService.js    # createProduct(), adjustStock(), getProducts(), seedProductsIfEmpty()
│       │   │   ├── syncService.js       # enqueueSync(), getSyncCounts(), getSyncStatusByProduct()
│       │   │   └── inventoryEventService.js # recordInventoryEvent(), getStockMovements(), MOVEMENT_TYPES
│       │   ├── types/
│       │   │   └── product.js           # createProductModel(), CATEGORIES, UNITS, STOCK_ADJUST_REASONS
│       │   ├── hooks/
│       │   │   └── useInventory.js      # (exists, check if actively used)
│       │   ├── store/
│       │   │   └── inventoryStore.js    # Zustand store (installed but not wired to active pages)
│       │   └── index.js                 # Barrel export
│       │
│       └── reports/
│           └── pages/
│               └── DailyReportPage.jsx  # Date-picker, daily sales table, revenue/void summary
```

### Key architectural principle

Each feature is **fully self-contained** in its own folder. Services never import from other feature services directly except:
- `salesService.js` imports `adjustStock` from `productService.js` (sales reduce stock)
- `productService.js` imports `recordInventoryEvent` from `inventoryEventService.js`
- Both import `enqueueSync` from `syncService.js`

---

## 4. Data Architecture

### Storage layers

```
Browser (per device)
└── IndexedDB "sme-db" (version 7)
    ├── products          ← canonical product catalog + stock levels
    ├── sales             ← all sale, VOID, and reversal records
    ├── expenses          ← all expense and reversal records
    ├── syncQueue         ← pending/failed/synced sync jobs
    ├── daily_closings    ← day-close records { date, closed: true }
    └── inventory_events  ← full stock movement audit log

Remote (Supabase)
└── products table        ← synced from device, products only
    (sales/expenses tables are NOT in Supabase — device-local only)
```

---

### Entity: Product

**Store**: `products` (IndexedDB) + `products` table (Supabase)

| Field | Type | Purpose |
|---|---|---|
| `id` | UUID string | Primary key — `crypto.randomUUID()` |
| `sku` | string | Optional stock-keeping unit code |
| `name` | string | Display name shown in POS grid |
| `description` | string | Optional long description |
| `category` | string | One of: `Food, Chips, Beverages, Beer, Alcohol, Hygiene, Household, Kids Toys, Cigarettes, General` |
| `unit` | string | Display unit: `pcs, kg, liter, box, dozen, pack` |
| `unitType` | string | Type of unit: `piece, pack, bottle, box, case, sachet` |
| `costPrice` | number | Purchase cost in ₱ — used for profit calculation |
| `sellingPrice` | number | Sale price in ₱ — shown to customer |
| `stock` | number | Current stock count — only modified via `adjustStock()` |
| `lowStockThreshold` | number | Alert threshold (default: 5) — per-product configurable |
| `branchId` | string | Branch identifier (default: `'main'`) |
| `supplierId` | string\|null | Reserved for future supplier linking |
| `imageUrl` | string\|null | Reserved for future product images |
| `isArchived` | boolean | Soft-delete flag — archived products filtered from default queries |
| `createdAt` | ISO string | Creation timestamp |
| `updatedAt` | ISO string | Last modification timestamp |
| `version` | number | Optimistic concurrency counter — incremented on every `adjustStock()` |

**Critical rule**: `stock` is **never set directly**. All stock mutations go through `adjustStock(productId, delta, reason)`.

---

### Entity: Sale

**Store**: `sales` (IndexedDB only — never synced to Supabase)

| Field | Type | Purpose |
|---|---|---|
| `id` | UUID string | Primary key |
| `productId` | UUID string | Reference to product |
| `productName` | string | Denormalized — stored at sale time so history is preserved if product is renamed |
| `quantity` | number | Units sold (positive for SALE, negative for VOID/reversal) |
| `unitPrice` | number | Price at time of sale |
| `costPrice` | number | Cost at time of void (only on VOID records) |
| `total` | number | `unitPrice × quantity` (negative for VOID/reversal) |
| `profit` | number | `(unitPrice - costPrice) × quantity` |
| `branchId` | string | Branch identifier |
| `type` | string | `undefined/'SALE'` = normal sale, `'VOID'` = partial void, `'reversal'` = full reversal |
| `status` | string | `undefined/'active'` = active, `'voided'` = fully voided (set by `reverseSale()` only) |
| `voidOf` | UUID\|undefined | On VOID records: ID of the original sale |
| `reversalOf` | UUID\|undefined | On reversal records: ID of the original sale |
| `createdAt` | ISO string | Timestamp — **not updated on merge** |
| `version` | number | Concurrency version |

#### Critical sale behavior — MERGE on same-day same-product

`recordSale()` checks if a SALE record already exists for the same `productId` on the **same UTC date**. If it does, it **mutates** (accumulates) quantity and total on the existing record. This means:
- One sale record per product per UTC day
- `createdAt` is never updated on merge
- VOID and reversal records always create **new** records with fresh `createdAt`

---

### Entity: Expense

**Store**: `expenses` (IndexedDB only)

| Field | Type | Purpose |
|---|---|---|
| `id` | UUID string | Primary key |
| `type` | string | `'expense'` = normal, `'reversal'` = voided expense, `'inventory'` = auto-created by `adjustStock()` on restock |
| `description` | string | Free-text label |
| `amount` | number | Amount in ₱ (negative for reversals) |
| `branchId` | string | Branch identifier |
| `referenceId` | UUID\|undefined | On reversals: ID of original expense |
| `productId` | UUID\|undefined | On inventory-type expenses: product being restocked |
| `productName` | string\|undefined | On inventory-type expenses: denormalized name |
| `quantity` | number\|undefined | On inventory-type expenses: units restocked |
| `createdAt` | ISO string | Timestamp |
| `version` | number | Concurrency version |

#### Expense types summary

| `type` value | Created by | Purpose |
|---|---|---|
| `'expense'` | `recordExpense()` | Manually logged operating cost |
| `'reversal'` | `recordReversal()` | Voids an expense — negative amount, references original |
| `'inventory'` | `adjustStock()` when delta > 0 | Auto-created when stock is added — `amount = delta × costPrice` |

**Important**: The ExpensesPage **filters out** `type: 'inventory'` records. The Dashboard and DailyReport must also distinguish these types to avoid double-counting.

---

### Entity: SyncQueue

**Store**: `syncQueue` (IndexedDB only)

| Field | Type | Purpose |
|---|---|---|
| `id` | auto-increment | IndexedDB key |
| `jobId` | UUID string | Idempotency key for backend deduplication |
| `action` | string | `'CREATE'` or `'UPDATE'` |
| `entity` | string | `'product'`, `'SALE'`, `'EXPENSE'`, `'INVENTORY_EVENT'` |
| `payload` | object | The full record to sync |
| `baseVersion` | number\|null | Optimistic lock version |
| `status` | string | `'pending'`, `'processing'`, `'synced'`, `'failed'`, `'exhausted'` |
| `retryCount` | number | Number of failed attempts |
| `processingStartedAt` | number\|undefined | Timestamp for TTL-based crash recovery |
| `createdAt` | ISO string | When the job was enqueued |

**Note**: Only `entity: 'product'` jobs are actually sent to Supabase in `sendBatchSyncJobs()`. Other entity types (`SALE`, `EXPENSE`, `INVENTORY_EVENT`) are enqueued but **silently no-op** in the current transport layer.

---

### Entity: InventoryEvent

**Store**: `inventory_events` (IndexedDB)

| Field | Type | Purpose |
|---|---|---|
| `id` | UUID string | Primary key |
| `productId` | UUID string | Reference to product |
| `productName` | string | Denormalized |
| `eventType` | string | Canonical type: `SALE, RESTOCK, DAMAGE, SPOILED, CORRECTION, TRANSFER_OUT, TRANSFER_IN, VOID_SALE, MANUAL_ADJUSTMENT` |
| `quantity` | number | Signed delta (negative = removed) |
| `reason` | string | Raw reason string |
| `referenceId` | string\|null | Related record ID |
| `createdBy` | string | Defaults to `'system'` |
| `createdAt` | ISO string | Timestamp |

**Indexes**: `by_product` (productId), `by_createdAt`, `by_reference`, `by_type`

---

### Entity: DailyClosing

**Store**: `daily_closings`

| Field | Type | Purpose |
|---|---|---|
| `date` | string (key) | YYYY-MM-DD format — keyPath |
| `closed` | boolean | If `true`, VOID operations are blocked for that date |

---

## 5. Application Logic

### How a product is created

```
User fills ProductFormModal (name, sku, category, costPrice, sellingPrice, stock, unit, lowStockThreshold)
  → handleSubmit() validates: costPrice > 0, sellingPrice > 0
  → onSubmit(formData) called in InventoryPage.handleCreateProduct()
  → createProduct(formData) in productService.js:
      1. createProductModel({ ...formData, stock: 0 })  — creates record with stock=0
      2. db.put('products', product)                    — written to IndexedDB
      3. enqueueSync({ action: 'CREATE', entity: 'product', payload: product })
      4. if initialStock > 0: adjustStock(product.id, initialStock, 'restock')
  → adjustStock() in productService.js:
      1. db.get('products', id)                         — read current
      2. newStock = current.stock + delta
      3. db.put('products', { ...product, stock: newStock, version: version+1, updatedAt })
      4. enqueueSync({ action: 'UPDATE', entity: 'product', payload: updated })
      5. recordInventoryEvent({ eventType: 'restock', quantity: delta, ... })
      6. if delta > 0: db.put('expenses', { type: 'inventory', amount: delta × costPrice })
  → reloadData() in InventoryPage refreshes products list
```

---

### How a sale is recorded

```
User taps product card in SalesPage
  → addToCart(product) — pure local state update
  → User taps "Checkout ₱{total}"
  → handleCheckout():
      snapshot = [...cart]
      for each item in snapshot:
        → recordSale({ productId, quantity, branchId: 'main' })
            1. db.get('products', productId)           — validate product exists + has stock
            2. today = new Date().toISOString().slice(0, 10)  [UTC date]
            3. Look for existing SALE record: same productId + same UTC date
            4a. If exists: accumulate quantity/total on existing record → db.put()
            4b. If new: create sale record → db.put()
            5. enqueueSync({ action: 'CREATE'|'UPDATE', entity: 'SALE', payload: sale })
            6. adjustStock(productId, -quantity, 'sale')  — deducts stock
        → succeeded.push(item.productId)
      setCart(prev => prev.filter(i => !succeeded.includes(i.productId)))
      getProducts().then(setProducts)  — refresh stock counts
```

---

### How an expense is logged

```
User fills description + amount in ExpensesPage form
  → handleSubmit({ description, amount })
      → recordExpense({ description, amount: Number(amount), branchId: 'main' })
          1. Create expense record: { type: 'expense', description, amount, ... }
          2. db.put('expenses', expense)
          3. enqueueSync({ action: 'CREATE', entity: 'EXPENSE', payload: expense })
      → setExpenses(prev => [newExp, ...prev])  — optimistic local state update
```

---

### How stock is adjusted manually

```
User taps product row in InventoryPage → StockAdjustmentModal opens
  → User selects: "Add Stock" or "Remove Stock", quantity, reason
  → handleAdjustSubmit({ delta, reason })
      → adjustStock(selectedProduct.id, delta, reason)
          1. db.get + validate stock won't go negative
          2. db.put updated product (version++)
          3. enqueueSync product update
          4. recordInventoryEvent(...)
          5. if delta > 0: write type:'inventory' expense record
      → reloadData()
```

---

### How voiding works

There are **three void mechanisms** — all must be handled consistently in any query:

| Mechanism | Function | Creates | Effect on original |
|---|---|---|---|
| Full reversal | `reverseSale(saleId)` | New record `type:'reversal'`, negative total | Sets `status:'voided'` on original |
| Partial void | `voidSaleQuantity(saleId, qty)` | New record `type:'VOID'`, negative total | Original record unchanged |
| Expense void | `recordReversal(expense)` | New record `type:'reversal'`, negative amount, `referenceId` set | Original expense unchanged |

#### Canonical "is this an active sale?" check

```js
const isActiveSale = (s) =>
  (s.status ?? 'active') !== 'voided' &&
  s.type !== 'VOID' &&
  s.type !== 'reversal'
```

This pattern must be used in every query that calculates revenue or profit.

---

### Timezone — critical rule

The app runs for Philippines (UTC+8). **Never use UTC dates for business logic.**

```js
// WRONG — returns UTC date, wrong after 8pm PH time
new Date().toISOString().slice(0, 10)

// RIGHT — always use local helpers
function localToday() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`
}

function isToday(iso) {
  if (!iso) return false
  const d = new Date(iso)
  const local = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`
  return local === localToday()
}
```

**Exception**: `recordSale()` in `salesService.js` uses `.toISOString().slice(0, 10)` for the merge key. This is a known inconsistency — it means the merge boundary is UTC midnight, not local midnight.

---

## 6. Sync System

### Architecture overview

```
User action (sale, stock adjust, expense)
  → Local IndexedDB write (immediate, offline-safe)
  → enqueueSync() → adds job to syncQueue store
  → useSyncEngine hook (mounted in AppShell) triggers processSyncQueue() on:
      • App start (if online)
      • 'online' event (network restored)
  → InventoryPage also triggers runSync() manually via button + auto-effect
```

### What syncs to Supabase

| Entity | Syncs? | Notes |
|---|---|---|
| `product` | **YES** | Full product record upserted to `products` table |
| `SALE` | **Enqueued but NO** | `sendBatchSyncJobs` filters to `entity === 'product'` only |
| `EXPENSE` | **Enqueued but NO** | Same — silently ignored by transport |
| `INVENTORY_EVENT` | **Enqueued but NO** | Same — silently ignored by transport |

### Sync queue processing

```
processSyncQueue() in syncEngine.js:
  1. Web Locks API: acquires 'inventory-sync-lock' — prevents cross-tab conflicts
  2. getPendingSyncItems() — reads syncQueue, heals stuck 'processing' items (TTL: 60s)
  3. For each batch of 5 items:
     a. Skip exhausted items (retryCount >= 5 → markExhausted)
     b. Apply exponential backoff for retries (base 1s, max 30s, +jitter)
     c. markProcessing(item.id) — claims ownership
     d. sendBatchSyncJobs(batch) → Supabase upsert
     e. On success: reconcileEntityVersion() → markSynced()
     f. On conflict: markFailed()
     g. On transport error: markFailed() all claimed items
  4. notify({ status: 'synced'|'failed'|'idle' }) → updates SyncIndicator
```

### Offline behavior

- All writes go to IndexedDB immediately — app is fully functional offline
- Sync queue accumulates jobs
- `navigator.onLine` check prevents sync attempts while offline
- On reconnect: `'online'` event fires → `useSyncEngine` triggers `processSyncQueue()`

### Sync limitations

1. **Only products sync** — sales and expense data never leave the device
2. **No pull/fetch for fresh data** — `fetchServerUpdates()` exists in syncTransport.js but is not called anywhere in the active codebase
3. **No conflict resolution for sales** — because sales don't sync, conflicts don't exist for them
4. **Single-device assumption** — the sync is designed to push one device's product state to Supabase, not to merge two devices

---

## 7. UI System

### Color palette

The app uses **Tailwind CSS slate palette** as its dark theme system, with semantic accent colors:

| Purpose | Tailwind class | Hex |
|---|---|---|
| Page background | `bg-slate-950` | `#020617` |
| Card background | `bg-slate-900` | `#0f172a` |
| Card border | `border-slate-800` | `#1e293b` |
| Input background | `bg-slate-800` / `bg-slate-700` | varies |
| Primary text | `text-slate-100` | `#f1f5f9` |
| Secondary text | `text-slate-400` | `#94a3b8` |
| Muted text | `text-slate-500/600` | `#64748b` |
| Revenue/green | `text-green-400` | `#4ade80` |
| Expense/negative | `text-red-400` | `#f87171` |
| Warning/low stock | `text-yellow-400` | `#facc15` |
| Action/chart | `text-blue-400` / `bg-blue-500` | `#60a5fa` |
| Add Product FAB | `bg-green-500` | `#22c55e` |
| Add Expense FAB | `bg-red-500` | `#ef4444` |

**Note**: The Navigation (TopNav + BottomNav) in `App.jsx` uses a **zinc palette** (`bg-zinc-900`, `border-zinc-800`, `text-zinc-600`) — this predates the slate standardization and has not been updated.

### Layout rules

- **Mobile** (`< lg`): single-column, bottom navigation bar, floating action buttons (FABs)
- **Desktop** (`lg+`): top navigation bar, sidebar panels (e.g., cart on SalesPage), wider content area
- Content max-width: `max-w-6xl mx-auto` on most pages
- Bottom padding: `pb-24` or `pb-28` to clear the mobile bottom nav

### Navigation

- **TopNav** (`hidden lg:flex`): horizontal pill-style links, active = white bg + dark text
- **BottomNav** (`lg:hidden`): 7 tabs, active = white pill bg + dark icon, inactive = zinc-600
- Both use `useLocation().pathname` for active state detection

### Card pattern

```jsx
<div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
  {/* content */}
</div>
```

### Modal pattern

All modals use this shell:
```jsx
<div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 p-4">
  <div className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-5">
    {/* header with ✕ button */}
    {/* content */}
    {/* action buttons: cancel (slate-800) + confirm (green-500 or red-500) */}
  </div>
</div>
```

Mobile bottom sheets add `rounded-t-2xl` and a drag handle (`h-1 w-10 rounded-full bg-slate-700`).

### Table pattern (desktop)

```jsx
<div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
  <table className="w-full text-sm border-collapse">
    <thead>
      <tr className="border-b border-slate-800">
        <th className="px-4 py-3 text-[10px] font-semibold uppercase tracking-widest text-slate-500 text-left">
          Column
        </th>
      </tr>
    </thead>
    <tbody>
      <tr className="border-b border-slate-800 hover:bg-slate-800/40 transition-colors">
        <td className="px-4 py-3 text-slate-100">content</td>
      </tr>
    </tbody>
  </table>
</div>
```

### Pagination

`Pagination.jsx` is a shared component accepting props from `usePagination()`. It renders:
- "Showing X–Y of N items" + rows-per-page select (`10, 25, 50, 100`)
- Prev / page number pills / Next buttons
- Dark theme: `bg-slate-800 border-slate-700` buttons, `bg-blue-500` active page

### Floating Action Buttons (FABs)

```jsx
<button className="lg:hidden fixed bottom-24 right-6 z-40 w-14 h-14 rounded-full bg-green-500 text-black flex items-center justify-center shadow-lg">
  +
</button>
```

`bottom-24` positions above the 56px bottom nav bar.

### Label style

Section labels use a consistent pattern:
```jsx
<p className="text-[10px] font-semibold uppercase tracking-widest text-slate-500">Label</p>
```

---

## 8. PWA Behavior

### Configuration (`vite.config.js`)

```js
VitePWA({
  registerType: 'autoUpdate',       // service worker updates automatically
  includeAssets: ['favicon.svg'],
  manifest: {
    name: 'Filipino SME App',
    short_name: 'SME App',
    description: 'Offline-first business toolkit for Filipino SMEs',
    theme_color: '#3b82f6',
    background_color: '#ffffff',
    display: 'standalone',          // runs without browser chrome (fullscreen-ish)
    scope: '/',
    start_url: '/',
    icons: [
      { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
      { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
    ]
  }
})
```

### Service Worker

- Auto-generated by `vite-plugin-pwa` using Workbox
- Caches all app assets (JS, CSS, HTML) on first load
- `autoUpdate` means the SW replaces itself silently when a new build is deployed
- Provides offline fallback for all cached routes

### Install behavior

- On supported mobile browsers (Chrome Android, Safari iOS 16.4+), users see an "Add to Home Screen" prompt
- After installation, app runs in `standalone` mode — no browser UI, looks like a native app
- **Current blocker**: `pwa-192x192.png` and `pwa-512x512.png` do not exist in `/public`. The install prompt will not appear until these are added.

### Offline capability

- **Full offline operation**: all reads/writes go to IndexedDB — no network required
- **Sync queues up**: failed sync jobs sit as `'pending'` until connection returns
- **No data loss**: IndexedDB is persistent across browser sessions

---

## 9. Known Limitations

### 1. Single-device data isolation
**Sales and expenses are stored in browser IndexedDB only.** They never leave the device. Two phones running the app have completely separate, irreconcilable datasets. There is no mechanism to merge or share transactional data between devices.

### 2. Partial sync (products only)
Only the `products` store syncs to Supabase. Even then, it only pushes data outward — there is no pull mechanism to receive changes from Supabase back into IndexedDB. If two devices both adjust stock for the same product offline, the second sync will overwrite the first.

### 3. No user authentication
There is no login, no user accounts, no role-based access. Anyone with the URL can access all data on that device.

### 4. UTC merge key in recordSale
`recordSale()` uses `new Date().toISOString().slice(0, 10)` (UTC) as the same-day merge key. In the Philippines (UTC+8), this means a sale recorded at 11pm will be merged with that day's records, but a sale at midnight (technically UTC+8 next day) won't merge correctly. All other date logic in the app uses local timezone helpers.

### 5. No product images
`imageUrl` field exists in the product model but is always `null`. The POS grid shows no images.

### 6. No barcode scanning
Products must be found by name search. No camera/barcode integration exists.

### 7. No multi-store (branchId exists but is hardcoded)
All records use `branchId: 'main'`. The field exists for future multi-branch support but no UI or routing for it exists.

### 8. Zustand installed but unused
The `zustand` package and `inventoryStore.js` exist but are not connected to any active page. The app uses React local state + direct service calls instead.

### 9. Legacy files
`src/pages/InventoryPage.jsx`, `src/app/router.jsx`, and `src/app/features/Inventory/inventoryService.js` are dead code — not imported by any active module.

---

## 10. Extension Points

### Safe places to add new features

#### A. New product categories
Edit `CATEGORIES` array in `src/features/inventory/types/product.js`. The category badge system in `InventoryTable.jsx` and `SalesPage` will pick it up automatically.

#### B. New movement types
Add to `MOVEMENT_TYPES` and `REASON_TO_TYPE` in `inventoryEventService.js`. Add a display label to `MOVEMENT_LABELS` and badge color to `MOVEMENT_BADGE`.

#### C. New report pages
Create `src/features/reports/pages/WeeklyReportPage.jsx`. Import `getSales()`, `getExpenses()`, use `buildLedger()` from `ledgerService.js` for unified queries. Register route in `App.jsx`.

#### D. Supplier management
Add a `suppliers` object store to `db.js` (version 8 upgrade). Create `src/features/suppliers/` with its own service, types, and page. Link to products via the existing `supplierId` field in the product model.

#### E. Product images
`imageUrl` field already exists in the product model and `ProductFormModal`. Add a file upload input to the form and store the URL (or base64) in the field.

#### F. Barcode scanning
Add a camera/barcode scanning library (e.g., `@zxing/browser`). In `SalesPage`, add a scan button that resolves a barcode to a product and calls `addToCart()`.

#### G. Sales targets / goals
Add a `targets` store to IndexedDB. Create a `DashboardGoals` component that compares `todaySales` against the target.

#### H. Receipt printing
Add a print view triggered from `SalesHistoryPage`. The sale data model already has all needed fields (productName, quantity, unitPrice, total, createdAt).

---

## 11. Domain Adaptation Guide

This system is a **domain-agnostic local POS + inventory manager**. The business domain (sari-sari store) only appears in:
1. Default product seed data (`seedProductsIfEmpty()` in productService.js)
2. Default categories in `product.js`
3. Currency formatting (`₱`, `en-PH` locale)
4. App name in `vite.config.js` manifest

### Forking for a different domain

| Target domain | What to change | What stays the same |
|---|---|---|
| **Shoe store** | Categories → `Men's, Women's, Kids, Sandals`; add `size` and `color` fields to product model | All of: IndexedDB layer, sync engine, sales flow, void logic, pagination, dark theme |
| **Hardware store** | Categories → `Fasteners, Lumber, Electrical, Plumbing`; unit types → `meter, kg, box` | Same |
| **Automotive parts POS** | Categories → `Engine, Brakes, Electrical, Body`; add `partNumber` field (maps to `sku`) | Same |
| **Pharmacy / medicine** | Add `expiryDate` field to product model; add expiry alerts to Dashboard | Same |
| **Warehouse manager** | Remove `sellingPrice` from UI; focus on RESTOCK and TRANSFER movements; add `location`/`aisle` field | Same |
| **Food & beverage** | Add `expiryDate`, `batchNumber`; SPOILED and DAMAGE movement types already exist | Same |

### Step-by-step domain fork

1. **Change categories**: Edit `CATEGORIES` in `src/features/inventory/types/product.js`
2. **Change currency**: Replace `₱` and `'en-PH'` locale in `peso()` helpers in each page
3. **Change seed data**: Edit `seedProductsIfEmpty()` in `productService.js` with domain-relevant products
4. **Add domain fields**: Extend `createProductModel()` in `product.js`; add corresponding inputs to `ProductFormModal.jsx`
5. **Update app name**: `vite.config.js` manifest `name` and `short_name`
6. **Update Supabase schema**: Add any new product fields to the `products` table

---

## 12. Future Architecture Options

### Option A: Multi-device real-time sync

**What's needed**: Move sales and expenses to Supabase (or Firestore). The sync engine already has the infrastructure — only `sendBatchSyncJobs()` in `syncTransport.js` needs to handle `SALE` and `EXPENSE` entities (currently it only handles `product`).

**Steps**:
1. Create `sales` and `expenses` tables in Supabase
2. Update `sendBatchSyncJobs()` to handle all entity types
3. Implement `fetchServerUpdates()` (already stubbed in `syncTransport.js`) and call it on sync
4. Handle merge conflicts for sales (currently the merge key is per-device UTC day)

**Complexity**: Medium — the sync queue and transport layer are already built. The hard part is conflict resolution.

---

### Option B: User accounts + authentication

**What's needed**: Supabase Auth (already installed via `@supabase/supabase-js`).

**Steps**:
1. Add login screen — `supabase.auth.signInWithPassword()`
2. Store `userId` on all records as a partition key
3. Filter all Supabase queries by `userId`
4. Protect routes in `App.jsx` with auth guard

**Complexity**: Medium — Supabase Auth is pre-installed and configured.

---

### Option C: Multi-store / multi-branch

**What's needed**: `branchId` already exists on every record. Currently hardcoded to `'main'`.

**Steps**:
1. Add branch selector to UI (stored in `localStorage` or Zustand)
2. Pass dynamic `branchId` to all service calls instead of `'main'`
3. Add branch management screen
4. Filter Supabase queries by `branchId`

**Complexity**: Low — the data model already supports it.

---

### Option D: Role-based permissions

**What's needed**: None currently — no auth exists.

**Steps**:
1. Implement auth (Option B first)
2. Add `role` field to user profile (`owner`, `cashier`, `viewer`)
3. Gate UI elements: cashiers can only access Sales; owners can access all pages + void operations
4. Add route guards in `App.jsx`

**Complexity**: Medium — depends on auth being implemented first.

---

### Option E: Cloud backup / export

**What's needed**: A way to export IndexedDB data.

**Steps**:
1. Add "Export Data" button that reads all IndexedDB stores
2. Serialize to JSON or CSV
3. Trigger browser download or upload to Supabase storage
4. Add "Import Data" to restore from backup file

**Complexity**: Low — no new infrastructure needed.

---

### Option F: POS hardware integration

**What's needed**: Web Serial API or Bluetooth Web API.

**Steps**:
1. Thermal receipt printer: Web Serial API → ESC/POS commands after checkout
2. Barcode scanner: USB HID (keyboard wedge) → capture `keydown` events in search input
3. Cash drawer: trigger via receipt printer serial connection

**Complexity**: Low to medium — browser APIs exist; depends on hardware support.

---

*Document generated: 2026-03-11*
*Codebase version: branch `Latest_UI`, commit `2038609`*
