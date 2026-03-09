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
        ? 'text-amber-400'
        : 'text-emerald-400'

  const stockLabel = outOfStock ? 'Out of stock' : `${product.stock} left`

  return (
    <button
      onClick={handleClick}
      disabled={disabled}
      className={[
        'group relative flex flex-col rounded-2xl border text-left transition-all duration-150 focus:outline-none overflow-hidden',
        disabled
          ? 'cursor-not-allowed opacity-35 border-zinc-800 bg-zinc-900/50'
          : tapped
            ? 'border-sky-500/60 bg-zinc-800 scale-[0.98]'
            : 'border-zinc-800 bg-zinc-900 hover:border-zinc-700 hover:bg-zinc-800/80 active:scale-[0.97] cursor-pointer',
      ].join(' ')}
      style={{ background: disabled ? undefined : 'linear-gradient(145deg, #141418, #111115)' }}
    >
      {/* Cart qty badge */}
      {cartQty > 0 && (
        <span className="absolute top-2.5 right-2.5 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-sky-500 text-[10px] font-black text-white shadow-lg shadow-sky-900/50">
          {cartQty}
        </span>
      )}

      {/* Tap flash overlay */}
      {tapped && (
        <span className="pointer-events-none absolute inset-0 rounded-2xl bg-sky-400/8" />
      )}

      {/* Top accent line — shows on hover or when in cart */}
      <div className={`absolute top-0 left-0 right-0 h-[2px] transition-opacity duration-150 ${cartQty > 0 ? 'bg-sky-500 opacity-100' : 'bg-zinc-700 opacity-0 group-hover:opacity-100'
        }`} />

      {/* Content */}
      <div className="flex flex-col gap-2 p-4 min-h-[90px]">
        <span className="text-[13px] font-semibold leading-snug text-zinc-100 line-clamp-2 pr-5">
          {product.name}
        </span>

        <span
          className="text-base font-black text-white tabular-nums tracking-tight"
          style={{ fontFamily: '"DM Mono", "IBM Plex Mono", monospace' }}
        >
          {peso(product.sellingPrice)}
        </span>

        <span className={`mt-auto text-[10px] font-bold tracking-wide uppercase ${stockColor}`}>
          {stockLabel}
        </span>
      </div>

      {/* Add indicator footer */}
      {!disabled && (
        <div className="px-4 pb-3 pt-0">
          <div className="flex items-center justify-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900/60 py-1.5 group-hover:border-zinc-700 group-hover:bg-zinc-800/60 transition-all duration-150">
            <span className="text-[11px] font-bold text-zinc-600 group-hover:text-zinc-300 transition-colors">
              + Add
            </span>
          </div>
        </div>
      )}
    </button>
  )
}

function CartItem({ item, onInc, onDec, onRemove }) {
  return (
    <div className="flex items-center justify-between border-b border-zinc-800/60 py-3.5 last:border-0 gap-3">
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-zinc-100 truncate">{item.productName}</p>
        <p className="text-[11px] text-zinc-600 font-mono mt-0.5">{peso(item.unitPrice)} each</p>
      </div>

      {/* Qty controls */}
      <div className="flex items-center gap-1">
        <button
          onClick={() => onDec(item.productId)}
          className="flex h-7 w-7 items-center justify-center rounded-lg border border-zinc-700 bg-zinc-800/60 text-zinc-300 hover:bg-zinc-700 hover:border-zinc-600 active:scale-90 text-sm leading-none transition-all duration-100"
        >−</button>
        <span className="w-7 text-center text-sm font-black text-white font-mono">{item.quantity}</span>
        <button
          onClick={() => onInc(item.productId)}
          disabled={item.quantity >= item.stock}
          className="flex h-7 w-7 items-center justify-center rounded-lg border border-zinc-700 bg-zinc-800/60 text-zinc-300 hover:bg-zinc-700 hover:border-zinc-600 active:scale-90 disabled:opacity-25 disabled:cursor-not-allowed text-sm leading-none transition-all duration-100"
        >+</button>
      </div>

      {/* Line total + remove */}
      <div className="flex flex-col items-end gap-0.5 w-20 flex-none">
        <p
          className="text-sm font-black text-white tabular-nums"
          style={{ fontFamily: '"DM Mono", "IBM Plex Mono", monospace' }}
        >
          {peso(item.unitPrice * item.quantity)}
        </p>
        <button
          onClick={() => onRemove(item.productId)}
          className="text-[10px] font-bold text-zinc-600 hover:text-red-400 tracking-wide transition-colors duration-150 uppercase"
        >
          Remove
        </button>
      </div>
    </div>
  )
}

