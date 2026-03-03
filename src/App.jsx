import { BrowserRouter, Routes, Route, Link, useLocation } from 'react-router-dom'
import useSyncEngine from './hooks/useSyncEngine'
import SyncIndicator from './components/SyncIndicator'
import InventoryPage from './features/inventory/pages/InventoryPage'
import SalesPage from './features/sales/pages/SalesPage'
import ExpensesPage from './features/expenses/pages/ExpensesPage'
import DailyReportPage from './features/reports/pages/DailyReportPage'
import SalesHistoryPage from './features/sales/pages/SalesHistoryPage'

const navLinkStyle = (active) => ({
  padding: '6px 14px',
  borderRadius: 6,
  textDecoration: 'none',
  fontWeight: 600,
  fontSize: 14,
  color: active ? '#fff' : '#374151',
  background: active ? '#2563eb' : 'transparent',
})

function Nav() {
  const { pathname } = useLocation()
  return (
    <nav style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 20px', borderBottom: '1px solid #e5e7eb', background: '#fff' }}>
      <Link to="/inventory" style={navLinkStyle(pathname === '/inventory')}>Inventory</Link>
      <Link to="/sales" style={navLinkStyle(pathname === '/sales')}>Sales</Link>
      <Link to="/expenses" style={navLinkStyle(pathname === '/expenses')}>Expenses</Link>
      <Link to="/report" style={navLinkStyle(pathname === '/report')}>Daily Report</Link>
      <Link to="/sales-history" style={navLinkStyle(pathname === '/sales-history')}>Sales History</Link>
      <span style={{ marginLeft: 'auto' }}><SyncIndicator /></span>
    </nav>
  )
}

function AppShell() {
  useSyncEngine()
  return (
    <>
      <Nav />
      <Routes>
        <Route path="/inventory" element={<InventoryPage />} />
        <Route path="/sales" element={<SalesPage />} />
        <Route path="/expenses" element={<ExpensesPage />} />
        <Route path="/report" element={<DailyReportPage />} />
        <Route path="/sales-history" element={<SalesHistoryPage />} />
        <Route path="*" element={<InventoryPage />} />
      </Routes>
    </>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  )
}
