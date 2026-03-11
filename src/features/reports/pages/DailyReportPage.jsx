import { useState, useEffect, useMemo } from 'react'
import { getSales } from '../../sales/services/salesService'
import { getExpenses } from '../../expenses/services/expenseService'
import {
  ResponsiveContainer,
  AreaChart, Area,
  BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, Cell,
} from 'recharts'

// ── Helpers (unchanged) ───────────────────────────────────────────────────────

const safeNumber = (value) => Number(value) || 0

const peso = (n) =>
  `₱${safeNumber(n).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

function fmtTime(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit' })
}

function shortId(id) {
  if (!id) return '—'
  return '#' + id.slice(-6).toUpperCase()
}

function localToday() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function localDayStart(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(y, m - 1, d, 0, 0, 0, 0)
}

function localDayEnd(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(y, m - 1, d, 23, 59, 59, 999)
}

function fmtDateLabel(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-PH', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  })
}

// ── Desktop Table Styles ──────────────────────────────────────────────────────

const th = {
  padding: '10px 16px',
  borderBottom: '1px solid rgba(39,39,42,0.8)',
  background: 'rgba(9,9,11,0.6)',
  color: '#52525b',
  textAlign: 'left',
  fontSize: 10,
  fontWeight: 700,
  letterSpacing: '0.15em',
  textTransform: 'uppercase',
  fontFamily: '"DM Mono", "IBM Plex Mono", monospace',
}
const td = {
  padding: '12px 16px',
  borderBottom: '1px solid rgba(39,39,42,0.5)',
  color: '#a1a1aa',
  fontSize: 13,
  fontFamily: '"DM Mono", "IBM Plex Mono", monospace',
}

// ── Custom Chart Tooltips ─────────────────────────────────────────────────────

function BarTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div
      className="rounded-xl border border-zinc-700 px-3 py-2 shadow-2xl text-xs"
      style={{ background: 'rgba(12,12,15,0.97)', backdropFilter: 'blur(16px)' }}
    >
      <p className="text-zinc-500 mb-1 font-mono text-[10px] tracking-wide">{label}</p>
      <p className="font-black text-white font-mono">{peso(payload[0].value)}</p>
    </div>
  )
}

function AreaTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div
      className="rounded-xl border border-zinc-700 px-3 py-2 shadow-2xl text-xs"
      style={{ background: 'rgba(12,12,15,0.97)', backdropFilter: 'blur(16px)' }}
    >
      <p className="text-zinc-500 mb-1 font-mono text-[10px]">{label}</p>
      {payload.map((p, i) => (
        <p key={i} className="font-black font-mono" style={{ color: p.color }}>{p.name}: {peso(p.value)}</p>
      ))}
    </div>
  )
}

// ── Rank Badge ────────────────────────────────────────────────────────────────

function RankBadge({ rank }) {
  const styles = [
    'bg-amber-400/15 text-amber-400 ring-1 ring-amber-400/30',
    'bg-zinc-400/10 text-zinc-400 ring-1 ring-zinc-400/20',
    'bg-orange-400/10 text-orange-400 ring-1 ring-orange-400/20',
  ]
  return (
    <span className={`w-6 h-6 rounded-lg flex items-center justify-center text-[10px] font-black flex-none ${styles[rank] ?? 'bg-zinc-800 text-zinc-600 ring-1 ring-zinc-700'}`}>
      {rank + 1}
    </span>
  )
}

// ── Section Divider ───────────────────────────────────────────────────────────

function SectionLabel({ children, accent }) {
  return (
    <div className="flex items-center gap-3 mb-4">
      <span className={`text-[10px] font-semibold tracking-[0.2em] uppercase ${accent ?? 'text-zinc-500'}`}>{children}</span>
      <div className={`flex-1 h-px ${accent ? 'bg-red-900/40' : 'bg-zinc-800'}`} />
    </div>
  )
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function DailyReportPage() {
  const [sales, setSales] = useState([])
  const [expenses, setExpenses] = useState([])
  const [startDate, setStartDate] = useState(() => localToday())
  const [endDate, setEndDate] = useState(() => localToday())

  useEffect(() => {
    const today = localToday()
    setStartDate(today)
    setEndDate(today)
  }, [])

  useEffect(() => {
    Promise.all([getSales(), getExpenses()]).then(([s, e]) => {
      setSales(s)
      setExpenses(e)
    })
  }, [])

  // ── All data logic unchanged ──────────────────────────────────────────────
  const { todaySales, todayVoids, displayExpenses, revenueVsExpenses, top5, kpi, voidKpi } = useMemo(() => {
    const start = localDayStart(startDate)
    const end = localDayEnd(endDate)
    const inRange = sales.filter(s => { if (!s.createdAt) return false; const d = new Date(s.createdAt); return d >= start && d <= end })
    const todaySales = inRange.filter(s => (s.type ?? 'SALE') === 'SALE' && (s.status ?? 'active') !== 'voided')
    const todayVoids = inRange.filter(s => s.type === 'VOID' || s.type === 'reversal')
    const todayExpenses = expenses.filter(e => { if (!e.createdAt) return false; const d = new Date(e.createdAt); return d >= start && d <= end })
    const reversalMap = new Map()
    for (const e of todayExpenses) {
      if (e.type === 'reversal' && e.referenceId) reversalMap.set(e.referenceId, e)
    }
    const displayExpenses = todayExpenses
      .filter(e => (e.type ?? 'expense') !== 'reversal')
      .map(e => ({ ...e, voided: reversalMap.has(e.id) }))
    const revenue = todaySales.reduce((sum, s) => sum + safeNumber(s.total), 0)
    const expenseTotal = displayExpenses.filter(e => !e.voided).reduce((sum, e) => sum + safeNumber(e.amount), 0)

    const revenueVsExpenses = [
      { label: 'Revenue', value: revenue, fill: '#38bdf8' },
      { label: 'Expenses', value: expenseTotal, fill: '#f59e0b' },
      { label: 'Profit', value: revenue - expenseTotal, fill: revenue - expenseTotal >= 0 ? '#34d399' : '#f87171' },
    ]

    const productMap = {}
    for (const s of todaySales) {
      const name = s.productName ?? 'Unknown'
      if (!productMap[name]) productMap[name] = { name, revenue: 0, qty: 0 }
      productMap[name].revenue += safeNumber(s.total)
      productMap[name].qty += safeNumber(s.quantity)
    }
    const top5 = Object.values(productMap)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5)

    return {
      todaySales,
      todayVoids,
      displayExpenses,
      revenueVsExpenses,
      top5,
      kpi: {
        revenue,
        expenses: expenseTotal,
        profit: revenue - expenseTotal,
        transactions: todaySales.length,
      },
      voidKpi: {
        quantity: todayVoids.reduce((sum, s) => sum + Math.abs(safeNumber(s.quantity)), 0),
        revenue: todayVoids.reduce((sum, s) => sum + Math.abs(safeNumber(s.total)), 0),
        profit: todayVoids.reduce((sum, s) => sum + Math.abs(safeNumber(s.profit)), 0),
      },
    }
  }, [sales, expenses, startDate, endDate])

  // ── Export XLSX (styled via ExcelJS) ─────────────────────────────────────
  async function exportXlsx() {
    // Load ExcelJS from CDN on first use
    if (!window.ExcelJS) {
      await new Promise((resolve, reject) => {
        const s = document.createElement('script')
        s.src = 'https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.3.0/exceljs.min.js'
        s.onload = resolve; s.onerror = reject
        document.head.appendChild(s)
      })
    }
    const EJS = window.ExcelJS

    // ── Palette ───────────────────────────────────────────────────────────────
    const C = {
      darkBg: '0C0C0F', cardBg: '141418', rowAlt: '1A1A1F', rowLight: '111115',
      white: 'FFFFFF', zinc500: '71717A', zinc400: 'A1A1AA', zinc300: 'D4D4D8',
      sky: '38BDF8', emerald: '34D399', amber: 'F59E0B', red: 'F87171',
      indigo: '818CF8', voidBg: '2D0A0A',
    }
    const PESO = '#,##0.00'
    const INT = '#,##0'

    // ── Style factories ───────────────────────────────────────────────────────
    const fnt = (color, size = 10, bold = false, italic = false) =>
      ({ name: 'Calibri', color: { argb: 'FF' + color }, size, bold, italic })

    const fg = (hex) => ({ type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + hex } })

    const aln = (h = 'left', v = 'middle', wrap = false) =>
      ({ horizontal: h, vertical: v, wrapText: wrap })

    const bdr = (color = '2A2A2E', style = 'thin') => {
      const s = { style, color: { argb: 'FF' + color } }
      return { top: s, left: s, bottom: s, right: s }
    }
    const bdrBottom = (color = '222226') => {
      const s = { style: 'thin', color: { argb: 'FF' + color } }
      const n = { style: 'thin', color: { argb: 'FF000000' }, ...{ style: 'none' } }
      return { bottom: s }
    }
    const bdrThickTop = (color) => ({
      top: { style: 'medium', color: { argb: 'FF' + color } }
    })
    const bdrAccentLeft = (color) => ({
      left: { style: 'medium', color: { argb: 'FF' + color } }
    })

    const applyCell = (cell, opts = {}) => {
      if (opts.font) cell.font = opts.font
      if (opts.fill) cell.fill = opts.fill
      if (opts.align) cell.alignment = opts.align
      if (opts.border) cell.border = opts.border
      if (opts.numfmt) cell.numFmt = opts.numfmt
      if (opts.value !== undefined) cell.value = opts.value
    }

    // Paint every cell in a row with a background fill
    const paintRow = (ws, rowNum, ncols, bgHex, height = 16) => {
      const row = ws.getRow(rowNum)
      row.height = height
      for (let c = 1; c <= ncols; c++) {
        ws.getRow(rowNum).getCell(c).fill = fg(bgHex)
      }
    }

    // Section title row (bold colored text, accent left border, dark bg)
    const sectionTitle = (ws, rowNum, text, ncols, accent) => {
      paintRow(ws, rowNum, ncols, C.cardBg, 22)
      const cell = ws.getRow(rowNum).getCell(1)
      cell.value = '  ' + text
      cell.font = fnt(accent, 11, true)
      cell.alignment = aln('left', 'middle')
      cell.border = bdrAccentLeft(accent)
    }

    // Column header row (uppercase muted labels, thick colored bottom border)
    const tableHeader = (ws, rowNum, labels, ncols, accent) => {
      paintRow(ws, rowNum, ncols, C.cardBg, 18)
      labels.forEach((lbl, i) => {
        const cell = ws.getRow(rowNum).getCell(i + 1)
        cell.value = lbl
        cell.font = fnt(C.zinc400, 9, true)
        cell.alignment = aln(i > 0 ? 'right' : 'left', 'middle')
        cell.border = { bottom: { style: 'medium', color: { argb: 'FF' + accent } } }
      })
    }

    // Standard data row
    const dataRow = (ws, rowNum, values, ncols, opts = {}) => {
      const { alt = false, numfmts = {}, colors = {}, height = 16 } = opts
      paintRow(ws, rowNum, ncols, alt ? C.rowAlt : C.rowLight, height)
      const row = ws.getRow(rowNum)
      values.forEach((val, i) => {
        const cell = row.getCell(i + 1)
        cell.value = val
        cell.font = fnt(colors[i + 1] ?? C.zinc300, 10)
        cell.alignment = aln(i > 0 ? 'right' : 'left', 'middle')
        cell.border = bdrBottom()
        if (numfmts[i + 1]) cell.numFmt = numfmts[i + 1]
      })
    }

    // Subtotal / total row
    const totalRow = (ws, rowNum, values, ncols, accent, height = 18) => {
      paintRow(ws, rowNum, ncols, C.cardBg, height)
      const row = ws.getRow(rowNum)
      values.forEach((val, i) => {
        const cell = row.getCell(i + 1)
        cell.value = val
        cell.font = fnt(C.white, 10, true)
        cell.alignment = aln(i > 0 ? 'right' : 'left', 'middle')
        cell.border = bdrThickTop(accent)
        if (typeof val === 'number') cell.numFmt = PESO
      })
    }

    const spacer = (ws, rowNum, ncols) => paintRow(ws, rowNum, ncols, C.darkBg, 8)

    // ── Helpers ───────────────────────────────────────────────────────────────
    const fmtD = (iso) => iso ? new Date(iso).toLocaleDateString('en-PH', { year: 'numeric', month: '2-digit', day: '2-digit' }) : ''
    const fmtT = (iso) => iso ? new Date(iso).toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit' }) : ''
    const n = (v) => safeNumber(v)
    const activeExpenses = displayExpenses.filter(e => !e.voided)
    const voidedExpenses = displayExpenses.filter(e => e.voided)
    const dateLabel = startDate === endDate ? fmtDateLabel(startDate) : `${startDate}  –  ${endDate}`

    const wb = new EJS.Workbook()
    wb.creator = 'POS System'
    wb.created = new Date()

    // ══════════════════════════════════════════════════════════════════════════
    // SHEET 1 — SUMMARY
    // ══════════════════════════════════════════════════════════════════════════
    {
      const ws = wb.addWorksheet('Summary', {
        properties: { tabColor: { argb: 'FF' + C.sky } },
        views: [{ showGridLines: false }],
      })
      ws.columns = [
        { width: 26 }, { width: 20 }, { width: 28 }, { width: 16 }, { width: 16 }
      ]
      const NC = 5

      // Cover
      spacer(ws, 1, NC)
      paintRow(ws, 2, NC, C.darkBg, 36)
      ws.mergeCells('A2:E2')
      applyCell(ws.getRow(2).getCell(1), {
        value: 'FINANCIAL REPORT',
        font: fnt(C.white, 20, true),
        align: aln('left', 'middle'),
        fill: fg(C.darkBg),
      })
      paintRow(ws, 3, NC, C.darkBg, 16)
      ws.mergeCells('A3:E3')
      applyCell(ws.getRow(3).getCell(1), {
        value: `Period:  ${dateLabel}    ·    Generated: ${new Date().toLocaleString('en-PH')}`,
        font: fnt(C.zinc500, 10, false, true),
        align: aln('left', 'middle'),
        fill: fg(C.darkBg),
      })
      spacer(ws, 4, NC)

      // KPI cards (3 columns: Revenue, Expenses, Profit)
      const kpiColors = [C.sky, C.amber, n(kpi.profit) >= 0 ? C.emerald : C.red]
      const kpiVals = [n(kpi.revenue), n(kpi.expenses), n(kpi.profit)]
      const kpiLabels = ['TOTAL REVENUE', 'TOTAL EXPENSES', 'NET PROFIT']
      const kpiNotes = [
        `${kpi.transactions} transaction${kpi.transactions !== 1 ? 's' : ''}`,
        `${activeExpenses.length} active entr${activeExpenses.length !== 1 ? 'ies' : 'y'}`,
        n(kpi.profit) >= 0 ? 'PROFITABLE ▲' : 'NET LOSS ▼',
      ]

      // Label row
      paintRow(ws, 5, NC, C.darkBg, 14)
      kpiLabels.forEach((lbl, i) => {
        const cell = ws.getRow(5).getCell(i + 1)
        cell.value = lbl
        cell.font = fnt(kpiColors[i], 8, true)
        cell.alignment = aln('left', 'middle')
        cell.fill = fg(C.cardBg)
        cell.border = { top: { style: 'thick', color: { argb: 'FF' + kpiColors[i] } } }
      })
      // Value row
      paintRow(ws, 6, NC, C.cardBg, 28)
      kpiVals.forEach((val, i) => {
        const cell = ws.getRow(6).getCell(i + 1)
        cell.value = val
        cell.font = fnt(kpiColors[i], 16, true)
        cell.alignment = aln('left', 'middle')
        cell.numFmt = PESO
      })
      // Note row
      paintRow(ws, 7, NC, C.cardBg, 14)
      kpiNotes.forEach((note, i) => {
        const cell = ws.getRow(7).getCell(i + 1)
        cell.value = note
        cell.font = fnt(C.zinc500, 8, false, true)
        cell.alignment = aln('left', 'middle')
      })

      spacer(ws, 8, NC)

      // Summary table
      sectionTitle(ws, 9, 'PERIOD SUMMARY', NC, C.sky)
      tableHeader(ws, 10, ['METRIC', 'AMOUNT (PHP)', 'NOTES', '', ''], NC, C.sky)
      const summaryData = [
        ['Total Revenue', n(kpi.revenue), `${kpi.transactions} transaction${kpi.transactions !== 1 ? 's' : ''}`],
        ['Total Expenses', n(kpi.expenses), `${activeExpenses.length} active entr${activeExpenses.length !== 1 ? 'ies' : 'y'}`],
        ['Net Profit', n(kpi.profit), n(kpi.profit) >= 0 ? 'PROFITABLE ▲' : 'NET LOSS ▼'],
      ]
      const profitColor = n(kpi.profit) >= 0 ? C.emerald : C.red
      summaryData.forEach((row, ri) => {
        dataRow(ws, 11 + ri, row, NC, {
          alt: ri % 2 === 1,
          numfmts: { 2: PESO },
          colors: {
            2: ri === 2 ? profitColor : C.zinc300,
            3: ri === 2 ? profitColor : C.zinc500,
          },
        })
      })
      spacer(ws, 14, NC)

      let nextRow = 15

      // Void summary block
      if (todayVoids.length > 0) {
        sectionTitle(ws, nextRow, 'VOIDED TRANSACTIONS', NC, C.red)
        tableHeader(ws, nextRow + 1, ['', 'VOID QTY', 'VOID REVENUE (PHP)', 'VOID PROFIT (PHP)', ''], NC, C.red)
        paintRow(ws, nextRow + 2, NC, C.voidBg, 16)
        [[2, voidKpi.quantity, INT], [3, n(voidKpi.revenue), PESO], [4, n(voidKpi.profit), PESO]].forEach(([ci, val, fmt]) => {
          const cell = ws.getRow(nextRow + 2).getCell(ci)
          cell.value = val
          cell.font = fnt(C.red, 12, true)
          cell.alignment = aln('right', 'middle')
          cell.numFmt = fmt
        })
        spacer(ws, nextRow + 3, NC)
        nextRow += 4
      }

      // Top products
      if (top5.length > 0) {
        sectionTitle(ws, nextRow, 'TOP PRODUCTS', NC, C.indigo)
        tableHeader(ws, nextRow + 1, ['RANK', 'PRODUCT', 'QTY SOLD', 'REVENUE (PHP)', ''], NC, C.indigo)
        const rankColors = [C.amber, C.zinc400, 'CD7F32']
        top5.forEach((p, ri) => {
          paintRow(ws, nextRow + 2 + ri, NC, ri % 2 === 1 ? C.rowAlt : C.rowLight, 16)
          const row = ws.getRow(nextRow + 2 + ri)
          const rColor = rankColors[ri] ?? C.zinc500
          applyCell(row.getCell(1), { value: p.rank ?? ri + 1, font: fnt(rColor, 10, true), align: aln('center', 'middle') })
          applyCell(row.getCell(2), { value: p.name, font: fnt(C.zinc300, 10), align: aln('left', 'middle') })
          applyCell(row.getCell(3), { value: p.qty, font: fnt(C.zinc400, 10), align: aln('right', 'middle'), numfmt: INT })
          applyCell(row.getCell(4), { value: n(p.revenue), font: fnt(C.white, 10, true), align: aln('right', 'middle'), numfmt: PESO })
        })
      }
    }

    // ══════════════════════════════════════════════════════════════════════════
    // SHEET 2 — SALES
    // ══════════════════════════════════════════════════════════════════════════
    {
      const ws = wb.addWorksheet('Sales', {
        properties: { tabColor: { argb: 'FF' + C.emerald } },
        views: [{ showGridLines: false, state: 'frozen', ySplit: 6 }],
      })
      ws.columns = [
        { width: 14 }, { width: 10 }, { width: 16 }, { width: 32 },
        { width: 8 }, { width: 18 }, { width: 16 },
      ]
      const NC = 7
      spacer(ws, 1, NC)
      paintRow(ws, 2, NC, C.darkBg, 30)
      ws.mergeCells('A2:G2')
      applyCell(ws.getRow(2).getCell(1), { value: 'SALES TRANSACTIONS', font: fnt(C.emerald, 16, true), align: aln('left', 'middle'), fill: fg(C.darkBg) })
      paintRow(ws, 3, NC, C.darkBg, 14)
      ws.mergeCells('A3:G3')
      applyCell(ws.getRow(3).getCell(1), { value: `Period: ${dateLabel}`, font: fnt(C.zinc500, 10, false, true), align: aln('left', 'middle'), fill: fg(C.darkBg) })
      spacer(ws, 4, NC)
      sectionTitle(ws, 5, 'TRANSACTIONS', NC, C.emerald)
      tableHeader(ws, 6, ['DATE', 'TIME', 'TXN ID', 'PRODUCT', 'QTY', 'UNIT PRICE (PHP)', 'TOTAL (PHP)'], NC, C.emerald)

      if (todaySales.length === 0) {
        paintRow(ws, 7, NC, C.rowLight, 16)
        applyCell(ws.getRow(7).getCell(1), { value: 'No sales recorded for this period.', font: fnt(C.zinc500, 10, false, true), align: aln('left', 'middle') })
      } else {
        todaySales.forEach((s, ri) => {
          const up = n(s.quantity) > 0 ? n(s.total) / n(s.quantity) : 0
          dataRow(ws, 7 + ri, [fmtD(s.createdAt), fmtT(s.createdAt), s.id ? '#' + s.id.slice(-6).toUpperCase() : '', s.productName ?? '', n(s.quantity), up, n(s.total)], NC, {
            alt: ri % 2 === 1,
            numfmts: { 5: INT, 6: PESO, 7: PESO },
            colors: { 3: C.sky, 7: C.white },
          })
        })
        totalRow(ws, 7 + todaySales.length, ['', '', '', '', '', 'SUBTOTAL', n(kpi.revenue)], NC, C.emerald)
        ws.getRow(7 + todaySales.length).getCell(7).numFmt = PESO
      }
    }

    // ══════════════════════════════════════════════════════════════════════════
    // SHEET 3 — EXPENSES
    // ══════════════════════════════════════════════════════════════════════════
    {
      const ws = wb.addWorksheet('Expenses', {
        properties: { tabColor: { argb: 'FF' + C.amber } },
        views: [{ showGridLines: false, state: 'frozen', ySplit: 6 }],
      })
      ws.columns = [{ width: 14 }, { width: 10 }, { width: 40 }, { width: 18 }, { width: 10 }]
      const NC = 5
      spacer(ws, 1, NC)
      paintRow(ws, 2, NC, C.darkBg, 30)
      ws.mergeCells('A2:E2')
      applyCell(ws.getRow(2).getCell(1), { value: 'EXPENSES', font: fnt(C.amber, 16, true), align: aln('left', 'middle'), fill: fg(C.darkBg) })
      paintRow(ws, 3, NC, C.darkBg, 14)
      spacer(ws, 4, NC)
      sectionTitle(ws, 5, 'ACTIVE EXPENSES', NC, C.amber)
      tableHeader(ws, 6, ['DATE', 'TIME', 'DESCRIPTION', 'AMOUNT (PHP)', ''], NC, C.amber)

      if (activeExpenses.length === 0) {
        paintRow(ws, 7, NC, C.rowLight, 16)
        applyCell(ws.getRow(7).getCell(1), { value: 'No expenses recorded for this period.', font: fnt(C.zinc500, 10, false, true) })
      } else {
        activeExpenses.forEach((e, ri) => {
          dataRow(ws, 7 + ri, [fmtD(e.createdAt), fmtT(e.createdAt), e.description ?? e.productName ?? '', n(e.amount)], NC, {
            alt: ri % 2 === 1, numfmts: { 4: PESO }, colors: { 4: C.white },
          })
        })
        totalRow(ws, 7 + activeExpenses.length, ['', '', 'SUBTOTAL', n(kpi.expenses), ''], NC, C.amber)
        ws.getRow(7 + activeExpenses.length).getCell(4).numFmt = PESO
      }

      // Voided expenses
      if (voidedExpenses.length > 0) {
        let r = 7 + activeExpenses.length + 2
        spacer(ws, r - 1, NC)
        sectionTitle(ws, r, 'VOIDED EXPENSES', NC, C.red)
        tableHeader(ws, r + 1, ['DATE', 'TIME', 'DESCRIPTION', 'AMOUNT (PHP)', 'STATUS'], NC, C.red)
        voidedExpenses.forEach((e, ri) => {
          paintRow(ws, r + 2 + ri, NC, C.voidBg, 16)
          const row = ws.getRow(r + 2 + ri)
          applyCell(row.getCell(1), { value: fmtD(e.createdAt), font: fnt(C.zinc400, 10), align: aln('left', 'middle') })
          applyCell(row.getCell(2), { value: fmtT(e.createdAt), font: fnt(C.zinc400, 10), align: aln('left', 'middle') })
          applyCell(row.getCell(3), { value: e.description ?? e.productName ?? '', font: fnt(C.zinc400, 10), align: aln('left', 'middle') })
          applyCell(row.getCell(4), { value: n(e.amount), font: fnt(C.red, 10, true), align: aln('right', 'middle'), numfmt: PESO })
          applyCell(row.getCell(5), { value: 'VOIDED', font: fnt(C.red, 9, true), align: aln('center', 'middle') })
        })
      }
    }

    // ══════════════════════════════════════════════════════════════════════════
    // SHEET 4 — VOIDS (only if any)
    // ══════════════════════════════════════════════════════════════════════════
    if (todayVoids.length > 0) {
      const ws = wb.addWorksheet('Voids', {
        properties: { tabColor: { argb: 'FF' + C.red } },
        views: [{ showGridLines: false, state: 'frozen', ySplit: 5 }],
      })
      ws.columns = [{ width: 14 }, { width: 10 }, { width: 30 }, { width: 10 }, { width: 18 }, { width: 16 }]
      const NC = 6
      spacer(ws, 1, NC)
      paintRow(ws, 2, NC, C.darkBg, 30)
      ws.mergeCells('A2:F2')
      applyCell(ws.getRow(2).getCell(1), { value: 'VOIDED TRANSACTIONS', font: fnt(C.red, 16, true), align: aln('left', 'middle'), fill: fg(C.darkBg) })
      spacer(ws, 3, NC)
      sectionTitle(ws, 4, 'VOID RECORDS', NC, C.red)
      tableHeader(ws, 5, ['DATE', 'TIME', 'PRODUCT', 'QTY', 'REVENUE (PHP)', 'PROFIT (PHP)'], NC, C.red)

      todayVoids.forEach((s, ri) => {
        paintRow(ws, 6 + ri, NC, C.voidBg, 16)
        const row = ws.getRow(6 + ri)
        applyCell(row.getCell(1), { value: fmtD(s.createdAt), font: fnt(C.zinc400, 10), align: aln('left', 'middle') })
        applyCell(row.getCell(2), { value: fmtT(s.createdAt), font: fnt(C.zinc400, 10), align: aln('left', 'middle') })
        applyCell(row.getCell(3), { value: s.productName ?? '', font: fnt(C.zinc300, 10), align: aln('left', 'middle') })
        applyCell(row.getCell(4), { value: Math.abs(n(s.quantity)), font: fnt(C.zinc400, 10), align: aln('right', 'middle'), numfmt: INT })
        applyCell(row.getCell(5), { value: Math.abs(n(s.total)), font: fnt(C.red, 10, true), align: aln('right', 'middle'), numfmt: PESO })
        applyCell(row.getCell(6), { value: Math.abs(n(s.profit)), font: fnt(C.red, 10, true), align: aln('right', 'middle'), numfmt: PESO })
      })

      const tr = 6 + todayVoids.length
      totalRow(ws, tr, ['', '', 'TOTALS', voidKpi.quantity, n(voidKpi.revenue), n(voidKpi.profit)], NC, C.red, 20)
      ws.getRow(tr).getCell(4).numFmt = INT
      ws.getRow(tr).getCell(5).numFmt = PESO
      ws.getRow(tr).getCell(6).numFmt = PESO
      ws.getRow(tr).getCell(5).font = fnt(C.red, 12, true)
      ws.getRow(tr).getCell(6).font = fnt(C.red, 12, true)
    }

    // ── Write & download ───────────────────────────────────────────────────────
    const buffer = await wb.xlsx.writeBuffer()
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `financial-report-${startDate}-to-${endDate}.xlsx`
    a.click()
    URL.revokeObjectURL(url)
  }

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <>
      <style>{`
        @media print {
          .no-print { display: none !important; }
          body { background: #fff; }
          nav { display: none !important; }
        }
      `}</style>

      <div className="min-h-screen" style={{ background: '#0c0c0f' }}>

        {/* Grid background */}
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            backgroundImage: `
              linear-gradient(rgba(255,255,255,0.015) 1px, transparent 1px),
              linear-gradient(90deg, rgba(255,255,255,0.015) 1px, transparent 1px)
            `,
            backgroundSize: '48px 48px',
          }}
        />

        <div className="relative mx-auto max-w-screen-sm px-4 py-6 pb-24 space-y-6 lg:max-w-screen-lg">

          {/* ── Header ── */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-[10px] font-semibold tracking-[0.25em] uppercase text-zinc-600 mb-1">Finance</p>
              <h1
                className="text-2xl font-black text-white tracking-tight"
                style={{ fontFamily: '"DM Mono", "IBM Plex Mono", monospace' }}
              >
                Financial Report
              </h1>
              <p className="text-xs text-zinc-500 font-mono mt-1">
                {startDate === endDate ? fmtDateLabel(startDate) : `${startDate} → ${endDate}`}
              </p>
            </div>

            {/* Action buttons */}
            <div className="no-print flex gap-2 flex-wrap sm:mt-1">
              <button
                onClick={exportXlsx}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 text-xs font-black tracking-wide rounded-xl border border-zinc-700 bg-zinc-800 text-zinc-300 hover:bg-zinc-700 hover:border-zinc-600 active:scale-[0.97] transition-all duration-150"
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" />
                </svg>
                Export XLSX
              </button>
              <button
                onClick={() => window.print()}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 text-xs font-black tracking-wide rounded-xl bg-white text-zinc-900 hover:bg-zinc-100 active:scale-[0.97] transition-all duration-150 shadow-lg shadow-white/5"
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="6 9 6 2 18 2 18 9" /><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" /><rect x="6" y="14" width="12" height="8" />
                </svg>
                Print Report
              </button>
            </div>
          </div>

          {/* ── Date Range Pickers ── */}
          <div
            className="no-print rounded-2xl border border-zinc-800 overflow-hidden"
            style={{ background: 'linear-gradient(145deg, #141418, #111115)' }}
          >
            <div className="px-5 py-4 border-b border-zinc-800/70">
              <p className="text-[10px] font-semibold tracking-[0.2em] uppercase text-zinc-600">Date Range</p>
            </div>
            <div className="px-5 py-4 flex flex-col gap-3 sm:flex-row">
              <div className="flex-1">
                <label className="block text-[10px] font-semibold tracking-[0.18em] uppercase text-zinc-600 mb-2">Start date</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={e => setStartDate(e.target.value)}
                  className="w-full px-4 py-2.5 text-sm border border-zinc-800 rounded-xl bg-zinc-900/80 text-white focus:outline-none focus:ring-1 focus:ring-zinc-600 focus:border-zinc-600 transition font-mono"
                />
              </div>
              <div className="hidden sm:flex items-end pb-2.5 text-zinc-700">
                <span className="text-xs font-mono">→</span>
              </div>
              <div className="flex-1">
                <label className="block text-[10px] font-semibold tracking-[0.18em] uppercase text-zinc-600 mb-2">End date</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={e => setEndDate(e.target.value)}
                  className="w-full px-4 py-2.5 text-sm border border-zinc-800 rounded-xl bg-zinc-900/80 text-white focus:outline-none focus:ring-1 focus:ring-zinc-600 focus:border-zinc-600 transition font-mono"
                />
              </div>
            </div>
          </div>

          {/* ── KPI Summary Cards ── */}
          <div>
            <SectionLabel>Period Summary</SectionLabel>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="relative overflow-hidden rounded-2xl border border-sky-900/40 bg-zinc-900 p-5 flex flex-col gap-3">
                <div className="absolute top-0 left-0 right-0 h-[2px] bg-sky-400" />
                <p className="text-[10px] font-semibold tracking-[0.18em] uppercase text-zinc-500">Total Sales</p>
                <p className="text-2xl font-black tabular-nums text-sky-400 tracking-tight" style={{ fontFamily: '"DM Mono", "IBM Plex Mono", monospace' }}>
                  {peso(kpi.revenue)}
                </p>
                <p className="text-[11px] text-zinc-600 font-mono">{kpi.transactions} transaction{kpi.transactions !== 1 ? 's' : ''}</p>
              </div>

              <div className="relative overflow-hidden rounded-2xl border border-amber-900/40 bg-zinc-900 p-5 flex flex-col gap-3">
                <div className="absolute top-0 left-0 right-0 h-[2px] bg-amber-400" />
                <p className="text-[10px] font-semibold tracking-[0.18em] uppercase text-zinc-500">Total Expenses</p>
                <p className="text-2xl font-black tabular-nums text-amber-400 tracking-tight" style={{ fontFamily: '"DM Mono", "IBM Plex Mono", monospace' }}>
                  {peso(kpi.expenses)}
                </p>
                <p className="text-[11px] text-zinc-600 font-mono">
                  {displayExpenses.filter(e => !e.voided).length} active entr{displayExpenses.filter(e => !e.voided).length !== 1 ? 'ies' : 'y'}
                </p>
              </div>

              <div className={`relative overflow-hidden rounded-2xl border ${kpi.profit >= 0 ? 'border-emerald-900/40' : 'border-red-900/40'} bg-zinc-900 p-5 flex flex-col gap-3`}>
                <div className={`absolute top-0 left-0 right-0 h-[2px] ${kpi.profit >= 0 ? 'bg-emerald-400' : 'bg-red-400'}`} />
                <p className="text-[10px] font-semibold tracking-[0.18em] uppercase text-zinc-500">Net Profit</p>
                <p className={`text-2xl font-black tabular-nums tracking-tight ${kpi.profit >= 0 ? 'text-emerald-400' : 'text-red-400'}`} style={{ fontFamily: '"DM Mono", "IBM Plex Mono", monospace' }}>
                  {peso(kpi.profit)}
                </p>
                <p className="text-[11px] text-zinc-600 font-mono">
                  {kpi.profit >= 0 ? 'Profitable period' : 'Loss for this period'}
                </p>
              </div>
            </div>
          </div>

          {/* ── Charts ── */}
          <div>
            <SectionLabel>Analytics</SectionLabel>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">

              {/* Chart 1 – Revenue vs Expenses vs Profit — grouped bars */}
              <div
                className="rounded-2xl border border-zinc-800 overflow-hidden"
                style={{ background: 'linear-gradient(145deg, #141418, #111115)' }}
              >
                <div className="px-5 py-4 border-b border-zinc-800/70">
                  <p className="text-sm font-black text-white tracking-tight" style={{ fontFamily: '"DM Mono", "IBM Plex Mono", monospace' }}>
                    Revenue vs Expenses
                  </p>
                  <p className="text-[10px] text-zinc-600 font-mono mt-0.5">Period breakdown</p>
                </div>
                <div className="px-4 py-5">
                  {kpi.revenue === 0 && kpi.expenses === 0 ? (
                    <div className="py-10 flex flex-col items-center gap-2">
                      <span className="text-xl">📊</span>
                      <p className="text-xs text-zinc-600 font-mono">// No data for this period.</p>
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height={200}>
                      <BarChart data={revenueVsExpenses} margin={{ top: 4, right: 8, left: 0, bottom: 0 }} barSize={48}>
                        <defs>
                          <linearGradient id="barRevenue" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#38bdf8" stopOpacity={0.9} />
                            <stop offset="100%" stopColor="#38bdf8" stopOpacity={0.5} />
                          </linearGradient>
                          <linearGradient id="barExpense" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#f59e0b" stopOpacity={0.9} />
                            <stop offset="100%" stopColor="#f59e0b" stopOpacity={0.5} />
                          </linearGradient>
                          <linearGradient id="barProfit" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#34d399" stopOpacity={0.9} />
                            <stop offset="100%" stopColor="#34d399" stopOpacity={0.5} />
                          </linearGradient>
                          <linearGradient id="barLoss" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#f87171" stopOpacity={0.9} />
                            <stop offset="100%" stopColor="#f87171" stopOpacity={0.5} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(39,39,42,0.5)" vertical={false} />
                        <XAxis
                          dataKey="label"
                          tick={{ fontSize: 11, fill: '#52525b', fontFamily: '"DM Mono", monospace', fontWeight: 700 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          tick={{ fontSize: 10, fill: '#52525b', fontFamily: 'monospace' }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={v => `₱${v >= 1000 ? (v / 1000).toFixed(0) + 'k' : v}`}
                          width={50}
                        />
                        <Tooltip content={<BarTooltip />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
                        <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                          {revenueVsExpenses.map((entry, i) => (
                            <Cell
                              key={i}
                              fill={
                                entry.label === 'Revenue' ? 'url(#barRevenue)' :
                                  entry.label === 'Expenses' ? 'url(#barExpense)' :
                                    entry.fill === '#34d399' ? 'url(#barProfit)' : 'url(#barLoss)'
                              }
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>

              {/* Chart 2 – Top 5 Products — horizontal revenue bars with area feel */}
              <div
                className="rounded-2xl border border-zinc-800 overflow-hidden"
                style={{ background: 'linear-gradient(145deg, #141418, #111115)' }}
              >
                <div className="px-5 py-4 border-b border-zinc-800/70">
                  <p className="text-sm font-black text-white tracking-tight" style={{ fontFamily: '"DM Mono", "IBM Plex Mono", monospace' }}>
                    Top 5 Products
                  </p>
                  <p className="text-[10px] text-zinc-600 font-mono mt-0.5">By revenue · {startDate === endDate ? 'Today' : 'Period'}</p>
                </div>
                <div className="px-4 py-5">
                  {top5.length === 0 ? (
                    <div className="py-10 flex flex-col items-center gap-2">
                      <span className="text-xl">📦</span>
                      <p className="text-xs text-zinc-600 font-mono">// No sales for this period.</p>
                    </div>
                  ) : (
                    /* Custom horizontal bar list — cleaner than recharts for this */
                    <div className="space-y-3">
                      {top5.map((p, i) => {
                        const maxRev = top5[0].revenue
                        const pct = maxRev > 0 ? (p.revenue / maxRev) * 100 : 0
                        const barColors = ['#38bdf8', '#818cf8', '#a78bfa', '#c084fc', '#e879f9']
                        return (
                          <div key={p.name}>
                            <div className="flex items-center justify-between mb-1.5">
                              <div className="flex items-center gap-2 min-w-0">
                                <RankBadge rank={i} />
                                <span className="text-xs font-semibold text-zinc-300 truncate max-w-[130px]">{p.name}</span>
                              </div>
                              <div className="flex items-center gap-3 flex-none">
                                <span className="text-[10px] text-zinc-600 font-mono">{p.qty} sold</span>
                                <span className="text-xs font-black text-white font-mono tabular-nums">{peso(p.revenue)}</span>
                              </div>
                            </div>
                            {/* Progress bar */}
                            <div className="h-1.5 w-full rounded-full bg-zinc-800/80">
                              <div
                                className="h-1.5 rounded-full transition-all duration-500"
                                style={{
                                  width: `${pct}%`,
                                  background: `linear-gradient(90deg, ${barColors[i]}99, ${barColors[i]})`,
                                }}
                              />
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* ════ TODAY'S SALES ════ */}
          <section>
            <SectionLabel>Sales Today</SectionLabel>

            {todaySales.length === 0 ? (
              <div className="py-16 flex flex-col items-center gap-2">
                <p className="text-xs text-zinc-600 font-mono">// No sales recorded for this period.</p>
              </div>
            ) : (
              <>
                {/* Mobile cards */}
                <ul className="lg:hidden space-y-3">
                  {todaySales.map(s => (
                    <li
                      key={s.id}
                      className="rounded-2xl border border-zinc-800 overflow-hidden"
                      style={{ background: 'linear-gradient(145deg, #141418, #111115)' }}
                    >
                      <div className="h-[2px] bg-sky-500/40" />
                      <div className="p-4 flex justify-between items-center gap-3">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-zinc-100 truncate">{s.productName ?? '—'}</p>
                          <p className="text-[11px] text-zinc-600 font-mono mt-0.5">
                            {shortId(s.id)} · {s.quantity} unit{s.quantity !== 1 ? 's' : ''} · {fmtTime(s.createdAt)}
                          </p>
                        </div>
                        <p
                          className="text-base font-black text-white tabular-nums flex-none"
                          style={{ fontFamily: '"DM Mono", "IBM Plex Mono", monospace' }}
                        >
                          {peso(s.total)}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>

                {/* Desktop table */}
                <div
                  className="hidden lg:block overflow-x-auto rounded-2xl border border-zinc-800 overflow-hidden"
                  style={{ background: 'linear-gradient(145deg, #141418, #111115)' }}
                >
                  <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead>
                      <tr>
                        <th style={th}>Product</th>
                        <th style={{ ...th, textAlign: 'right' }}>Qty</th>
                        <th style={{ ...th, textAlign: 'right' }}>Total</th>
                        <th style={th}>Time</th>
                      </tr>
                    </thead>
                    <tbody>
                      {todaySales.map(s => (
                        <tr
                          key={s.id}
                          style={{ background: 'transparent', transition: 'background 0.15s' }}
                          onMouseEnter={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.02)' }}
                          onMouseLeave={e => { e.currentTarget.style.background = 'transparent' }}
                        >
                          <td style={{ ...td, color: '#e4e4e7', fontWeight: 600 }}>{s.productName}</td>
                          <td style={{ ...td, textAlign: 'right' }}>{s.quantity}</td>
                          <td style={{ ...td, textAlign: 'right', fontWeight: 800, color: '#ffffff' }}>{peso(s.total)}</td>
                          <td style={{ ...td, color: '#52525b', fontSize: 11 }}>{s.createdAt ? new Date(s.createdAt).toLocaleTimeString() : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>

          {/* ════ TODAY'S EXPENSES ════ */}
          <section>
            <SectionLabel>Expenses Today</SectionLabel>

            {displayExpenses.length === 0 ? (
              <div className="py-16 flex flex-col items-center gap-2">
                <p className="text-xs text-zinc-600 font-mono">// No expenses recorded for this period.</p>
              </div>
            ) : (
              <>
                {/* Mobile cards */}
                <ul className="lg:hidden space-y-3">
                  {displayExpenses.map(e => (
                    <li
                      key={e.id}
                      className={`rounded-2xl border overflow-hidden transition-opacity ${e.voided ? 'opacity-45 border-zinc-800/50' : 'border-zinc-800'}`}
                      style={{ background: 'linear-gradient(145deg, #141418, #111115)' }}
                    >
                      <div className={`h-[2px] ${e.voided ? 'bg-red-500/30' : 'bg-amber-500/40'}`} />
                      <div className="p-4 flex justify-between items-center gap-3">
                        <div className="flex-1 min-w-0">
                          <p className={`text-sm font-semibold truncate ${e.voided ? 'line-through text-zinc-600' : 'text-zinc-100'}`}>
                            {e.description ?? e.productName ?? '—'}
                          </p>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-[11px] text-zinc-600 font-mono">{fmtTime(e.createdAt)}</span>
                            {e.voided
                              ? <span className="inline-flex items-center rounded-md bg-red-400/10 px-1.5 py-0.5 text-[9px] font-bold text-red-400 ring-1 ring-red-400/20">Voided</span>
                              : <span className="inline-flex items-center rounded-md bg-emerald-400/10 px-1.5 py-0.5 text-[9px] font-bold text-emerald-400 ring-1 ring-emerald-400/20">Active</span>
                            }
                          </div>
                        </div>
                        <p
                          className={`text-base font-black tabular-nums flex-none ${e.voided ? 'line-through text-zinc-600' : 'text-white'}`}
                          style={{ fontFamily: '"DM Mono", "IBM Plex Mono", monospace' }}
                        >
                          {peso(e.amount)}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>

                {/* Desktop table */}
                <div
                  className="hidden lg:block overflow-x-auto rounded-2xl border border-zinc-800 overflow-hidden"
                  style={{ background: 'linear-gradient(145deg, #141418, #111115)' }}
                >
                  <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead>
                      <tr>
                        <th style={th}>Description</th>
                        <th style={{ ...th, textAlign: 'right' }}>Amount</th>
                        <th style={th}>Time</th>
                        <th style={th}>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {displayExpenses.map(e => (
                        <tr
                          key={e.id}
                          style={{ opacity: e.voided ? 0.4 : 1, background: 'transparent', transition: 'background 0.15s' }}
                          onMouseEnter={ev => { if (!e.voided) ev.currentTarget.style.background = 'rgba(255,255,255,0.02)' }}
                          onMouseLeave={ev => { ev.currentTarget.style.background = 'transparent' }}
                        >
                          <td style={{ ...td, textDecoration: e.voided ? 'line-through' : 'none', color: e.voided ? '#3f3f46' : '#e4e4e7', fontWeight: 600 }}>
                            {e.description ?? e.productName ?? '—'}
                          </td>
                          <td style={{ ...td, textAlign: 'right', textDecoration: e.voided ? 'line-through' : 'none', fontWeight: 800, color: e.voided ? '#3f3f46' : '#ffffff' }}>
                            {peso(e.amount)}
                          </td>
                          <td style={{ ...td, color: '#52525b', fontSize: 11 }}>{e.createdAt ? new Date(e.createdAt).toLocaleTimeString() : '—'}</td>
                          <td style={td}>
                            {e.voided
                              ? <span style={{ background: 'rgba(248,113,113,0.08)', color: '#f87171', fontSize: 10, padding: '3px 8px', borderRadius: 6, fontWeight: 800, letterSpacing: '0.1em', border: '1px solid rgba(248,113,113,0.2)', textTransform: 'uppercase' }}>Voided</span>
                              : <span style={{ background: 'rgba(52,211,153,0.08)', color: '#34d399', fontSize: 10, padding: '3px 8px', borderRadius: 6, fontWeight: 800, letterSpacing: '0.1em', border: '1px solid rgba(52,211,153,0.2)', textTransform: 'uppercase' }}>Active</span>
                            }
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>

          {/* ════ VOIDED TRANSACTIONS ════ */}
          {todayVoids.length > 0 && (
            <section>
              <SectionLabel accent="text-red-500/70">Voided Transactions</SectionLabel>

              {/* Void KPI mini-cards */}
              <div className="grid grid-cols-3 gap-3 mb-4">
                {[
                  { label: 'Void Qty', value: voidKpi.quantity },
                  { label: 'Void Revenue', value: peso(voidKpi.revenue) },
                  { label: 'Void Profit', value: peso(voidKpi.profit) },
                ].map(card => (
                  <div key={card.label} className="relative overflow-hidden rounded-2xl border border-red-900/40 bg-zinc-900 p-4 flex flex-col gap-2">
                    <div className="absolute top-0 left-0 right-0 h-[2px] bg-red-500/50" />
                    <p className="text-[10px] font-semibold tracking-[0.18em] uppercase text-red-500/60">{card.label}</p>
                    <p className="text-lg font-black text-red-400 tabular-nums" style={{ fontFamily: '"DM Mono", "IBM Plex Mono", monospace' }}>
                      {card.value}
                    </p>
                  </div>
                ))}
              </div>

              {/* Mobile cards */}
              <ul className="lg:hidden space-y-2">
                {todayVoids.map(s => (
                  <li
                    key={s.id}
                    className="rounded-2xl border border-red-900/30 overflow-hidden"
                    style={{ background: 'rgba(127,29,29,0.08)' }}
                  >
                    <div className="h-[2px] bg-red-500/40" />
                    <div className="p-4 flex justify-between items-center gap-3">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-zinc-300 truncate">{s.productName ?? '—'}</p>
                        <p className="text-[11px] text-zinc-600 font-mono mt-0.5">
                          {Math.abs(safeNumber(s.quantity))} unit{Math.abs(safeNumber(s.quantity)) !== 1 ? 's' : ''} · {fmtTime(s.createdAt)}
                        </p>
                      </div>
                      <p className="text-base font-black text-red-400 tabular-nums flex-none" style={{ fontFamily: '"DM Mono", "IBM Plex Mono", monospace' }}>
                        {peso(Math.abs(safeNumber(s.total)))}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>

              {/* Desktop table */}
              <div
                className="hidden lg:block overflow-x-auto rounded-2xl border border-red-900/30 overflow-hidden"
                style={{ background: 'rgba(127,29,29,0.06)' }}
              >
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr>
                      <th style={{ ...th, color: '#7f1d1d', borderBottomColor: 'rgba(127,29,29,0.4)' }}>Product</th>
                      <th style={{ ...th, textAlign: 'right', color: '#7f1d1d', borderBottomColor: 'rgba(127,29,29,0.4)' }}>Qty</th>
                      <th style={{ ...th, textAlign: 'right', color: '#7f1d1d', borderBottomColor: 'rgba(127,29,29,0.4)' }}>Revenue</th>
                      <th style={{ ...th, textAlign: 'right', color: '#7f1d1d', borderBottomColor: 'rgba(127,29,29,0.4)' }}>Profit</th>
                      <th style={{ ...th, color: '#7f1d1d', borderBottomColor: 'rgba(127,29,29,0.4)' }}>Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {todayVoids.map(s => (
                      <tr key={s.id} style={{ background: 'transparent' }}>
                        <td style={{ ...td, color: '#fca5a5', fontWeight: 600 }}>{s.productName}</td>
                        <td style={{ ...td, textAlign: 'right', color: '#f87171' }}>{Math.abs(safeNumber(s.quantity))}</td>
                        <td style={{ ...td, textAlign: 'right', color: '#f87171', fontWeight: 700 }}>{peso(Math.abs(safeNumber(s.total)))}</td>
                        <td style={{ ...td, textAlign: 'right', color: '#f87171', fontWeight: 700 }}>{peso(Math.abs(safeNumber(s.profit)))}</td>
                        <td style={{ ...td, color: '#52525b', fontSize: 11 }}>{s.createdAt ? new Date(s.createdAt).toLocaleTimeString() : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

        </div>
      </div>
    </>
  )
}