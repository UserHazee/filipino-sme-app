import { dbPromise } from '../../../lib/db'

export async function addProduct(product) {
    const db = await dbPromise
    return db.put('products', product)
}

export async function getProducts() {
    const db = await dbPromise
    return db.getAll('products')
}