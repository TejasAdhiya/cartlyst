import { sqliteTable, text, integer, real, index } from 'drizzle-orm/sqlite-core';
export const stores = sqliteTable('stores', {
 id:text('id').primaryKey(), name:text('name').notNull(), retailer:text('retailer').notNull(), city:text('city').notNull(), address:text('address').notNull(), phone:text('phone').notNull(), ownerHash:text('owner_hash').notNull(), createdAt:text('created_at').notNull(), updatedAt:text('updated_at').notNull(),
});
export const products = sqliteTable('products', {
 id:text('id').primaryKey(), storeId:text('store_id').notNull().references(()=>stores.id), name:text('name').notNull(), sku:text('sku').notNull(), category:text('category').notNull(), quantity:integer('quantity'), price:real('price'), offer:text('offer').notNull(),
}, t=>[index('idx_products_store').on(t.storeId)]);
export const imports=sqliteTable('imports', {
 id:text('id').primaryKey(),storeId:text('store_id').notNull().references(()=>stores.id),filename:text('filename').notNull(),objectKey:text('object_key').notNull(),count:integer('count').notNull(),createdAt:text('created_at').notNull(),
},t=>[index('idx_imports_store').on(t.storeId)]);