function Toast({ toast }) {
  if (!toast) return null
  return (
    <div className={[
      'fixed bottom-28 right-4 z-[9999] flex items-center gap-2.5 rounded-xl px-4 py-3 text-sm font-bold text-white shadow-2xl',
      'transition-all duration-300 border',
      toast.type === 'success'
        ? 'bg-emerald-950/90 border-emerald-800/60 text-emerald-300 shadow-emerald-900/40'
        : 'bg-red-950/90 border-red-800/60 text-red-300 shadow-red-900/40',
    ].join(' ')}
      style={{ backdropFilter: 'blur(16px)' }}
    >
      <span className="text-base leading-none">
        {toast.type === 'success' ? '✓' : '⚠'}
      </span>
      {toast.message}
    </div>
  )
}

// ─── Main Page ───────────────────────────────────────────────────────────────

export default function SalesPage() {
  const [products, setProducts] = useState([])
  const [search, setSearch] = useState('')
  const [cart, setCart] = useState([])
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

    if (succeeded.length > 0) {
      setCart(prev => prev.filter(i => !succeeded.includes(i.productId)))
    }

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
    <div
      className="flex overflow-hidden"
      style={{ height: 'calc(100vh - 49px)', background: '#0c0c0f' }}
    >
      {/* Subtle grid background */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          backgroundImage: `
            linear-gradient(rgba(255,255,255,0.015) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255,255,255,0.015) 1px, transparent 1px)
          `,
          backgroundSize: '48px 48px',
        }}
      />

      {/* ── Left/Main: Product Grid ─────────────────────────────────────────── */}
      <div className="relative flex flex-1 flex-col overflow-hidden w-full max-w-screen-sm mx-auto lg:max-w-none">

        {/* Sticky Header */}
        <div
          className="sticky top-0 z-10 flex-none border-b border-zinc-800/80 px-5 py-4"
          style={{ background: 'rgba(12,12,15,0.92)', backdropFilter: 'blur(16px)' }}
        >
          {/* Title row */}
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-[10px] font-semibold tracking-[0.25em] uppercase text-zinc-600 mb-1">
                Point of Sale
              </p>
              <h1
                className="text-2xl font-black text-white tracking-tight leading-none"
                style={{ fontFamily: '"DM Mono", "IBM Plex Mono", monospace' }}
              >
                Sales
              </h1>
            </div>

            {/* Cart count pill — mobile only */}
            {cartCount > 0 && (
              <button
                onClick={() => setDrawerOpen(true)}
                className="lg:hidden flex items-center gap-2 rounded-xl border border-sky-900/50 bg-sky-950/40 px-3 py-2"
              >
                <span className="relative flex h-1.5 w-1.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-sky-400 opacity-60" />
                  <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-sky-400" />
                </span>
                <span className="text-[11px] font-black text-sky-400 font-mono">{cartCount}</span>
                <span className="text-[10px] text-sky-500 tracking-wide uppercase font-bold">in cart</span>
              </button>
            )}
          </div>

          {/* Search */}
          <div className="relative">
            <svg
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-600 pointer-events-none"
              width="14" height="14" viewBox="0 0 24 24" fill="none"
              stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
            >
              <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
            </svg>
            <input
              type="search"
              placeholder="Search products…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900/80 pl-9 pr-4 py-2.5 text-sm text-white placeholder:text-zinc-600 outline-none focus:ring-1 focus:ring-zinc-600 focus:border-zinc-600 transition-all duration-150 font-mono"
            />
          </div>

          {/* Results count */}
          {search && (
            <p className="mt-2 text-[10px] font-mono text-zinc-600">
              {filtered.length} result{filtered.length !== 1 ? 's' : ''} for "{search}"
            </p>
          )}
        </div>

        {/* Scrollable product grid */}
        <div className="relative flex-1 overflow-y-auto px-4 py-4 pb-36 lg:pb-4">
          {filtered.length === 0 ? (
            <div className="mt-20 flex flex-col items-center gap-3">
              <div className="h-12 w-12 rounded-2xl border border-zinc-800 bg-zinc-900 flex items-center justify-center">
                <span className="text-xl">🔍</span>
              </div>
              <p className="text-sm text-zinc-500">No products found.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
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
      <aside
        className="hidden lg:flex lg:w-80 xl:w-96 flex-col border-l border-zinc-800/80"
        style={{ background: 'linear-gradient(180deg, #0f0f13 0%, #0c0c0f 100%)' }}
      >
        {/* Cart header */}
        <div className="flex-none border-b border-zinc-800/70 px-5 py-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] font-semibold tracking-[0.25em] uppercase text-zinc-600 mb-1">
                Current Order
              </p>
              <h2
                className="text-lg font-black text-white tracking-tight leading-none"
                style={{ fontFamily: '"DM Mono", "IBM Plex Mono", monospace' }}
              >
                Cart
              </h2>
            </div>
            {cartCount > 0 && (
              <div className="flex items-center gap-1.5 rounded-full border border-sky-900/50 bg-sky-950/30 px-2.5 py-1">
                <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
                <span className="text-[10px] font-bold text-sky-400 font-mono">{cartCount}</span>
              </div>
            )}
          </div>
        </div>

        {/* Cart items */}
        <div className="flex-1 overflow-y-auto px-5">
          {cart.length === 0 ? (
            <div className="mt-16 flex flex-col items-center gap-3">
              <div className="h-12 w-12 rounded-2xl border border-zinc-800 bg-zinc-900/60 flex items-center justify-center">
                <span className="text-xl opacity-40">🛒</span>
              </div>
              <p className="text-xs text-zinc-600 font-mono">// Cart is empty</p>
            </div>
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

        {/* Desktop Checkout footer */}
        <div className="flex-none border-t border-zinc-800/70 p-5">
          {/* Order summary */}
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 px-4 py-3 mb-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold tracking-widest uppercase text-zinc-600">Items</span>
              <span className="text-xs font-bold text-zinc-400 font-mono">{cartCount}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold tracking-widest uppercase text-zinc-600">Total</span>
              <span
                className="text-lg font-black text-white tabular-nums"
                style={{ fontFamily: '"DM Mono", "IBM Plex Mono", monospace' }}
              >
                {peso(cartTotal)}
              </span>
            </div>
          </div>

          <button
            onClick={handleCheckout}
            disabled={!cart.length || isSubmitting}
            className={[
              'w-full rounded-xl py-3.5 text-sm font-black tracking-wide transition-all duration-150 active:scale-[0.98]',
              'disabled:cursor-not-allowed disabled:opacity-30',
              cart.length && !isSubmitting
                ? 'bg-white text-zinc-900 hover:bg-zinc-100 shadow-lg shadow-white/5'
                : 'bg-zinc-800 text-zinc-500 border border-zinc-700',
            ].join(' ')}
          >
            {isSubmitting ? (
              <span className="flex items-center justify-center gap-2 font-mono">
                <span className="h-3.5 w-3.5 rounded-full border-2 border-zinc-600 border-t-zinc-300 animate-spin" />
                Processing…
              </span>
            ) : (
              `Checkout ${cart.length ? peso(cartTotal) : ''}`
            )}
          </button>
        </div>
      </aside>

      {/* ── Mobile: Floating Cart Summary + Checkout ─────────────────────────── */}
      {cartCount > 0 && (
        <div className="fixed bottom-20 left-4 right-4 z-40 lg:hidden space-y-2">
          {/* Cart summary pill */}
          <div
            className="rounded-xl border border-zinc-700 px-4 py-3 flex items-center justify-between cursor-pointer hover:bg-white/[0.03] transition active:scale-[0.99]"
            style={{ background: 'rgba(20,20,24,0.95)', backdropFilter: 'blur(16px)' }}
            onClick={() => setDrawerOpen(true)}
          >
            <div className="flex items-center gap-2">
              <span className="relative flex h-1.5 w-1.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-sky-400 opacity-60" />
                <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-sky-400" />
              </span>
              <span className="text-sm text-zinc-300 font-mono">
                <span className="font-black text-white">{cartCount}</span> item{cartCount !== 1 ? 's' : ''} in cart
              </span>
            </div>
            <span className="text-[10px] text-zinc-500 tracking-widest uppercase font-bold">View →</span>
          </div>

          {/* Checkout button */}
          <button
            onClick={handleCheckout}
            disabled={isSubmitting}
            className="w-full rounded-xl bg-white py-3.5 text-sm font-black text-zinc-900 shadow-2xl shadow-white/10 active:scale-[0.98] transition-all duration-150 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {isSubmitting ? (
              <span className="flex items-center justify-center gap-2 font-mono">
                <span className="h-3.5 w-3.5 rounded-full border-2 border-zinc-400 border-t-zinc-700 animate-spin" />
                Processing…
              </span>
            ) : (
              `Checkout · ${peso(cartTotal)}`
            )}
          </button>
        </div>
      )}

      {/* ── Mobile Cart Drawer ──────────────────────────────────────────────── */}
      {/* Backdrop */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden"
          style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)' }}
          onClick={() => setDrawerOpen(false)}
        />
      )}

      {/* Bottom sheet */}
      <div
        className={[
          'fixed bottom-0 left-0 right-0 z-50 flex flex-col rounded-t-2xl border-t border-zinc-800 shadow-2xl lg:hidden',
          'transition-transform duration-300',
          drawerOpen ? 'translate-y-0' : 'translate-y-full',
        ].join(' ')}
        style={{ maxHeight: '80vh', background: 'linear-gradient(180deg, #141418 0%, #0f0f13 100%)' }}
      >
        {/* Drag handle */}
        <div className="flex-none px-5 pt-3 pb-0">
          <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-zinc-700" />
          <div className="flex items-center justify-between pb-4 border-b border-zinc-800/70">
            <div>
              <p className="text-[10px] font-semibold tracking-[0.25em] uppercase text-zinc-600 mb-1">
                Current Order
              </p>
              <h2
                className="text-lg font-black text-white tracking-tight leading-none"
                style={{ fontFamily: '"DM Mono", "IBM Plex Mono", monospace' }}
              >
                Cart
              </h2>
              <p className="text-[11px] text-zinc-600 font-mono mt-0.5">{cartCount} item{cartCount !== 1 ? 's' : ''}</p>
            </div>
            <button
              onClick={() => setDrawerOpen(false)}
              className="h-8 w-8 rounded-lg border border-zinc-800 flex items-center justify-center text-zinc-500 hover:bg-zinc-800 hover:text-zinc-300 transition text-xs"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Cart items */}
        <div className="flex-1 overflow-y-auto px-5">
          {cart.length === 0 ? (
            <div className="mt-10 pb-4 flex flex-col items-center gap-2">
              <p className="text-xs text-zinc-600 font-mono">// Cart is empty</p>
            </div>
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

        {/* Drawer Checkout footer */}
        <div className="flex-none border-t border-zinc-800/70 p-5 pb-6">
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 px-4 py-3 mb-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold tracking-widest uppercase text-zinc-600">Items</span>
              <span className="text-xs font-bold text-zinc-400 font-mono">{cartCount}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold tracking-widest uppercase text-zinc-600">Total</span>
              <span
                className="text-lg font-black text-white tabular-nums"
                style={{ fontFamily: '"DM Mono", "IBM Plex Mono", monospace' }}
              >
                {peso(cartTotal)}
              </span>
            </div>
          </div>

          <button
            onClick={handleCheckout}
            disabled={!cart.length || isSubmitting}
            className="w-full rounded-xl bg-white py-3.5 text-sm font-black text-zinc-900 transition-all duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-30"
          >
            {isSubmitting ? (
              <span className="flex items-center justify-center gap-2 font-mono">
                <span className="h-3.5 w-3.5 rounded-full border-2 border-zinc-400 border-t-zinc-700 animate-spin" />
                Processing…
              </span>
            ) : (
              `Checkout · ${peso(cartTotal)}`
            )}
          </button>
        </div>
      </div>

      <Toast toast={toast} />
    </div>
  )
}