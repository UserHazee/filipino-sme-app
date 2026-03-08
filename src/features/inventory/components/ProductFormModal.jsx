import { useState, useEffect } from 'react'
import { UNITS, UNIT_TYPES, CATEGORIES } from '../types/product'

const EMPTY_FORM = {
  name: '',
  sku: '',
  category: 'General',
  costPrice: '',
  sellingPrice: '',
  unitType: 'piece',
  stock: '',
  unit: 'pcs',
  lowStockThreshold: 5,
}

function toFormValues(product) {
  return {
    name: product.name ?? '',
    sku: product.sku ?? '',
    category: product.category || 'General',
    costPrice: product.costPrice ?? '',
    sellingPrice: product.sellingPrice ?? '',
    unitType: product.unitType || 'piece',
    stock: product.stock ?? '',
    unit: product.unit ?? 'pcs',
    lowStockThreshold: product.lowStockThreshold ?? 5,
  }
}

export default function ProductFormModal({ isOpen, onClose, onSubmit, initialData }) {
  const [form, setForm] = useState(EMPTY_FORM)
  const isEditMode = Boolean(initialData)

  useEffect(() => {
    if (isOpen) {
      setForm(initialData ? toFormValues(initialData) : EMPTY_FORM)
    }
  }, [isOpen, initialData])

  if (!isOpen) return null

  function handleChange(e) {
    const { name, value } = e.target
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  function handleSubmit(e) {
    e.preventDefault()
    const costPrice = Number(form.costPrice)
    const sellingPrice = Number(form.sellingPrice)
    if (!costPrice || costPrice <= 0) { alert('Cost price must be greater than 0'); return }
    if (!sellingPrice || sellingPrice <= 0) { alert('Selling price must be greater than 0'); return }
    onSubmit({
      ...form,
      costPrice,
      sellingPrice,
      stock: Number(form.stock),
      lowStockThreshold: Number(form.lowStockThreshold),
    })
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-t-2xl sm:rounded-2xl shadow-lg max-h-[90vh] overflow-y-auto p-5 pb-10 modal-enter"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-white">
            {isEditMode ? 'Update Product' : 'Create Product'}
          </h2>
          <button
            onClick={onClose}
            className="h-10 w-10 rounded-full flex items-center justify-center text-slate-400 hover:bg-slate-800 transition-colors text-xl leading-none"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-xs text-slate-400 mb-1">
              Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              name="name"
              value={form.name}
              onChange={handleChange}
              required
              placeholder="e.g. Pork Belly"
              className="w-full px-3 py-2 text-sm bg-slate-800 border border-slate-700 rounded-xl text-white placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-400 mb-1">SKU</label>
            <input
              type="text"
              name="sku"
              value={form.sku}
              onChange={handleChange}
              placeholder="e.g. PRK-001"
              className="w-full px-3 py-2 text-sm bg-slate-800 border border-slate-700 rounded-xl text-white placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Category</label>
              <select
                name="category"
                value={form.category}
                onChange={handleChange}
                className="w-full px-3 py-2 text-sm bg-slate-800 border border-slate-700 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Unit Type</label>
              <select
                name="unitType"
                value={form.unitType}
                onChange={handleChange}
                className="w-full px-3 py-2 text-sm bg-slate-800 border border-slate-700 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {UNIT_TYPES.map(u => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">
                Cost Price (₱) <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                name="costPrice"
                value={form.costPrice}
                onChange={handleChange}
                required
                min="0.01"
                step="0.01"
                placeholder="0.00"
                className="w-full px-3 py-2 text-sm bg-slate-800 border border-slate-700 rounded-xl text-white placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">
                Selling Price (₱) <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                name="sellingPrice"
                value={form.sellingPrice}
                onChange={handleChange}
                required
                min="0.01"
                step="0.01"
                placeholder="0.00"
                className="w-full px-3 py-2 text-sm bg-slate-800 border border-slate-700 rounded-xl text-white placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          {/* Margin display — UI only, not stored */}
          {(Number(form.costPrice) > 0 || Number(form.sellingPrice) > 0) && (() => {
            const cost = Number(form.costPrice) || 0
            const sell = Number(form.sellingPrice) || 0
            const margin = sell - cost
            const markup = cost > 0 ? ((sell - cost) / cost) * 100 : null
            const color = margin >= 0 ? '#16a34a' : '#dc2626'
            return (
              <div className="text-sm px-3 py-2 bg-slate-800 rounded-xl border border-slate-700 flex gap-6 text-slate-300">
                <span>Margin: <strong style={{ color }}>₱{margin.toFixed(2)}</strong></span>
                {markup !== null && (
                  <span>Markup: <strong style={{ color }}>{markup.toFixed(1)}%</strong></span>
                )}
              </div>
            )
          })()}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">
                Stock <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                name="stock"
                value={form.stock}
                onChange={handleChange}
                required
                min="0"
                placeholder="0"
                className="w-full px-3 py-2 text-sm bg-slate-800 border border-slate-700 rounded-xl text-white placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Low Stock Alert</label>
              <input
                type="number"
                name="lowStockThreshold"
                value={form.lowStockThreshold}
                onChange={handleChange}
                min="0"
                placeholder="5"
                className="w-full px-3 py-2 text-sm bg-slate-800 border border-slate-700 rounded-xl text-white placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 text-sm font-semibold rounded-xl bg-slate-800 text-slate-300 hover:bg-slate-700 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-4 py-2 bg-indigo-500 text-white text-sm font-semibold rounded-xl hover:bg-indigo-600 transition active:scale-95"
            >
              {isEditMode ? 'Update Product' : 'Create Product'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
