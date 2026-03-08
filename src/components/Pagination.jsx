import { PAGE_SIZE_OPTIONS } from '../hooks/usePagination'

/**
 * Reusable pagination footer.
 *
 * Props come directly from the usePagination() hook return value.
 *
 * <Pagination
 *   currentPage={currentPage}
 *   totalPages={totalPages}
 *   totalItems={totalItems}
 *   startItem={startItem}
 *   endItem={endItem}
 *   pageSize={pageSize}
 *   setPageSize={setPageSize}
 *   hasPrev={hasPrev}
 *   hasNext={hasNext}
 *   prev={prev}
 *   next={next}
 *   goTo={goTo}
 * />
 */
export default function Pagination({
  currentPage,
  totalPages,
  totalItems,
  startItem,
  endItem,
  pageSize,
  setPageSize,
  hasPrev,
  hasNext,
  prev,
  next,
  goTo,
}) {
  if (totalItems === 0) return null

  // Build the page number window: always show first, last, current ±2, with ellipsis
  function buildPages() {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1)
    }
    const pages = new Set([1, totalPages, currentPage])
    for (let i = currentPage - 2; i <= currentPage + 2; i++) {
      if (i >= 1 && i <= totalPages) pages.add(i)
    }
    const sorted = Array.from(pages).sort((a, b) => a - b)
    // Insert null as ellipsis sentinel between non-consecutive numbers
    const result = []
    for (let i = 0; i < sorted.length; i++) {
      if (i > 0 && sorted[i] - sorted[i - 1] > 1) result.push(null)
      result.push(sorted[i])
    }
    return result
  }

  const pages = buildPages()

  const btnBase = 'inline-flex min-h-[44px] min-w-[2.75rem] items-center justify-center rounded-xl px-3 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 active:scale-95'
  const btnActive = 'bg-indigo-500 text-white shadow-lg'
  const btnInactive = 'bg-slate-900 border border-slate-800 text-slate-300 hover:bg-slate-800'
  const btnDisabled = 'bg-slate-900 border border-slate-800 text-slate-600 cursor-not-allowed'

  return (
    <div className="flex flex-col gap-3 border-t border-slate-800 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">

      {/* Left: showing x–y of n + rows per page */}
      <div className="flex flex-wrap items-center gap-3 text-sm text-slate-400">
        <span>
          Showing{' '}
          <span className="font-semibold text-white">{startItem}–{endItem}</span>
          {' '}of{' '}
          <span className="font-semibold text-white">{totalItems}</span>
          {' '}items
        </span>

        <label className="flex items-center gap-1.5 text-sm text-slate-400">
          Rows per page:
          <select
            value={pageSize}
            onChange={e => setPageSize(Number(e.target.value))}
            className="rounded-lg border border-slate-700 bg-slate-800 px-2 py-1 text-sm text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {PAGE_SIZE_OPTIONS.map(n => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </label>
      </div>

      {/* Right: Previous / page numbers / Next */}
      <div className="flex items-center gap-1">
        {/* Previous */}
        <button
          onClick={prev}
          disabled={!hasPrev}
          className={`${btnBase} ${hasPrev ? btnInactive : btnDisabled}`}
          aria-label="Previous page"
        >
          ‹ Prev
        </button>

        {/* Page number pills — hidden on very small screens, shown sm+ */}
        <div className="hidden sm:flex items-center gap-1">
          {pages.map((p, i) =>
            p === null ? (
              <span key={`ellipsis-${i}`} className="px-1 text-slate-500 text-sm select-none">…</span>
            ) : (
              <button
                key={p}
                onClick={() => goTo(p)}
                className={`${btnBase} ${p === currentPage ? btnActive : btnInactive}`}
                aria-label={`Page ${p}`}
                aria-current={p === currentPage ? 'page' : undefined}
              >
                {p}
              </button>
            )
          )}
        </div>

        {/* Mobile: just show current/total */}
        <span className="sm:hidden px-2 text-sm text-slate-400">
          {currentPage} / {totalPages}
        </span>

        {/* Next */}
        <button
          onClick={next}
          disabled={!hasNext}
          className={`${btnBase} ${hasNext ? btnInactive : btnDisabled}`}
          aria-label="Next page"
        >
          Next ›
        </button>
      </div>
    </div>
  )
}
