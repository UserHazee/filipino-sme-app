import { openDB } from 'idb'

export const dbPromise = openDB('sme-db', 8, {
    upgrade(db, oldVersion, newVersion, transaction) {
        if (!db.objectStoreNames.contains('products')) {
            db.createObjectStore('products', { keyPath: 'id' })
        }

        if (!db.objectStoreNames.contains('sales')) {
            db.createObjectStore('sales', { keyPath: 'id' })
        }

        if (!db.objectStoreNames.contains('syncQueue')) {
            db.createObjectStore('syncQueue', { keyPath: 'id', autoIncrement: true })
        }

        if (!db.objectStoreNames.contains('expenses')) {
            db.createObjectStore('expenses', { keyPath: 'id' })
        }

        if (!db.objectStoreNames.contains('daily_closings')) {
            db.createObjectStore('daily_closings', { keyPath: 'date' })
        }

        if (!db.objectStoreNames.contains('inventory_events')) {
            const store = db.createObjectStore('inventory_events', { keyPath: 'id' })
            store.createIndex('by_product',   'productId',   { unique: false })
            store.createIndex('by_createdAt', 'createdAt',   { unique: false })
            store.createIndex('by_reference', 'referenceId', { unique: false })
            store.createIndex('by_type',      'eventType',   { unique: false })
        } else {
            // Store exists from an earlier version — add any missing indexes
            const store = transaction.objectStore('inventory_events')
            if (!store.indexNames.contains('by_product'))   store.createIndex('by_product',   'productId',   { unique: false })
            if (!store.indexNames.contains('by_createdAt')) store.createIndex('by_createdAt', 'createdAt',   { unique: false })
            if (!store.indexNames.contains('by_reference')) store.createIndex('by_reference', 'referenceId', { unique: false })
            if (!store.indexNames.contains('by_type'))      store.createIndex('by_type',      'eventType',   { unique: false })
        }

        // v8: add cloud_synced index on sales for efficient pending-sync queries
        if (db.objectStoreNames.contains('sales') && oldVersion < 8) {
            const salesStore = transaction.objectStore('sales')
            if (!salesStore.indexNames.contains('by_cloud_synced')) {
                salesStore.createIndex('by_cloud_synced', 'cloud_synced', { unique: false })
            }
        }
    },
})

