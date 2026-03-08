import { useState, useEffect } from 'react'
import { getInventoryEvents } from '../services/inventoryEventService'

const EVENT_COLORS = {
  sale:       { bg: '#fef2f2', color: '#b91c1c', label: 'Sale' },
  restock:    { bg: '#f0fdf4', color: '#15803d', label: 'Restock' },
  adjustment: { bg: '#eff6ff', color: '#1d4ed8', label: 'Adjustment' },
  void:       { bg: '#fff7ed', color: '#c2410c', label: 'Void' },
}

function EventBadge({ type }) {
  const cfg = EVENT_COLORS[type] ?? { bg: '#f3f4f6', color: '#374151', label: type }
  return (
    <span style={{ background: cfg.bg, color: cfg.color, fontSize: 11, padding: '2px 8px', borderRadius: 12, fontWeight: 700 }}>
      {cfg.label}
    </span>
  )
}

function formatTime(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('en-PH', {
    month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

const th = { padding: '8px 12px', border: '1px solid #e5e7eb', background: '#f3f4f6', fontSize: 12, fontWeight: 600, textAlign: 'left' }
const td = { padding: '8px 12px', border: '1px solid #e5e7eb', fontSize: 13 }

export default function InventoryHistoryPanel({ productId = null }) {
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getInventoryEvents(productId).then(data => {
      setEvents(data)
      setLoading(false)
    })
  }, [productId])

  if (loading) return <p style={{ fontSize: 13, color: '#6b7280' }}>Loading history…</p>
  if (events.length === 0) return <p style={{ fontSize: 13, color: '#6b7280' }}>No inventory events recorded yet.</p>

  return (
    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
      <thead>
        <tr>
          <th style={th}>Time</th>
          <th style={th}>Type</th>
          <th style={{ ...th, textAlign: 'right' }}>Qty</th>
          <th style={th}>Reason</th>
        </tr>
      </thead>
      <tbody>
        {events.map(e => (
          <tr key={e.id} style={{ background: '#fff' }}>
            <td style={td}>{formatTime(e.createdAt)}</td>
            <td style={td}><EventBadge type={e.eventType} /></td>
            <td style={{ ...td, textAlign: 'right', fontWeight: 700, color: e.quantity < 0 ? '#dc2626' : '#16a34a' }}>
              {e.quantity > 0 ? `+${e.quantity}` : e.quantity}
            </td>
            <td style={{ ...td, color: '#6b7280' }}>{e.reason ?? '—'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
