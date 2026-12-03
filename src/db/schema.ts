import { mysqlTable, varchar, int, double, timestamp, boolean, json, text, index } from 'drizzle-orm/mysql-core';

export const products = mysqlTable('products', {
  id: varchar('id', { length: 255 }).primaryKey(),
  kodeBarang: varchar('kode_barang', { length: 255 }).notNull(),
  namaBarang: varchar('nama_barang', { length: 255 }).notNull(),
  supplier: varchar('supplier', { length: 255 }).notNull(),
  hargaBeli: double('harga_beli').notNull(),
  hargaJual: double('harga_jual').notNull(),
  stokAwal: int('stok_awal').notNull(),
  stokBarang: int('stok_barang').default(0),
  terjual: int('terjual').default(0),
  color: varchar('color', { length: 255 }).notNull(),
  bc: varchar('bc', { length: 255 }).notNull(),
  kadarAir: varchar('kadar_air', { length: 255 }).notNull(),
  imageUrl: text('image_url'),
  seriesImageUrl: text('series_image_url'),
  durasi: varchar('durasi', { length: 255 }),
  gDia: varchar('g_dia', { length: 255 }),
  diameter: varchar('diameter', { length: 255 }),
  rating: double('rating'),
  reviewsCount: int('reviews_count'),
  allowDualPower: boolean('allow_dual_power').default(true),
  groupName: varchar('group_name', { length: 255 }),
  customCategory: varchar('custom_category', { length: 255 }),
  hideSpecs: boolean('hide_specs').default(false),
  notSoftlens: boolean('not_softlens').default(false),
  syncStock: boolean('sync_stock').default(true),
  description: varchar('description', { length: 1000 }),
  isFlashSale: boolean('is_flash_sale').default(false),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow().onUpdateNow(),
}, (table) => ({
  groupNameIdx: index('group_name_idx').on(table.groupName),
  kodeBarangIdx: index('kode_barang_idx').on(table.kodeBarang),
  createdAtIdx: index('created_at_idx').on(table.createdAt),
}));

export const incomingGoods = mysqlTable('incoming_goods', {
  id: varchar('id', { length: 255 }).primaryKey(),
  productId: varchar('product_id', { length: 255 }).notNull(),
  kodeBarang: varchar('kode_barang', { length: 255 }).notNull(),
  namaBarang: varchar('nama_barang', { length: 255 }).notNull(),
  qty: int('qty').notNull(),
  supplier: varchar('supplier', { length: 255 }),
  tanggal: timestamp('tanggal').defaultNow(),
}, (table) => ({
  productIdIdx: index('incoming_goods_product_id_idx').on(table.productId),
}));

export const sales = mysqlTable('sales', {
  id: varchar('id', { length: 255 }).primaryKey(),
  productId: varchar('product_id', { length: 255 }).notNull(),
  kodeBarang: varchar('kode_barang', { length: 255 }).notNull(),
  namaBarang: varchar('nama_barang', { length: 255 }).notNull(),
  qty: int('qty').notNull(),
  totalHarga: double('total_harga').notNull(),
  tanggalOrder: varchar('tanggal_order', { length: 255 }),
  channel: varchar('channel', { length: 255 }),
  noPesanan: varchar('no_pesanan', { length: 255 }),
  noResi: varchar('no_resi', { length: 255 }),
  namaEkspedisi: varchar('nama_ekspedisi', { length: 255 }),
  hpp: double('hpp'),
  totalHpp: double('total_hpp'),
  laba: double('laba'),
  tanggal: timestamp('tanggal').defaultNow(),
}, (table) => ({
  productIdIdx: index('sales_product_id_idx').on(table.productId),
  tanggalIdx: index('sales_tanggal_idx').on(table.tanggal),
}));

export const salesDs = mysqlTable('sales_ds', {
  id: varchar('id', { length: 255 }).primaryKey(),
  kodeSupplier: varchar('kode_supplier', { length: 255 }).notNull(),
  tanggalOrder: varchar('tanggal_order', { length: 255 }).notNull(),
  channel: varchar('channel', { length: 255 }).notNull(),
  noPesanan: varchar('no_pesanan', { length: 255 }).notNull(),
  noResi: varchar('no_resi', { length: 255 }).notNull(),
  namaPelanggan: varchar('nama_pelanggan', { length: 255 }).notNull(),
  alamatPelanggan: varchar('alamat_pelanggan', { length: 500 }).notNull(),
  namaProduk: varchar('nama_produk', { length: 255 }).notNull(),
  qty: int('qty').notNull(),
  hpp: double('hpp').notNull(),
  totalPenjualan: double('total_penjualan').notNull(),
  ongkosKirim: double('ongkos_kirim').notNull(),
  laba: double('laba').notNull(),
  tanggal: timestamp('tanggal').defaultNow(),
});

