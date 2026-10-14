import { sqliteTable, text, integer, real, index } from 'drizzle-orm/sqlite-core';
export const stores = sqliteTable('stores', {
 id:text('id').primaryKey(), name:text('name').notNull(), retailer:text('retailer').notNull(), city:text('city').notNull(), address:text('address').notNull(), phone:text('phone').notNull(), ownerHash:text('owner_hash').notNull(), ownerIdentity:text('owner_identity'), createdAt:text('created_at').notNull(), updatedAt:text('updated_at').notNull(),
});
export const products = sqliteTable('products', {
 id:text('id').primaryKey(), storeId:text('store_id').notNull().references(()=>stores.id), name:text('name').notNull(), sku:text('sku').notNull(), category:text('category').notNull(), quantity:integer('quantity'), price:real('price'), offer:text('offer').notNull(), brand:text('brand').notNull().default(''), model:text('model').notNull().default(''), images:text('images').notNull().default('[]'), imageState:text('image_state').notNull().default('pending'), gtin:text('gtin').notNull().default(''), mpn:text('mpn').notNull().default(''), icecatId:text('icecat_id').notNull().default(''), photoBackup:text('photo_backup').notNull().default('[]'), version:integer('version').notNull().default(0),
}, t=>[index('idx_products_store').on(t.storeId)]);
export const imports=sqliteTable('imports', {
 id:text('id').primaryKey(),storeId:text('store_id').notNull().references(()=>stores.id),filename:text('filename').notNull(),objectKey:text('object_key').notNull(),count:integer('count').notNull(),createdAt:text('created_at').notNull(),
},t=>[index('idx_imports_store').on(t.storeId)]);
export const imageCache=sqliteTable('image_cache',{query:text('query').primaryKey(),images:text('images').notNull(),state:text('state').notNull(),updatedAt:text('updated_at').notNull()});
export const stockEvents=sqliteTable('stock_events',{id:text('id').primaryKey(),productId:text('product_id').notNull().references(()=>products.id,{onDelete:'cascade'}),delta:integer('delta').notNull(),beforeQty:integer('before_qty').notNull(),afterQty:integer('after_qty').notNull(),applied:integer('applied').notNull().default(0),createdAt:text('created_at').notNull()},t=>[index('idx_stock_events_product').on(t.productId)]);
