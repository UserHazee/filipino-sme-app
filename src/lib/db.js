import { openDB } from 'idb'

export const dbPromise = openDB('sme-db', 4, {
    upgrade(db) {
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
    },
})