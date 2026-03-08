import { useState, useEffect, useMemo } from 'react'

export const PAGE_SIZE_OPTIONS = [10, 25, 50, 100]
export const DEFAULT_PAGE_SIZE = 10

/**
 * Manages client-side pagination over any filtered array.
 *
 * Usage:
 *   const { page, pageSize, setPageSize, currentPage, totalPages, goTo, prev, next } =
 *     usePagination(filteredArray)
 *
 * @param {any[]} data   – the already-filtered array to paginate
 * @param {number} [initialPageSize=10]
 * @returns {{
 *   page: any[],           current page slice
 *   pageSize: number,
 *   setPageSize: fn,
 *   currentPage: number,   1-based
 *   totalPages: number,
 *   totalItems: number,
 *   startItem: number,     1-based first item on this page
 *   endItem: number,       last item on this page
 *   goTo: fn(n: number),
 *   prev: fn,
 *   next: fn,
 *   hasPrev: boolean,
 *   hasNext: boolean,
 * }}
 */
export default function usePagination(data, initialPageSize = DEFAULT_PAGE_SIZE) {
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSizeRaw] = useState(initialPageSize)

  // Reset to page 1 whenever the data array reference changes (filter changed)
  useEffect(() => {
    setCurrentPage(1)
  }, [data])

  const totalItems = data.length
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize))

  // Clamp page in case data shrinks
  const safePage = Math.min(currentPage, totalPages)

  const page = useMemo(() => {
    const start = (safePage - 1) * pageSize
    return data.slice(start, start + pageSize)
  }, [data, safePage, pageSize])

  const startItem = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1
  const endItem   = Math.min(safePage * pageSize, totalItems)

  function goTo(n) {
    setCurrentPage(Math.max(1, Math.min(n, totalPages)))
  }

  function setPageSize(n) {
    setPageSizeRaw(n)
    setCurrentPage(1)
  }

  return {
    page,
    pageSize,
    setPageSize,
    currentPage: safePage,
    totalPages,
    totalItems,
    startItem,
    endItem,
    goTo,
    prev: () => goTo(safePage - 1),
    next: () => goTo(safePage + 1),
    hasPrev: safePage > 1,
    hasNext: safePage < totalPages,
  }
}
