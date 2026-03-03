import { useState, useEffect, useMemo } from 'react'
import { recordExpense, getExpenses } from '../services/expenseService'

export default function ExpensesPage() {
  const [expenses, setExpenses] = useState([])
  const [description, setDescription] = useState('')
  const [amount, setAmount] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [successMessage, setSuccessMessage] = useState('')

  async function loadData() {
    const e = await getExpenses()
    setExpenses(e)
  }

  useEffect(() => { loadData() }, [])

  async function handleSubmit(e) {
    e.preventDefault()
    setIsSubmitting(true)
    setSuccessMessage('')
    try {
      await recordExpense({ description, amount: Number(amount), branchId: 'main' })
      setDescription('')
      setAmount('')
      setSuccessMessage('Expense recorded successfully.')
      await loadData()
    } catch (err) {
      alert(err.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  const summary = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10)
    return {
      total: expenses.reduce((sum, e) => sum + e.amount, 0),
      todayTotal: expenses.filter(e => e.createdAt.slice(0, 10) === today).reduce((sum, e) => sum + e.amount, 0),
      unitsPurchased: expenses.reduce((sum, e) => sum + (e.quantity ?? 0), 0),
    }
  }, [expenses])

  return (
    <div style={{ maxWidth: 720, margin: '0 auto', padding: '24px 16px', fontFamily: 'sans-serif' }}>
      <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 24 }}>Expenses</h1>

      {/* Summary Card */}
      <div style={{ display: 'flex', gap: 16, marginBottom: 28 }}>
        {[
          { label: 'Total Inventory Expenses', value: `₱${summary.total.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` },
          { label: "Today's Expenses", value: `₱${summary.todayTotal.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` },
          { label: 'Total Units Purchased', value: summary.unitsPurchased },
        ].map(card => (
          <div key={card.label} style={{ flex: 1, background: '#fff', border: '1px solid #e5e7eb', borderRadius: 8, padding: '16px 20px' }}>
            <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 6 }}>{card.label}</div>
            <div style={{ fontSize: 22, fontWeight: 700, color: '#111827' }}>{card.value}</div>
          </div>
        ))}
      </div>

      {/* Record Expense Form */}
      <section style={{ background: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: 8, padding: 20, marginBottom: 32 }}>
        <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 16 }}>Record Expense</h2>
        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: 12 }}>
            <label style={{ display: 'block', fontSize: 13, marginBottom: 4 }}>Description</label>
            <input
              type="text"
              value={description}
              onChange={e => setDescription(e.target.value)}
              required
              placeholder="e.g. Electricity bill"
              style={{ width: '100%', padding: '8px 10px', borderRadius: 6, border: '1px solid #d1d5db', boxSizing: 'border-box' }}
            />
          </div>

          <div style={{ marginBottom: 16 }}>
            <label style={{ display: 'block', fontSize: 13, marginBottom: 4 }}>Amount</label>
            <input
              type="number"
              min={0.01}
              step={0.01}
              value={amount}
              onChange={e => setAmount(e.target.value)}
              required
              placeholder="0.00"
              style={{ width: '100%', padding: '8px 10px', borderRadius: 6, border: '1px solid #d1d5db', boxSizing: 'border-box' }}
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            style={{
              padding: '8px 20px', borderRadius: 6, border: 'none', cursor: 'pointer',
              background: isSubmitting ? '#9ca3af' : '#2563eb', color: '#fff', fontWeight: 600,
            }}
          >
            {isSubmitting ? 'Saving...' : 'Record Expense'}
          </button>

          {successMessage && (
            <span style={{ marginLeft: 16, fontSize: 13, color: '#16a34a' }}>{successMessage}</span>
          )}
        </form>
      </section>

      {/* Expenses List */}
      <section>
        <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 12 }}>Expense History</h2>
        {expenses.length === 0 ? (
          <p style={{ fontSize: 14, color: '#6b7280' }}>No expenses recorded yet.</p>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
            <thead>
              <tr style={{ background: '#f3f4f6', textAlign: 'left' }}>
                <th style={{ padding: '8px 12px', border: '1px solid #e5e7eb' }}>Date</th>
                <th style={{ padding: '8px 12px', border: '1px solid #e5e7eb' }}>Description</th>
                <th style={{ padding: '8px 12px', border: '1px solid #e5e7eb' }}>Amount</th>
              </tr>
            </thead>
            <tbody>
              {expenses.map(exp => (
                <tr key={exp.id}>
                  <td style={{ padding: '8px 12px', border: '1px solid #e5e7eb' }}>{new Date(exp.createdAt).toLocaleString()}</td>
                  <td style={{ padding: '8px 12px', border: '1px solid #e5e7eb' }}>{exp.description ?? exp.productName ?? '—'}</td>
                  <td style={{ padding: '8px 12px', border: '1px solid #e5e7eb' }}>
                    ₱{exp.amount.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  )
}
