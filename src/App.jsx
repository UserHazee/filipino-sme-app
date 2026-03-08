import { BrowserRouter, Routes, Route, Link, useLocation } from 'react-router-dom'
import useSyncEngine from './hooks/useSyncEngine'
import SyncIndicator from './components/SyncIndicator'
import DashboardPage from './features/dashboard/pages/DashboardPage'
import InventoryPage from './features/inventory/pages/InventoryPage'
import SalesPage from './features/sales/pages/SalesPage'
import ExpensesPage from './features/expenses/pages/ExpensesPage'
import DailyReportPage from './features/reports/pages/DailyReportPage'
import SalesHistoryPage from './features/sales/pages/SalesHistoryPage'
import StockMovementsPage from './features/inventory/pages/StockMovementsPage'

// ── Desktop top nav ───────────────────────────────────────────────────────────

const navLinkClass = (active) => [
  'px-4 py-2 rounded-xl text-sm font-semibold transition active:scale-95',
  active
    ? 'bg-indigo-500 text-white shadow-lg'
    : 'text-slate-400 hover:text-white hover:bg-slate-900',
].join(' ')

function TopNav() {
  const { pathname } = useLocation()
  return (
    <nav className="hidden lg:flex items-center gap-1 overflow-x-auto border-b border-slate-800 bg-slate-950 px-3 py-3 scrollbar-none">
      <Link to="/dashboard"      className={navLinkClass(pathname === '/dashboard')}>Dashboard</Link>
      <Link to="/inventory"       className={navLinkClass(pathname === '/inventory')}>Inventory</Link>
      <Link to="/sales"           className={navLinkClass(pathname === '/sales')}>Sales</Link>
      <Link to="/expenses"        className={navLinkClass(pathname === '/expenses')}>Expenses</Link>
      <Link to="/report"          className={navLinkClass(pathname === '/report')}>Report</Link>
      <Link to="/sales-history"   className={navLinkClass(pathname === '/sales-history')}>History</Link>
      <Link to="/stock-movements" className={navLinkClass(pathname === '/stock-movements')}>Movements</Link>
      <span className="ml-auto pl-2 flex-none"><SyncIndicator /></span>
    </nav>
  )
}

// ── Mobile bottom nav tabs ────────────────────────────────────────────────────

const BOTTOM_TABS = [
  {
    to: '/dashboard',
    label: 'Home',
    icon: (active) => (
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={active ? 0 : 1.5} className="h-5 w-5">
        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12l8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25" />
      </svg>
    ),
  },
  {
    to: '/inventory',
    label: 'Inventory',
    icon: (active) => (
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={active ? 0 : 1.5} className="h-5 w-5">
        <path strokeLinecap="round" strokeLinejoin="round" d="M20.25 7.5l-.625 10.632a2.25 2.25 0 01-2.247 2.118H6.622a2.25 2.25 0 01-2.247-2.118L3.75 7.5M10 11.25h4M3.375 7.5h17.25c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125z" />
      </svg>
    ),
  },
  {
    to: '/sales',
    label: 'Sales',
    icon: (active) => (
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={active ? 0 : 1.5} className="h-5 w-5">
        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 3h1.386c.51 0 .955.343 1.087.835l.383 1.437M7.5 14.25a3 3 0 00-3 3h15.75m-12.75-3h11.218c1.121-2.3 2.1-4.684 2.924-7.138a60.114 60.114 0 00-16.536-1.84M7.5 14.25L5.106 5.272M6 20.25a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm12.75 0a.75.75 0 11-1.5 0 .75.75 0 011.5 0z" />
      </svg>
    ),
  },
  {
    to: '/expenses',
    label: 'Expenses',
    icon: (active) => (
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={active ? 0 : 1.5} className="h-5 w-5">
        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 18.75a60.07 60.07 0 0115.797 2.101c.727.198 1.453-.342 1.453-1.096V18.75M3.75 4.5v.75A.75.75 0 013 6h-.75m0 0v-.375c0-.621.504-1.125 1.125-1.125H20.25M2.25 6v9m18-10.5v.75c0 .414.336.75.75.75h.75m-1.5-1.5h.375c.621 0 1.125.504 1.125 1.125v9.75c0 .621-.504 1.125-1.125 1.125h-.375m1.5-1.5H21a.75.75 0 00-.75.75v.75m0 0H3.75m0 0h-.375a1.125 1.125 0 01-1.125-1.125V15m1.5 1.5v-.75A.75.75 0 003 15h-.75M15 10.5a3 3 0 11-6 0 3 3 0 016 0zm3 0h.008v.008H18V10.5zm-12 0h.008v.008H6V10.5z" />
      </svg>
    ),
  },
  {
    to: '/sales-history',
    label: 'History',
    icon: (active) => (
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={active ? 0 : 1.5} className="h-5 w-5">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
  },
  {
    to: '/report',
    label: 'Reports',
    icon: (active) => (
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={active ? 0 : 1.5} className="h-5 w-5">
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" />
      </svg>
    ),
  },
  {
    to: '/stock-movements',
    label: 'Movements',
    icon: (active) => (
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill={active ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={active ? 0 : 1.5} className="h-5 w-5">
        <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 21L3 16.5m0 0L7.5 12M3 16.5h13.5m0-13.5L21 7.5m0 0L16.5 12M21 7.5H7.5" />
      </svg>
    ),
  },
]

function BottomNav() {
  const { pathname } = useLocation()

  return (
    <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-slate-950 border-t border-slate-800 flex justify-around items-center py-2 safe-area-pb">
      {BOTTOM_TABS.map(tab => {
        const active = pathname === tab.to || (tab.to !== '/' && pathname.startsWith(tab.to) && tab.to.length > 1)
        return (
          <Link
            key={tab.to}
            to={tab.to}
            className={[
              'flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl transition-colors min-w-0 flex-1',
              active ? 'text-indigo-400' : 'text-slate-500 hover:text-slate-300',
            ].join(' ')}
          >
            {tab.icon(active)}
            <span className={`text-[9px] font-semibold tracking-wide truncate w-full text-center ${active ? 'text-indigo-400' : 'text-slate-500'}`}>
              {tab.label}
            </span>
          </Link>
        )
      })}
    </nav>
  )
}

// ── App shell ─────────────────────────────────────────────────────────────────

function AppShell() {
  useSyncEngine()
  return (
    <>
      <TopNav />
      <Routes>
        <Route path="/dashboard"      element={<DashboardPage />} />
        <Route path="/inventory"       element={<InventoryPage />} />
        <Route path="/sales"           element={<SalesPage />} />
        <Route path="/expenses"        element={<ExpensesPage />} />
        <Route path="/report"          element={<DailyReportPage />} />
        <Route path="/sales-history"   element={<SalesHistoryPage />} />
        <Route path="/stock-movements" element={<StockMovementsPage />} />
        <Route path="*"                element={<DashboardPage />} />
      </Routes>
      <BottomNav />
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
