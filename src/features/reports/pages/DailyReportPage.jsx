import { useState, useEffect, useMemo } from 'react'
import { getSales } from '../../sales/services/salesService'
import { getExpenses } from '../../expenses/services/expenseService'
import {
  ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  Cell,
} from 'recharts'

// ── Helpers (unchanged) ───────────────────────────────────────────────────────

const safeNumber = (value) => Number(value) || 0

const peso = (n) =>
  `₱${safeNumber(n).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

function fmtTime(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit' })
}

function shortId(id) {
  if (!id) return '—'
  return '#' + id.slice(-6).toUpperCase()
}

// Returns today's date as a local YYYY-MM-DD string (not UTC)
function localToday() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// Parses a YYYY-MM-DD string as local midnight (start of day)
function localDayStart(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(y, m - 1, d, 0, 0, 0, 0)
}

// Parses a YYYY-MM-DD string as local end of day (23:59:59.999)
function localDayEnd(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(y, m - 1, d, 23, 59, 59, 999)
}

// Formats a YYYY-MM-DD string for display without UTC shift
function fmtDateLabel(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-PH', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  })
}

// ── Desktop table styles (dark) ──────────────────────────────────────────────

const thStyle = { padding: '8px 12px', border: '1px solid #1f2937', background: '#0b1220', color: '#94a3b8', textAlign: 'left' }
const tdStyle = { padding: '8px 12px', border: '1px solid #1f2937', color: '#cbd5e1' }

// ── Small sub-components ──────────────────────────────────────────────────────

function SectionHeader({ children }) {
  return (
    <h2 className="text-lg font-medium text-slate-200 mb-2">{children}</h2>
  )
}

function EmptyState({ message }) {
  return (
    <p className="py-8 text-center text-sm text-slate-400">{message}</p>
  )
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function DailyReportPage() {
  const [sales, setSales]         = useState([])
  const [expenses, setExpenses]   = useState([])
  const [startDate, setStartDate] = useState(() => localToday())
  const [endDate, setEndDate]     = useState(() => localToday())

  // Reset date range to today whenever the page is visited on a new day
  useEffect(() => {
    const today = localToday()
    setStartDate(today)
    setEndDate(today)
  }, [])

  useEffect(() => {
    Promise.all([getSales(), getExpenses()]).then(([s, e]) => {
      setSales(s)
      setExpenses(e)
    })
  }, [])

  // ── All data logic unchanged ──────────────────────────────────────────────
  const { todaySales, todayVoids, displayExpenses, revenueVsExpenses, top5, kpi, voidKpi } = useMemo(() => {
    const start = localDayStart(startDate)
    const end   = localDayEnd(endDate)
    const inRange = sales.filter(s => { if (!s.createdAt) return false; const d = new Date(s.createdAt); return d >= start && d <= end })
    const todaySales = inRange.filter(s => (s.type ?? 'SALE') === 'SALE' && (s.status ?? 'active') !== 'voided')
    const todayVoids = inRange.filter(s => s.type === 'VOID' || s.type === 'reversal')
    const todayExpenses = expenses.filter(e => { if (!e.createdAt) return false; const d = new Date(e.createdAt); return d >= start && d <= end })
    const reversalMap = new Map()
    for (const e of todayExpenses) {
      if (e.type === 'reversal' && e.referenceId) reversalMap.set(e.referenceId, e)
    }
    const displayExpenses = todayExpenses
      .filter(e => (e.type ?? 'expense') !== 'reversal')
      .map(e => ({ ...e, voided: reversalMap.has(e.id) }))
    const revenue = todaySales.reduce((sum, s) => sum + safeNumber(s.total), 0)
    const expenseTotal = displayExpenses.filter(e => !e.voided).reduce((sum, e) => sum + safeNumber(e.amount), 0)

    const revenueVsExpenses = [
      { label: 'Revenue',  value: revenue,                fill: '#6366f1' },
      { label: 'Expenses', value: expenseTotal,           fill: '#f59e0b' },
      { label: 'Profit',   value: revenue - expenseTotal, fill: revenue - expenseTotal >= 0 ? '#22c55e' : '#ef4444' },
    ]

    const productMap = {}
    for (const s of todaySales) {
      const name = s.productName ?? 'Unknown'
      if (!productMap[name]) productMap[name] = { name, revenue: 0, qty: 0 }
      productMap[name].revenue += safeNumber(s.total)
      productMap[name].qty     += safeNumber(s.quantity)
    }
    const top5 = Object.values(productMap)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5)

    return {
      todaySales,
      todayVoids,
      displayExpenses,
      revenueVsExpenses,
      top5,
      kpi: {
        revenue,
        expenses: expenseTotal,
        profit: revenue - expenseTotal,
        transactions: todaySales.length,
      },
      voidKpi: {
        quantity: todayVoids.reduce((sum, s) => sum + Math.abs(safeNumber(s.quantity)), 0),
        revenue:  todayVoids.reduce((sum, s) => sum + Math.abs(safeNumber(s.total)), 0),
        profit:   todayVoids.reduce((sum, s) => sum + Math.abs(safeNumber(s.profit)), 0),
      },
    }
  }, [sales, expenses, startDate, endDate])

  // ── Export / Print (unchanged) ────────────────────────────────────────────
  function exportCsv() {
    const lines = []
    lines.push('SUMMARY')
    lines.push(`Date Range,${startDate} to ${endDate}`)
    lines.push(`Revenue,${safeNumber(kpi.revenue).toFixed(2)}`)
    lines.push(`Expenses,${safeNumber(kpi.expenses).toFixed(2)}`)
    lines.push(`Profit,${safeNumber(kpi.profit).toFixed(2)}`)
    lines.push(`Transactions,${kpi.transactions}`)
    lines.push('')
    lines.push('SALES')
    lines.push('Date,Product,Quantity,Total')
    for (const s of todaySales) {
      lines.push(`${s.createdAt ? new Date(s.createdAt).toLocaleString() : '—'},${s.productName ?? ''},${safeNumber(s.quantity)},${safeNumber(s.total).toFixed(2)}`)
    }
    lines.push('')
    lines.push('EXPENSES')
    lines.push('Date,Description,Amount')
    for (const e of displayExpenses.filter(e => !e.voided)) {
      lines.push(`${e.createdAt ? new Date(e.createdAt).toLocaleString() : '—'},"${e.description ?? e.productName ?? ''}",${safeNumber(e.amount).toFixed(2)}`)
    }
    const csv = lines.join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `financial-report-${startDate}-to-${endDate}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <>
      <style>{`
        @media print {
          .no-print { display: none !important; }
          body { background: #fff; }
          nav { display: none !important; }
        }
      `}</style>

      <div className="min-h-screen bg-slate-950">
        <div className="mx-auto max-w-screen-sm px-4 py-4 pb-24 space-y-4 font-sans">

        {/* ── Header ── */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4">
          <div>
            <h1 className="text-xl font-semibold text-white">Financial Report</h1>
            <p className="text-sm text-slate-400 mt-0.5">
              {startDate === endDate
                ? fmtDateLabel(startDate)
                : `${startDate} → ${endDate}`}
            </p>
          </div>

          {/* Action buttons */}
          <div className="no-print flex gap-2 flex-wrap">
            <button
              onClick={exportCsv}
              className="flex-1 sm:flex-none min-h-[44px] px-4 py-2 text-sm font-semibold rounded-xl bg-slate-800 text-slate-300 hover:bg-slate-700 active:scale-95 transition"
            >
              Export CSV
            </button>
            <button
              onClick={() => window.print()}
              className="flex-1 sm:flex-none min-h-[44px] px-4 py-2 text-sm font-semibold rounded-xl bg-indigo-500 text-white hover:bg-indigo-600 active:scale-95 transition"
            >
              Print Report
            </button>
          </div>
        </div>

        {/* ── Date Range Pickers ── */}
        <div className="no-print flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex gap-3">
            <div className="flex-1">
              <label className="block text-xs text-slate-400 mb-1">Start date</label>
              <input
                type="date"
                value={startDate}
                onChange={e => setStartDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-700 rounded-xl bg-slate-800 text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div className="flex-1">
              <label className="block text-xs text-slate-400 mb-1">End date</label>
              <input
                type="date"
                value={endDate}
                onChange={e => setEndDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-700 rounded-xl bg-slate-800 text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>
        </div>

        {/* ── KPI Summary Cards ── */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {/* Total Sales */}
          <div className="bg-slate-900 rounded-2xl shadow-lg p-4 border border-slate-800">
            <p className="text-xs text-slate-400 mb-1">Total Sales</p>
            <p className="text-lg font-semibold text-white tabular-nums">{peso(kpi.revenue)}</p>
            <p className="text-sm text-slate-400 mt-1">{kpi.transactions} transaction{kpi.transactions !== 1 ? 's' : ''}</p>
          </div>

          {/* Total Expenses */}
          <div className="bg-slate-900 rounded-2xl shadow-lg p-4 border border-slate-800">
            <p className="text-xs text-slate-400 mb-1">Total Expenses</p>
            <p className="text-lg font-semibold text-white tabular-nums">{peso(kpi.expenses)}</p>
            <p className="text-sm text-slate-400 mt-1">{displayExpenses.filter(e => !e.voided).length} active entr{displayExpenses.filter(e => !e.voided).length !== 1 ? 'ies' : 'y'}</p>
          </div>

          {/* Net Profit */}
          <div className="bg-slate-900 rounded-2xl shadow-lg p-4 border border-slate-800">
            <p className="text-xs text-slate-400 mb-1">Net Profit</p>
            <p className={`text-lg font-semibold tabular-nums ${kpi.profit >= 0 ? 'text-white' : 'text-red-400'}`}>
              {peso(kpi.profit)}
            </p>
            <p className="text-sm text-slate-400 mt-1">
              {kpi.profit >= 0 ? 'Profitable period' : 'Loss for this period'}
            </p>
          </div>
        </div>

        {/* ── Charts ── */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">

          {/* Chart 1 – Revenue vs Expenses vs Profit */}
          <div className="bg-slate-900 rounded-2xl shadow-lg p-4 border border-slate-800">
            <h2 className="mb-3 text-sm font-medium text-slate-200">Revenue vs Expenses</h2>
            {kpi.revenue === 0 && kpi.expenses === 0 ? (
              <EmptyState message="No data for this period." />
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={revenueVsExpenses} margin={{ top: 4, right: 8, left: 0, bottom: 0 }} barSize={40}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#94a3b8' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={v => `₱${v >= 1000 ? (v / 1000).toFixed(0) + 'k' : v}`}
                    width={48}
                  />
                  <Tooltip
                    cursor={{ fill: '#0b1220' }}
                    formatter={(value) => [peso(value), '']}
                    contentStyle={{ borderRadius: 8, border: '1px solid #1f2937', background: '#0b1220', color: '#cbd5e1', fontSize: 13 }}
                  />
                  <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                    {revenueVsExpenses.map((entry, i) => (
                      <Cell key={i} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Chart 2 – Top 5 Products by Qty */}
          <div className="bg-slate-900 rounded-2xl shadow-lg p-4 border border-slate-800">
            <h2 className="mb-3 text-sm font-medium text-slate-200">Top 5 Products — Qty Sold</h2>
            {top5.length === 0 ? (
              <EmptyState message="No sales for this period." />
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart
                  data={top5}
                  layout="vertical"
                  margin={{ top: 4, right: 8, left: 0, bottom: 0 }}
                  barSize={18}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" horizontal={false} />
                  <XAxis
                    type="number"
                    tick={{ fontSize: 11, fill: '#94a3b8' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={v => `₱${v >= 1000 ? (v / 1000).toFixed(0) + 'k' : v}`}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={90}
                    tick={{ fontSize: 11, fill: '#94a3b8' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={v => v.length > 12 ? v.slice(0, 12) + '…' : v}
                  />
                  <Tooltip
                    cursor={{ fill: '#0b1220' }}
                    formatter={(value, name) => [name === 'revenue' ? peso(value) : value, name === 'revenue' ? 'Revenue' : 'Qty']}
                    contentStyle={{ borderRadius: 8, border: '1px solid #1f2937', background: '#0b1220', color: '#cbd5e1', fontSize: 13 }}
                  />
                  <Legend
                    formatter={v => v === 'revenue' ? 'Revenue' : 'Qty sold'}
                    iconType="circle"
                    iconSize={8}
                    wrapperStyle={{ fontSize: 12, color: '#cbd5e1' }}
                  />
                  <Bar dataKey="revenue" fill="#2563eb" radius={[0, 4, 4, 0]} name="revenue" />
                  <Bar dataKey="qty"     fill="#c7d2fe" radius={[0, 4, 4, 0]} name="qty" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* ── Top Products List ── */}
        {top5.length > 0 && (
          <div className="bg-slate-900 rounded-2xl shadow-lg border border-slate-800 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-800">
              <h2 className="text-lg font-medium text-slate-200">Top Products</h2>
            </div>
            <ul className="divide-y divide-slate-800">
              {top5.map((p, i) => (
                <li key={p.name} className="flex items-center justify-between px-4 py-3 hover:bg-slate-800 transition">
                  <div className="flex items-center gap-3">
                    <span className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold flex-none
                      ${i === 0 ? 'bg-yellow-500/20 text-yellow-400' :
                        i === 1 ? 'bg-slate-700 text-slate-300' :
                        i === 2 ? 'bg-orange-500/20 text-orange-400' : 'bg-slate-800 text-slate-500'}`}
                    >
                      {i + 1}
                    </span>
                    <p className="text-sm font-medium text-slate-100 truncate max-w-[180px]">{p.name}</p>
                  </div>
                  <div className="flex items-center gap-4 flex-none">
                    <span className="text-sm text-slate-400">{p.qty} sold</span>
                    <span className="text-lg font-semibold text-white tabular-nums">{peso(p.revenue)}</span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* ════════════════ TODAY'S SALES ════════════════ */}
        <section>
          <SectionHeader>Sales Today</SectionHeader>

          {todaySales.length === 0 ? (
            <EmptyState message="No sales recorded for this period." />
          ) : (
            <>
              {/* Mobile cards */}
              <ul className="lg:hidden space-y-3">
                {todaySales.map(s => (
                  <li key={s.id} className="bg-slate-900 rounded-2xl shadow-lg p-4 flex justify-between items-center border border-slate-800 hover:bg-slate-800 transition">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-slate-100 truncate">{s.productName ?? '—'}</p>
                      <p className="text-sm text-slate-400 mt-0.5">
                        {shortId(s.id)} · {s.quantity} unit{s.quantity !== 1 ? 's' : ''} · {fmtTime(s.createdAt)}
                      </p>
                    </div>
                    <p className="text-lg font-semibold text-white tabular-nums flex-none ml-3">{peso(s.total)}</p>
                  </li>
                ))}
              </ul>

              {/* Desktop table */}
              <div className="hidden lg:block overflow-x-auto">
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
                  <thead>
                    <tr>
                      <th style={thStyle}>Product</th>
                      <th style={thStyle}>Qty</th>
                      <th style={thStyle}>Total</th>
                      <th style={thStyle}>Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {todaySales.map(s => (
                      <tr key={s.id} style={{ background: '#0f172a' }}>
                        <td style={tdStyle}>{s.productName}</td>
                        <td style={tdStyle}>{s.quantity}</td>
                        <td style={tdStyle}>{peso(s.total)}</td>
                        <td style={tdStyle}>{s.createdAt ? new Date(s.createdAt).toLocaleTimeString() : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>

        {/* ════════════════ TODAY'S EXPENSES ════════════════ */}
        <section>
          <SectionHeader>Expenses Today</SectionHeader>

          {displayExpenses.length === 0 ? (
            <EmptyState message="No expenses recorded for this period." />
          ) : (
            <>
              {/* Mobile cards */}
              <ul className="lg:hidden space-y-3">
                {displayExpenses.map(e => (
                  <li
                    key={e.id}
                    className={`bg-slate-900 rounded-2xl shadow-lg p-4 flex justify-between items-center border border-slate-800 hover:bg-slate-800 transition ${e.voided ? 'opacity-60' : ''}`}
                  >
                    <div className="flex-1 min-w-0">
                      <p className={`text-sm font-semibold truncate ${e.voided ? 'line-through text-slate-500' : 'text-slate-100'}`}>
                        {e.description ?? e.productName ?? '—'}
                      </p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-sm text-slate-400">{fmtTime(e.createdAt)}</span>
                        {e.voided
                          ? <span className="inline-flex items-center rounded-full bg-red-500/10 px-1.5 py-0.5 text-[9px] font-bold text-red-400">Voided</span>
                          : <span className="inline-flex items-center rounded-full bg-green-500/10 px-1.5 py-0.5 text-[9px] font-bold text-green-400">Active</span>
                        }
                      </div>
                    </div>
                    <p className={`text-lg font-semibold tabular-nums flex-none ml-3 ${e.voided ? 'line-through text-slate-500' : 'text-white'}`}>
                      {peso(e.amount)}
                    </p>
                  </li>
                ))}
              </ul>

              {/* Desktop table */}
              <div className="hidden lg:block overflow-x-auto">
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
                  <thead>
                    <tr>
                      <th style={thStyle}>Description</th>
                      <th style={thStyle}>Amount</th>
                      <th style={thStyle}>Time</th>
                      <th style={thStyle}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {displayExpenses.map(e => (
                      <tr key={e.id} style={{ opacity: e.voided ? 0.5 : 1, background: '#0f172a' }}>
                        <td style={{ ...tdStyle, textDecoration: e.voided ? 'line-through' : 'none', color: e.voided ? '#64748b' : '#cbd5e1' }}>
                          {e.description ?? e.productName ?? '—'}
                        </td>
                        <td style={{ ...tdStyle, textDecoration: e.voided ? 'line-through' : 'none', color: e.voided ? '#64748b' : '#cbd5e1' }}>
                          {peso(e.amount)}
                        </td>
                        <td style={tdStyle}>{e.createdAt ? new Date(e.createdAt).toLocaleTimeString() : '—'}</td>
                        <td style={tdStyle}>
                          {e.voided
                            ? <span style={{ background: 'rgba(248,113,113,0.12)', color: '#f87171', fontSize: 11, padding: '2px 8px', borderRadius: 12, fontWeight: 700 }}>Voided</span>
                            : <span style={{ background: 'rgba(34,197,94,0.12)', color: '#4ade80', fontSize: 11, padding: '2px 8px', borderRadius: 12, fontWeight: 700 }}>Active</span>
                          }
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>

        {/* ════════════════ VOIDED TRANSACTIONS ════════════════ */}
        {todayVoids.length > 0 && (
          <section>
            <h2 className="text-lg font-medium text-red-400 mb-3">Voided Transactions</h2>

            {/* Void KPI mini-cards */}
            <div className="grid grid-cols-3 gap-3 mb-4">
              {[
                { label: 'Void Qty',     value: voidKpi.quantity },
                { label: 'Void Revenue', value: peso(voidKpi.revenue) },
                { label: 'Void Profit',  value: peso(voidKpi.profit) },
              ].map(card => (
                <div key={card.label} className="bg-red-500/10 border border-red-500/20 rounded-2xl shadow-lg p-3">
                  <p className="text-xs text-red-300 mb-1">{card.label}</p>
                  <p className="text-lg font-semibold text-red-300 tabular-nums">{card.value}</p>
                </div>
              ))}
            </div>

            {/* Mobile cards */}
            <ul className="lg:hidden space-y-2">
              {todayVoids.map(s => (
                <li key={s.id} className="bg-red-500/10 border border-red-500/20 rounded-2xl shadow-lg p-4 flex justify-between items-center">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-200 truncate">{s.productName ?? '—'}</p>
                    <p className="text-sm text-slate-400 mt-0.5">
                      {Math.abs(safeNumber(s.quantity))} unit{Math.abs(safeNumber(s.quantity)) !== 1 ? 's' : ''} · {fmtTime(s.createdAt)}
                    </p>
                  </div>
                  <p className="text-lg font-semibold text-red-300 tabular-nums flex-none ml-3">
                    {peso(Math.abs(safeNumber(s.total)))}
                  </p>
                </li>
              ))}
            </ul>

            {/* Desktop table */}
            <div className="hidden lg:block overflow-x-auto">
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
                <thead>
                  <tr>
                    <th style={{ ...thStyle }}>Product</th>
                    <th style={{ ...thStyle }}>Qty</th>
                    <th style={{ ...thStyle }}>Revenue</th>
                    <th style={{ ...thStyle }}>Profit</th>
                    <th style={{ ...thStyle }}>Time</th>
                  </tr>
                </thead>
                <tbody>
                  {todayVoids.map(s => (
                    <tr key={s.id} style={{ background: '#0f172a' }}>
                      <td style={tdStyle}>{s.productName}</td>
                      <td style={tdStyle}>{Math.abs(safeNumber(s.quantity))}</td>
                      <td style={tdStyle}>{peso(Math.abs(safeNumber(s.total)))}</td>
                      <td style={tdStyle}>{peso(Math.abs(safeNumber(s.profit)))}</td>
                      <td style={tdStyle}>{s.createdAt ? new Date(s.createdAt).toLocaleTimeString() : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        </div>
      </div>
    </>
  )
}
