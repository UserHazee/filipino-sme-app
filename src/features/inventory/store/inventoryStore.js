import { create } from 'zustand'
import {
  getProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  adjustStock,
  getLowStockProducts,
} from '../services/productService'

const useInventoryStore = create((set) => ({
  products: [],
  loading: false,
  error: null,
  selectedProduct: null,

  fetchProducts: async (filters = {}) => {
    set({ loading: true, error: null })
    try {
      const products = await getProducts(filters)
      set({ products })
    } catch (err) {
      set({ error: err.message })
    } finally {
      set({ loading: false })
    }
  },

  fetchLowStock: async (branchId = null) => {
    set({ loading: true, error: null })
    try {
      const products = await getLowStockProducts(branchId)
      set({ products })
    } catch (err) {
      set({ error: err.message })
    } finally {
      set({ loading: false })
    }
  },

  addProduct: async (data) => {
    set({ loading: true, error: null })
    try {
      const product = await createProduct(data)
      set((state) => ({ products: [...state.products, product] }))
    } catch (err) {
      set({ error: err.message })
    } finally {
      set({ loading: false })
    }
  },

  editProduct: async (id, changes) => {
    set({ loading: true, error: null })
    try {
      const updated = await updateProduct(id, changes)
      set((state) => ({
        products: state.products.map((p) => (p.id === id ? updated : p)),
      }))
    } catch (err) {
      set({ error: err.message })
    } finally {
      set({ loading: false })
    }
  },

  removeProduct: async (id) => {
    set({ loading: true, error: null })
    try {
      await deleteProduct(id)
      set((state) => ({
        products: state.products.filter((p) => p.id !== id),
      }))
    } catch (err) {
      set({ error: err.message })
    } finally {
      set({ loading: false })
    }
  },

  changeStock: async (id, delta, reason) => {
    set({ loading: true, error: null })
    try {
      const updated = await adjustStock(id, delta, reason)
      set((state) => ({
        products: state.products.map((p) => (p.id === id ? updated : p)),
      }))
    } catch (err) {
      set({ error: err.message })
    } finally {
      set({ loading: false })
    }
  },

  setSelectedProduct: (product) => set({ selectedProduct: product }),
  clearError: () => set({ error: null }),
}))

export default useInventoryStore
