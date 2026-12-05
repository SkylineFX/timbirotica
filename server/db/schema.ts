import {
  sqliteTable,
  text,
  integer,
  index,
  uniqueIndex,
  type AnySQLiteColumn,
  real
} from 'drizzle-orm/sqlite-core'
import { relations } from 'drizzle-orm'

export const users = sqliteTable('users', {
  id: integer().primaryKey({ autoIncrement: true }),
  firstName: text('first_name').notNull(),
  lastName: text('last_name').notNull().default(''),
  phone: text(), // national format 0XXXXXXXXX; nullable for OAuth signups & pre-existing rows
  email: text().notNull().unique(),
  password: text().notNull(),
  role: text().notNull().default('user'),
  emailVerifiedAt: integer('email_verified_at', { mode: 'timestamp' }),
  createdAt: integer({ mode: 'timestamp' }).notNull()
})

export const categories = sqliteTable(
  'categories',
  {
    id: integer().primaryKey({ autoIncrement: true }),
    name: text().notNull(),
    slug: text().notNull().unique(), // the category page's address
    parentId: integer('parent_id').references((): AnySQLiteColumn => categories.id),
    image: text()
  },
  (t) => [index('categories_parent_id_idx').on(t.parentId), index('categories_slug_idx').on(t.slug)]
)

export const brands = sqliteTable('brands', {
  id: integer().primaryKey({ autoIncrement: true }),
  name: text().notNull(),
  slug: text().notNull().unique(),
  description: text(),
  image: text()
})

// The order_items_snapshot trigger (migration 0004) reads this table. A
// migration that rebuilds it must drop that trigger first and create it again
// afterwards, in the same file: SQLite refuses to rename the new table while a
// trigger names the old one, and test/scripts/migrations.test.ts fails.
export const products = sqliteTable(
  'products',
  {
    id: integer().primaryKey({ autoIncrement: true }),
    name: text().notNull(),
    slug: text().notNull().unique(),
    sku: text(),
    description: text(),
    price: real().notNull(),
    categoryId: integer('category_id').references(() => categories.id),
    brandId: integer('brand_id').references(() => brands.id),
    images: text('images', { mode: 'json' }).$type<string[]>(),
    stock: integer().notNull().default(1),
    isRecommended: integer({ mode: 'boolean' }).default(false),
    createdAt: integer('created_at', { mode: 'timestamp' }).notNull()
  },
  (t) => [
    // Avoid full table scans on catalog pages, brand pages and homepage carousels
    // (D1 bills every row inspected). Plain (non-partial) index on isRecommended
    // because Drizzle binds `true` as a parameter, which a partial index can't match.
    index('products_category_id_idx').on(t.categoryId),
    index('products_brand_id_idx').on(t.brandId),
    index('products_is_recommended_idx').on(t.isRecommended)
  ]
)

export const productsRelations = relations(products, ({ one }) => ({
  category: one(categories, {
    fields: [products.categoryId],
    references: [categories.id]
  }),
  brand: one(brands, {
    fields: [products.brandId],
    references: [brands.id]
  })
}))

export const categoriesRelations = relations(categories, ({ one, many }) => ({
  products: many(products),
  parent: one(categories, {
    fields: [categories.parentId],
    references: [categories.id],
    relationName: 'categories_parent'
  }),
  children: many(categories, {
    relationName: 'categories_parent'
  })
}))

export const brandsRelations = relations(brands, ({ many }) => ({
  products: many(products)
}))

export const carts = sqliteTable('carts', {
  id: integer().primaryKey({ autoIncrement: true }),
  userId: integer('user_id')
    .references(() => users.id)
    .unique(), // Intentionally unique for 1:1 user-cart
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).notNull()
})

export const cartItems = sqliteTable(
  'cart_items',
  {
    id: integer().primaryKey({ autoIncrement: true }),
    cartId: integer('cart_id')
      .references(() => carts.id)
      .notNull(),
    productId: integer('product_id')
      .references(() => products.id)
      .notNull(),
    quantity: integer().notNull().default(1)
  },
  (t) => [
    index('cart_items_cart_id_idx').on(t.cartId),
    // One line per product. Adding to the cart (buildCartAdds) relies on it.
    uniqueIndex('cart_items_cart_id_product_id_unique').on(t.cartId, t.productId)
  ]
)

