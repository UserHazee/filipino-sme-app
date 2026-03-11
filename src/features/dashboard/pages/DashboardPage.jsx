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
import useSyncStatus from '../../../hooks/useSyncStatus'

// ── Helpers ───────────────────────────────────────────────────────────────────

const ONLINE_BADGE = {
  online: { label: 'Online', classes: 'bg-emerald-400/10 text-emerald-400 ring-1 ring-emerald-400/20' },
  offline: { label: 'Offline', classes: 'bg-red-400/10 text-red-400 ring-1 ring-red-400/20' },
}

const safeNum = (v) => Number(v) || 0

const peso = (n) =>
  `₱${safeNum(n).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

function fmtTime(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit' })
}

function localToday() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function isToday(iso) {
  if (!iso) return false
  const d = new Date(iso)
  const local = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  return local === localToday()
}

// ── Sub-components ────────────────────────────────────────────────────────────

function KpiCard({ label, value, sub, valueClass, icon, accent }) {
  const accentMap = {
    green: { bar: 'bg-emerald-400', glow: 'shadow-emerald-900/40', border: 'border-emerald-900/40' },
    red: { bar: 'bg-red-400', glow: 'shadow-red-900/40', border: 'border-red-900/40' },
    blue: { bar: 'bg-sky-400', glow: 'shadow-sky-900/40', border: 'border-sky-900/40' },
    default: { bar: 'bg-zinc-600', glow: '', border: 'border-zinc-800' },
  }
  const a = accentMap[accent] ?? accentMap.default

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border ${a.border} bg-zinc-900 shadow-lg ${a.glow} p-5 flex flex-col gap-3`}
      style={{ backdropFilter: 'blur(12px)' }}
    >
      {/* Top accent bar */}
      <div className={`absolute top-0 left-0 right-0 h-[2px] ${a.bar}`} />

      <div className="flex items-center justify-between">
        <p className="text-[10px] font-semibold tracking-[0.18em] uppercase text-zinc-500">{label}</p>
        {icon && (
          <span className="text-base leading-none opacity-30 text-zinc-300">{icon}</span>
        )}
      </div>

      <p className={`text-2xl font-bold tabular-nums tracking-tight ${valueClass}`}>{value}</p>

      {sub && (
        <p className="text-[11px] text-zinc-500 font-medium">{sub}</p>
      )}
    </div>
  )
}

function SectionLabel({ children }) {
  return (
    <div className="flex items-center gap-3 mb-3">
      <span className="text-[10px] font-semibold tracking-[0.2em] uppercase text-zinc-500">{children}</span>
      <div className="flex-1 h-px bg-zinc-800" />
    </div>
  )
}

