import { useState, useEffect, useMemo } from 'react'
import { getSales } from '../../sales/services/salesService'
import { getExpenses } from '../../expenses/services/expenseService'

const safeNumber = (value) => Number(value) || 0

const peso = (n) =>
  `₱${safeNumber(n).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

const thStyle = { padding: '8px 12px', border: '1px solid #e5e7eb', background: '#f3f4f6', textAlign: 'left' }
const tdStyle = { padding: '8px 12px', border: '1px solid #e5e7eb' }

export default function DailyReportPage() {
  const todayStr = new Date().toISOString().slice(0, 10)
  const [sales, setSales] = useState([])
  const [expenses, setExpenses] = useState([])
  const [startDate, setStartDate] = useState(todayStr)
  const [endDate, setEndDate] = useState(todayStr)

  useEffect(() => {
    Promise.all([getSales(), getExpenses()]).then(([s, e]) => {
      setSales(s)
      setExpenses(e)
    })
  }, [])

  const { todaySales, todayVoids, todayExpenses, kpi, voidKpi } = useMemo(() => {
    const start = new Date(startDate)
    const end = new Date(endDate)
    end.setHours(23, 59, 59, 999)
    const inRange = sales.filter(s => { if (!s.createdAt) return false; const d = new Date(s.createdAt); return d >= start && d <= end })
    const todaySales = inRange.filter(s => (s.type ?? 'SALE') !== 'VOID')
    const todayVoids = inRange.filter(s => (s.type ?? 'SALE') === 'VOID')
    const todayExpenses = expenses.filter(e => { if (!e.createdAt) return false; const d = new Date(e.createdAt); return d >= start && d <= end })
    const revenue = todaySales.reduce((sum, s) => sum + safeNumber(s.total), 0)
    const expenseTotal = todayExpenses.reduce((sum, e) => sum + safeNumber(e.amount), 0)
    return {
      todaySales,
      todayVoids,
      todayExpenses,
      kpi: {
        revenue,
        expenses: expenseTotal,
        profit: revenue - expenseTotal,
        transactions: todaySales.length,
      },
      voidKpi: {
        quantity: todayVoids.reduce((sum, s) => sum + Math.abs(safeNumber(s.quantity)), 0),
        revenue: todayVoids.reduce((sum, s) => sum + Math.abs(safeNumber(s.total)), 0),
        profit: todayVoids.reduce((sum, s) => sum + Math.abs(safeNumber(s.profit)), 0),
      },
    }
  }, [sales, expenses, startDate, endDate])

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
    for (const e of todayExpenses) {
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

  return (
    <>
      <style>{`
        @media print {
          .no-print { display: none !important; }
          body { background: #fff; }
          nav { display: none !important; }
        }
      `}</style>

      <div style={{ maxWidth: 800, margin: '0 auto', padding: '24px 16px', fontFamily: 'sans-serif' }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
          <div>
            <h1 style={{ fontSize: 22, fontWeight: 700, margin: 0 }}>Financial Report</h1>
            <div style={{ fontSize: 13, color: '#6b7280', marginTop: 4 }}>
              {startDate === endDate
                ? new Date(startDate).toLocaleDateString('en-PH', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
                : `${startDate} → ${endDate}`}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              className="no-print"
              onClick={exportCsv}
              style={{ padding: '8px 20px', borderRadius: 6, border: '1px solid #d1d5db', cursor: 'pointer', background: '#fff', color: '#374151', fontWeight: 600 }}
            >
              Export CSV
            </button>
            <button
              className="no-print"
              onClick={() => window.print()}
              style={{ padding: '8px 20px', borderRadius: 6, border: 'none', cursor: 'pointer', background: '#2563eb', color: '#fff', fontWeight: 600 }}
            >
              Print Report
            </button>
          </div>
        </div>

        {/* Date Range Pickers */}
        <div className="no-print" style={{ display: 'flex', gap: 16, alignItems: 'center', marginBottom: 24 }}>
          <div>
            <label style={{ display: 'block', fontSize: 12, color: '#6b7280', marginBottom: 4 }}>Start</label>
            <input
              type="date"
              value={startDate}
              onChange={e => setStartDate(e.target.value)}
              style={{ padding: '6px 10px', borderRadius: 6, border: '1px solid #d1d5db', fontSize: 14 }}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: 12, color: '#6b7280', marginBottom: 4 }}>End</label>
            <input
              type="date"
              value={endDate}
              onChange={e => setEndDate(e.target.value)}
              style={{ padding: '6px 10px', borderRadius: 6, border: '1px solid #d1d5db', fontSize: 14 }}
            />
          </div>
        </div>

        {/* KPI Cards */}
        <div style={{ display: 'flex', gap: 16, marginBottom: 32 }}>
          {[
            { label: 'Total Revenue', value: peso(kpi.revenue), color: '#111827' },
            { label: 'Total Expenses', value: peso(kpi.expenses), color: '#111827' },
            { label: 'Net Profit', value: peso(kpi.profit), color: kpi.profit >= 0 ? '#16a34a' : '#dc2626' },
            { label: 'Transactions', value: kpi.transactions, color: '#111827' },
          ].map(card => (
            <div key={card.label} style={{ flex: 1, background: '#fff', border: '1px solid #e5e7eb', borderRadius: 8, padding: '16px 20px' }}>
              <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 6 }}>{card.label}</div>
              <div style={{ fontSize: 24, fontWeight: 700, color: card.color }}>{card.value}</div>
            </div>
          ))}
        </div>

        {/* Today's Sales */}
        <section style={{ marginBottom: 32 }}>
          <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 12 }}>Today's Sales</h2>
          {todaySales.length === 0 ? (
            <p style={{ fontSize: 14, color: '#6b7280' }}>No sales recorded today.</p>
          ) : (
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
                  <tr key={s.id}>
                    <td style={tdStyle}>{s.productName}</td>
                    <td style={tdStyle}>{s.quantity}</td>
                    <td style={tdStyle}>{peso(s.total)}</td>
                    <td style={tdStyle}>{s.createdAt ? new Date(s.createdAt).toLocaleTimeString() : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        {/* Today's Expenses */}
        <section style={{ marginBottom: 32 }}>
          <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 12 }}>Today's Expenses</h2>
          {todayExpenses.length === 0 ? (
            <p style={{ fontSize: 14, color: '#6b7280' }}>No expenses recorded today.</p>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
              <thead>
                <tr>
                  <th style={thStyle}>Description</th>
                  <th style={thStyle}>Amount</th>
                  <th style={thStyle}>Time</th>
                </tr>
              </thead>
              <tbody>
                {todayExpenses.map(e => (
                  <tr key={e.id}>
                    <td style={tdStyle}>{e.description ?? e.productName ?? '—'}</td>
                    <td style={tdStyle}>{peso(e.amount)}</td>
                    <td style={tdStyle}>{e.createdAt ? new Date(e.createdAt).toLocaleTimeString() : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        {/* Voided Transactions */}
        {todayVoids.length > 0 && (
          <section>
            <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 12, color: '#b91c1c' }}>Voided Transactions</h2>
            <div style={{ display: 'flex', gap: 16, marginBottom: 16 }}>
              {[
                { label: 'Void Qty', value: voidKpi.quantity },
                { label: 'Void Revenue', value: peso(voidKpi.revenue) },
                { label: 'Void Profit', value: peso(voidKpi.profit) },
              ].map(card => (
                <div key={card.label} style={{ flex: 1, background: '#fef2f2', border: '1px solid #fca5a5', borderRadius: 8, padding: '12px 16px' }}>
                  <div style={{ fontSize: 12, color: '#b91c1c', marginBottom: 4 }}>{card.label}</div>
                  <div style={{ fontSize: 18, fontWeight: 700, color: '#7f1d1d' }}>{card.value}</div>
                </div>
              ))}
            </div>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
              <thead>
                <tr>
                  <th style={{ ...thStyle, background: '#fef2f2' }}>Product</th>
                  <th style={{ ...thStyle, background: '#fef2f2' }}>Qty</th>
                  <th style={{ ...thStyle, background: '#fef2f2' }}>Revenue</th>
                  <th style={{ ...thStyle, background: '#fef2f2' }}>Profit</th>
                  <th style={{ ...thStyle, background: '#fef2f2' }}>Time</th>
                </tr>
              </thead>
              <tbody>
                {todayVoids.map(s => (
                  <tr key={s.id}>
                    <td style={tdStyle}>{s.productName}</td>
                    <td style={tdStyle}>{Math.abs(safeNumber(s.quantity))}</td>
                    <td style={tdStyle}>{peso(Math.abs(safeNumber(s.total)))}</td>
                    <td style={tdStyle}>{peso(Math.abs(safeNumber(s.profit)))}</td>
                    <td style={tdStyle}>{s.createdAt ? new Date(s.createdAt).toLocaleTimeString() : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}
      </div>
    </>
  )
}
