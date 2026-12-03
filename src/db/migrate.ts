import mysql from 'mysql2/promise';
import 'dotenv/config';

async function migrate() {
  if (!process.env.DATABASE_URL) {
    console.error('DATABASE_URL is missing');
    return;
  }

  let dbUrl = process.env.DATABASE_URL;
  if (dbUrl && dbUrl.includes('@localhost')) {
    dbUrl = dbUrl.replace('@localhost', '@127.0.0.1');
    console.log('Mapping localhost to 127.0.0.1 in database URL for faster IPv4 loopback connection.');
  }
  const connection = await mysql.createConnection(dbUrl);
  console.log('Connected to MySQL...');

  const tables = [
    `CREATE TABLE IF NOT EXISTS products (
      id VARCHAR(255) PRIMARY KEY,
      kode_barang VARCHAR(255) NOT NULL,
      nama_barang VARCHAR(255) NOT NULL,
      supplier VARCHAR(255) NOT NULL,
      harga_beli DOUBLE NOT NULL,
      harga_jual DOUBLE NOT NULL,
      stok_awal INT NOT NULL,
      stok_barang INT DEFAULT 0,
      terjual INT DEFAULT 0,
      color VARCHAR(255) NOT NULL,
      bc VARCHAR(255) NOT NULL,
      kadar_air VARCHAR(255) NOT NULL,
      image_url VARCHAR(500),
      series_image_url VARCHAR(500),
      durasi VARCHAR(255),
      g_dia VARCHAR(255),
      diameter VARCHAR(255),
      rating DOUBLE,
      reviews_count INT,
      allow_dual_power BOOLEAN DEFAULT TRUE,
      group_name VARCHAR(255),
      custom_category VARCHAR(255),
      hide_specs BOOLEAN DEFAULT FALSE,
      not_softlens BOOLEAN DEFAULT FALSE,
      description VARCHAR(1000),
      is_flash_sale BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS incoming_goods (
      id VARCHAR(255) PRIMARY KEY,
      product_id VARCHAR(255) NOT NULL,
      kode_barang VARCHAR(255) NOT NULL,
      nama_barang VARCHAR(255) NOT NULL,
      qty INT NOT NULL,
      supplier VARCHAR(255),
      tanggal TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS sales (
      id VARCHAR(255) PRIMARY KEY,
      product_id VARCHAR(255) NOT NULL,
      kode_barang VARCHAR(255) NOT NULL,
      nama_barang VARCHAR(255) NOT NULL,
      qty INT NOT NULL,
      total_harga DOUBLE NOT NULL,
      tanggal_order VARCHAR(255),
      channel VARCHAR(255),
      no_pesanan VARCHAR(255),
      no_resi VARCHAR(255),
      nama_ekspedisi VARCHAR(255),
      hpp DOUBLE,
      total_hpp DOUBLE,
      laba DOUBLE,
      tanggal TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS sales_ds (
      id VARCHAR(255) PRIMARY KEY,
      kode_supplier VARCHAR(255) NOT NULL,
      tanggal_order VARCHAR(255) NOT NULL,
      channel VARCHAR(255) NOT NULL,
      no_pesanan VARCHAR(255) NOT NULL,
      no_resi VARCHAR(255) NOT NULL,
      nama_pelanggan VARCHAR(255) NOT NULL,
      alamat_pelanggan VARCHAR(500) NOT NULL,
      nama_produk VARCHAR(255) NOT NULL,
      qty INT NOT NULL,
      hpp DOUBLE NOT NULL,
      total_penjualan DOUBLE NOT NULL,
      ongkos_kirim DOUBLE NOT NULL,
      laba DOUBLE NOT NULL,
      tanggal TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS iklan (
      id VARCHAR(255) PRIMARY KEY,
      tanggal VARCHAR(255) NOT NULL,
      total_pembayaran DOUBLE NOT NULL,
      no_pesanan VARCHAR(255) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS weekly_sales (
      id VARCHAR(255) PRIMARY KEY,
      tahun INT NOT NULL,
      bulan INT NOT NULL,
      minggu INT NOT NULL,
      tanggal_start DOUBLE NOT NULL,
      tanggal_end DOUBLE NOT NULL,
      profit DOUBLE NOT NULL,
      profit_ds DOUBLE NOT NULL,
      total_profit DOUBLE NOT NULL,
      iklan DOUBLE NOT NULL,
      roi DOUBLE NOT NULL,
      hpp DOUBLE NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS storefront_banners (
      id VARCHAR(255) PRIMARY KEY,
      image_url VARCHAR(500) NOT NULL,
      link_url VARCHAR(500),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS settings (
      id VARCHAR(255) PRIMARY KEY,
      announcement_texts JSON NOT NULL,
      logo_text VARCHAR(255) NOT NULL,
      logo_url VARCHAR(500),
      footer_about_text VARCHAR(1000) NOT NULL,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS reviews (
      id VARCHAR(255) PRIMARY KEY,
      product_id VARCHAR(255) NOT NULL,
      reviewer_name VARCHAR(255) NOT NULL,
      rating INT NOT NULL,
      comment TEXT,
      photo_url TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`,
    `CREATE TABLE IF NOT EXISTS shopee_analytics_periods (
      period_id VARCHAR(32) PRIMARY KEY,
      month INT NOT NULL,
      year INT NOT NULL,
      label VARCHAR(120) NOT NULL,
      total_gmv DOUBLE NOT NULL,
      net_income DOUBLE NOT NULL,
      total_deductions DOUBLE NOT NULL,
      total_cogs DOUBLE NOT NULL,
      ad_spend DOUBLE NOT NULL,
      net_profit DOUBLE NOT NULL,
      roas DOUBLE NOT NULL,
      profit_margin DOUBLE NOT NULL,
      payload_json LONGTEXT NOT NULL,
      updated_at VARCHAR(64) NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS shopee_analytics_master_cogs (
      id VARCHAR(255) PRIMARY KEY,
      sku VARCHAR(255) NOT NULL,
      parent_sku VARCHAR(255) NOT NULL,
      product_name VARCHAR(500) NOT NULL,
      category VARCHAR(255) NOT NULL,
      selling_price DOUBLE DEFAULT 0,
      hpp DOUBLE DEFAULT 0,
      updated_at VARCHAR(64) NOT NULL
    )`
  ];

  for (const sql of tables) {
    console.log('Executing:', sql.substring(0, 50) + '...');
    await connection.execute(sql);
  }

  // Safe ALTER TABLE updates for existing database instances to auto-inject missing columns
  const alters = [
    `ALTER TABLE settings ADD COLUMN browser_title VARCHAR(255) NULL`,
    `ALTER TABLE settings ADD COLUMN favicon_url VARCHAR(500) NULL`,
    `ALTER TABLE products MODIFY COLUMN image_url MEDIUMTEXT NULL`,
    `ALTER TABLE products ADD COLUMN series_image_url MEDIUMTEXT NULL`,
    `ALTER TABLE settings MODIFY COLUMN logo_url MEDIUMTEXT NULL`,
    `ALTER TABLE settings MODIFY COLUMN favicon_url MEDIUMTEXT NULL`,
    `ALTER TABLE storefront_banners MODIFY COLUMN image_url MEDIUMTEXT NOT NULL`,
    `ALTER TABLE products ADD COLUMN durasi VARCHAR(255) NULL`,
    `ALTER TABLE products ADD COLUMN g_dia VARCHAR(255) NULL`,
    `ALTER TABLE products ADD COLUMN diameter VARCHAR(255) NULL`,
    `ALTER TABLE products ADD COLUMN rating DOUBLE NULL`,
    `ALTER TABLE products ADD COLUMN reviews_count INT NULL`,
    `ALTER TABLE products ADD COLUMN allow_dual_power TINYINT(1) DEFAULT 1 NULL`,
    `ALTER TABLE products ADD COLUMN group_name VARCHAR(255) NULL`,
    `ALTER TABLE products ADD COLUMN custom_category VARCHAR(255) NULL`,
    `ALTER TABLE products ADD COLUMN hide_specs TINYINT(1) DEFAULT 0 NULL`,
    `ALTER TABLE products ADD COLUMN not_softlens TINYINT(1) DEFAULT 0 NULL`,
    `ALTER TABLE products ADD COLUMN description VARCHAR(1000) NULL`,
    `ALTER TABLE products ADD COLUMN is_flash_sale TINYINT(1) DEFAULT 0 NULL`,
    `ALTER TABLE shopee_analytics_periods MODIFY COLUMN payload_json LONGTEXT NOT NULL`
  ];

  for (const sql of alters) {
    try {
      console.log('Running passive upgrade:', sql.substring(0, 50) + '...');
      await connection.execute(sql);
    } catch (err: any) {
      // Column may already exist, skip gracefully
    }
  }

  console.log('Migration completed successfully!');
  await connection.end();
}

migrate().catch(console.error);
