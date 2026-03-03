import { useState, useEffect } from 'react'
import { STOCK_ADJUST_REASONS } from '../types/product'

const EMPTY_FORM = {
  delta: '',
  reason: '',
}

export default function StockAdjustmentModal({ isOpen, onClose, onSubmit, product, isSubmitting }) {
  const [form, setForm] = useState(EMPTY_FORM)

  useEffect(() => {
    if (isOpen) setForm(EMPTY_FORM)
  }, [isOpen])

  if (!isOpen || !product) return null

  const deltaNum = form.delta === '' ? NaN : Number(form.delta)
  const newStock = isNaN(deltaNum) ? product.stock : product.stock + deltaNum
  const isNegativeResult = newStock < 0
  const isSubmitDisabled = form.delta === '' || form.reason === '' || isNegativeResult || isSubmitting

  function handleChange(e) {
    const { name, value } = e.target
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  function handleSubmit(e) {
    e.preventDefault()
    onSubmit({ delta: deltaNum, reason: form.reason })
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm bg-white rounded-2xl shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="text-lg font-semibold text-gray-900">Adjust Stock</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors text-xl leading-none"
          >
            ✕
          </button>
        </div>

        <div className="px-6 pt-4 pb-1">
          <p className="text-sm font-medium text-gray-900 truncate">{product.name}</p>
          <p className="text-sm text-gray-500 mt-0.5">
            Current stock: <span className="font-medium text-gray-700">{product.stock} {product.unit}</span>
          </p>
        </div>

        <form onSubmit={handleSubmit} className="px-6 py-4 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Adjustment <span className="text-red-500">*</span>
              <span className="font-normal text-gray-400 ml-1">(use negative to deduct)</span>
            </label>
            <input
              type="number"
              name="delta"
              value={form.delta}
              onChange={handleChange}
              required
              placeholder="e.g. 10 or -3"
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Reason <span className="text-red-500">*</span>
            </label>
            <select
              name="reason"
              value={form.reason}
              onChange={handleChange}
              required
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
            >
              <option value="">Select a reason</option>
              {STOCK_ADJUST_REASONS.map((r) => (
                <option key={r} value={r}>{r.charAt(0).toUpperCase() + r.slice(1)}</option>
              ))}
            </select>
          </div>

          <div className="rounded-lg bg-gray-50 px-4 py-3">
            <p className="text-sm text-gray-500">
              New stock:{' '}
              <span className={`font-semibold ${isNegativeResult ? 'text-red-600' : 'text-gray-900'}`}>
                {isNaN(deltaNum) ? '—' : `${newStock} ${product.unit}`}
              </span>
            </p>
            {isNegativeResult && (
              <p className="text-xs text-red-600 mt-1">Stock cannot go below zero.</p>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-gray-600 hover:text-gray-800 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitDisabled}
              className="px-5 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? 'Saving...' : 'Confirm'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
