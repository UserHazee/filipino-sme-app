import { useState, useEffect } from 'react'
import { getProducts } from '../../inventory/services/productService'
import { recordSale } from '../services/salesService'

export default function SalesPage() {
  const [products, setProducts] = useState([])
  const [productId, setProductId] = useState('')
  const [quantity, setQuantity] = useState(1)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [toast, setToast] = useState(null)

  const selectedProduct = products.find(p => p.id === productId) ?? null
  const unitPrice = selectedProduct?.sellingPrice ?? 0
  const total = unitPrice * (Number(quantity) || 0)

  function showToast(message, type = 'success') {
    setToast({ message, type })
    setTimeout(() => setToast(null), 3000)
  }

  useEffect(() => {
    getProducts().then(p => {
      setProducts(p)
      if (p.length) setProductId(p[0].id)
    })
  }, [])

  async function handleSubmit(e) {
    e.preventDefault()
    setIsSubmitting(true)
    try {
      await recordSale({ productId, quantity: Number(quantity), branchId: 'main' })
      setQuantity(1)
      showToast('Sale recorded successfully.', 'success')
    } catch (err) {
      showToast(err.message, 'error')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div style={{ maxWidth: 720, margin: '0 auto', padding: '24px 16px', fontFamily: 'sans-serif' }}>
      <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 24 }}>Sales</h1>

      <section style={{ background: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: 8, padding: 20 }}>
        <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 16 }}>Record Sale</h2>
        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: 12 }}>
            <label style={{ display: 'block', fontSize: 13, marginBottom: 4 }}>Product</label>
            <select
              value={productId}
              onChange={e => setProductId(e.target.value)}
              required
              style={{ width: '100%', padding: '8px 10px', borderRadius: 6, border: '1px solid #d1d5db' }}
            >
              {products.map(p => (
                <option key={p.id} value={p.id}>{p.name} (stock: {p.stock})</option>
              ))}
            </select>
          </div>

          <div style={{ marginBottom: 12 }}>
            <label style={{ display: 'block', fontSize: 13, marginBottom: 4 }}>Quantity</label>
            <input
              type="number"
              min={1}
              value={quantity}
              onChange={e => setQuantity(e.target.value)}
              required
              style={{ width: '100%', padding: '8px 10px', borderRadius: 6, border: '1px solid #d1d5db' }}
            />
          </div>

          <div style={{ display: 'flex', gap: 24, marginBottom: 16, fontSize: 14, color: '#374151' }}>
            <span>Unit Price: <strong>₱{unitPrice.toFixed(2)}</strong></span>
            <span>Total: <strong>₱{total.toFixed(2)}</strong></span>
          </div>

          <button
            type="submit"
            disabled={isSubmitting || !productId}
            style={{
              padding: '8px 20px', borderRadius: 6, border: 'none', cursor: 'pointer',
              background: isSubmitting ? '#9ca3af' : '#2563eb', color: '#fff', fontWeight: 600,
            }}
          >
            {isSubmitting ? 'Saving...' : 'Record Sale'}
          </button>
        </form>
      </section>

      {toast && (
        <div style={{
          position: 'fixed',
          bottom: 20,
          right: 20,
          padding: '12px 16px',
          borderRadius: 8,
          zIndex: 9999,
          color: '#fff',
          fontWeight: 600,
          fontSize: 14,
          background: toast.type === 'success' ? '#16a34a' : '#dc2626',
          boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
        }}>
          {toast.message}
        </div>
      )}
    </div>
  )
}
