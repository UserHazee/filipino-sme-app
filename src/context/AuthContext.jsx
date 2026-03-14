import { createContext, useContext, useEffect, useState } from 'react'
import { getCurrentUser, onAuthStateChange, signIn, signOut, signUp } from '../lib/authService'
import { syncProducts } from '../services/productSyncService'
import { syncSales } from '../services/salesSyncService'
import { syncExpenses } from '../services/expenseSyncService'

const AuthContext = createContext(null)

function runBackgroundSync(label) {
  syncProducts().catch(err => console.warn(`[auth] ${label} product sync failed:`, err.message))
  syncSales().catch(err => console.warn(`[auth] ${label} sales sync failed:`, err.message))
  syncExpenses().catch(err => console.warn(`[auth] ${label} expense sync failed:`, err.message))
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined) // undefined = loading, null = not logged in
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Get initial session
    getCurrentUser().then(u => {
      setUser(u)
      setLoading(false)
      if (u) runBackgroundSync('initial')
    })

    // Subscribe to auth changes
    const unsubscribe = onAuthStateChange(u => {
      setUser(u)
      setLoading(false)
      if (u) runBackgroundSync('login')
    })

    return unsubscribe
  }, [])

  async function login(email, password) {
    const data = await signIn(email, password)
    return data
  }

  async function register(email, password) {
    const data = await signUp(email, password)
    return data
  }

  async function logout() {
    await signOut()
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
