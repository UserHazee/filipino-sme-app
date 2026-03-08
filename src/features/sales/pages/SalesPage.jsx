import { useState, useEffect, useCallback, useRef } from 'react'
import { getProducts } from '../../inventory/services/productService'
import { recordSale } from '../services/salesService'

// ─── helpers ────────────────────────────────────────────────────────────────

function peso(n) {
  return `₱${Number(n).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

// ─── Cart item helpers (pure, no service calls) ──────────────────────────────

function buildCartItem(product, qty = 1) {
  return {
    productId: product.id,
    productName: product.name,
    unitPrice: Number(product.sellingPrice),
    stock: Number(product.stock),
    quantity: qty,
  }
}

// ─── Sub-components ──────────────────────────────────────────────────────────

function ProductCard({ product, cartQty, onAdd }) {
  const outOfStock = product.stock <= 0
  const maxReached = cartQty >= product.stock
  const disabled = outOfStock || maxReached

  // flash ring on each tap
  const [tapped, setTapped] = useState(false)
  const timerRef = useRef(null)

  function handleClick() {
    if (disabled) return
    onAdd(product)
    setTapped(true)
    clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => setTapped(false), 350)
  }

  const stockColor = outOfStock
    ? 'text-red-400'
    : product.stock <= 5
    ? 'text-red-400'
    : product.stock <= 10
    ? 'text-yellow-400'
    : 'text-green-400'

  const stockLabel = outOfStock
    ? 'Out of stock'
    : `${product.stock} left`

  return (
    <button
      onClick={handleClick}
      disabled={disabled}
      className={[
        'group relative flex flex-col bg-slate-900 border border-slate-800 rounded-2xl shadow-lg p-3 text-left',
        'transition duration-150 focus:outline-none hover:bg-slate-800',
        disabled
          ? 'cursor-not-allowed opacity-40'
          : 'cursor-pointer hover:border-slate-600 active:scale-95',
        tapped ? 'ring-2 ring-indigo-500 ring-offset-1 ring-offset-slate-950' : '',
      ].join(' ')}
    >
      {/* Cart qty badge */}
      {cartQty > 0 && (
        <span className="absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded-full bg-indigo-500 text-[10px] font-black text-white">
          {cartQty}
        </span>
      )}

      {/* Tap flash overlay */}
      {tapped && (
        <span className="pointer-events-none absolute inset-0 rounded-2xl bg-indigo-400/10 animate-ping" />
      )}

      {/* Content */}
      <div className="flex flex-col gap-1.5 min-h-[72px]">
        <span className="text-[13px] font-semibold leading-snug text-slate-100 line-clamp-2 pr-5">
          {product.name}
        </span>

        <span className="text-sm font-semibold text-white">
          {peso(product.sellingPrice)}
        </span>

        <span className={`mt-auto text-[11px] font-semibold ${stockColor}`}>
          {stockLabel}
        </span>
      </div>

      {/* Add indicator */}
      {!disabled && (
        <div className="mt-2 pt-2 border-t border-slate-800 flex items-center justify-center">
          <span className="text-[11px] text-slate-500 group-hover:text-slate-300 transition">
            + Add to cart
          </span>
        </div>
      )}
    </button>
  )
}

function CartItem({ item, onInc, onDec, onRemove }) {
  return (
    <div className="flex items-center justify-between border-b border-slate-800 py-3 last:border-0 gap-3">
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-slate-100 truncate">{item.productName}</p>
        <p className="text-xs text-slate-500">{peso(item.unitPrice)} each</p>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          onClick={() => onDec(item.productId)}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-700 text-slate-300 hover:bg-slate-800 active:scale-95 text-base leading-none"
        >−</button>
        <span className="w-6 text-center text-sm font-bold text-slate-100">{item.quantity}</span>
        <button
          onClick={() => onInc(item.productId)}
          disabled={item.quantity >= item.stock}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-700 text-slate-300 hover:bg-slate-800 active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed text-base leading-none"
        >+</button>
      </div>

      <div className="flex flex-col items-end gap-0.5 w-20">
        <p className="text-sm font-bold text-slate-100">{peso(item.unitPrice * item.quantity)}</p>
        <button
          onClick={() => onRemove(item.productId)}
          className="text-[11px] text-red-400 hover:text-red-300"
        >Remove</button>
      </div>
    </div>
  )
}

function Toast({ toast }) {
  if (!toast) return null
  return (
    <div className={[
      'fixed bottom-28 right-4 z-[9999] rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-lg',
      'transition-all duration-300',
      toast.type === 'success' ? 'bg-green-600' : 'bg-red-600',
    ].join(' ')}>
      {toast.message}
    </div>
  )
}

// ─── Main Page ───────────────────────────────────────────────────────────────

export default function SalesPage() {
  const [products, setProducts] = useState([])
  const [search, setSearch] = useState('')
  const [cart, setCart] = useState([])          // [{ productId, productName, unitPrice, stock, quantity }]
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [toast, setToast] = useState(null)

  useEffect(() => {
    getProducts().then(setProducts)
  }, [])

  function showToast(message, type = 'success') {
    setToast({ message, type })
    setTimeout(() => setToast(null), 3000)
  }

  // ── cart mutations ──────────────────────────────────────────────────────────

  const addToCart = useCallback((product) => {
    setCart(prev => {
      const existing = prev.find(i => i.productId === product.id)
      if (existing) {
        if (existing.quantity >= existing.stock) return prev
        return prev.map(i => i.productId === product.id
          ? { ...i, quantity: i.quantity + 1 }
          : i)
      }
      return [...prev, buildCartItem(product)]
    })
  }, [])

  const incQty = useCallback((productId) => {
    setCart(prev => prev.map(i =>
      i.productId === productId && i.quantity < i.stock
        ? { ...i, quantity: i.quantity + 1 }
        : i
    ))
  }, [])

  const decQty = useCallback((productId) => {
    setCart(prev => prev
      .map(i => i.productId === productId ? { ...i, quantity: i.quantity - 1 } : i)
      .filter(i => i.quantity > 0)
    )
  }, [])

  const removeFromCart = useCallback((productId) => {
    setCart(prev => prev.filter(i => i.productId !== productId))
  }, [])

  // ── checkout ────────────────────────────────────────────────────────────────

  async function handleCheckout() {
    if (!cart.length) return
    setIsSubmitting(true)

    // Snapshot the cart at checkout time so later state changes don't affect this run
    const snapshot = [...cart]
    const succeeded = []
    let firstError = null

    for (const item of snapshot) {
      try {
        await recordSale({ productId: item.productId, quantity: item.quantity, branchId: 'main' })
        succeeded.push(item.productId)
      } catch (err) {
        firstError = err.message
        break
      }
    }

    // Remove only the items that were successfully recorded
    if (succeeded.length > 0) {
      setCart(prev => prev.filter(i => !succeeded.includes(i.productId)))
    }

    // Refresh stock counts after any writes
    getProducts().then(setProducts)

    if (firstError) {
      showToast(firstError, 'error')
    } else {
      setDrawerOpen(false)
      showToast(`${succeeded.length} item(s) recorded successfully.`, 'success')
    }

    setIsSubmitting(false)
  }

  // ── derived values ──────────────────────────────────────────────────────────

  const filtered = products.filter(p =>
    p.name?.toLowerCase().includes(search.toLowerCase())
  )

  const cartTotal = cart.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0)
  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0)

  // ─── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="flex h-[calc(100vh-49px)] overflow-hidden bg-slate-950">

      {/* ── Left/Main: Product Grid ─────────────────────────────────────────── */}
      <div className="flex flex-1 flex-col overflow-hidden w-full max-w-screen-sm mx-auto lg:max-w-none">

        {/* Sticky Search Header */}
        <div className="sticky top-0 z-10 flex-none border-b border-slate-800 bg-slate-950 px-4 py-4">
          <h1 className="mb-2 text-xl font-semibold text-white">Sales</h1>
          <input
            type="search"
            placeholder="Search products…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white placeholder:text-slate-500 outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        {/* Scrollable product grid — extra bottom padding for floating checkout bar */}
        <div className="flex-1 overflow-y-auto px-4 py-4 pb-36 lg:pb-4">
          {filtered.length === 0 ? (
            <p className="mt-10 text-center text-sm text-slate-500">No products found.</p>
          ) : (
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
              {filtered.map(p => (
                <ProductCard
                  key={p.id}
                  product={p}
                  cartQty={cart.find(i => i.productId === p.id)?.quantity ?? 0}
                  onAdd={addToCart}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── Desktop Cart Panel (lg+) ────────────────────────────────────────── */}
      <aside className="hidden lg:flex lg:w-80 xl:w-96 flex-col border-l border-slate-800 bg-slate-900">
        <div className="flex-none border-b border-slate-800 px-4 py-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-medium text-slate-200">Cart</h2>
            {cartCount > 0 && (
              <span className="text-xs font-semibold text-indigo-400 bg-indigo-500/10 rounded-full px-2 py-0.5">
                {cartCount} item{cartCount !== 1 ? 's' : ''}
              </span>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4">
          {cart.length === 0 ? (
            <p className="mt-10 text-center text-sm text-slate-500">Cart is empty.</p>
          ) : (
            cart.map(item => (
              <CartItem
                key={item.productId}
                item={item}
                onInc={incQty}
                onDec={decQty}
                onRemove={removeFromCart}
              />
            ))
          )}
        </div>

        {/* Desktop Checkout */}
        <div className="flex-none border-t border-slate-800 p-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-sm text-slate-400">{cartCount} item{cartCount !== 1 ? 's' : ''}</span>
            <span className="text-lg font-semibold text-white">{peso(cartTotal)}</span>
          </div>
          <button
            onClick={handleCheckout}
            disabled={!cart.length || isSubmitting}
            className="w-full min-h-[44px] rounded-xl bg-indigo-500 py-3 text-sm font-semibold text-white transition hover:bg-indigo-600 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {isSubmitting ? 'Processing…' : `Checkout ${cart.length ? peso(cartTotal) : ''}`}
          </button>
        </div>
      </aside>

      {/* ── Mobile: Floating Cart Summary + Checkout (hidden on lg+) ─────────── */}
      {cartCount > 0 && (
        <div className="fixed bottom-20 left-4 right-4 z-40 lg:hidden space-y-2">
          {/* Cart summary pill */}
          <div
            className="bg-slate-900 border border-slate-800 rounded-2xl px-4 py-3 flex items-center justify-between cursor-pointer hover:bg-slate-800 transition"
            onClick={() => setDrawerOpen(true)}
          >
            <span className="text-sm text-slate-400">
              <span className="font-semibold text-white">{cartCount}</span> item{cartCount !== 1 ? 's' : ''} in cart
            </span>
            <span className="text-xs text-slate-400 underline underline-offset-2">View</span>
          </div>

          {/* Checkout button */}
          <button
            onClick={handleCheckout}
            disabled={isSubmitting}
            className="w-full min-h-[44px] rounded-xl bg-indigo-500 py-3 text-sm font-semibold text-white shadow-lg active:scale-95 transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSubmitting ? 'Processing…' : `Checkout ${peso(cartTotal)}`}
          </button>
        </div>
      )}

      {/* ── Mobile Cart Drawer ──────────────────────────────────────────────── */}
      {/* Backdrop */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={() => setDrawerOpen(false)}
        />
      )}

      {/* Bottom sheet */}
      <div className={[
        'fixed bottom-0 left-0 right-0 z-50 flex flex-col rounded-t-2xl bg-slate-900 border-t border-slate-800 shadow-lg lg:hidden',
        'transition-transform duration-300',
        drawerOpen ? 'translate-y-0' : 'translate-y-full',
      ].join(' ')}
        style={{ maxHeight: '80vh' }}
      >
        {/* Drag handle + header */}
        <div className="flex-none px-4 pt-3 pb-2">
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-700" />
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-medium text-slate-200">Cart</h2>
              <p className="text-xs text-slate-500">{cartCount} item{cartCount !== 1 ? 's' : ''}</p>
            </div>
            <button
              onClick={() => setDrawerOpen(false)}
              className="h-10 w-10 rounded-full flex items-center justify-center text-slate-400 hover:bg-slate-800 transition"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Cart items */}
        <div className="flex-1 overflow-y-auto px-4">
          {cart.length === 0 ? (
            <p className="mt-6 pb-4 text-center text-sm text-slate-500">Cart is empty.</p>
          ) : (
            cart.map(item => (
              <CartItem
                key={item.productId}
                item={item}
                onInc={incQty}
                onDec={decQty}
                onRemove={removeFromCart}
              />
            ))
          )}
        </div>

        {/* Drawer Checkout */}
        <div className="flex-none border-t border-slate-800 p-4 pb-6">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-sm text-slate-400">{cartCount} item{cartCount !== 1 ? 's' : ''}</span>
            <span className="text-lg font-semibold text-white">{peso(cartTotal)}</span>
          </div>
          <button
            onClick={handleCheckout}
            disabled={!cart.length || isSubmitting}
            className="w-full min-h-[44px] rounded-xl bg-indigo-500 py-3 text-sm font-semibold text-white transition hover:bg-indigo-600 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {isSubmitting ? 'Processing…' : `Checkout ${peso(cartTotal)}`}
          </button>
        </div>
      </div>

      <Toast toast={toast} />
    </div>
  )
}