// One row for each guest cart added to an account's cart, named by the id the
// browser gave that cart. The same guest cart sent again (its answer was lost,
// or the page reloaded) finds its row and adds nothing (see buildGuestCartMove).
export const guestCartMoves = sqliteTable('guest_cart_moves', {
  token: text().primaryKey(),
  cartId: integer('cart_id')
    .references(() => carts.id)
    .notNull(),
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull()
})

export const cartsRelations = relations(carts, ({ one, many }) => ({
  user: one(users, {
    fields: [carts.userId],
    references: [users.id]
  }),
  items: many(cartItems)
}))

export const cartItemsRelations = relations(cartItems, ({ one }) => ({
  cart: one(carts, {
    fields: [cartItems.cartId],
    references: [carts.id]
  }),
  product: one(products, {
    fields: [cartItems.productId],
    references: [products.id]
  })
}))

export const favorites = sqliteTable(
  'favorites',
  {
    id: integer().primaryKey({ autoIncrement: true }),
    userId: integer('user_id')
      .references(() => users.id)
      .notNull(),
    productId: integer('product_id')
      .references(() => products.id)
      .notNull(),
    createdAt: integer('created_at', { mode: 'timestamp' }).notNull()
  },
  (t) => [
    index('favorites_user_id_idx').on(t.userId),
    // Each product once per user. Saving a favorite (saveFavorite) relies on it.
    uniqueIndex('favorites_user_id_product_id_unique').on(t.userId, t.productId)
  ]
)

export const favoritesRelations = relations(favorites, ({ one }) => ({
  user: one(users, {
    fields: [favorites.userId],
    references: [users.id]
  }),
  product: one(products, {
    fields: [favorites.productId],
    references: [products.id]
  })
}))

export const addresses = sqliteTable(
  'addresses',
  {
    id: integer().primaryKey({ autoIncrement: true }),
    userId: integer('user_id')
      .references(() => users.id)
      .notNull(),
    firstName: text('first_name').notNull(),
    lastName: text('last_name').notNull().default(''),
    phone: text().notNull(),
    street: text().notNull(),
    city: text().notNull(),
    county: text().notNull(),
    postalCode: text(),
    isDefaultShipping: integer({ mode: 'boolean' }).default(false),
    createdAt: integer('created_at', { mode: 'timestamp' }).notNull()
  },
  (t) => [index('addresses_user_id_idx').on(t.userId)]
)

export const addressesRelations = relations(addresses, ({ one }) => ({
  user: one(users, {
    fields: [addresses.userId],
    references: [users.id]
  })
}))

export const orders = sqliteTable(
  'orders',
  {
    id: integer().primaryKey({ autoIncrement: true }),
    userId: integer('user_id')
      .references(() => users.id)
      .notNull(),
    orderNumber: text('order_number').notNull().unique(),
    total: real().notNull(),
    status: text().notNull().default('processing'),
    shippingMethod: text('shipping_method').notNull().default('courier'),
    paymentMethod: text('payment_method').notNull().default('transfer'),
    shippingCost: real('shipping_cost').notNull().default(0),
    shippingAddressSnapshot: text('shipping_address_snapshot'),
    billingAddressSnapshot: text('billing_address_snapshot'),
    // Server-side proof of T&C consent at order time (B2C requirement). Nullable
    // for orders placed before this column existed.
    termsAcceptedAt: integer('terms_accepted_at', { mode: 'timestamp' }),
    // The VAT rate (percent) included in the order's prices, which its proforma
    // splits out. New orders save VAT_RATE. The default is the rate of every
    // order placed before this column existed. Never change it: a new default
    // makes db:generate rebuild the table.
    vatRate: integer('vat_rate').notNull().default(21),
    // The id the checkout gives an order attempt. A retry of a request whose
    // answer was lost finds the order saved under it and answers with that
    // order. NULL for orders placed before it existed, or from older pages.
    clientToken: text('client_token'),
    // When the customer's confirmation email (with the proforma) was last sent.
    // NULL: not sent yet, or every try failed; the admin order page then shows a
    // warning. Orders placed before this column existed were set to their
    // creation time by migration 0006.
    confirmationSentAt: integer('confirmation_sent_at', { mode: 'timestamp' }),
    createdAt: integer('created_at', { mode: 'timestamp' }).notNull()
  },
  (t) => [
    index('orders_user_id_idx').on(t.userId),
    uniqueIndex('orders_client_token_unique').on(t.clientToken),
    // The admin's pending count, and its order list filtered by status.
    index('orders_status_created_at_idx').on(t.status, t.createdAt)
  ]
)

