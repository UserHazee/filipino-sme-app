import { useState, useEffect } from 'react'
import { getSales, reverseSale, voidSaleQuantity } from '../services/salesService'

const safeNumber = (value) => Number(value) || 0

function formatCurrency(value) {
  return `₱${safeNumber(value).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function formatDate(isoString) {
  if (!isoString) return '—'
  return new Date(isoString).toLocaleString('en-PH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function SalesHistoryPage() {
  const [sales, setSales] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getSales().then(data => {
      setSales(data)
      setLoading(false)
    })
  }, [])

  async function handleVoid(sale) {
    const input = prompt(`Enter quantity to void (max ${sale.quantity}):`)
    if (input === null) return
    const qty = Number(input)
    if (!qty || qty <= 0) { alert('Invalid quantity.'); return }
    try {
      await voidSaleQuantity(sale.id, qty)
      const data = await getSales()
      setSales(data)
    } catch (err) {
      alert(err.message)
    }
  }

  const totals = sales.reduce(
    (acc, s) => ({
      quantity: acc.quantity + safeNumber(s.quantity),
      revenue: acc.revenue + safeNumber(s.total),
      profit: acc.profit + safeNumber(s.profit),
    }),
    { quantity: 0, revenue: 0, profit: 0 }
  )

  return (
    <div style={{ maxWidth: 900, margin: '0 auto', padding: '24px 16px', fontFamily: 'sans-serif' }}>
      <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 24 }}>Sales History</h1>

      {/* Summary Cards */}
      <div style={{ display: 'flex', gap: 16, marginBottom: 28 }}>
        {[
          { label: 'Total Transactions', value: sales.length },
          { label: 'Total Units Sold', value: totals.quantity },
          { label: 'Total Revenue', value: formatCurrency(totals.revenue) },
          { label: 'Total Profit', value: formatCurrency(totals.profit), color: totals.profit >= 0 ? '#16a34a' : '#dc2626' },
        ].map(card => (
          <div key={card.label} style={{ flex: 1, background: '#fff', border: '1px solid #e5e7eb', borderRadius: 8, padding: '16px 20px' }}>
            <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 6 }}>{card.label}</div>
            <div style={{ fontSize: 20, fontWeight: 700, color: card.color ?? '#111827' }}>{card.value}</div>
          </div>
        ))}
      </div>

      {/* Table */}
      {loading ? (
        <p style={{ fontSize: 14, color: '#6b7280' }}>Loading...</p>
      ) : sales.length === 0 ? (
        <p style={{ fontSize: 14, color: '#6b7280' }}>No sales recorded yet.</p>
      ) : (
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
          <thead>
            <tr style={{ background: '#f3f4f6', textAlign: 'left' }}>
              <th style={{ padding: '8px 12px', border: '1px solid #e5e7eb' }}>Date</th>
              <th style={{ padding: '8px 12px', border: '1px solid #e5e7eb' }}>Product</th>
              <th style={{ padding: '8px 12px', border: '1px solid #e5e7eb', textAlign: 'right' }}>Qty</th>
              <th style={{ padding: '8px 12px', border: '1px solid #e5e7eb', textAlign: 'right' }}>Unit Price</th>
              <th style={{ padding: '8px 12px', border: '1px solid #e5e7eb', textAlign: 'right' }}>Total</th>
              <th style={{ padding: '8px 12px', border: '1px solid #e5e7eb', textAlign: 'right' }}>Profit</th>
              <th style={{ padding: '8px 12px', border: '1px solid #e5e7eb' }}></th>
            </tr>
          </thead>
          <tbody>
            {sales.map((s, index) => (
              <tr key={s.id} style={{ background: s.type === 'VOID' ? '#fff7ed' : s.type === 'reversal' ? '#fef2f2' : index % 2 === 0 ? '#fff' : '#f9fafb' }}>
                <td style={{ padding: '8px 12px', border: '1px solid #e5e7eb', whiteSpace: 'nowrap' }}>{formatDate(s.createdAt)}</td>
                <td style={{ padding: '8px 12px', border: '1px solid #e5e7eb' }}>{s.productName ?? '—'}</td>
                <td style={{ padding: '8px 12px', border: '1px solid #e5e7eb', textAlign: 'right' }}>{safeNumber(s.quantity)}</td>
                <td style={{ padding: '8px 12px', border: '1px solid #e5e7eb', textAlign: 'right' }}>{formatCurrency(s.unitPrice)}</td>
                <td style={{ padding: '8px 12px', border: '1px solid #e5e7eb', textAlign: 'right' }}>{formatCurrency(s.total)}</td>
                <td style={{ padding: '8px 12px', border: '1px solid #e5e7eb', textAlign: 'right', color: safeNumber(s.profit) >= 0 ? '#16a34a' : '#dc2626', fontWeight: 600 }}>
                  {formatCurrency(s.profit)}
                </td>
                <td style={{ padding: '8px 12px', border: '1px solid #e5e7eb', textAlign: 'center' }}>
                  {s.type === 'VOID'
                    ? <span style={{ fontSize: 11, color: '#92400e', fontWeight: 700 }}>VOID</span>
                    : s.type === 'reversal' || s.status === 'voided'
                    ? <span style={{ fontSize: 11, color: '#b91c1c', fontWeight: 700 }}>VOIDED</span>
                    : s.quantity > 0
                    ? <button onClick={() => handleVoid(s)} style={{ fontSize: 12, padding: '2px 10px', borderRadius: 4, border: '1px solid #fca5a5', background: '#fff', color: '#b91c1c', cursor: 'pointer', fontWeight: 600 }}>Void</button>
                    : null
                  }
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr style={{ background: '#f3f4f6', fontWeight: 700 }}>
              <td colSpan={2} style={{ padding: '8px 12px', border: '1px solid #e5e7eb' }}>Totals</td>
              <td style={{ padding: '8px 12px', border: '1px solid #e5e7eb', textAlign: 'right' }}>{totals.quantity}</td>
              <td style={{ padding: '8px 12px', border: '1px solid #e5e7eb' }} />
              <td style={{ padding: '8px 12px', border: '1px solid #e5e7eb', textAlign: 'right' }}>{formatCurrency(totals.revenue)}</td>
              <td style={{ padding: '8px 12px', border: '1px solid #e5e7eb', textAlign: 'right', color: totals.profit >= 0 ? '#16a34a' : '#dc2626' }}>{formatCurrency(totals.profit)}</td>
              <td style={{ padding: '8px 12px', border: '1px solid #e5e7eb' }} />
            </tr>
          </tfoot>
        </table>
      )}
    </div>
  )
}
