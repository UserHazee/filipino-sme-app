import { dbPromise } from '../../../lib/db'
import { enqueueSync } from './syncService'

/**
 * Canonical movement types stored in inventory_events.eventType.
 * These map to the caller's `reason` string via REASON_TO_TYPE below.
 */
export const MOVEMENT_TYPES = {
  SALE:               'SALE',
  RESTOCK:            'RESTOCK',
  DAMAGE:             'DAMAGE',
  SPOILED:            'SPOILED',
  CORRECTION:         'CORRECTION',
  TRANSFER_OUT:       'TRANSFER_OUT',
  TRANSFER_IN:        'TRANSFER_IN',
  VOID_SALE:          'VOID_SALE',
  MANUAL_ADJUSTMENT:  'MANUAL_ADJUSTMENT',
}

/** Maps the `reason` string passed into adjustStock → canonical movement type. */
const REASON_TO_TYPE = {
  sale:        MOVEMENT_TYPES.SALE,
  restock:     MOVEMENT_TYPES.RESTOCK,
  damaged:     MOVEMENT_TYPES.DAMAGE,
  spoiled:     MOVEMENT_TYPES.SPOILED,
  correction:  MOVEMENT_TYPES.CORRECTION,
  transfer:    MOVEMENT_TYPES.TRANSFER_OUT,    // generic transfer defaults to OUT
  transfer_out:MOVEMENT_TYPES.TRANSFER_OUT,
  transfer_in: MOVEMENT_TYPES.TRANSFER_IN,
  void:        MOVEMENT_TYPES.VOID_SALE,
  reversal:    MOVEMENT_TYPES.VOID_SALE,
}

/** Human-readable labels for the UI filter + badge. */
export const MOVEMENT_LABELS = {
  SALE:              'Sale',
  RESTOCK:           'Restock',
  DAMAGE:            'Damage',
  SPOILED:           'Spoiled',
  CORRECTION:        'Correction',
  TRANSFER_OUT:      'Transfer Out',
  TRANSFER_IN:       'Transfer In',
  VOID_SALE:         'Void',
  MANUAL_ADJUSTMENT: 'Manual Adjustment',
}

/** Tailwind badge classes per movement type. */
export const MOVEMENT_BADGE = {
  SALE:              'bg-blue-500/10 text-blue-300',
  RESTOCK:           'bg-green-500/10 text-green-300',
  DAMAGE:            'bg-red-500/10 text-red-300',
  SPOILED:           'bg-orange-500/10 text-orange-300',
  CORRECTION:        'bg-purple-500/10 text-purple-300',
  TRANSFER_OUT:      'bg-yellow-500/10 text-yellow-300',
  TRANSFER_IN:       'bg-teal-500/10 text-teal-300',
  VOID_SALE:         'bg-red-500/10 text-red-300',
  MANUAL_ADJUSTMENT: 'bg-slate-500/10 text-slate-300',
}

/**
 * Record a stock movement event.
 *
 * Called exclusively by adjustStock() in productService.js.
 * Accepts the original `reason` string and maps it to a canonical MOVEMENT_TYPE.
 *
 * @param {object} params
 * @param {string} params.productId
 * @param {string} params.productName   – denormalized for fast display
 * @param {string} params.eventType     – raw reason string from adjustStock caller
 * @param {number} params.quantity      – signed delta (negative = stock removed)
 * @param {string} [params.reason]      – free-text reason (same as eventType for now)
 * @param {string} [params.referenceId] – sale id, void id, etc.
 * @param {string} [params.createdBy]   – user identifier, defaults to 'system'
 */
export async function recordInventoryEvent({
  productId,
  productName = null,
  eventType,
  quantity,
  reason = null,
  referenceId = null,
  createdBy = 'system',
}) {
  const db = await dbPromise

  // Map raw reason → canonical type; fall back to MANUAL_ADJUSTMENT
  const canonicalType = REASON_TO_TYPE[eventType] ?? REASON_TO_TYPE[reason] ?? MOVEMENT_TYPES.MANUAL_ADJUSTMENT

  const event = {
    id:          crypto.randomUUID(),
    productId,
    productName,
    eventType:   canonicalType,
    quantity,
    reason:      reason ?? eventType,
    referenceId,
    createdBy,
    createdAt:   new Date().toISOString(),
  }

  await db.put('inventory_events', event)
  await enqueueSync({ action: 'CREATE', entity: 'INVENTORY_EVENT', payload: event, baseVersion: 1 })

  return event
}

/**
 * Fetch stock movements, optionally filtered by movement type.
 *
 * @param {object} opts
 * @param {string|null} opts.productId  – filter to one product
 * @param {string|null} opts.typeFilter – one of MOVEMENT_TYPES values, or null for all
 * @returns {Promise<object[]>} sorted newest-first
 */
export async function getStockMovements({ productId = null, typeFilter = null } = {}) {
  const db = await dbPromise
  let events

  if (productId) {
    events = await db.getAllFromIndex('inventory_events', 'by_product', productId)
  } else {
    events = await db.getAll('inventory_events')
  }

  if (typeFilter) {
    events = events.filter(e => e.eventType === typeFilter)
  }

  return events.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
}

/** @deprecated use getStockMovements() */
export async function getInventoryEvents(productId = null) {
  return getStockMovements({ productId })
}