export const orderItems = sqliteTable(
  'order_items',
  {
    id: integer().primaryKey({ autoIncrement: true }),
    orderId: integer('order_id')
      .references(() => orders.id)
      .notNull(),
    productId: integer('product_id')
      .references(() => products.id)
      .notNull(),
    quantity: integer().notNull(),
    priceAtBuy: real('price_at_buy').notNull(),
    // The product as it was when the order was placed. The database fills these
    // itself: the order_items_snapshot trigger (migration 0004) copies them from
    // the product as each line is saved, in the same transaction, whatever code
    // saves it. NULL in lines saved before that migration ran. The trigger isn't
    // in this file: a migration that rebuilds this table drops it, and
    // test/scripts/migrations.test.ts then fails.
    productName: text('product_name'),
    productSku: text('product_sku'),
    productImage: text('product_image')
  },
  (t) => [index('order_items_order_id_idx').on(t.orderId)]
)

export const ordersRelations = relations(orders, ({ one, many }) => ({
  user: one(users, {
    fields: [orders.userId],
    references: [users.id]
  }),
  items: many(orderItems)
}))

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, {
    fields: [orderItems.orderId],
    references: [orders.id]
  }),
  product: one(products, {
    fields: [orderItems.productId],
    references: [products.id]
  })
}))

export const billingAddresses = sqliteTable(
  'billing_addresses',
  {
    id: integer().primaryKey({ autoIncrement: true }),
    userId: integer('user_id')
      .references(() => users.id)
      .notNull(),
    companyName: text('company_name').notNull(),
    cui: text('cui').notNull(),
    hasRo: integer('has_ro', { mode: 'boolean' }).default(false),
    onrc: text('onrc'),
    bankName: text('bank_name'),
    iban: text('iban'),
    // Contact phone for this billing record (national format 0XXXXXXXXX). Nullable
    // for pre-existing rows; the form requires it for new/updated billing addresses.
    phone: text('phone'),
    street: text('street').notNull(),
    city: text('city').notNull(),
    county: text('county').notNull(),
    isDefaultBilling: integer('is_default_billing', { mode: 'boolean' }).default(false),
    createdAt: integer('created_at', { mode: 'timestamp' }).notNull()
  },
  (t) => [index('billing_addresses_user_id_idx').on(t.userId)]
)

export const billingAddressesRelations = relations(billingAddresses, ({ one }) => ({
  user: one(users, {
    fields: [billingAddresses.userId],
    references: [users.id]
  })
}))

export const passwordResetTokens = sqliteTable(
  'password_reset_tokens',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id),
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: integer('expires_at').notNull(),
    createdAt: integer('created_at').notNull()
  },
  (t) => [index('password_reset_tokens_user_id_idx').on(t.userId)]
)

export const emailVerificationTokens = sqliteTable(
  'email_verification_tokens',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id),
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: integer('expires_at').notNull(),
    createdAt: integer('created_at').notNull()
  },
  (t) => [index('email_verification_tokens_user_id_idx').on(t.userId)]
)

export const counties = sqliteTable('counties', {
  id: integer().primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull()
})

export const cities = sqliteTable(
  'cities',
  {
    id: integer().primaryKey(),
    countyId: integer('county_id')
      .references(() => counties.id)
      .notNull(),
    name: text('name').notNull()
  },
  (t) => [index('cities_county_id_idx').on(t.countyId)]
)

export const countiesRelations = relations(counties, ({ many }) => ({
  cities: many(cities)
}))

export const citiesRelations = relations(cities, ({ one }) => ({
  county: one(counties, {
    fields: [cities.countyId],
    references: [counties.id]
  })
}))