export const iklan = mysqlTable('iklan', {
  id: varchar('id', { length: 255 }).primaryKey(),
  tanggal: varchar('tanggal', { length: 255 }).notNull(),
  totalPembayaran: double('total_pembayaran').notNull(),
  noPesanan: varchar('no_pesanan', { length: 255 }).notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const weeklySales = mysqlTable('weekly_sales', {
  id: varchar('id', { length: 255 }).primaryKey(),
  tahun: int('tahun').notNull(),
  bulan: int('bulan').notNull(),
  minggu: int('minggu').notNull(),
  tanggalStart: double('tanggal_start').notNull(),
  tanggalEnd: double('tanggal_end').notNull(),
  profit: double('profit').notNull(),
  profitDS: double('profit_ds').notNull(),
  totalProfit: double('total_profit').notNull(),
  iklan: double('iklan').notNull(),
  roi: double('roi').notNull(),
  hpp: double('hpp').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const storefrontBanners = mysqlTable('storefront_banners', {
  id: varchar('id', { length: 255 }).primaryKey(),
  imageUrl: text('image_url').notNull(),
  linkUrl: varchar('link_url', { length: 500 }),
  createdAt: timestamp('created_at').defaultNow(),
});

export const settings = mysqlTable('settings', {
  id: varchar('id', { length: 255 }).primaryKey(),
  announcementTexts: json('announcement_texts').notNull(),
  logoText: varchar('logo_text', { length: 255 }).notNull(),
  logoUrl: text('logo_url'),
  footerAboutText: varchar('footer_about_text', { length: 1000 }).notNull(),
  browserTitle: varchar('browser_title', { length: 255 }),
  faviconUrl: text('favicon_url'),
  updatedAt: timestamp('updated_at').defaultNow().onUpdateNow(),
});

export const reviews = mysqlTable('reviews', {
  id: varchar('id', { length: 255 }).primaryKey(),
  productId: varchar('product_id', { length: 255 }).notNull(),
  reviewerName: varchar('reviewer_name', { length: 255 }).notNull(),
  rating: int('rating').notNull(),
  comment: text('comment'),
  photoUrl: text('photo_url'),
  isPinned: boolean('is_pinned').default(false),
  createdAt: timestamp('created_at').defaultNow(),
});

export const shopeeAnalyticsPeriods = mysqlTable('shopee_analytics_periods', {
  periodId: varchar('period_id', { length: 32 }).primaryKey(),
  month: int('month').notNull(),
  year: int('year').notNull(),
  label: varchar('label', { length: 120 }).notNull(),
  totalGmv: double('total_gmv').notNull(),
  netIncome: double('net_income').notNull(),
  totalDeductions: double('total_deductions').notNull(),
  totalCogs: double('total_cogs').notNull(),
  adSpend: double('ad_spend').notNull(),
  netProfit: double('net_profit').notNull(),
  roas: double('roas').notNull(),
  profitMargin: double('profit_margin').notNull(),
  payloadJson: text('payload_json').notNull(),
  updatedAt: varchar('updated_at', { length: 64 }).notNull(),
});

export const shopeeAnalyticsMasterCogs = mysqlTable('shopee_analytics_master_cogs', {
  id: varchar('id', { length: 255 }).primaryKey(),
  sku: varchar('sku', { length: 255 }).notNull(),
  parentSku: varchar('parent_sku', { length: 255 }).notNull(),
  productName: varchar('product_name', { length: 500 }).notNull(),
  category: varchar('category', { length: 255 }).notNull(),
  sellingPrice: double('selling_price').default(0),
  hpp: double('hpp').default(0),
  updatedAt: varchar('updated_at', { length: 64 }).notNull(),
}, (table) => ({
  skuIdx: index('shopee_master_sku_idx').on(table.sku),
}));

