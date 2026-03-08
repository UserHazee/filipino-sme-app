import { useEffect, useState } from 'react'
import useInventoryStore from '../features/inventory/store/inventoryStore'
import ProductList from '../features/inventory/components/ProductList'
import ProductFormModal from '../features/inventory/components/ProductFormModal'
import StockAdjustmentModal from '../features/inventory/components/StockAdjustmentModal'

export default function InventoryPage() {
  const {
    products, loading, error,
    fetchProducts, clearError,
    addProduct, editProduct, removeProduct, changeStock,
  } = useInventoryStore()

  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingProduct, setEditingProduct] = useState(null)

  const [isAdjustModalOpen, setIsAdjustModalOpen] = useState(false)
  const [adjustingProduct, setAdjustingProduct] = useState(null)

  useEffect(() => {
    fetchProducts()
  }, [fetchProducts])

  const handleOpenCreate = () => {
    setEditingProduct(null)
    setIsModalOpen(true)
  }

  const handleEdit = (product) => {
    setEditingProduct(product)
    setIsModalOpen(true)
  }

  const handleCloseModal = () => {
    setIsModalOpen(false)
    setEditingProduct(null)
  }

  const handleSubmitProduct = async (data) => {
    try {
      if (editingProduct) {
        await editProduct(editingProduct.id, data)
      } else {
        await addProduct(data)
      }
      handleCloseModal()
    } catch (err) {
      // Let page error banner show
    }
  }

  const handleAdjust = (product) => {
    setAdjustingProduct(product)
    setIsAdjustModalOpen(true)
  }

  const handleCloseAdjustModal = () => {
    setIsAdjustModalOpen(false)
    setAdjustingProduct(null)
  }

  const handleSubmitAdjustment = async ({ delta, reason }) => {
    try {
      await changeStock(adjustingProduct.id, delta, reason)
      handleCloseAdjustModal()
    } catch (err) {
      // Let page error banner show
    }
  }

  const handleDelete = (product) => removeProduct(product.id)

  return (
    <div className="min-h-screen bg-slate-950">
      <div className="px-4 py-4 max-w-screen-sm mx-auto space-y-4">
      <header className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-xl font-semibold text-white">Inventory</h1>
          {!loading && (
            <p className="text-sm text-slate-400 mt-0.5">
              {products.length} {products.length === 1 ? 'product' : 'products'}
            </p>
          )}
        </div>
        <button
          onClick={handleOpenCreate}
          className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 bg-indigo-500 text-white text-sm font-semibold rounded-xl hover:bg-indigo-600 active:scale-95 transition"
        >
          Add Product
        </button>
      </header>

      {error && (
        <div className="flex items-start justify-between gap-4 p-4 bg-red-500/10 border border-red-500/20 rounded-2xl text-sm text-red-300">
          <span>{error}</span>
          <button
            onClick={clearError}
            className="shrink-0 text-red-300 hover:text-red-200 font-semibold"
          >
            Dismiss
          </button>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-20 text-slate-400 text-sm">
          Loading...
        </div>
      ) : (
        <ProductList
          products={products}
          onEdit={handleEdit}
          onAdjust={handleAdjust}
          onDelete={handleDelete}
        />
      )}

      <ProductFormModal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        onSubmit={handleSubmitProduct}
        initialData={editingProduct}
      />

      <StockAdjustmentModal
        isOpen={isAdjustModalOpen}
        onClose={handleCloseAdjustModal}
        onSubmit={handleSubmitAdjustment}
        product={adjustingProduct}
      />
      </div>
    </div>
  )
}
