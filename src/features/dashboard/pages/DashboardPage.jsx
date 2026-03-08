import { useState, useEffect, useMemo } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
} from 'recharts'
import { getSales } from '../../sales/services/salesService'
import { getExpenses } from '../../expenses/services/expenseService'
import { getProducts } from '../../inventory/services/productService'
import { getStockMovements, MOVEMENT_LABELS } from '../../inventory/services/inventoryEventService'

// ── Helpers ───────────────────────────────────────────────────────────────────

const safeNum = (v) => Number(v) || 0

const peso = (n) =>
  `₱${safeNum(n).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

function fmtTime(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit' })
}

// Returns local YYYY-MM-DD for today (device timezone, not UTC)
function localToday() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// Checks if an ISO timestamp falls on today in local time
function isToday(iso) {
  if (!iso) return false
  const d = new Date(iso)
  const local = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  return local === localToday()
}

// ── Sub-components ────────────────────────────────────────────────────────────

function KpiCard({ label, value, sub, valueClass, icon }) {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-lg p-4 flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <p className="text-xs text-slate-400">{label}</p>
        {icon && <span className="text-slate-600 text-base leading-none">{icon}</span>}
      </div>
      <p className={`text-lg font-semibold text-white tabular-nums ${valueClass}`}>{value}</p>
      {sub && <p className="text-sm text-slate-400">{sub}</p>}
    </div>
  )
}

function SectionTitle({ children }) {
  return (
    <h2 className="text-lg font-medium text-slate-200 mb-2">{children}</h2>
  )
}

function ActivityBadge({ kind }) {
  const cls = kind === 'sale'
    ? 'bg-blue-500/15 text-blue-400'
    : kind === 'expense'
    ? 'bg-red-500/15 text-red-400'
    : kind === 'void'
    ? 'bg-orange-500/15 text-orange-400'
    : kind === 'restock' || kind === 'RESTOCK'
    ? 'bg-green-500/15 text-green-400'
    : 'bg-slate-700 text-slate-400'
  const label = kind === 'sale' ? 'Sale'
    : kind === 'expense' ? 'Expense'
    : kind === 'void' ? 'Void'
    : kind === 'restock' ? 'Restock'
    : MOVEMENT_LABELS[kind] ?? kind
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold flex-none ${cls}`}>
      {label}
    </span>
  )
}

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 shadow-xl text-xs">
      <p className="text-slate-400 mb-0.5">{label}</p>
      <p className="font-semibold text-blue-400">{peso(payload[0].value)}</p>
    </div>
  )
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function DashboardPage() {
  const navigate = useNavigate()
  const { pathname } = useLocation()

  const [sales, setSales]         = useState([])
  const [expenses, setExpenses]   = useState([])
  const [products, setProducts]   = useState([])
  const [movements, setMovements] = useState([])
  const [loading, setLoading]     = useState(true)

  useEffect(() => {
    setLoading(true)
    Promise.all([
      getSales(),
      getExpenses(),
      getProducts(),
      getStockMovements(),
    ]).then(([s, e, p, m]) => {
      setSales(s)
      setExpenses(e)
      setProducts(p)
      setMovements(m)
      setLoading(false)
    })
  }, [pathname])

  // ── Derived data ─────────────────────────────────────────────────────────────

  const { kpi, trendData, lowStock, activity } = useMemo(() => {
    // Filter to today only using local timezone comparison.
    // isActiveSale mirrors SalesHistoryPage's isActive() — excludes VOID, reversal, and voided originals.
    const isActiveSale = (s) =>
      (s.status ?? 'active') !== 'voided' &&
      s.type !== 'VOID' &&
      s.type !== 'reversal'

    const todaySales    = sales.filter(s => isToday(s.createdAt) && isActiveSale(s))
    const todayExpenses = expenses.filter(e => isToday(e.createdAt) && (e.type ?? 'expense') === 'expense')

    // Exclude voided expenses
    const reversalIds = new Set(
      expenses.filter(e => e.type === 'reversal' && e.referenceId).map(e => e.referenceId)
    )
    const activeExpenses = todayExpenses.filter(e => !reversalIds.has(e.id))

    const revenue    = todaySales.reduce((s, x) => s + safeNum(x.total), 0)
    const expenseSum = activeExpenses.reduce((s, x) => s + safeNum(x.amount), 0)
    const profit     = revenue - expenseSum

    // Profit trend: bucket today's sales profit into 30-min local-time intervals
    const buckets = {}
    for (const s of todaySales) {
      if (!s.createdAt) continue
      const d    = new Date(s.createdAt)
      const hour = d.getHours()                          // local hours
      const half = d.getMinutes() < 30 ? '00' : '30'
      const key  = `${String(hour).padStart(2, '0')}:${half}`
      // Use revenue (total) for the chart — profit may be 0 if costPrice not set
      buckets[key] = (buckets[key] ?? 0) + safeNum(s.total)
    }
    const trendData = Object.entries(buckets)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([time, value]) => ({ time, value }))

    // Low stock: use each product's own lowStockThreshold (matches getLowStockProducts()), sorted lowest first
    const lowStock = products
      .filter(p => p.stock <= (p.lowStockThreshold ?? 5))
      .sort((a, b) => a.stock - b.stock)

    // Recent activity: merge today's sales + expenses + movements, newest 10
    // Include VOID/reversal records as distinct activity events so they surface
    // when they happen (they have fresh createdAt from the void operation).
    const activityItems = []

    for (const s of sales.filter(x => isToday(x.createdAt))) {
      if (s.type === 'VOID' || s.type === 'reversal') {
        activityItems.push({
          id:   s.id,
          time: s.createdAt,
          kind: 'void',
          desc: s.productName ?? '—',
          meta: `−${peso(Math.abs(safeNum(s.total)))}`,
        })
      } else if ((s.status ?? 'active') !== 'voided') {
        activityItems.push({
          id:   s.id,
          time: s.createdAt,
          kind: 'sale',
          desc: s.productName ?? '—',
          meta: peso(s.total),
        })
      }
    }

    for (const e of expenses.filter(x => isToday(x.createdAt) && (x.type === 'expense' || x.type === 'reversal'))) {
      activityItems.push({
        id:   e.id,
        time: e.createdAt,
        kind: 'expense',
        desc: e.description ?? e.productName ?? '—',
        meta: peso(Math.abs(safeNum(e.amount))),
      })
    }

    for (const m of movements.filter(x => isToday(x.createdAt) && x.eventType !== 'SALE')) {
      activityItems.push({
        id:   m.id,
        time: m.createdAt,
        kind: m.eventType,
        desc: m.productName ?? '—',
        meta: `${m.quantity > 0 ? '+' : ''}${m.quantity} units`,
      })
    }

    const activity = activityItems
      .sort((a, b) => new Date(b.time) - new Date(a.time))
      .slice(0, 10)

    return {
      kpi: { revenue, expenseSum, profit, txns: todaySales.length },
      trendData,
      lowStock,
      activity,
    }
  }, [sales, expenses, products, movements])

  // ── Render ───────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[60vh] bg-slate-950">
        <div className="flex flex-col items-center gap-3">
          <div className="h-6 w-6 rounded-full border-2 border-slate-700 border-t-blue-400 animate-spin" />
          <p className="text-xs text-slate-500 tracking-widest uppercase">Loading</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-950">
      <div className="mx-auto max-w-screen-sm px-4 py-4 pb-28 space-y-4">

        {/* ── Header ── */}
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-xl font-semibold text-white">Dashboard</h1>
            <p className="text-sm text-slate-400 mt-0.5">
              {new Date().toLocaleDateString('en-PH', {
                weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
                timeZone: 'Asia/Manila',
              })}
            </p>
          </div>
          {/* Live indicator */}
          <div className="flex items-center gap-1.5 mt-1">
            <span className="h-1.5 w-1.5 rounded-full bg-green-400 animate-pulse" />
            <span className="text-xs text-slate-400">Live</span>
          </div>
        </div>

        {/* ── KPI Cards ── */}
        <div>
          <SectionTitle>Today's Overview</SectionTitle>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            <KpiCard
              label="Total Sales"
              value={peso(kpi.revenue)}
              sub={`${kpi.txns} product${kpi.txns !== 1 ? 's' : ''} sold`}
              valueClass="text-green-400"
              icon="↑"
            />
            <KpiCard
              label="Expenses"
              value={peso(kpi.expenseSum)}
              valueClass="text-red-400"
              icon="↓"
            />
            <KpiCard
              label="Net Profit"
              value={peso(kpi.profit)}
              sub={kpi.profit >= 0 ? 'Profitable' : 'Net loss'}
              valueClass={kpi.profit >= 0 ? 'text-blue-400' : 'text-red-400'}
              icon={kpi.profit >= 0 ? '▲' : '▼'}
            />
          </div>
        </div>

        {/* ════════ MAIN GRID (desktop: 3 cols) ════════ */}
        <div className="lg:grid lg:grid-cols-3 lg:gap-4 space-y-4 lg:space-y-0">

          {/* ── LEFT + CENTER: 2-col span ── */}
          <div className="lg:col-span-2 space-y-4">

            {/* Revenue Trend Chart */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-lg p-4">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="text-sm font-medium text-slate-200">Revenue Trend</p>
                  <p className="text-sm text-slate-400 mt-0.5">Today</p>
                </div>
                {trendData.length > 0 && (
                  <span className="text-xs text-slate-400 tabular-nums">
                    {trendData.length} interval{trendData.length !== 1 ? 's' : ''}
                  </span>
                )}
              </div>
              {trendData.length === 0 ? (
                <div className="py-10 flex flex-col items-center gap-2">
                  <span className="text-2xl">📊</span>
                  <p className="text-sm text-slate-400">No sales recorded today yet.</p>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={180}>
                  <LineChart data={trendData} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                    <XAxis
                      dataKey="time"
                      tick={{ fontSize: 10, fill: '#94a3b8' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 10, fill: '#94a3b8' }}
                      axisLine={false}
                      tickLine={false}
                      width={48}
                      tickFormatter={v => `₱${v >= 1000 ? (v / 1000).toFixed(0) + 'k' : v}`}
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <Line
                      type="monotone"
                      dataKey="value"
                      stroke="#6366f1"
                      strokeWidth={2}
                      dot={false}
                      activeDot={{ r: 4, fill: '#6366f1', strokeWidth: 0 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </div>

            {/* Recent Activity */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-lg overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-800">
                <p className="text-sm font-medium text-slate-200">Recent Activity</p>
              </div>
              {activity.length === 0 ? (
                <div className="py-10 flex flex-col items-center gap-2">
                  <span className="text-2xl">🔍</span>
                  <p className="text-sm text-slate-400">No activity today.</p>
                </div>
              ) : (
                <ul>
                  {activity.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between px-4 py-3 border-b border-slate-800/60 last:border-0 gap-3 hover:bg-slate-800 transition"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="text-[11px] text-slate-500 flex-none w-12 tabular-nums font-mono">
                          {fmtTime(item.time)}
                        </span>
                        <ActivityBadge kind={item.kind} />
                        <span className="text-sm text-slate-200 truncate">{item.desc}</span>
                      </div>
                      <span className={`text-sm font-semibold tabular-nums flex-none ${
                        item.kind === 'sale' ? 'text-green-400'
                        : item.kind === 'void' ? 'text-orange-400'
                        : item.kind === 'expense' ? 'text-red-400'
                        : 'text-slate-400'
                      }`}>
                        {item.meta}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* ── RIGHT: 1-col ── */}
          <div className="space-y-4">

            {/* Quick Actions */}
            <div>
              <SectionTitle>Quick Actions</SectionTitle>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { label: 'New Sale',     icon: '🛒', path: '/sales' },
                  { label: 'Add Expense',  icon: '💸', path: '/expenses' },
                  { label: 'Adjust Stock', icon: '📦', path: '/inventory' },
                ].map(({ label, icon, path }) => (
                  <button
                    key={path}
                    onClick={() => navigate(path)}
                    className="bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-xl p-3 text-center active:scale-95 transition group min-h-[44px]"
                  >
                    <span className="block text-xl leading-none mb-1.5 group-hover:scale-110 transition-transform">{icon}</span>
                    <span className="text-xs font-semibold text-slate-400 group-hover:text-slate-300 leading-tight">{label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Low Stock Alert */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-lg overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
                <p className="text-sm font-medium text-slate-200">Low Stock</p>
                {lowStock.length > 0 && (
                  <span className="text-xs font-semibold text-red-400 bg-red-500/10 rounded-full px-2 py-0.5">
                    {lowStock.length} alert{lowStock.length !== 1 ? 's' : ''}
                  </span>
                )}
              </div>
              {lowStock.length === 0 ? (
                <div className="py-8 flex flex-col items-center gap-2">
                  <span className="text-xl">✅</span>
                  <p className="text-sm text-slate-400">All stock sufficient.</p>
                </div>
              ) : (
                <ul>
                  {lowStock.map(p => {
                    const critical = p.stock <= 3
                    return (
                      <li
                        key={p.id}
                        className={`flex items-center justify-between px-4 py-3 border-b border-slate-800/60 last:border-0 ${critical ? 'bg-red-500/5' : ''}`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {critical && (
                            <span className="h-1.5 w-1.5 rounded-full bg-red-400 flex-none animate-pulse" />
                          )}
                          <span className="text-sm text-slate-200 truncate">{p.name}</span>
                        </div>
                        <span className={`text-sm tabular-nums font-semibold flex-none ml-2 ${
                          critical ? 'text-red-400' : 'text-yellow-400'
                        }`}>
                          {p.stock} left
                        </span>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>

          </div>
        </div>
      </div>
    </div>
  )
}