function ActivityBadge({ kind }) {
  const map = {
    sale: { cls: 'bg-emerald-400/10 text-emerald-400 ring-1 ring-emerald-400/20', label: 'Sale' },
    expense: { cls: 'bg-red-400/10 text-red-400 ring-1 ring-red-400/20', label: 'Expense' },
    void: { cls: 'bg-amber-400/10 text-amber-400 ring-1 ring-amber-400/20', label: 'Void' },
    restock: { cls: 'bg-sky-400/10 text-sky-400 ring-1 ring-sky-400/20', label: 'Restock' },
    RESTOCK: { cls: 'bg-sky-400/10 text-sky-400 ring-1 ring-sky-400/20', label: 'Restock' },
  }
  const { cls, label } = map[kind] ?? {
    cls: 'bg-zinc-700/40 text-zinc-400 ring-1 ring-zinc-700',
    label: MOVEMENT_LABELS[kind] ?? kind,
  }
  return (
    <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-bold tracking-wide flex-none ${cls}`}>
      {label}
    </span>
  )
}

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div
      className="rounded-xl border border-zinc-700 px-3 py-2 shadow-2xl text-xs"
      style={{ background: 'rgba(18,18,22,0.95)', backdropFilter: 'blur(16px)' }}
    >
      <p className="text-zinc-500 mb-0.5 font-mono">{label}</p>
      <p className="font-bold text-sky-400 font-mono">{peso(payload[0].value)}</p>
    </div>
  )
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function DashboardPage() {
  const navigate = useNavigate()
  const { pathname } = useLocation()

  const [sales, setSales] = useState([])
  const [expenses, setExpenses] = useState([])
  const [products, setProducts] = useState([])
  const [movements, setMovements] = useState([])
  const [loading, setLoading] = useState(true)

  const syncStatus = useSyncStatus()
  const isOnline = syncStatus !== 'offline'
  const onlineBadge = ONLINE_BADGE[isOnline ? 'online' : 'offline']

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
    const isActiveSale = (s) =>
      (s.status ?? 'active') !== 'voided' &&
      s.type !== 'VOID' &&
      s.type !== 'reversal'

    const todaySales = sales.filter(s => isToday(s.createdAt) && isActiveSale(s))
    const todayExpenses = expenses.filter(e => isToday(e.createdAt) && (e.type ?? 'expense') === 'expense')

    const reversalIds = new Set(
      expenses.filter(e => e.type === 'reversal' && e.referenceId).map(e => e.referenceId)
    )
    const activeExpenses = todayExpenses.filter(e => !reversalIds.has(e.id))

    const revenue = todaySales.reduce((s, x) => s + safeNum(x.total), 0)
    const expenseSum = activeExpenses.reduce((s, x) => s + safeNum(x.amount), 0)
    const profit = revenue - expenseSum

    const buckets = {}
    for (const s of todaySales) {
      if (!s.createdAt) continue
      const d = new Date(s.createdAt)
      const hour = d.getHours()
      const half = d.getMinutes() < 30 ? '00' : '30'
      const key = `${String(hour).padStart(2, '0')}:${half}`
      buckets[key] = (buckets[key] ?? 0) + safeNum(s.total)
    }
    const trendData = Object.entries(buckets)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([time, value]) => ({ time, value }))

    const lowStock = products
      .filter(p => p.stock <= (p.lowStockThreshold ?? 5))
      .sort((a, b) => a.stock - b.stock)

    const activityItems = []

    for (const s of sales.filter(x => isToday(x.createdAt))) {
      if (s.type === 'VOID' || s.type === 'reversal') {
        activityItems.push({
          id: s.id,
          time: s.createdAt,
          kind: 'void',
          desc: s.productName ?? '—',
          meta: `−${peso(Math.abs(safeNum(s.total)))}`,
        })
      } else if ((s.status ?? 'active') !== 'voided') {
        activityItems.push({
          id: s.id,
          time: s.createdAt,
          kind: 'sale',
          desc: s.productName ?? '—',
          meta: peso(s.total),
        })
      }
    }

    for (const e of expenses.filter(x => isToday(x.createdAt) && (x.type === 'expense' || x.type === 'reversal'))) {
      activityItems.push({
        id: e.id,
        time: e.createdAt,
        kind: 'expense',
        desc: e.description ?? e.productName ?? '—',
        meta: peso(Math.abs(safeNum(e.amount))),
      })
    }

    for (const m of movements.filter(x => isToday(x.createdAt) && x.eventType !== 'SALE')) {
      activityItems.push({
        id: m.id,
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
      <div className="flex items-center justify-center h-[60vh]" style={{ background: '#0c0c0f' }}>
        <div className="flex flex-col items-center gap-4">
          {/* Animated grid loader */}
          <div className="grid grid-cols-3 gap-1">
            {[...Array(9)].map((_, i) => (
              <div
                key={i}
                className="h-2 w-2 rounded-sm bg-zinc-700"
                style={{
                  animation: `pulse 1.2s ease-in-out ${i * 0.1}s infinite`,
                }}
              />
            ))}
          </div>
          <p className="text-[10px] font-semibold tracking-[0.3em] uppercase text-zinc-600">Loading</p>
        </div>
      </div>
    )
  }

  const quickActions = [
    { label: 'New Sale', icon: '↑', path: '/sales', color: 'hover:border-emerald-800 hover:bg-emerald-950/30 hover:text-emerald-400' },
    { label: 'Add Expense', icon: '↓', path: '/expenses', color: 'hover:border-red-800 hover:bg-red-950/30 hover:text-red-400' },
    { label: 'Adjust Stock', icon: '⊞', path: '/inventory', color: 'hover:border-sky-800 hover:bg-sky-950/30 hover:text-sky-400' },
  ]

  return (
    <div className="min-h-screen" style={{ background: '#0c0c0f' }}>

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

      <div className="relative mx-auto max-w-screen-sm px-4 py-6 pb-28 space-y-6 lg:max-w-screen-lg">

        {/* ── Header ── */}
        <div className="flex items-start justify-between">
          <div>
            {/* Eyebrow */}
            <p className="text-[10px] font-semibold tracking-[0.25em] uppercase text-zinc-600 mb-1">
              Point of Sale
            </p>
            <h1
              className="text-2xl font-black text-white tracking-tight"
              style={{ fontFamily: '"DM Mono", "IBM Plex Mono", monospace' }}
            >
              Dashboard
            </h1>
            <p className="text-xs text-zinc-500 mt-1 font-mono">
              {new Date().toLocaleDateString('en-PH', {
                weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
                timeZone: 'Asia/Manila',
              })}
            </p>
          </div>

          {/* Online/Offline badge */}
          <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[10px] font-bold tracking-widest uppercase ${onlineBadge.classes}`}>
            <span className="relative flex h-1.5 w-1.5 flex-none">
              {isOnline && (
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60" />
              )}
              <span className={`relative inline-flex rounded-full h-1.5 w-1.5 ${isOnline ? 'bg-emerald-400' : 'bg-red-400'}`} />
            </span>
            {onlineBadge.label}
          </span>
        </div>

        {/* ── KPI Cards ── */}
        <div>
          <SectionLabel>Today's Overview</SectionLabel>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <KpiCard
              label="Total Sales"
              value={peso(kpi.revenue)}
              sub={`${kpi.txns} product${kpi.txns !== 1 ? 's' : ''} sold`}
              valueClass="text-emerald-400"
              icon="↑"
              accent="green"
            />
            <KpiCard
              label="Expenses"
              value={peso(kpi.expenseSum)}
              valueClass="text-red-400"
              icon="↓"
              accent="red"
            />
            <KpiCard
              label="Net Profit"
              value={peso(kpi.profit)}
              sub={kpi.profit >= 0 ? 'Profitable today' : 'Net loss'}
              valueClass={kpi.profit >= 0 ? 'text-sky-400' : 'text-red-400'}
              icon={kpi.profit >= 0 ? '▲' : '▼'}
              accent={kpi.profit >= 0 ? 'blue' : 'red'}
            />
          </div>
        </div>

        {/* ════════ MAIN GRID ════════ */}
        <div className="lg:grid lg:grid-cols-3 lg:gap-5 space-y-5 lg:space-y-0">

          {/* ── LEFT + CENTER ── */}
          <div className="lg:col-span-2 space-y-5">

            {/* Revenue Trend Chart */}
            <div
              className="rounded-2xl border border-zinc-800 overflow-hidden"
              style={{ background: 'linear-gradient(145deg, #141418, #111115)' }}
            >
              <div className="px-5 py-4 border-b border-zinc-800/70 flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-white tracking-tight">Revenue Trend</p>
                  <p className="text-[11px] text-zinc-500 mt-0.5 font-mono">30-min intervals · Today</p>
                </div>
                {trendData.length > 0 && (
                  <span className="text-[10px] font-mono text-zinc-600 bg-zinc-800/60 rounded-md px-2 py-1">
                    {trendData.length} intervals
                  </span>
                )}
              </div>

              <div className="px-5 py-5">
                {trendData.length === 0 ? (
                  <div className="py-10 flex flex-col items-center gap-3">
                    <div className="h-10 w-10 rounded-xl border border-zinc-800 bg-zinc-900 flex items-center justify-center">
                      <span className="text-lg">📊</span>
                    </div>
                    <p className="text-xs text-zinc-500">No sales recorded today yet.</p>
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height={180}>
                    <LineChart data={trendData} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="lineGrad" x1="0" y1="0" x2="1" y2="0">
                          <stop offset="0%" stopColor="#38bdf8" stopOpacity={0.6} />
                          <stop offset="100%" stopColor="#818cf8" stopOpacity={1} />
                        </linearGradient>
                      </defs>
                      <XAxis
                        dataKey="time"
                        tick={{ fontSize: 10, fill: '#52525b', fontFamily: 'monospace' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fontSize: 10, fill: '#52525b', fontFamily: 'monospace' }}
                        axisLine={false}
                        tickLine={false}
                        width={50}
                        tickFormatter={v => `₱${v >= 1000 ? (v / 1000).toFixed(0) + 'k' : v}`}
                      />
                      <Tooltip content={<CustomTooltip />} />
                      <Line
                        type="monotone"
                        dataKey="value"
                        stroke="url(#lineGrad)"
                        strokeWidth={2}
                        dot={false}
                        activeDot={{ r: 4, fill: '#38bdf8', strokeWidth: 0 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            {/* Recent Activity */}
            <div
              className="rounded-2xl border border-zinc-800 overflow-hidden"
              style={{ background: 'linear-gradient(145deg, #141418, #111115)' }}
            >
              <div className="px-5 py-4 border-b border-zinc-800/70 flex items-center justify-between">
                <p className="text-sm font-bold text-white tracking-tight">Recent Activity</p>
                {activity.length > 0 && (
                  <span className="text-[10px] font-mono text-zinc-500">{activity.length} events</span>
                )}
              </div>

              {activity.length === 0 ? (
                <div className="py-12 flex flex-col items-center gap-3">
                  <div className="h-10 w-10 rounded-xl border border-zinc-800 bg-zinc-900 flex items-center justify-center">
                    <span className="text-lg">🔍</span>
                  </div>
                  <p className="text-xs text-zinc-500">No activity today.</p>
                </div>
              ) : (
                <ul>
                  {activity.map((item, idx) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-800/50 last:border-0 gap-3 hover:bg-white/[0.02] transition-colors duration-150"
                    >
                      {/* Row number */}
                      <span className="text-[10px] text-zinc-700 font-mono w-4 flex-none select-none">
                        {String(idx + 1).padStart(2, '0')}
                      </span>

                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <span className="text-[10px] text-zinc-600 flex-none w-11 tabular-nums font-mono">
                          {fmtTime(item.time)}
                        </span>
                        <ActivityBadge kind={item.kind} />
                        <span className="text-sm text-zinc-300 truncate font-medium">{item.desc}</span>
                      </div>

                      <span className={`text-sm font-bold tabular-nums flex-none font-mono ${item.kind === 'sale' ? 'text-emerald-400'
                          : item.kind === 'void' ? 'text-amber-400'
                            : item.kind === 'expense' ? 'text-red-400'
                              : 'text-zinc-500'
                        }`}>
                        {item.meta}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* ── RIGHT ── */}
          <div className="space-y-5">

            {/* Quick Actions */}
            <div>
              <SectionLabel>Quick Actions</SectionLabel>
              <div className="flex flex-col gap-2">
                {quickActions.map(({ label, icon, path, color }) => (
                  <button
                    key={path}
                    onClick={() => navigate(path)}
                    className={`group flex items-center gap-3 w-full rounded-xl border border-zinc-800 bg-zinc-900/60 px-4 py-3.5 text-left transition-all duration-200 active:scale-[0.98] ${color} text-zinc-400`}
                  >
                    <span className="h-7 w-7 flex-none rounded-lg border border-zinc-700 bg-zinc-800 flex items-center justify-center text-xs transition-colors group-hover:border-current">
                      {icon}
                    </span>
                    <span className="text-xs font-semibold tracking-wide">{label}</span>
                    <span className="ml-auto text-zinc-700 text-xs group-hover:text-current transition-colors">→</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Low Stock Alert */}
            <div
              className="rounded-2xl border border-zinc-800 overflow-hidden"
              style={{ background: 'linear-gradient(145deg, #141418, #111115)' }}
            >
              <div className="px-5 py-4 border-b border-zinc-800/70 flex items-center justify-between">
                <p className="text-sm font-bold text-white tracking-tight">Low Stock</p>
                {lowStock.length > 0 && (
                  <span className="text-[10px] font-bold tracking-wide text-red-400 bg-red-500/10 border border-red-900/40 rounded-md px-2 py-0.5">
                    {lowStock.length} alert{lowStock.length !== 1 ? 's' : ''}
                  </span>
                )}
              </div>

              {lowStock.length === 0 ? (
                <div className="py-10 flex flex-col items-center gap-3">
                  <div className="h-10 w-10 rounded-xl border border-emerald-900/40 bg-emerald-950/30 flex items-center justify-center">
                    <span className="text-lg">✓</span>
                  </div>
                  <p className="text-xs text-zinc-500">All stock levels sufficient.</p>
                </div>
              ) : (
                <ul>
                  {lowStock.map(p => {
                    const critical = p.stock <= 3
                    return (
                      <li
                        key={p.id}
                        className={`flex items-center justify-between px-5 py-3.5 border-b border-zinc-800/50 last:border-0 ${critical ? 'bg-red-950/20' : ''
                          }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {critical ? (
                            <span className="relative flex h-1.5 w-1.5 flex-none">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-60" />
                              <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-red-400" />
                            </span>
                          ) : (
                            <span className="h-1.5 w-1.5 rounded-full bg-amber-400 flex-none" />
                          )}
                          <span className="text-sm text-zinc-300 truncate font-medium">{p.name}</span>
                        </div>
                        <div className="flex items-center gap-1.5 flex-none ml-2">
                          <span className={`text-xs font-bold tabular-nums font-mono ${critical ? 'text-red-400' : 'text-amber-400'
                            }`}>
                            {p.stock}
                          </span>
                          <span className="text-[10px] text-zinc-600">left</span>
                        </div>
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