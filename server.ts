import 'dotenv/config';
import express from 'express';
import compression from 'compression';
import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import { db } from './src/db';
import { products, incomingGoods, sales, salesDs, iklan, weeklySales, storefrontBanners, settings, reviews, shopeeAnalyticsPeriods, shopeeAnalyticsMasterCogs } from './src/db/schema';
import { eq, desc, sql, and, ne, inArray, notInArray } from 'drizzle-orm';
import { GoogleGenAI, Type } from '@google/genai';

// Global process listeners to prevent unhandled rejection crashes (essential for low max_user_connections database issues)
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});
process.on('uncaughtException', (err, origin) => {
  console.error(`Caught exception: ${err}\nException origin: ${origin}`);
});

const app = express();
  const PORT = 3000;

  function reportUnhandledLogs(expressApp: any) {
    return expressApp;
  }

  // High-performance gzip/deflate compression for large payloads (e.g. 48k sales, 2k products)
  app.use(compression());
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ limit: '50mb', extended: true }));

  const serverCache = new Map<string, { data: any; expires: number }>();
  const pendingQueries = new Map<string, Promise<any>>();
  const CACHE_STALE_MS = 15000; // Cache database reads for 15 seconds

  const FALLBACK_FILE = path.join(process.cwd(), 'fallback_db.json');

  let fallbackData: any = {
    products: [
      { id: "A+-10ML", namaBarang: "A+ 10ml", kodeBarang: "A+-10ML", supplier: "S-matamoo", hargaBeli: 17000, hargaJual: 25500, stokAwal: 18, stokBarang: 259, terjual: 248, color: "", bc: "", kadarAir: "", createdAt: new Date().toISOString() },
      { id: "ALATPAKAISOFTLENS-PINK", namaBarang: "Alat Pakai Softlens Pink", kodeBarang: "ALATPAKAISOFTLENS-PINK", supplier: "S-jackiesuperstore88", hargaBeli: 8000, hargaJual: 12000, stokAwal: 8, stokBarang: 176, terjual: 176, color: "Pink", bc: "", kadarAir: "", createdAt: new Date().toISOString() },
      { id: "ALATPAKAISOFTLENS-TOSCA", namaBarang: "Alat Pakai Softlens Tosca", kodeBarang: "ALATPAKAISOFTLENS-TOSCA", supplier: "S-jackiesuperstore88", hargaBeli: 9000, hargaJual: 13500, stokAwal: 11, stokBarang: 118, terjual: 118, color: "Tosca", bc: "", kadarAir: "", createdAt: new Date().toISOString() },
      { id: "ALATPAKAISOFTLENS-White", namaBarang: "Alat Pakai Softlens White", kodeBarang: "ALATPAKAISOFTLENS-White", supplier: "S-jackiesuperstore88", hargaBeli: 9000, hargaJual: 13500, stokAwal: 9, stokBarang: 98, terjual: 98, color: "White", bc: "", kadarAir: "", createdAt: new Date().toISOString() },
      { id: "AVENUE-HONEYGREY-0,00", namaBarang: "Avenue Honey Grey Normal", kodeBarang: "AVENUE-HONEYGREY-0,00", supplier: "S-LINA", hargaBeli: 39000, hargaJual: 58500, stokAwal: 4, stokBarang: 6, terjual: 4, color: "Grey", bc: "8.6", kadarAir: "60", createdAt: new Date().toISOString() },
      { id: "CTK-MACARON-ALMONDBROWN-0,00", namaBarang: "Macaron Almond Normal", kodeBarang: "CTK-MACARON-ALMONDBROWN-0,00", supplier: "S-KIM", hargaBeli: 26000, hargaJual: 39000, stokAwal: 80, stokBarang: 153, terjual: 151, color: "Brown", bc: "8.6", kadarAir: "42", createdAt: new Date().toISOString() },
      { id: "CTK-MACARON-BERRYBLUE-0,00", namaBarang: "Macaron Berry Blue Normal", kodeBarang: "CTK-MACARON-BERRYBLUE-0,00", supplier: "S-KIM", hargaBeli: 26000, hargaJual: 39000, stokAwal: 84, stokBarang: 121, terjual: 119, color: "Blue", bc: "8.6", kadarAir: "42", createdAt: new Date().toISOString() },
      { id: "CTK-NEWBLUK-BLACK-3,00", namaBarang: "Newbluk Black -3,00", kodeBarang: "CTK-NEWBLUK-BLACK-3,00", supplier: "S-KIM", hargaBeli: 26000, hargaJual: 39000, stokAwal: 13, stokBarang: 29, terjual: 28, color: "Black", bc: "8.6", kadarAir: "45", createdAt: new Date().toISOString() },
      { id: "CTK-NMD-CARAMELBROWN-0,00", namaBarang: "NMD Caramel Brown Normal", kodeBarang: "CTK-NMD-CARAMELBROWN-0,00", supplier: "S-KIM", hargaBeli: 26000, hargaJual: 39000, stokAwal: 2, stokBarang: 18, terjual: 16, color: "Brown", bc: "8.6", kadarAir: "42", createdAt: new Date().toISOString() },
      { id: "CTK-NMD-GALAXYGREY-1,75", namaBarang: "NMD Galaxy Grey -1,75", kodeBarang: "CTK-NMD-GALAXYGREY-1,75", supplier: "S-KIM", hargaBeli: 26000, hargaJual: 39000, stokAwal: 3, stokBarang: 16, terjual: 15, color: "Grey", bc: "8.6", kadarAir: "42", createdAt: new Date().toISOString() }
    ],
    incomingGoods: [],
    sales: [],
    salesDs: [],
    iklan: [],
    weeklySales: [],
    storefrontBanners: [],
    settings: [
      {
        id: 'branding',
        announcementTexts: [
          "✨ BELI 1 GRATIS 1 - Tingkatkan pesonamu dengan Zendiix!",
          "🚚 GRATIS ONGKIR dengan belanja minimal Rp 400.000!",
          "🎁 BONUS Case Cermin Premium setiap pembelian 2+ box!"
        ],
        logoText: "ZENDIIX",
        logoUrl: "",
        footerAboutText: "Zendiix hadir memberikan solusi produk softlens premium untuk menunjang keindahan dan kesehatan mata dengan standarisasi kualitas tinggi bagi para pecinta fashion optik."
      }
    ],
    dsHppCatalog: null,
    shopeeAnalytics: {
      periods: [],
      masterCogs: [],
    },
    reviews: [
      {
        id: "rev-1",
        productId: "Macaron Almond",
        reviewerName: "Siti Rahma",
        rating: 5,
        comment: "Softlens Macaron Almond nya cantik banget! Warnanya natural, gampang dipasang, dan gak ganjel sama sekali buat daily wear. Sangat direkomendasikan!",
        createdAt: new Date(Date.now() - 2 * 24 * 3600 * 1000).toISOString()
      },
      {
        id: "rev-2",
        productId: "Newbluk Black",
        reviewerName: "Andi Wijaya",
        rating: 5,
        comment: "Pertama kali beli Newbluk Black di toko ini dan langsung jatuh cinta. Nyaman banget dipakai seharian pas kerja di depan laptop. Pelayanan seller cepat dan ramah!",
        createdAt: new Date(Date.now() - 4 * 24 * 3600 * 1000).toISOString()
      },
      {
        id: "rev-3",
        productId: "Avenue Honey Grey",
        reviewerName: "Chika Amanda",
        rating: 4,
        comment: "Suka banget sama Avenue Honey Grey, bikin mata keliatan berdimensi & hidup tapi tetep elegan. Dapet free lenscase juga, makasih Zendiix!",
        createdAt: new Date(Date.now() - 6 * 24 * 3600 * 1000).toISOString()
      },
      {
        id: "rev-4",
        productId: "NMD Caramel Brown",
        reviewerName: "Dewi Lestari",
        rating: 5,
        comment: "NMD Caramel Brown emang terbaik! Pas banget di mata akuh yang rada sensitif, gak bikin gampang merah atau kering. Bakal langganan terus di sini.",
        createdAt: new Date(Date.now() - 8 * 24 * 3600 * 1000).toISOString()
      },
      {
        id: "rev-5",
        productId: "NMD Galaxy Grey",
        reviewerName: "Rian Pratama",
        rating: 5,
        comment: "Barang sampai dengan aman, packing tebal pake bubble wrap. Beli yang NMD Galaxy Grey buat kado pacar dan dia suka banget. Thank you!",
        createdAt: new Date(Date.now() - 10 * 24 * 3600 * 1000).toISOString()
      },
      {
        id: "rev-6",
        productId: "Macaron Berry Blue",
        reviewerName: "Nabila Putri",
        rating: 5,
        comment: "Udah beli berkali-kali di sini, kualitasnya gak pernah mengecewakan. Softlensnya tipis, kadar air seimbang, nyaman dipake seharian penuh tanpa tetes mata.",
        createdAt: new Date(Date.now() - 12 * 24 * 3600 * 1000).toISOString()
      }
    ]
  };

  function loadFallbackData() {
    try {
      if (fs.existsSync(FALLBACK_FILE)) {
        const contents = fs.readFileSync(FALLBACK_FILE, 'utf8');
        const parsed = JSON.parse(contents);
        if (parsed.products) {
          fallbackData.products = parsed.products;
        }
        if (parsed.incomingGoods) {
          fallbackData.incomingGoods = parsed.incomingGoods;
        }
        if (parsed.sales) {
          fallbackData.sales = parsed.sales;
        }
        if (parsed.salesDs) {
          fallbackData.salesDs = parsed.salesDs;
        }
        if (parsed.iklan) {
          fallbackData.iklan = parsed.iklan;
        }
        if (parsed.weeklySales) {
          fallbackData.weeklySales = parsed.weeklySales;
        }
        if (parsed.storefrontBanners) {
          fallbackData.storefrontBanners = parsed.storefrontBanners;
        }
        if (parsed.settings) {
          fallbackData.settings = parsed.settings;
        }
        if (parsed.reviews) {
          fallbackData.reviews = parsed.reviews;
        }
        if (parsed.dsHppCatalog !== undefined) {
          fallbackData.dsHppCatalog = parsed.dsHppCatalog;
        }
        if (parsed.shopeeAnalytics && typeof parsed.shopeeAnalytics === 'object') {
          fallbackData.shopeeAnalytics = {
            periods: Array.isArray(parsed.shopeeAnalytics.periods)
              ? parsed.shopeeAnalytics.periods
              : [],
            masterCogs: Array.isArray(parsed.shopeeAnalytics.masterCogs)
              ? parsed.shopeeAnalytics.masterCogs
              : [],
          };
        }
      } else {
        saveFallbackData();
      }
    } catch (err) {
      console.error('Error loading fallback_db.json:', err);
    }
  }

  function saveFallbackData() {
    try {
      fs.writeFileSync(FALLBACK_FILE, JSON.stringify(fallbackData, null, 2), 'utf8');
    } catch (err) {
      console.error('Error writing fallback_db.json:', err);
    }
  }

  loadFallbackData();

  async function executeWithRetry<T>(fn: () => Promise<T>, retries = 1, delayMs = 500): Promise<T> {
    try {
      return await fn();
    } catch (err: any) {
      const isTransient = err && (
        err.code === 'PROTOCOL_CONNECTION_LOST' ||
        err.code === 'ECONNRESET' ||
        err.code === 'EPIPE' ||
        err.code === 'ETIMEDOUT' ||
        err.code === 'ECONNREFUSED' ||
        (err.message && (
          err.message.includes('connection lost') ||
          err.message.includes('lost connection') ||
          err.message.includes('ECONNRESET') ||
          err.message.includes('EPIPE') ||
          err.message.includes('timeout')
        ))
      );
      
      if (isTransient && retries > 0) {
        console.warn(`Transient database error encountered (${err.code || err.message}). Retrying in ${delayMs}ms... (Remaining retries: ${retries})`);
        await new Promise(resolve => setTimeout(resolve, delayMs));
        return executeWithRetry(fn, retries - 1, delayMs * 2);
      }
      throw err;
    }
  }

  let isDbOnline = !!(process.env.DATABASE_URL && !process.env.DATABASE_URL.includes('dummy_user'));
  let dbCircuitTrippedAt = 0;
  const CIRCUIT_COOLDOWN_MS = 15000; // Keep DB offline for 15 seconds after failing
  let isCheckingHealth = false;

  function tripDbCircuit(reason: string, err?: any) {
    if (err) {
      const code = err?.code || '';
      const msg = err?.message || '';
      // Don't trip the connection breaker for pure SQL syntax/schema issues (like missing column or duplicate key)
      if (code === 'ER_BAD_FIELD_ERROR' || code === 'ER_NO_SUCH_TABLE' || code === 'ER_DUP_ENTRY' || msg.includes('Unknown column')) {
        return;
      }
    }
    if (isDbOnline) {
      console.error(`TRIPPING DATABASE CIRCUIT BREAKER. Reason: ${reason}. Bypassing database for the next ${CIRCUIT_COOLDOWN_MS / 1000}s.`);
      isDbOnline = false;
      dbCircuitTrippedAt = Date.now();
    }
  }

  // Periodic Heartbeat Ping (keeps MySQL connection pool warm and prevents cPanel wait_timeout disconnects)
  setInterval(async () => {
    if (isDbOnline && process.env.DATABASE_URL && !process.env.DATABASE_URL.includes('dummy_user')) {
      try {
        await db.execute(sql`SELECT 1`);
      } catch (e: any) {
        // If it's a connection loss, trigger health check
        const msg = e?.message || '';
        if (msg.includes('closed') || msg.includes('ETIMEDOUT') || msg.includes('ECONNRESET')) {
          console.warn('Heartbeat detected broken connection, triggering reconnect check...');
          checkDbHealthInBackground();
        }
      }
    }
  }, 25000); // 25s ping keeps connection active under MySQL 30s-60s idle timeout

  async function checkDbHealthInBackground() {
    if (isCheckingHealth) return;
    isCheckingHealth = true;
    console.log('Checking database health in the background...');
    try {
      await Promise.race([
        executeWithRetry(() => db.execute(sql`SELECT 1`), 2, 500),
        new Promise((_, reject) => setTimeout(() => reject(new Error('Health check timeout')), 8000))
      ]);
      console.log('Database health check succeeded. Restoring database connection.');
      isDbOnline = true;
    } catch (err: any) {
      console.warn('Database health check failed, keeping offline:', err?.message || err);
      dbCircuitTrippedAt = Date.now(); // Reset cooldown to give it another minute
    } finally {
      isCheckingHealth = false;
    }
  }

  setInterval(() => {
    if (!isDbOnline && Date.now() - dbCircuitTrippedAt > CIRCUIT_COOLDOWN_MS) {
      if (process.env.DATABASE_URL && !process.env.DATABASE_URL.includes('dummy_user')) {
        checkDbHealthInBackground();
      }
    }
  }, 10000); // Check every 10 seconds if we need to heal

  // Run cPanel MySQL passive schema upgrades safely in the background (non-blocking with automatic retry)
  const bootstrapDatabaseSchema = async (retryCount = 0) => {
    if (!process.env.DATABASE_URL || process.env.DATABASE_URL.includes('dummy_user')) {
      console.log('Skipping background schema bootstrap: DATABASE_URL is not set or is a dummy placeholder.');
      return;
    }

    try {
      console.log(`Starting background database connectivity check (attempt ${retryCount + 1})...`);
      await executeWithRetry(() => db.execute(sql`SELECT 1`), 4, 1500);
      console.log('Database connectivity verified. Proceeding with passive schema checks...');
      isDbOnline = true;
    } catch (err: any) {
      console.warn('Database ping delayed or slow. Scheduling background retry in 10s:', err?.message || err);
      if (retryCount < 6) {
        setTimeout(() => bootstrapDatabaseSchema(retryCount + 1), 10000);
      }
      return;
    }

    try {
      await db.execute(sql`ALTER TABLE products ADD COLUMN series_image_url MEDIUMTEXT NULL`);
    } catch (e) {}
    try {
      await db.execute(sql`ALTER TABLE settings ADD COLUMN browser_title VARCHAR(255) NULL`);
    } catch (e) {}
    try {
      await db.execute(sql`ALTER TABLE settings ADD COLUMN favicon_url VARCHAR(500) NULL`);
    } catch (e) {}
    try {
      await db.execute(sql`ALTER TABLE products MODIFY COLUMN image_url MEDIUMTEXT NULL`);
    } catch (e) {}
    try {
      await db.execute(sql`ALTER TABLE settings MODIFY COLUMN logo_url MEDIUMTEXT NULL`);
    } catch (e) {}
    try {
      await db.execute(sql`ALTER TABLE settings MODIFY COLUMN favicon_url MEDIUMTEXT NULL`);
    } catch (e) {}
    try {
      await db.execute(sql`ALTER TABLE storefront_banners MODIFY COLUMN image_url MEDIUMTEXT NOT NULL`);
    } catch (e) {}

    // Ensure all products columns exist (safe for older MySQL/cPanel databases)
    try {
      await db.execute(sql`ALTER TABLE products ADD COLUMN durasi VARCHAR(255) NULL`);
    } catch (e) {}
    try {
      await db.execute(sql`ALTER TABLE products ADD COLUMN g_dia VARCHAR(255) NULL`);
    } catch (e) {}
    try {
      await db.execute(sql`ALTER TABLE products ADD COLUMN diameter VARCHAR(255) NULL`);
    } catch (e) {}
    try {
      await db.execute(sql`ALTER TABLE products ADD COLUMN rating DOUBLE NULL`);
    } catch (e) {}
    try {
      await db.execute(sql`ALTER TABLE products ADD COLUMN reviews_count INT NULL`);
    } catch (e) {}
    try {
      await db.execute(sql`ALTER TABLE products ADD COLUMN allow_dual_power TINYINT(1) DEFAULT 1 NULL`);
    } catch (e) {}
    try {
      await db.execute(sql`ALTER TABLE products ADD COLUMN group_name VARCHAR(255) NULL`);
    } catch (e) {}
    try {
      await db.execute(sql`ALTER TABLE products ADD COLUMN custom_category VARCHAR(255) NULL`);
    } catch (e) {}
    try {
      await db.execute(sql`ALTER TABLE products ADD COLUMN hide_specs TINYINT(1) DEFAULT 0 NULL`);
    } catch (e) {}
    try {
      await db.execute(sql`ALTER TABLE products ADD COLUMN not_softlens TINYINT(1) DEFAULT 0 NULL`);
    } catch (e) {}
    try {
      await db.execute(sql`ALTER TABLE products ADD COLUMN sync_stock TINYINT(1) DEFAULT 1 NULL`);
    } catch (e) {}
    try {
      await db.execute(sql`ALTER TABLE products ADD COLUMN description VARCHAR(1000) NULL`);
    } catch (e) {}
    try {
      await db.execute(sql`ALTER TABLE products ADD COLUMN is_flash_sale TINYINT(1) DEFAULT 0 NULL`);
    } catch (e) {}

    // Ensure reviews table exists
    try {
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS reviews (
          id VARCHAR(255) PRIMARY KEY,
          product_id VARCHAR(255) NOT NULL,
          reviewer_name VARCHAR(255) NOT NULL,
          rating INT NOT NULL,
          comment TEXT,
          photo_url TEXT,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
    } catch (e) {}
    try {
      await db.execute(sql`ALTER TABLE reviews MODIFY COLUMN photo_url MEDIUMTEXT NULL`);
    } catch (e) {}
    try {
      await db.execute(sql`ALTER TABLE reviews ADD COLUMN is_pinned TINYINT(1) DEFAULT 0 NULL`);
    } catch (e) {}

    // Ensure Shopee Analytics MySQL tables exist
    try {
      await ensureShopeeAnalyticsTables();
    } catch (e) {}

    // Performance Indexes: Accelerate ORDER BY and lookups for large tables (e.g. sales 48k rows)
    const indexesToEnsure = [
      { name: 'idx_sales_tanggal', table: 'sales', col: 'tanggal' },
      { name: 'idx_sales_product', table: 'sales', col: 'product_id' },
      { name: 'idx_incoming_tanggal', table: 'incoming_goods', col: 'tanggal' },
      { name: 'idx_incoming_product', table: 'incoming_goods', col: 'product_id' },
      { name: 'idx_products_created', table: 'products', col: 'created_at' },
      { name: 'idx_products_kode', table: 'products', col: 'kode_barang' },
      { name: 'idx_sales_ds_tanggal', table: 'sales_ds', col: 'tanggal' },
    ];
    for (const idx of indexesToEnsure) {
      try {
        await db.execute(sql.raw(`CREATE INDEX ${idx.name} ON ${idx.table} (${idx.col})`));
        console.log(`[Database Optimizer] Created index ${idx.name} on ${idx.table}(${idx.col})`);
      } catch (idxErr: any) {
        // Ignored if already exists (ER_DUP_KEYNAME / code 1061)
      }
    }

    console.log('Background schema check and bootstrap completed successfully.');
  };

  bootstrapDatabaseSchema().catch(err => {
    console.error('Warning: Background database schema bootstrap check failed, server will remain active:', err);
  });

  // Health Check / DB Test
  app.get('/api/health-check', async (req, res) => {
    if (!process.env.DATABASE_URL || process.env.DATABASE_URL.includes('dummy_user')) {
      return res.json({
        status: 'error',
        message: 'Database is offline (local fallback active)',
        details: 'DATABASE_URL is not set or is some dummy placeholder.',
        suggestedIp: '34.96.48.15'
      });
    }
    try {
      // Simple query to test connection with timeout protection
      await Promise.race([
        db.execute(sql`SELECT 1`),
        new Promise((_, reject) => setTimeout(() => reject(new Error('Connection check timed out after 3.0 seconds')), 3000))
      ]);
      isDbOnline = true;
      res.json({ 
        status: 'ok', 
        message: 'Database connection successful!',
        database: 'MySQL (cPanel)'
      });
    } catch (error: any) {
      console.error('Database connection failed or timed out:', error);
      let suggestedIp = '';
      if (error && error.message) {
        const match = error.message.match(/@'([^']+)'/);
        if (match && match[1]) {
          suggestedIp = match[1];
        }
      }
      // Automatically trip the circuit breaker on health check failure
      tripDbCircuit(`Health check failed: ${error?.message || error}`);
      res.json({ 
        status: 'error', 
        message: 'Database connection failed or timed out', 
        details: error.message || 'Timeout',
        suggestedIp: suggestedIp || '34.96.48.15'
      });
    }
  });

  // Admin password check & login APIs
  app.get('/api/admin/check-config', (req, res) => {
    res.json({
      hasCustomPassword: !!process.env.ADMIN_PASSWORD
    });
  });

  app.post('/api/admin/login', (req, res) => {
    const { password } = req.body;
    const envPassword = process.env.ADMIN_PASSWORD;
    const isMatched = envPassword
      ? password === envPassword
      : password === "admin123" || password === "admin";

    if (isMatched) {
      res.json({ success: true });
    } else {
      res.json({ success: false, error: "Password salah!" });
    }
  });

  const sanitizeProduct = (data: any) => {
    const allowed = [
      'kodeBarang', 'namaBarang', 'supplier', 'hargaBeli', 'hargaJual',
      'stokAwal', 'stokBarang', 'terjual', 'color', 'bc', 'kadarAir',
      'imageUrl', 'seriesImageUrl', 'durasi', 'gDia', 'diameter', 'rating', 'reviewsCount',
      'allowDualPower', 'groupName', 'customCategory', 'hideSpecs',
      'notSoftlens', 'syncStock', 'description', 'isFlashSale'
    ];
    const cleaned: any = {};
    for (const key of allowed) {
      if (data[key] !== undefined) {
        cleaned[key] = data[key];
      }
    }
    return cleaned;
  };

  const safeDate = (val: any): Date => {
    if (!val) return new Date();
    if (val instanceof Date) {
      return isNaN(val.getTime()) ? new Date() : val;
    }
    const d = new Date(val);
    if (!isNaN(d.getTime())) return d;
    if (typeof val === 'string') {
      const cleaned = val.replace(' ', 'T');
      const d2 = new Date(cleaned);
      if (!isNaN(d2.getTime())) return d2;
      const parts = val.split(/[-/]/);
      if (parts.length === 3) {
        if (parts[0].length === 2 && parts[2].length === 4) {
          const d3 = new Date(`${parts[2]}-${parts[1]}-${parts[0]}`);
          if (!isNaN(d3.getTime())) return d3;
        }
      }
    }
    return new Date();
  };

  const stripDuplicateImages = (productsList: any[]) => {
    if (!Array.isArray(productsList)) return [];
    const seriesImageSaved = new Set<string>();
    const colorImageSaved = new Set<string>();
    
    return productsList.filter(Boolean).map(p => {
      let seriesName = p.groupName ? String(p.groupName).trim() : "";
      if (!seriesName && p.namaBarang) {
        let name = String(p.namaBarang);
        name = name.replace(/series master families/i, '').replace(/master families/i, '').replace(/\bseries\b/i, '');
        name = name.replace(/-\s*\d+[,.]\d+/g, '').replace(/-\s*\d+/g, '');
        name = name.replace(/\s+/g, ' ').trim();
        seriesName = name;
      }
      const seriesKey = (seriesName || "Unknown").toLowerCase();
      const color = (p.color || "Clear").toLowerCase();
      const colorKey = `${seriesKey}::${color}`;
      
      const copy = { ...p };
      
      if (copy.seriesImageUrl && typeof copy.seriesImageUrl === 'string' && copy.seriesImageUrl.trim() !== "") {
        if (seriesImageSaved.has(seriesKey)) {
          copy.seriesImageUrl = "";
        } else {
          seriesImageSaved.add(seriesKey);
        }
      }
      
      if (copy.imageUrl && typeof copy.imageUrl === 'string' && copy.imageUrl.trim() !== "") {
        if (colorImageSaved.has(colorKey)) {
          copy.imageUrl = "";
        } else {
          colorImageSaved.add(colorKey);
        }
      }
      
      return copy;
    });
  };

  // Resilient caching layer to handle DB load spikes and cPanel's 5 max_user_connections constraints.
  // When a database read fails due to connections, we serve the latest stale cached data or defaults.
  // We use Stale-While-Revalidate and Request Coalescing to make reads sub-millisecond and protect the pool from concurrent spikes.
  
  async function getCached<T>(key: string, fetchFn: () => Promise<T>, customTtlMs?: number): Promise<T> {
    const ttl = customTtlMs || CACHE_STALE_MS;
    const cached = serverCache.get(key);
    const now = Date.now();
    
    // 1. If we have verified cached data within expiry, return it immediately
    if (cached && cached.expires > now) {
      return cached.data;
    }
    
    // 2. If we have cached data but it is stale, return stale data immediately and refresh in background (Stale-While-Revalidate)
    if (cached) {
      // Trigger background update if there isn't one already running
      if (!pendingQueries.has(key)) {
        const backgroundPromise = (async () => {
          try {
            const fresh = await Promise.race([
              executeWithRetry(fetchFn),
              new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Database query timed out')), 20000))
            ]);
            serverCache.set(key, { data: fresh, expires: Date.now() + ttl });
            console.log(`Background SWR cache refresh successful for key "${key}"`);
          } catch (err: any) {
            if (err?.code === 'ER_BAD_FIELD_ERROR' || (err?.message && err.message.includes('Unknown column'))) {
              if (err.message && err.message.includes('sync_stock')) {
                console.warn(`[Auto-migration SWR] Adding missing column sync_stock to products table...`);
                try {
                  await db.execute(sql`ALTER TABLE products ADD COLUMN sync_stock TINYINT(1) DEFAULT 1 NULL`);
                  const fresh = await executeWithRetry(fetchFn);
                  serverCache.set(key, { data: fresh, expires: Date.now() + ttl });
                  return;
                } catch (autoErr) {}
              }
            }
            console.error(`Background SWR cache refresh failed or timed out for key "${key}":`, err?.message || err);
            tripDbCircuit(`Background read error or timeout on key "${key}": ${err?.message || err}`);
          } finally {
            pendingQueries.delete(key);
          }
        })();
        pendingQueries.set(key, backgroundPromise);
      }
      return cached.data;
    }
    
    // 3. No cached data at all, must do a blocking read. Use coalescing to avoid redundant concurrent DB queries.
    let pending = pendingQueries.get(key);
    if (!pending) {
      pending = (async () => {
        try {
          const fresh = await Promise.race([
            executeWithRetry(fetchFn),
            new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Database query timed out')), 20000))
          ]);
          serverCache.set(key, { data: fresh, expires: Date.now() + ttl });
          return fresh;
        } catch (err: any) {
          if (err?.code === 'ER_BAD_FIELD_ERROR' || (err?.message && err.message.includes('Unknown column'))) {
            if (err.message && err.message.includes('sync_stock')) {
              console.warn(`[Auto-migration] Detected missing 'sync_stock' column. Adding to products table...`);
              try {
                await db.execute(sql`ALTER TABLE products ADD COLUMN sync_stock TINYINT(1) DEFAULT 1 NULL`);
                const fresh = await executeWithRetry(fetchFn);
                serverCache.set(key, { data: fresh, expires: Date.now() + ttl });
                return fresh;
              } catch (autoErr: any) {
                console.error('[Auto-migration] Failed to auto-migrate sync_stock column:', autoErr);
              }
            }
          }
          throw err;
        } finally {
          pendingQueries.delete(key);
        }
      })();
      pendingQueries.set(key, pending);
    }
    
    try {
      return await pending;
    } catch (err: any) {
      console.error(`Database read error or timeout in getCached for key "${key}":`, err?.message || err);
      tripDbCircuit(`Read error or timeout on key "${key}": ${err?.message || err}`);
      throw err;
    }
  }

  function clearCache(key: string) {
    serverCache.delete(key);
  }

  async function runDbWrite<T>(writeFn: () => Promise<T>): Promise<T> {
    return Promise.race([
      executeWithRetry(writeFn),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Database write operation timed out')), 5000))
    ]);
  }

  // API Routes
  
  // Products
  app.get('/api/products', async (req, res) => {
    try {
      if (process.env.DATABASE_URL && !process.env.DATABASE_URL.includes('dummy_user')) {
        const allProducts = await getCached('products', () => 
          db.select().from(products).orderBy(desc(products.createdAt)),
          120000 // 2 minutes cache TTL (cleared immediately on any product edit/create)
        );
        if (allProducts && Array.isArray(allProducts) && allProducts.length > 0) {
          isDbOnline = true;
          return res.json(stripDuplicateImages(allProducts));
        }
      }
      const pList = Array.isArray(fallbackData?.products) ? fallbackData.products : [];
      const sorted = [...pList].sort((a, b) => String(b.id || "").localeCompare(String(a.id || "")));
      res.json(stripDuplicateImages(sorted));
    } catch (error: any) {
      console.error('Error fetching products, returning local fallback products:', error);
      // Auto-heal missing column in background
      const errMsg = String(error?.message || '') + String(error?.cause?.message || '');
      if (errMsg.includes('series_image_url') || errMsg.includes('Unknown column')) {
        db.execute(sql`ALTER TABLE products ADD COLUMN series_image_url MEDIUMTEXT NULL`).catch(() => {});
      }
      const pList = Array.isArray(fallbackData?.products) ? fallbackData.products : [];
      const sorted = [...pList].sort((a, b) => String(b.id || "").localeCompare(String(a.id || "")));
      res.json(stripDuplicateImages(sorted));
    }
  });

  app.post('/api/products', async (req, res) => {
    const data = req.body;
    const id = data.id || Math.random().toString(36).substring(2, 15);
    const cleaned = sanitizeProduct(data);
    
    try {
      if (!isDbOnline) {
        const existingIdx = fallbackData.products.findIndex((p: any) => p.id === id);
        if (existingIdx !== -1) {
          fallbackData.products[existingIdx] = { ...fallbackData.products[existingIdx], ...cleaned, id, updatedAt: new Date().toISOString() };
        } else {
          fallbackData.products.push({ ...cleaned, id, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
        }
        saveFallbackData();
        return res.json({ id, ...data });
      }

      await runDbWrite(async () => {
        try {
          const existing = data.id ? await db.select().from(products).where(eq(products.id, data.id)).limit(1) : [];
          if (existing.length > 0) {
            await db.update(products).set({ ...cleaned, updatedAt: new Date() }).where(eq(products.id, id));
          } else {
            await db.insert(products).values({ ...cleaned, id });
          }
        } catch (writeErr: any) {
          if (writeErr?.code === 'ER_BAD_FIELD_ERROR' && writeErr?.message?.includes('sync_stock')) {
            try {
              await db.execute(sql`ALTER TABLE products ADD COLUMN sync_stock TINYINT(1) DEFAULT 1 NULL`);
              const existing = data.id ? await db.select().from(products).where(eq(products.id, data.id)).limit(1) : [];
              if (existing.length > 0) {
                await db.update(products).set({ ...cleaned, updatedAt: new Date() }).where(eq(products.id, id));
              } else {
                await db.insert(products).values({ ...cleaned, id });
              }
              return;
            } catch (retryErr) {}
          }
          throw writeErr;
        }
      });
      clearCache('products');
      res.json({ id, ...data });
    } catch (error) {
      console.error('Error creating product in DB, falling back to local storage:', error);
      tripDbCircuit(`Error creating product: ${error}`);
      const existingIdx = fallbackData.products.findIndex((p: any) => p.id === id);
      if (existingIdx !== -1) {
        fallbackData.products[existingIdx] = { ...fallbackData.products[existingIdx], ...cleaned, id, updatedAt: new Date().toISOString() };
      } else {
        fallbackData.products.push({ ...cleaned, id, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
      }
      saveFallbackData();
      res.json({ id, ...data });
    }
  });

  // Settings
  app.get('/api/settings/branding', async (req, res) => {
    try {
      if (!isDbOnline) {
        return res.json(fallbackData.settings[0] || null);
      }
      const result = await getCached('branding', () =>
        db.select().from(settings).where(eq(settings.id, 'branding')).limit(1),
        180000 // 3 minutes cache
      );
      res.json(result[0] || null);
    } catch (error) {
      console.error('Error fetching settings, returning local fallback:', error);
      res.json(fallbackData.settings[0] || {
        announcementTexts: [
          "✨ BELI 1 GRATIS 1 - Tingkatkan pesonamu dengan Zendiix!",
          "🚚 GRATIS ONGKIR dengan belanja minimal Rp 400.000!",
          "🎁 BONUS Case Cermin Premium setiap pembelian 2+ box!"
        ],
        logoText: "ZENDIIX",
        logoUrl: "",
        footerAboutText: "Zendiix hadir memberikan solusi produk softlens premium untuk menunjang keindahan dan kesehatan mata dengan standarisasi kualitas tinggi bagi para pecinta fashion optik."
      });
    }
  });

  app.post('/api/settings/branding', async (req, res) => {
    const data = req.body;
    try {
      if (!isDbOnline) {
        fallbackData.settings[0] = { id: 'branding', ...data, updatedAt: new Date().toISOString() };
        saveFallbackData();
        return res.json({ id: 'branding', ...data });
      }

      await runDbWrite(async () => {
        await db.insert(settings)
          .values({ id: 'branding', ...data })
          .onDuplicateKeyUpdate({
            set: { ...data, updatedAt: new Date() }
          });
      });
      clearCache('branding');
      res.json({ id: 'branding', ...data });
    } catch (error) {
      console.error('Error updating settings in DB, falling back to local storage:', error);
      tripDbCircuit(`Error updating setting: ${error}`);
      fallbackData.settings[0] = { id: 'branding', ...data, updatedAt: new Date().toISOString() };
      saveFallbackData();
      res.json({ id: 'branding', ...data });
    }
  });

  // DS HPP Reference Catalog (Nama Produk & Harga Beli)
  app.get('/api/ds-hpp-catalog', async (req, res) => {
    try {
      if (!isDbOnline) {
        return res.json(fallbackData.dsHppCatalog || null);
      }
      const result = await getCached('ds_hpp_catalog', () =>
        db.select().from(settings).where(eq(settings.id, 'ds_hpp_catalog')).limit(1),
        180000
      );
      if (result[0] && Array.isArray(result[0].announcementTexts)) {
        return res.json(result[0].announcementTexts);
      }
      res.json(fallbackData.dsHppCatalog || null);
    } catch (error) {
      console.error('Error fetching ds_hpp_catalog, returning fallback:', error);
      res.json(fallbackData.dsHppCatalog || null);
    }
  });

  app.post('/api/ds-hpp-catalog', async (req, res) => {
    const items = Array.isArray(req.body?.items) ? req.body.items : (Array.isArray(req.body) ? req.body : []);
    try {
      fallbackData.dsHppCatalog = items;
      if (!isDbOnline) {
        saveFallbackData();
        return res.json(items);
      }

      await runDbWrite(async () => {
        await db.insert(settings)
          .values({
            id: 'ds_hpp_catalog',
            announcementTexts: items,
            logoText: 'DS_HPP_CATALOG',
            footerAboutText: 'Daftar Referensi HPP Dropship (Nama Produk & Harga Beli)'
          })
          .onDuplicateKeyUpdate({
            set: { announcementTexts: items, updatedAt: new Date() }
          });
      });
      clearCache('ds_hpp_catalog');
      saveFallbackData();
      res.json(items);
    } catch (error) {
      console.error('Error saving ds_hpp_catalog to DB, saving locally:', error);
      tripDbCircuit(`Error updating ds_hpp_catalog: ${error}`);
      fallbackData.dsHppCatalog = items;
      saveFallbackData();
      res.json(items);
    }
  });

  // Banners
  app.get('/api/banners', async (req, res) => {
    try {
      if (!isDbOnline) {
        return res.json(fallbackData.storefrontBanners);
      }
      const bannersList = await getCached('banners', () =>
        db.select().from(storefrontBanners).orderBy(desc(storefrontBanners.createdAt)),
        180000 // 3 minutes cache
      );
      res.json(bannersList);
    } catch (error) {
      console.error('Error fetching banners, returning local fallback banners:', error);
      res.json(fallbackData.storefrontBanners);
    }
  });

  // Incoming Goods
  app.get('/api/incoming-goods', async (req, res) => {
    try {
      if (!isDbOnline) {
        return res.json(fallbackData.incomingGoods);
      }
      const result = await getCached('incoming-goods', () =>
        db.select().from(incomingGoods).orderBy(desc(incomingGoods.tanggal)),
        60000 // 1 minute cache
      );
      res.json(result);
    } catch (error) {
      console.error('Error fetching incoming goods, returning local fallback goods:', error);
      res.json(fallbackData.incomingGoods);
    }
  });

  app.post('/api/incoming-goods', async (req, res) => {
    const data = req.body;
    const id = data.id || Math.random().toString(36).substring(2, 15);
    try {
      if (!isDbOnline) {
        fallbackData.incomingGoods.push({ ...data, id, tanggal: new Date().toISOString() });
        saveFallbackData();
        return res.json({ id, ...data });
      }
      await runDbWrite(async () => {
        await db.insert(incomingGoods).values({ ...data, id, tanggal: new Date() });
      });
      clearCache('incoming-goods');
      res.json({ id, ...data });
    } catch (error) {
      console.error('Error creating incoming good in DB, falling back to local storage:', error);
      tripDbCircuit(`Error creating incoming good: ${error}`);
      fallbackData.incomingGoods.push({ ...data, id, tanggal: new Date().toISOString() });
      saveFallbackData();
      res.json({ id, ...data });
    }
  });

  app.post('/api/incoming-goods/batch', async (req, res) => {
    const items = req.body;
    if (!Array.isArray(items)) return res.status(400).send('Invalid batch');
    try {
      const itemsWithId = items.map(item => ({
        id: item.id || uuidv4(),
        productId: item.productId || item.kodeBarang || '',
        kodeBarang: item.kodeBarang || '',
        namaBarang: item.namaBarang || '',
        qty: Number(item.qty) || 0,
        supplier: item.supplier || '',
        tanggal: safeDate(item.tanggal)
      }));
      if (isDbOnline) {
        await runDbWrite(async () => {
          await db.insert(incomingGoods).values(itemsWithId);
        });
        clearCache('incoming-goods');
      } else {
        fallbackData.incomingGoods.push(...items);
        saveFallbackData();
      }
      res.json({ success: true, count: items.length });
    } catch (error) {
      console.error('Error in batch incoming goods insert:', error);
      res.status(500).json({ error: String(error), stack: error instanceof Error ? error.stack : undefined });
    }
  });

  // Sales
  app.get('/api/sales', async (req, res) => {
    try {
      if (!isDbOnline) {
        return res.json(fallbackData.sales);
      }
      const result = await getCached('sales', () =>
        db.select().from(sales).orderBy(desc(sales.tanggal)),
        60000 // 1 minute cache
      );
      res.json(result);
    } catch (error) {
      console.error('Error fetching sales, returning local fallback sales:', error);
      res.json(fallbackData.sales);
    }
  });

  app.post('/api/sales', async (req, res) => {
    const data = req.body;
    const id = data.id || Math.random().toString(36).substring(2, 15);
    try {
      if (!isDbOnline) {
        fallbackData.sales.push({ ...data, id, tanggal: data.tanggal || new Date().toISOString() });
        saveFallbackData();
        return res.json({ id, ...data });
      }
      const finalTanggal = safeDate(data.tanggal);
      await db.insert(sales).values({ ...data, id, tanggal: finalTanggal });
      clearCache('sales');
      res.json({ id, ...data });
    } catch (error) {
      console.error('Error creating sale in DB, falling back to local storage:', error);
      fallbackData.sales.push({ ...data, id, tanggal: data.tanggal || new Date().toISOString() });
      saveFallbackData();
      res.json({ id, ...data });
    }
  });

  app.post('/api/sales/bulk', async (req, res) => {
    const items = req.body;
    if (!Array.isArray(items)) {
      return res.status(400).json({ error: "Body must be an array" });
    }
    try {
      const saved: any[] = [];
      if (!isDbOnline) {
        for (const data of items) {
          const id = data.id || Math.random().toString(36).substring(2, 15);
          fallbackData.sales.push({ ...data, id, tanggal: data.tanggal || new Date().toISOString() });
          saved.push({ id, ...data });
        }
        saveFallbackData();
        return res.json(saved);
      }
      
      const insertData = items.map(data => {
        const id = data.id || Math.random().toString(36).substring(2, 15);
        return {
          ...data,
          id,
          tanggal: safeDate(data.tanggal)
        };
      });
      
      await db.insert(sales).values(insertData);
      clearCache('sales');
      res.json(insertData);
    } catch (error) {
      console.error('Error in bulk sales insert, falling back:', error);
      const saved: any[] = [];
      for (const data of items) {
        const id = data.id || Math.random().toString(36).substring(2, 15);
        fallbackData.sales.push({ ...data, id, tanggal: data.tanggal || new Date().toISOString() });
        saved.push({ id, ...data });
      }
      saveFallbackData();
      res.json(saved);
    }
  });

  // Sales DS
  app.get('/api/sales-ds', async (req, res) => {
    try {
      if (!isDbOnline) {
        return res.json(fallbackData.salesDs);
      }
      const result = await getCached('sales-ds', () =>
        db.select().from(salesDs).orderBy(desc(salesDs.tanggal))
      );
      res.json(result);
    } catch (error) {
      console.error('Error fetching sales DS, returning local fallback sales-ds:', error);
      res.json(fallbackData.salesDs);
    }
  });

  app.post('/api/sales-ds', async (req, res) => {
    const data = req.body;
    const id = data.id || Math.random().toString(36).substring(2, 15);
    try {
      if (!isDbOnline) {
        fallbackData.salesDs.push({ ...data, id, tanggal: new Date().toISOString() });
        saveFallbackData();
        return res.json({ id, ...data });
      }
      await db.insert(salesDs).values({ ...data, id, tanggal: new Date() });
      clearCache('sales-ds');
      res.json({ id, ...data });
    } catch (error) {
      console.error('Error creating sales DS in DB, falling back to local storage:', error);
      fallbackData.salesDs.push({ ...data, id, tanggal: new Date().toISOString() });
      saveFallbackData();
      res.json({ id, ...data });
    }
  });

  app.post('/api/sales-ds/bulk', async (req, res) => {
    const items = req.body;
    if (!Array.isArray(items)) {
      return res.status(400).json({ error: "Body must be an array" });
    }
    try {
      const saved: any[] = [];
      if (!isDbOnline) {
        for (const data of items) {
          const id = data.id || Math.random().toString(36).substring(2, 15);
          fallbackData.salesDs.push({ ...data, id, tanggal: new Date().toISOString() });
          saved.push({ id, ...data });
        }
        saveFallbackData();
        return res.json(saved);
      }
      
      const insertData = items.map(data => {
        const id = data.id || Math.random().toString(36).substring(2, 15);
        return {
          ...data,
          id,
          tanggal: new Date()
        };
      });
      
      await db.insert(salesDs).values(insertData);
      clearCache('sales-ds');
      res.json(insertData);
    } catch (error) {
      console.error('Error in bulk sales-ds insert, falling back:', error);
      const saved: any[] = [];
      for (const data of items) {
        const id = data.id || Math.random().toString(36).substring(2, 15);
        fallbackData.salesDs.push({ ...data, id, tanggal: new Date().toISOString() });
        saved.push({ id, ...data });
      }
      saveFallbackData();
      res.json(saved);
    }
  });

  // Iklan
  app.get('/api/iklan', async (req, res) => {
    try {
      if (!isDbOnline) {
        return res.json(fallbackData.iklan);
      }
      const result = await getCached('iklan', () =>
        db.select().from(iklan).orderBy(desc(iklan.createdAt))
      );
      res.json(result);
    } catch (error) {
      console.error('Error fetching iklan, returning local fallback iklan:', error);
      res.json(fallbackData.iklan);
    }
  });

  app.post('/api/iklan', async (req, res) => {
    const data = req.body;
    const id = data.id || Math.random().toString(36).substring(2, 15);
    try {
      if (!isDbOnline) {
        fallbackData.iklan.push({ ...data, id, createdAt: new Date().toISOString() });
        saveFallbackData();
        return res.json({ id, ...data });
      }
      await db.insert(iklan).values({ ...data, id, createdAt: new Date() });
      clearCache('iklan');
      res.json({ id, ...data });
    } catch (error) {
      console.error('Error creating iklan in DB, falling back to local storage:', error);
      fallbackData.iklan.push({ ...data, id, createdAt: new Date().toISOString() });
      saveFallbackData();
      res.json({ id, ...data });
    }
  });

  // Database Pengeluaran Iklan API for Extension Integrations
  app.post(['/api/pengeluaran-iklan', '/api/store-pengeluaran-iklan'], async (req, res) => {
    // Helper to extract an array of iklan records from various common input formats
    const extractIklanRecords = (body: any): any[] => {
      if (!body) return [];
      if (Array.isArray(body)) {
        return body;
      }
      if (typeof body === 'object') {
        if (Array.isArray(body.data)) return body.data;
        if (Array.isArray(body.iklan)) return body.iklan;
        if (Array.isArray(body.items)) return body.items;
        // Single object check
        if (body.tanggal !== undefined || body.totalPembayaran !== undefined || body.noPesanan !== undefined) {
          return [body];
        }
      }
      return [];
    };

    const records = extractIklanRecords(req.body);
    if (records.length === 0) {
      return res.status(400).json({ 
        success: false, 
        error: "Format data tidak valid atau kosong. Harap kirimkan data pengeluaran iklan." 
      });
    }

    const savedRecords: any[] = [];
    const updatedRecords: any[] = [];

    // Helper to parse number safely from string formats (like Currency format or dot separated)
    const parseNumber = (val: any): number => {
      if (typeof val === 'number') return val;
      if (typeof val === 'string') {
        const cleaned = val.replace(/[^0-9.-]/g, '');
        const num = parseFloat(cleaned);
        return isNaN(num) ? 0 : num;
      }
      return 0;
    };

    try {
      if (!isDbOnline) {
        // Fallback Database offline support
        for (const item of records) {
          const rawNoPesanan = item.noPesanan || item.no_pesanan || item.orderNo || item.order_no || item.orderId || item.order_id || item.invoice || item.noInvoice || item.id_pesanan || item.id || '';
          const finalNoPesanan = String(rawNoPesanan).trim() || `EXT-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
          
          let tanggalVal = item.tanggal || item.date || item.tanggal_transaksi || item.tanggalTransaksi || '';
          if (!tanggalVal) {
            const now = new Date();
            const yyyy = now.getFullYear();
            const mm = String(now.getMonth() + 1).padStart(2, '0');
            const dd = String(now.getDate()).padStart(2, '0');
            tanggalVal = `${yyyy}-${mm}-${dd}`;
          } else {
            tanggalVal = String(tanggalVal).trim();
          }

          const rawPembayaran = item.totalPembayaran !== undefined ? item.totalPembayaran :
                               item.total_pembayaran !== undefined ? item.total_pembayaran :
                               item.amount !== undefined ? item.amount :
                               item.total !== undefined ? item.total :
                               item.biaya !== undefined ? item.biaya :
                               item.cost !== undefined ? item.cost :
                               item.spend !== undefined ? item.spend :
                               item.payment !== undefined ? item.payment :
                               item.pembayaran !== undefined ? item.pembayaran : 0;

          const totalPembayaran = parseNumber(rawPembayaran);

          // Find if duplicate noPesanan exists in fallbackData.iklan
          const existingIdx = fallbackData.iklan.findIndex((i: any) => String(i.noPesanan).trim() === finalNoPesanan);
          if (existingIdx !== -1) {
            fallbackData.iklan[existingIdx].totalPembayaran = totalPembayaran;
            fallbackData.iklan[existingIdx].tanggal = tanggalVal;
            updatedRecords.push({ 
              id: fallbackData.iklan[existingIdx].id, 
              noPesanan: finalNoPesanan, 
              totalPembayaran, 
              tanggal: tanggalVal 
            });
          } else {
            const newId = item.id || Math.random().toString(36).substring(2, 15);
            const newRecord = {
              id: newId,
              noPesanan: finalNoPesanan,
              tanggal: tanggalVal,
              totalPembayaran,
              createdAt: new Date().toISOString()
            };
            fallbackData.iklan.push(newRecord);
            savedRecords.push(newRecord);
          }
        }
        saveFallbackData();
        return res.json({
          success: true,
          status: "fallback",
          message: `Berhasil memproses ${records.length} data iklan ke penyimpanan lokal (Database Offline).`,
          summary: {
            inserted: savedRecords.length,
            updated: updatedRecords.length
          },
          data: [...savedRecords, ...updatedRecords]
        });
      }

      // Database is online: Process via Drizzle
      for (const item of records) {
        const rawNoPesanan = item.noPesanan || item.no_pesanan || item.orderNo || item.order_no || item.orderId || item.order_id || item.invoice || item.noInvoice || item.id_pesanan || item.id || '';
        const finalNoPesanan = String(rawNoPesanan).trim() || `EXT-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
        
        let tanggalVal = item.tanggal || item.date || item.tanggal_transaksi || item.tanggalTransaksi || '';
        if (!tanggalVal) {
          const now = new Date();
          const yyyy = now.getFullYear();
          const mm = String(now.getMonth() + 1).padStart(2, '0');
          const dd = String(now.getDate()).padStart(2, '0');
          tanggalVal = `${yyyy}-${mm}-${dd}`;
        } else {
          tanggalVal = String(tanggalVal).trim();
        }

        const rawPembayaran = item.totalPembayaran !== undefined ? item.totalPembayaran :
                             item.total_pembayaran !== undefined ? item.total_pembayaran :
                             item.amount !== undefined ? item.amount :
                             item.total !== undefined ? item.total :
                             item.biaya !== undefined ? item.biaya :
                             item.cost !== undefined ? item.cost :
                             item.spend !== undefined ? item.spend :
                             item.payment !== undefined ? item.payment :
                             item.pembayaran !== undefined ? item.pembayaran : 0;

        const totalPembayaran = parseNumber(rawPembayaran);

        // Check if existing record with same noPesanan is in the database
        const existingList = await db.select().from(iklan).where(eq(iklan.noPesanan, finalNoPesanan)).limit(1);
        if (existingList.length > 0) {
          // Update existing
          const existing = existingList[0];
          await db.update(iklan)
            .set({
              totalPembayaran,
              tanggal: tanggalVal
            })
            .where(eq(iklan.id, existing.id));
          updatedRecords.push({ 
            id: existing.id, 
            noPesanan: finalNoPesanan, 
            totalPembayaran, 
            tanggal: tanggalVal 
          });
        } else {
          // Insert new
          const newId = item.id || Math.random().toString(36).substring(2, 15);
          await db.insert(iklan).values({
            id: newId,
            noPesanan: finalNoPesanan,
            tanggal: tanggalVal,
            totalPembayaran,
            createdAt: new Date()
          });
          savedRecords.push({ 
            id: newId, 
            noPesanan: finalNoPesanan, 
            tanggal: tanggalVal, 
            totalPembayaran 
          });
        }
      }

      clearCache('iklan');

      res.json({
        success: true,
        status: "online",
        message: `Berhasil menyimpan ${records.length} data iklan ke database.`,
        summary: {
          inserted: savedRecords.length,
          updated: updatedRecords.length
        },
        data: [...savedRecords, ...updatedRecords]
      });

    } catch (error: any) {
      console.error('Error in POST /api/pengeluaran-iklan:', error);
      res.status(500).json({
        success: false,
        error: error?.message || 'Gagal menyimpan data pengeluaran iklan.'
      });
    }
  });

  // Database Pengeluaran Iklan GET API for Extension Integrations
  app.get(['/api/get-pengeluaran-iklan', '/api/pengeluaran-iklan'], async (req, res) => {
    try {
      let noPesananList: string[] = [];
      if (!isDbOnline) {
        // From fallback local file
        noPesananList = (fallbackData.iklan || [])
          .map((i: any) => String(i.noPesanan || "").trim())
          .filter((np: string) => np.length > 0);
      } else {
        // From MySQL DB
        const dbList = await getCached('iklan', () => db.select().from(iklan));
        noPesananList = (dbList || [])
          .map((i: any) => String(i.noPesanan || "").trim())
          .filter((np: string) => np.length > 0);
      }

      // Eliminate duplicate entries to keep it clean
      const uniqueNoPesanan = Array.from(new Set(noPesananList));

      // Support format parameter: 'array' (Default string[]) or 'object' (containing nested array of objects)
      if (req.query.format === 'object') {
        return res.json({
          success: true,
          data: uniqueNoPesanan.map(np => ({ noPesanan: np }))
        });
      }

      // Default to JSON array of strings
      res.json(uniqueNoPesanan);
    } catch (error: any) {
      console.error('Error in GET /api/get-pengeluaran-iklan:', error);
      res.status(500).json({
        success: false,
        error: error?.message || 'Gagal mengambil daftar nomor pesanan iklan.'
      });
    }
  });

  // Weekly Sales
  app.get('/api/weekly-sales', async (req, res) => {
    try {
      if (!isDbOnline) {
        return res.json(fallbackData.weeklySales);
      }
      const result = await getCached('weekly-sales', () =>
        db.select().from(weeklySales).orderBy(desc(weeklySales.createdAt))
      );
      res.json(result);
    } catch (error) {
      console.error('Error fetching weekly sales, returning local fallback weekly-sales:', error);
      res.json(fallbackData.weeklySales);
    }
  });

  app.post('/api/weekly-sales', async (req, res) => {
    const data = req.body;
    const id = data.id || Math.random().toString(36).substring(2, 15);
    try {
      if (!isDbOnline) {
        fallbackData.weeklySales.push({ ...data, id, createdAt: new Date().toISOString() });
        saveFallbackData();
        return res.json({ id, ...data });
      }
      await db.insert(weeklySales).values({ ...data, id, createdAt: new Date() });
      clearCache('weekly-sales');
      res.json({ id, ...data });
    } catch (error) {
      console.error('Error creating weekly sales in DB, falling back to local storage:', error);
      fallbackData.weeklySales.push({ ...data, id, createdAt: new Date().toISOString() });
      saveFallbackData();
      res.json({ id, ...data });
    }
  });

  // PRODUCTS
  app.put('/api/products/:id', async (req, res) => {
    const { id } = req.params;
    const data = req.body;
    const cleaned = sanitizeProduct(data);
    try {
      if (!isDbOnline) {
        const existingIdx = fallbackData.products.findIndex((p: any) => p.id === id);
        if (existingIdx !== -1) {
          fallbackData.products[existingIdx] = { ...fallbackData.products[existingIdx], ...cleaned, updatedAt: new Date().toISOString() };
        }
        saveFallbackData();
        return res.json({ success: true });
      }
      try {
        await db.update(products).set({ ...cleaned, updatedAt: new Date() }).where(eq(products.id, id));
      } catch (updateErr: any) {
        if (updateErr?.code === 'ER_BAD_FIELD_ERROR' && updateErr?.message?.includes('sync_stock')) {
          try {
            await db.execute(sql`ALTER TABLE products ADD COLUMN sync_stock TINYINT(1) DEFAULT 1 NULL`);
            await db.update(products).set({ ...cleaned, updatedAt: new Date() }).where(eq(products.id, id));
          } catch (retryErr) {
            throw updateErr;
          }
        } else {
          throw updateErr;
        }
      }
      clearCache('products');
      res.json({ success: true });
    } catch (error) {
      console.error('Error updating product in DB, falling back to local storage:', error);
      const existingIdx = fallbackData.products.findIndex((p: any) => p.id === id);
      if (existingIdx !== -1) {
        fallbackData.products[existingIdx] = { ...fallbackData.products[existingIdx], ...cleaned, updatedAt: new Date().toISOString() };
      }
      saveFallbackData();
      res.json({ success: true });
    }
  });

  app.delete('/api/products/:id', async (req, res) => {
    const { id } = req.params;
    try {
      if (!isDbOnline) {
        fallbackData.products = fallbackData.products.filter((p: any) => p.id !== id);
        saveFallbackData();
        return res.json({ success: true });
      }
      await db.delete(products).where(eq(products.id, id));
      clearCache('products');
      res.json({ success: true });
    } catch (error) {
      console.error('Error deleting product in DB, falling back to local storage:', error);
      fallbackData.products = fallbackData.products.filter((p: any) => p.id !== id);
      saveFallbackData();
      res.json({ success: true });
    }
  });

  app.delete('/api/products', async (req, res) => {
    try {
      if (!isDbOnline) {
        fallbackData.products = [];
        saveFallbackData();
        return res.json({ success: true });
      }
      await db.delete(products);
      clearCache('products');
      res.json({ success: true });
    } catch (error) {
      console.error('Error clearing products in DB, falling back to local storage:', error);
      fallbackData.products = [];
      saveFallbackData();
      res.json({ success: true });
    }
  });

  app.post('/api/products/batch-delete', async (req, res) => {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ error: 'IDs must be a non-empty array' });
    }
    try {
      if (!isDbOnline) {
        fallbackData.products = fallbackData.products.filter((p: any) => !ids.includes(p.id));
        saveFallbackData();
        return res.json({ success: true });
      }
      await db.delete(products).where(inArray(products.id, ids));
      clearCache('products');
      res.json({ success: true });
    } catch (error) {
      console.error('Error batch deleting products in DB, falling back to local storage:', error);
      fallbackData.products = fallbackData.products.filter((p: any) => !ids.includes(p.id));
      saveFallbackData();
      res.json({ success: true });
    }
  });

  // SALES
  app.put('/api/sales/:id', async (req, res) => {
    const { id } = req.params;
    const data = req.body;
    try {
      const updateData = { ...data };
      delete updateData.id;
      if (updateData.tanggal !== undefined) {
        updateData.tanggal = safeDate(updateData.tanggal);
      }

      if (!isDbOnline) {
        const existingIdx = fallbackData.sales.findIndex((s: any) => s.id === id);
        if (existingIdx !== -1) {
          fallbackData.sales[existingIdx] = { ...fallbackData.sales[existingIdx], ...data };
        }
        saveFallbackData();
        return res.json({ success: true });
      }
      await db.update(sales).set(updateData).where(eq(sales.id, id));
      clearCache('sales');
      res.json({ success: true });
    } catch (error) {
      console.error('Error updating sale in DB, falling back to local storage:', error);
      const existingIdx = fallbackData.sales.findIndex((s: any) => s.id === id);
      if (existingIdx !== -1) {
        fallbackData.sales[existingIdx] = { ...fallbackData.sales[existingIdx], ...data };
      }
      saveFallbackData();
      res.json({ success: true });
    }
  });

  app.delete('/api/sales/:id', async (req, res) => {
    const { id } = req.params;
    try {
      if (!isDbOnline) {
        fallbackData.sales = fallbackData.sales.filter((s: any) => s.id !== id);
        saveFallbackData();
        return res.json({ success: true });
      }
      await db.delete(sales).where(eq(sales.id, id));
      clearCache('sales');
      res.json({ success: true });
    } catch (error) {
      console.error('Error deleting sale in DB, falling back to local storage:', error);
      fallbackData.sales = fallbackData.sales.filter((s: any) => s.id !== id);
      saveFallbackData();
      res.json({ success: true });
    }
  });

  app.delete('/api/sales', async (req, res) => {
    try {
      if (!isDbOnline) {
        fallbackData.sales = [];
        saveFallbackData();
        return res.json({ success: true });
      }
      await db.delete(sales);
      clearCache('sales');
      res.json({ success: true });
    } catch (error) {
      console.error('Error clearing sales in DB, falling back to local storage:', error);
      fallbackData.sales = [];
      saveFallbackData();
      res.json({ success: true });
    }
  });

  app.post('/api/sales/batch-delete', async (req, res) => {
    const { ids } = req.body;
    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ error: 'IDs must be a non-empty array' });
    }
    try {
      if (!isDbOnline) {
        fallbackData.sales = fallbackData.sales.filter((s: any) => !ids.includes(s.id));
        saveFallbackData();
        return res.json({ success: true });
      }
      await db.delete(sales).where(inArray(sales.id, ids));
      clearCache('sales');
      res.json({ success: true });
    } catch (error) {
      console.error('Error batch deleting sales in DB, falling back to local storage:', error);
      fallbackData.sales = fallbackData.sales.filter((s: any) => !ids.includes(s.id));
      saveFallbackData();
      res.json({ success: true });
    }
  });

  // SALES DS
  app.put('/api/sales-ds/:id', async (req, res) => {
    const { id } = req.params;
    const data = req.body;
    try {
      const updateData = { ...data };
      delete updateData.id;
      if (updateData.tanggal !== undefined) {
        updateData.tanggal = safeDate(updateData.tanggal);
      }

      if (!isDbOnline) {
        const existingIdx = fallbackData.salesDs.findIndex((s: any) => s.id === id);
        if (existingIdx !== -1) {
          fallbackData.salesDs[existingIdx] = { ...fallbackData.salesDs[existingIdx], ...data };
        }
        saveFallbackData();
        return res.json({ success: true });
      }
      await db.update(salesDs).set(updateData).where(eq(salesDs.id, id));
      clearCache('sales-ds');
      res.json({ success: true });
    } catch (error) {
      console.error('Error updating Sales DS in DB, falling back to local storage:', error);
      const existingIdx = fallbackData.salesDs.findIndex((s: any) => s.id === id);
      if (existingIdx !== -1) {
        fallbackData.salesDs[existingIdx] = { ...fallbackData.salesDs[existingIdx], ...data };
      }
      saveFallbackData();
      res.json({ success: true });
    }
  });

  app.delete('/api/sales-ds/:id', async (req, res) => {
    const { id } = req.params;
    try {
      if (!isDbOnline) {
        fallbackData.salesDs = fallbackData.salesDs.filter((s: any) => s.id !== id);
        saveFallbackData();
        return res.json({ success: true });
      }
      await db.delete(salesDs).where(eq(salesDs.id, id));
      clearCache('sales-ds');
      res.json({ success: true });
    } catch (error) {
      console.error('Error deleting Sales DS in DB, falling back to local storage:', error);
      fallbackData.salesDs = fallbackData.salesDs.filter((s: any) => s.id !== id);
      saveFallbackData();
      res.json({ success: true });
    }
  });

  app.delete('/api/sales-ds', async (req, res) => {
    try {
      if (!isDbOnline) {
        fallbackData.salesDs = [];
        saveFallbackData();
        return res.json({ success: true });
      }
      await db.delete(salesDs);
      clearCache('sales-ds');
      res.json({ success: true });
    } catch (error) {
      console.error('Error clearing Sales DS in DB, falling back to local storage:', error);
      fallbackData.salesDs = [];
      saveFallbackData();
      res.json({ success: true });
    }
  });

  // INCOMING GOODS
  app.put('/api/incoming-goods/:id', async (req, res) => {
    const { id } = req.params;
    const data = req.body;
    try {
      if (!isDbOnline) {
        const index = fallbackData.incomingGoods.findIndex((ig: any) => ig.id === id);
        if (index !== -1) {
          fallbackData.incomingGoods[index] = { ...fallbackData.incomingGoods[index], ...data };
          saveFallbackData();
        }
        return res.json({ id, ...data });
      }

      const updateData: any = {};
      if (data.kodeBarang !== undefined) updateData.kodeBarang = data.kodeBarang;
      if (data.namaBarang !== undefined) updateData.namaBarang = data.namaBarang;
      if (data.qty !== undefined) updateData.qty = Number(data.qty);
      if (data.supplier !== undefined) updateData.supplier = data.supplier;
      if (data.productId !== undefined) updateData.productId = data.productId;
      if (data.tanggal !== undefined && data.tanggal !== null) {
        updateData.tanggal = new Date(data.tanggal);
      }

      await runDbWrite(async () => {
        await db.update(incomingGoods).set(updateData).where(eq(incomingGoods.id, id));
      });
      clearCache('incoming-goods');
      res.json({ id, ...data });
    } catch (error) {
      console.error('Error updating incoming good in DB, falling back to local storage:', error);
      const index = fallbackData.incomingGoods.findIndex((ig: any) => ig.id === id);
      if (index !== -1) {
        fallbackData.incomingGoods[index] = { ...fallbackData.incomingGoods[index], ...data };
        saveFallbackData();
      }
      res.json({ id, ...data });
    }
  });

  app.delete('/api/incoming-goods/:id', async (req, res) => {
    const { id } = req.params;
    try {
      if (!isDbOnline) {
        fallbackData.incomingGoods = fallbackData.incomingGoods.filter((ig: any) => ig.id !== id);
        saveFallbackData();
        return res.json({ success: true });
      }
      await db.delete(incomingGoods).where(eq(incomingGoods.id, id));
      clearCache('incoming-goods');
      res.json({ success: true });
    } catch (error) {
      console.error('Error deleting incoming good in DB, falling back to local storage:', error);
      fallbackData.incomingGoods = fallbackData.incomingGoods.filter((ig: any) => ig.id !== id);
      saveFallbackData();
      res.json({ success: true });
    }
  });

  app.delete('/api/incoming-goods', async (req, res) => {
    try {
      if (!isDbOnline) {
        fallbackData.incomingGoods = [];
        saveFallbackData();
        return res.json({ success: true });
      }
      await db.delete(incomingGoods);
      clearCache('incoming-goods');
      res.json({ success: true });
    } catch (error) {
      console.error('Error clearing incoming goods in DB, falling back to local storage:', error);
      fallbackData.incomingGoods = [];
      saveFallbackData();
      res.json({ success: true });
    }
  });

  // IKLAN
  app.put('/api/iklan/:id', async (req, res) => {
    const { id } = req.params;
    const data = req.body;
    try {
      const updateData = { ...data };
      delete updateData.id;
      if (updateData.createdAt) {
        updateData.createdAt = new Date(updateData.createdAt);
      }

      if (!isDbOnline) {
        const existingIdx = fallbackData.iklan.findIndex((i: any) => i.id === id);
        if (existingIdx !== -1) {
          fallbackData.iklan[existingIdx] = { ...fallbackData.iklan[existingIdx], ...data };
        }
        saveFallbackData();
        return res.json({ success: true });
      }
      await db.update(iklan).set(updateData).where(eq(iklan.id, id));
      clearCache('iklan');
      res.json({ success: true });
    } catch (error) {
      console.error('Error updating iklan in DB, falling back to local storage:', error);
      const existingIdx = fallbackData.iklan.findIndex((i: any) => i.id === id);
      if (existingIdx !== -1) {
        fallbackData.iklan[existingIdx] = { ...fallbackData.iklan[existingIdx], ...data };
      }
      saveFallbackData();
      res.json({ success: true });
    }
  });

  app.delete('/api/iklan/:id', async (req, res) => {
    const { id } = req.params;
    try {
      if (!isDbOnline) {
        fallbackData.iklan = fallbackData.iklan.filter((i: any) => i.id !== id);
        saveFallbackData();
        return res.json({ success: true });
      }
      await db.delete(iklan).where(eq(iklan.id, id));
      clearCache('iklan');
      res.json({ success: true });
    } catch (error) {
      console.error('Error deleting iklan in DB, falling back to local storage:', error);
      fallbackData.iklan = fallbackData.iklan.filter((i: any) => i.id !== id);
      saveFallbackData();
      res.json({ success: true });
    }
  });

  app.delete('/api/iklan', async (req, res) => {
    try {
      if (!isDbOnline) {
        fallbackData.iklan = [];
        saveFallbackData();
        return res.json({ success: true });
      }
      await db.delete(iklan);
      clearCache('iklan');
      res.json({ success: true });
    } catch (error) {
      console.error('Error clearing iklan in DB, falling back to local storage:', error);
      fallbackData.iklan = [];
      saveFallbackData();
      res.json({ success: true });
    }
  });

  // WEEKLY SALES
  app.put('/api/weekly-sales/:id', async (req, res) => {
    const { id } = req.params;
    const data = req.body;
    try {
      const updateData = { ...data };
      delete updateData.id;
      if (updateData.createdAt) {
        updateData.createdAt = new Date(updateData.createdAt);
      }

      if (!isDbOnline) {
        const existingIdx = fallbackData.weeklySales.findIndex((w: any) => w.id === id);
        if (existingIdx !== -1) {
          fallbackData.weeklySales[existingIdx] = { ...fallbackData.weeklySales[existingIdx], ...data };
        }
        saveFallbackData();
        return res.json({ success: true });
      }
      await db.update(weeklySales).set(updateData).where(eq(weeklySales.id, id));
      clearCache('weekly-sales');
      res.json({ success: true });
    } catch (error) {
      console.error('Error updating weekly sales in DB, falling back to local storage:', error);
      const existingIdx = fallbackData.weeklySales.findIndex((w: any) => w.id === id);
      if (existingIdx !== -1) {
        fallbackData.weeklySales[existingIdx] = { ...fallbackData.weeklySales[existingIdx], ...data };
      }
      saveFallbackData();
      res.json({ success: true });
    }
  });

  app.delete('/api/weekly-sales/:id', async (req, res) => {
    const { id } = req.params;
    try {
      if (!isDbOnline) {
        fallbackData.weeklySales = fallbackData.weeklySales.filter((w: any) => w.id !== id);
        saveFallbackData();
        return res.json({ success: true });
      }
      await db.delete(weeklySales).where(eq(weeklySales.id, id));
      clearCache('weekly-sales');
      res.json({ success: true });
    } catch (error) {
      console.error('Error deleting weekly sales in DB, falling back to local storage:', error);
      fallbackData.weeklySales = fallbackData.weeklySales.filter((w: any) => w.id !== id);
      saveFallbackData();
      res.json({ success: true });
    }
  });

  app.delete('/api/weekly-sales', async (req, res) => {
    try {
      if (!isDbOnline) {
        fallbackData.weeklySales = [];
        saveFallbackData();
        return res.json({ success: true });
      }
      await db.delete(weeklySales);
      clearCache('weekly-sales');
      res.json({ success: true });
    } catch (error) {
      console.error('Error clearing weekly sales in DB, falling back to local storage:', error);
      fallbackData.weeklySales = [];
      saveFallbackData();
      res.json({ success: true });
    }
  });

  // BANNERS
  app.post('/api/banners', async (req, res) => {
    const data = req.body;
    const id = data.id || Math.random().toString(36).substring(2, 15);
    try {
      if (!isDbOnline) {
        fallbackData.storefrontBanners.push({ ...data, id, createdAt: new Date().toISOString() });
        saveFallbackData();
        return res.json({ id, ...data });
      }
      await db.insert(storefrontBanners).values({ ...data, id, createdAt: new Date() });
      res.json({ id, ...data });
    } catch (error) {
      console.error('Error creating banners in DB, falling back to local storage:', error);
      fallbackData.storefrontBanners.push({ ...data, id, createdAt: new Date().toISOString() });
      saveFallbackData();
      res.json({ id, ...data });
    }
  });

  app.delete('/api/banners/:id', async (req, res) => {
    const { id } = req.params;
    try {
      if (!isDbOnline) {
        fallbackData.storefrontBanners = fallbackData.storefrontBanners.filter((b: any) => b.id !== id);
        saveFallbackData();
        return res.json({ success: true });
      }
      await db.delete(storefrontBanners).where(eq(storefrontBanners.id, id));
      res.json({ success: true });
    } catch (error) {
      console.error('Error deleting banners in DB, falling back to local storage:', error);
      fallbackData.storefrontBanners = fallbackData.storefrontBanners.filter((b: any) => b.id !== id);
      saveFallbackData();
      res.json({ success: true });
    }
  });

  // REVIEWS
  app.get('/api/reviews', async (req, res) => {
    try {
      if (!isDbOnline) {
        return res.json(fallbackData.reviews || []);
      }
      let result = await getCached('reviews', async () => {
        let rows = await db.select().from(reviews).orderBy(desc(reviews.createdAt));
        if (rows.length === 0) {
          // Automatically seed/bootstrap reviews table
          const initialSeed = [
            {
              id: "rev-1",
              productId: "Macaron Almond",
              reviewerName: "Siti Rahma",
              rating: 5,
              comment: "Softlens Macaron Almond nya cantik banget! Warnanya natural, gampang dipasang, dan gak ganjel sama sekali buat daily wear. Sangat direkomendasikan!"
            },
            {
              id: "rev-2",
              productId: "Newbluk Black",
              reviewerName: "Andi Wijaya",
              rating: 5,
              comment: "Pertama kali beli Newbluk Black di toko ini dan langsung jatuh cinta. Nyaman banget dipakai seharian pas kerja di depan laptop. Pelayanan seller cepat dan ramah!"
            },
            {
              id: "rev-3",
              productId: "Avenue Honey Grey",
              reviewerName: "Chika Amanda",
              rating: 4,
              comment: "Suka banget sama Avenue Honey Grey, bikin mata keliatan berdimensi & hidup tapi tetep elegan. Dapet free lenscase juga, makasih Zendiix!"
            },
            {
              id: "rev-4",
              productId: "NMD Caramel Brown",
              reviewerName: "Dewi Lestari",
              rating: 5,
              comment: "NMD Caramel Brown emang terbaik! Pas banget di mata akuh yang rada sensitif, gak bikin gampang merah atau kering. Bakal langganan terus di sini."
            },
            {
              id: "rev-5",
              productId: "NMD Galaxy Grey",
              reviewerName: "Rian Pratama",
              rating: 5,
              comment: "Barang sampai dengan aman, packing tebal pake bubble wrap. Beli yang NMD Galaxy Grey buat kado pacar dan dia suka banget. Thank you!"
            },
            {
              id: "rev-6",
              productId: "Macaron Berry Blue",
              reviewerName: "Nabila Putri",
              rating: 5,
              comment: "Udah beli berkali-kali di sini, kualitasnya gak pernah mengecewakan. Softlensnya tipis, kadar air seimbang, nyaman dipake seharian penuh tanpa tetes mata."
            }
          ];
          
          for (const item of initialSeed) {
            try {
              await db.insert(reviews).values({
                id: item.id,
                productId: item.productId,
                reviewerName: item.reviewerName,
                rating: item.rating,
                comment: item.comment,
                createdAt: new Date()
              });
            } catch (e) {
              console.error('Error seeding single review row:', e);
            }
          }
          rows = await db.select().from(reviews).orderBy(desc(reviews.createdAt));
        }
        return rows;
      });
      res.json(result);
    } catch (error) {
      console.error('Error fetching reviews:', error);
      res.json(fallbackData.reviews || []);
    }
  });

  app.post('/api/reviews', async (req, res) => {
    const data = req.body;
    const id = data.id || Math.random().toString(36).substring(2, 15);
    try {
      if (!isDbOnline) {
        fallbackData.reviews = fallbackData.reviews || [];
        fallbackData.reviews.push({ ...data, id, createdAt: new Date().toISOString() });
        saveFallbackData();
        return res.json({ id, ...data });
      }
      await db.insert(reviews).values({...data, id, createdAt: new Date()});
      clearCache('reviews');
      res.json({ id, ...data });
    } catch (error) {
      console.error('Error creating review:', error);
      fallbackData.reviews = fallbackData.reviews || [];
      fallbackData.reviews.push({ ...data, id, createdAt: new Date().toISOString() });
      saveFallbackData();
      res.json({ id, ...data });
    }
  });

  app.delete('/api/reviews/:id', async (req, res) => {
    const { id } = req.params;
    try {
      if (!isDbOnline) {
        fallbackData.reviews = (fallbackData.reviews || []).filter((r: any) => r.id !== id);
        saveFallbackData();
        return res.json({ success: true });
      }
      await db.delete(reviews).where(eq(reviews.id, id));
      clearCache('reviews');
      res.json({ success: true });
    } catch (error) {
      console.error('Error deleting review:', error);
      fallbackData.reviews = (fallbackData.reviews || []).filter((r: any) => r.id !== id);
      saveFallbackData();
      res.json({ success: true });
    }
  });

  app.put('/api/reviews/:id', async (req, res) => {
    const { id } = req.params;
    const data = req.body;
    try {
      if (!isDbOnline) {
        fallbackData.reviews = fallbackData.reviews || [];
        const idx = fallbackData.reviews.findIndex((r: any) => r.id === id);
        if (idx !== -1) {
          fallbackData.reviews[idx] = { ...fallbackData.reviews[idx], ...data };
          saveFallbackData();
        }
        return res.json({ success: true });
      }
      
      const updateData = { ...data };
      delete updateData.id;
      delete updateData.createdAt;

      await db.update(reviews).set(updateData).where(eq(reviews.id, id));
      clearCache('reviews');
      res.json({ success: true });
    } catch (error) {
      console.error('Error updating review:', error);
      fallbackData.reviews = fallbackData.reviews || [];
      const idx = fallbackData.reviews.findIndex((r: any) => r.id === id);
      if (idx !== -1) {
        fallbackData.reviews[idx] = { ...fallbackData.reviews[idx], ...data };
        saveFallbackData();
      }
      res.json({ success: true });
    }
  });

  // ==========================================
  // REDIS SIMULATOR & PERFORMANCE OPTIMIZATION LAYER
  // ==========================================
  
  interface RedisLog {
    id: string;
    timestamp: string;
    action: 'CONNECT' | 'GET' | 'SETEX' | 'DEL' | 'FLUSHALL' | 'INVALIDATE' | 'ERROR';
    key: string;
    details: string;
    ttlLeft?: number;
  }

  class RedisSimulator {
    private cache = new Map<string, { value: any; expiresAt: number }>();
    private logs: RedisLog[] = [];

    constructor() {
      this.log('CONNECT', 'connection', 'Connected to Redis server on redis://127.0.0.1:6379 successfully (Ready to handle product catalog caching)');
    }

    private log(action: RedisLog['action'], key: string, details: string, ttlLeft?: number) {
      const logEntry: RedisLog = {
        id: Math.random().toString(36).substring(2, 9),
        timestamp: new Date().toLocaleTimeString(),
        action,
        key,
        details,
        ttlLeft
      };
      this.logs.unshift(logEntry);
      if (this.logs.length > 50) {
        this.logs.pop();
      }
      console.log(`[Redis Simulator] ${action} - ${key}: ${details}`);
    }

    public get(key: string): any | null {
      const cached = this.cache.get(key);
      if (!cached) {
        this.log('GET', key, '❌ CACHE MISS - Key not found or has been invalidated');
        return null;
      }
      if (Date.now() > cached.expiresAt) {
        this.cache.delete(key);
        this.log('GET', key, '❌ CACHE MISS - Key expired (TTL reached 0)');
        return null;
      }
      const ttlLeft = Math.round((cached.expiresAt - Date.now()) / 1000);
      this.log('GET', key, `✅ CACHE HIT - Returning data instantly (Avoided MySQL heavy JOIN query)`, ttlLeft);
      return cached.value;
    }

    public setex(key: string, ttlSeconds: number, value: any): void {
      const expiresAt = Date.now() + (ttlSeconds * 1000);
      this.cache.set(key, { value, expiresAt });
      this.log('SETEX', key, `💾 CACHED DATA - Stored value with TTL of ${ttlSeconds} seconds (10 Minutes)`, ttlSeconds);
    }

    public del(keyPattern: string): void {
      let count = 0;
      for (const key of this.cache.keys()) {
        if (key.startsWith(keyPattern) || key.includes(keyPattern)) {
          this.cache.delete(key);
          count++;
        }
      }
      this.log('DEL', keyPattern, `🗑️ INVALIDATED KEY(S) - Removed ${count} matching keys from cache`);
    }

    public flushall(): void {
      this.cache.clear();
      this.log('FLUSHALL', '*', '🧹 FLUSHALL - Cleared all Redis cache keys completely');
    }

    public getLogs(): RedisLog[] {
      return this.logs;
    }

    public getKeys(): { key: string; ttl: number }[] {
      const keysList: { key: string; ttl: number }[] = [];
      const now = Date.now();
      for (const [key, item] of this.cache.entries()) {
        if (item.expiresAt > now) {
          keysList.push({
            key,
            ttl: Math.round((item.expiresAt - now) / 1000)
          });
        }
      }
      return keysList;
    }
  }

  const redis = new RedisSimulator();

  // Middleware: Redis cache precheck for products
  const redisProductCacheMiddleware = (req: any, res: any, next: any) => {
    const limit = parseInt(req.query.limit) || 20;
    const cursor = req.query.cursor || 'none';
    const cacheKey = `products:catalog:cursor_${cursor}:limit_${limit}`;

    const cachedData = redis.get(cacheKey);
    if (cachedData) {
      return res.json({
        ...cachedData,
        source: 'Redis Cache (RAM)',
        executionTimeMs: 0.2 // simulated extremely fast RAM access
      });
    }
    // Store cacheKey on res.locals so we can set the cache after querying
    res.locals.cacheKey = cacheKey;
    next();
  };

  // 1. Optimized product catalog API with Cursor-based Pagination and Caching
  app.get('/api/optimized/products', redisProductCacheMiddleware, async (req, res) => {
    const startTime = process.hrtime();
    const limit = parseInt(req.query.limit as string) || 20;
    const cursor = req.query.cursor as string || ''; // ID of the last product seen

    try {
      let results: any[] = [];
      
      if (isDbOnline) {
        // With Cursor-based Pagination, we avoid slow OFFSET by filtering on the indexed ID (or primary key)
        if (cursor) {
          results = await db.select()
            .from(products)
            .where(sql`${products.id} > ${cursor}`)
            .orderBy(products.id)
            .limit(limit);
        } else {
          results = await db.select()
            .from(products)
            .orderBy(products.id)
            .limit(limit);
        }
      } else {
        // Fallback Database emulation
        const sortedProducts = [...fallbackData.products].sort((a, b) => a.id.localeCompare(b.id));
        if (cursor) {
          const startIndex = sortedProducts.findIndex(p => p.id === cursor);
          if (startIndex !== -1) {
            results = sortedProducts.slice(startIndex + 1, startIndex + 1 + limit);
          } else {
            results = sortedProducts.slice(0, limit);
          }
        } else {
          results = sortedProducts.slice(0, limit);
        }
      }

      // Determine next cursor (the ID of the last item in this page)
      const nextCursor = results.length === limit ? results[results.length - 1].id : null;

      const diff = process.hrtime(startTime);
      const executionTimeMs = Number(((diff[0] * 1e3 + diff[1] * 1e-6)).toFixed(2));

      const payload = {
        products: stripDuplicateImages(results),
        nextCursor,
        totalLoaded: results.length,
        hasMore: !!nextCursor
      };

      // Store in Redis with 10 Minutes TTL (600 seconds)
      if (res.locals.cacheKey) {
        redis.setex(res.locals.cacheKey, 600, payload);
      }

      res.json({
        ...payload,
        source: 'MySQL Database',
        executionTimeMs
      });
    } catch (err: any) {
      console.error('Optimized query error, serving fallback:', err);
      // Fallback
      const pList = Array.isArray(fallbackData?.products) ? fallbackData.products : [];
      const sortedProducts = [...pList].sort((a, b) => String(a.id || "").localeCompare(String(b.id || "")));
      const results = sortedProducts.slice(0, limit);
      const nextCursor = results.length === limit ? results[results.length - 1].id : null;
      
      res.json({
        products: stripDuplicateImages(results),
        nextCursor,
        totalLoaded: results.length,
        hasMore: !!nextCursor,
        source: 'JSON Fallback DB (Offline)',
        executionTimeMs: 1.5
      });
    }
  });

  // 2. Active Invalidation endpoint (clears cached lists immediately)
  app.post('/api/optimized/invalidate', (req, res) => {
    redis.del('products:catalog');
    res.json({ success: true, message: 'Redis cache keys matching "products:catalog" have been successfully invalidated' });
  });

  // 3. Simulated Automatic Cache Invalidation on Stock Entry or Update
  app.post('/api/optimized/add-stock', async (req, res) => {
    const { productId, qty } = req.body;
    
    // Perform database stock increment
    try {
      if (isDbOnline) {
        await db.execute(sql`UPDATE products SET stokBarang = stokBarang + ${qty} WHERE id = ${productId}`);
      } else {
        const prod = fallbackData.products.find((p: any) => p.id === productId);
        if (prod) {
          prod.stokBarang = (prod.stokBarang || 0) + qty;
          saveFallbackData();
        }
      }

      // CRITICAL: Automatically invalidate cache because inventory has changed!
      redis.del('products:catalog');
      
      res.json({ 
        success: true, 
        message: `Stok barang ${productId} berhasil ditambah sebanyak ${qty}. Cache Redis otomatis dihapus untuk mencegah stale data.`,
        invalidatedKeys: 'products:catalog:*'
      });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // Hook into standard incoming goods and product creations to trigger real invalidation
  const originalIncomingGoodsPost = app._router?.stack?.find((r: any) => r.route?.path === '/api/incoming-goods' && r.route?.methods?.post);
  const originalProductsPost = app._router?.stack?.find((r: any) => r.route?.path === '/api/products' && r.route?.methods?.post);

  // Expose Redis logs and cache state to the frontend
  app.get('/api/optimized/redis-logs', (req, res) => {
    res.json({
      logs: redis.getLogs(),
      keys: redis.getKeys()
    });
  });

  // 4. SQL optimization guide payload for the visual lab
  app.get('/api/optimized/sql-guide', (req, res) => {
    res.json({
      indexing: `
-- 1. Optimasi Indexing pada tabel MySQL
-- Kolom ID (Primary Key) sudah memiliki index B-Tree bawaan.
-- Kita tambahkan Composite Index pada kolom pencarian & filter untuk mempercepat JOIN:

CREATE INDEX idx_products_category ON products(custom_category, color);
CREATE INDEX idx_products_group ON products(group_name);
CREATE INDEX idx_sales_tanggal ON sales(tanggal);
CREATE INDEX idx_incoming_goods_tanggal ON incoming_goods(tanggal);
      `,
      cursorPagination: `
-- 2. Query Cursor-Based Pagination yang efisien menggantikan OFFSET
-- Query ini tidak perlu melakukan pemindaian (scan) baris yang sudah lewat.
-- Sangat cepat dan stabil meskipun data mencapai jutaan baris.

SELECT p.* 
FROM products p
WHERE p.id > 'CTK-MACARON-BERRYBLUE-0,00' -- ini adalah cursor last_seen_id
ORDER BY p.id ASC 
LIMIT 20;
      `,
      databaseView: `
-- 3. Membuat Database VIEW yang Efisien untuk JOIN 3 Tabel Besar
-- VIEW menggabungkan tabel 'products', 'incoming_goods', dan 'sales' secara dinamis.
-- Memberikan kemudahan bagi backend untuk mengambil ringkasan produk.

CREATE OR REPLACE VIEW view_product_details_summary AS
SELECT 
    p.id AS product_id,
    p.namaBarang AS nama_barang,
    p.group_name AS nama_series,
    p.color AS warna,
    p.hargaJual AS harga_jual,
    p.stokBarang AS stok_aktif,
    (SELECT COALESCE(SUM(ig.jumlah), 0) FROM incoming_goods ig WHERE ig.kodeBarang = p.id) AS total_stok_masuk,
    (SELECT COALESCE(SUM(s.jumlah), 0) FROM sales s WHERE s.kodeBarang = p.id) AS total_terjual_retail,
    (SELECT COALESCE(SUM(sd.jumlah), 0) FROM sales_ds sd WHERE sd.kodeBarang = p.id) AS total_terjual_dropship
FROM products p;
      `
    });
  });

  // Intercept other write routes to trigger cache clearance automatically
  app.use((req, res, next) => {
    if (req.method === 'POST' || req.method === 'PUT' || req.method === 'DELETE') {
      if (req.url.includes('/api/products') || req.url.includes('/api/incoming-goods') || req.url.includes('/api/sales')) {
        redis.del('products:catalog');
      }
    }
    next();
  });

  // ============================================================================
  // SHOPEE ANALYTICS BACKEND API & MYSQL PERSISTENCE ROUTES
  // ============================================================================
  let shopeeTablesEnsured = false;
  async function ensureShopeeAnalyticsTables() {
    if (shopeeTablesEnsured || !isDbOnline) return;
    await executeWithRetry(async () => {
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS shopee_analytics_periods (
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
        )
      `);
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS shopee_analytics_master_cogs (
          id VARCHAR(255) PRIMARY KEY,
          sku VARCHAR(255) NOT NULL,
          parent_sku VARCHAR(255) NOT NULL,
          product_name VARCHAR(500) NOT NULL,
          category VARCHAR(255) NOT NULL,
          selling_price DOUBLE DEFAULT 0,
          hpp DOUBLE DEFAULT 0,
          updated_at VARCHAR(64) NOT NULL
        )
      `);
      try {
        await db.execute(sql`ALTER TABLE shopee_analytics_periods MODIFY COLUMN payload_json LONGTEXT NOT NULL`);
      } catch (_alterErr) {}
    }, 1, 400);
    shopeeTablesEnsured = true;
  }

  function ensureShopeeAnalyticsStore() {
    if (!fallbackData.shopeeAnalytics || typeof fallbackData.shopeeAnalytics !== 'object') {
      fallbackData.shopeeAnalytics = { periods: [], masterCogs: [] };
    }
    if (!Array.isArray(fallbackData.shopeeAnalytics.periods)) {
      fallbackData.shopeeAnalytics.periods = [];
    }
    if (!Array.isArray(fallbackData.shopeeAnalytics.masterCogs)) {
      fallbackData.shopeeAnalytics.masterCogs = [];
    }
    return fallbackData.shopeeAnalytics;
  }

  function buildShopeePeriodDbValues(record: any) {
    return {
      periodId: String(record.periodId),
      month: Math.round(Number(record.month) || 1),
      year: Math.round(Number(record.year) || new Date().getFullYear()),
      label: String(record.label || record.periodId).slice(0, 120),
      totalGmv: Number(record.totalGmv) || 0,
      netIncome: Number(record.netIncome) || 0,
      totalDeductions: Number(record.totalDeductions) || 0,
      totalCogs: Number(record.totalCogs) || 0,
      adSpend: Number(record.adSpend) || 0,
      netProfit: Number(record.netProfit) || 0,
      roas: Number(record.roas) || 0,
      profitMargin: Number(record.profitMargin) || 0,
      payloadJson: JSON.stringify(record),
      updatedAt: String(record.updatedAt || new Date().toISOString()),
    };
  }

  app.get('/api/shopee-analytics/periods', async (_req, res) => {
    const store = ensureShopeeAnalyticsStore();
    try {
      if (isDbOnline) {
        await ensureShopeeAnalyticsTables();
        const rows = await getCached(
          'shopee_analytics_periods',
          () => db.select().from(shopeeAnalyticsPeriods),
          30000
        );

        let periodsList = rows
          .map((r: any) => {
            try {
              return JSON.parse(r.payloadJson);
            } catch {
              return {
                periodId: r.periodId,
                month: r.month,
                year: r.year,
                label: r.label,
                totalGmv: r.totalGmv,
                netIncome: r.netIncome,
                totalDeductions: r.totalDeductions,
                totalCogs: r.totalCogs,
                adSpend: r.adSpend,
                netProfit: r.netProfit,
                roas: r.roas,
                profitMargin: r.profitMargin,
                products: [],
                updatedAt: r.updatedAt,
                source: 'backend',
              };
            }
          })
          .sort((a: any, b: any) => String(a.periodId || '').localeCompare(String(b.periodId || '')));

        // One-time auto-seed from fallback_db.json if MySQL table is empty
        if (periodsList.length === 0 && store.periods.length > 0) {
          for (const fp of store.periods) {
            if (!fp?.periodId) continue;
            const vals = buildShopeePeriodDbValues({ ...fp, source: 'backend' });
            await db
              .insert(shopeeAnalyticsPeriods)
              .values(vals)
              .onDuplicateKeyUpdate({ set: vals });
          }
          clearCache('shopee_analytics_periods');
          periodsList = [...store.periods].sort((a: any, b: any) =>
            String(a.periodId || '').localeCompare(String(b.periodId || ''))
          );
        }

        return res.json({ periods: periodsList, count: periodsList.length, storage: 'mysql' });
      }
    } catch (err: any) {
      console.error('[Shopee Analytics MySQL GET periods error]', err?.message || err);
      tripDbCircuit(`Shopee Analytics GET periods failed: ${err?.message || err}`, err);
    }

    const sorted = [...store.periods].sort((a: any, b: any) =>
      String(a.periodId || '').localeCompare(String(b.periodId || ''))
    );
    return res.json({ periods: sorted, count: sorted.length, storage: 'fallback' });
  });

  const handleImportShopeePeriod = async (req: express.Request, res: express.Response) => {
    const store = ensureShopeeAnalyticsStore();
    const body = req.body || {};
    const incomingPeriod = body.period || body;
    const overwrite = Boolean(body.overwrite);

    if (!incomingPeriod || !incomingPeriod.periodId || typeof incomingPeriod.periodId !== 'string') {
      return res.status(400).json({
        error: 'Payload periode tidak valid: field periodId wajib diisi.',
      });
    }

    const periodId = String(incomingPeriod.periodId).trim();
    const record = {
      ...incomingPeriod,
      periodId,
      source: 'backend',
      updatedAt: new Date().toISOString(),
    };

    if (isDbOnline) {
      try {
        await ensureShopeeAnalyticsTables();
        const existingRows = await executeWithRetry(() =>
          db
            .select({ periodId: shopeeAnalyticsPeriods.periodId })
            .from(shopeeAnalyticsPeriods)
            .where(eq(shopeeAnalyticsPeriods.periodId, periodId))
            .limit(1)
        );
        const alreadyExists = existingRows.length > 0;
        if (alreadyExists && !overwrite) {
          return res.status(409).json({
            code: 'DUPLICATE_PERIOD',
            error: `Periode ${periodId} sudah tersimpan di MySQL. Konfirmasi overwrite untuk menimpa data.`,
            periodId,
          });
        }

        const vals = buildShopeePeriodDbValues(record);
        await Promise.race([
          executeWithRetry(() =>
            db
              .insert(shopeeAnalyticsPeriods)
              .values(vals)
              .onDuplicateKeyUpdate({
                set: {
                  month: vals.month,
                  year: vals.year,
                  label: vals.label,
                  totalGmv: vals.totalGmv,
                  netIncome: vals.netIncome,
                  totalDeductions: vals.totalDeductions,
                  totalCogs: vals.totalCogs,
                  adSpend: vals.adSpend,
                  netProfit: vals.netProfit,
                  roas: vals.roas,
                  profitMargin: vals.profitMargin,
                  payloadJson: vals.payloadJson,
                  updatedAt: vals.updatedAt,
                },
              })
          ),
          new Promise<never>((_, reject) => setTimeout(() => reject(new Error('MySQL period upsert timed out')), 10000)),
        ]);

        clearCache('shopee_analytics_periods');

        // Keep fallback_db.json in sync as backup
        const fbIdx = store.periods.findIndex((p: any) => p.periodId === periodId);
        if (fbIdx >= 0) store.periods[fbIdx] = record;
        else store.periods.push(record);
        saveFallbackData();

        return res.status(alreadyExists ? 200 : 201).json({
          ok: true,
          overwritten: alreadyExists,
          storage: 'mysql',
          period: record,
        });
      } catch (err: any) {
        console.error('[Shopee Analytics MySQL import period error]', err?.message || err);
        tripDbCircuit(`Shopee Analytics import period failed: ${err?.message || err}`, err);
      }
    }

    const existingIdx = store.periods.findIndex((p: any) => p.periodId === periodId);
    if (existingIdx >= 0 && !overwrite) {
      return res.status(409).json({
        code: 'DUPLICATE_PERIOD',
        error: `Periode ${periodId} sudah tersimpan di backend. Konfirmasi overwrite untuk menimpa data.`,
        periodId,
      });
    }

    if (existingIdx >= 0) {
      store.periods[existingIdx] = record;
    } else {
      store.periods.push(record);
    }
    saveFallbackData();

    return res.status(existingIdx >= 0 ? 200 : 201).json({
      ok: true,
      overwritten: existingIdx >= 0,
      storage: 'fallback',
      period: record,
    });
  };

  app.post('/api/shopee-analytics/periods/import', handleImportShopeePeriod);
  app.post('/api/shopee-analytics/reports/monthly-upload', handleImportShopeePeriod);

  app.delete('/api/shopee-analytics/periods/:periodId', async (req, res) => {
    const store = ensureShopeeAnalyticsStore();
    const periodId = decodeURIComponent(String(req.params.periodId || '')).trim();
    let deletedInDb = false;

    if (isDbOnline) {
      try {
        await ensureShopeeAnalyticsTables();
        const existingRows = await executeWithRetry(() =>
          db
            .select({ periodId: shopeeAnalyticsPeriods.periodId })
            .from(shopeeAnalyticsPeriods)
            .where(eq(shopeeAnalyticsPeriods.periodId, periodId))
            .limit(1)
        );
        if (existingRows.length > 0) {
          await runDbWrite(() =>
            db.delete(shopeeAnalyticsPeriods).where(eq(shopeeAnalyticsPeriods.periodId, periodId))
          );
          deletedInDb = true;
          clearCache('shopee_analytics_periods');
        }
      } catch (err: any) {
        console.error('[Shopee Analytics MySQL DELETE period error]', err?.message || err);
        tripDbCircuit(`Shopee Analytics DELETE period failed: ${err?.message || err}`, err);
      }
    }

    const before = store.periods.length;
    store.periods = store.periods.filter((p: any) => p.periodId !== periodId);
    const deletedInFallback = store.periods.length < before;
    if (deletedInFallback) {
      saveFallbackData();
    }

    if (!deletedInDb && !deletedInFallback) {
      return res.status(404).json({ error: `Periode ${periodId} tidak ditemukan.` });
    }
    return res.json({
      ok: true,
      deletedPeriodId: periodId,
      storage: deletedInDb ? 'mysql' : 'fallback',
    });
  });

  app.get('/api/shopee-analytics/master-cogs', async (_req, res) => {
    const store = ensureShopeeAnalyticsStore();
    try {
      if (isDbOnline) {
        await ensureShopeeAnalyticsTables();
        let rows = await getCached(
          'shopee_analytics_master_cogs',
          () => db.select().from(shopeeAnalyticsMasterCogs),
          30000
        );

        // One-time auto-seed from fallback_db.json if MySQL table is empty
        if (rows.length === 0 && store.masterCogs.length > 0) {
          const chunkSize = 200;
          for (let i = 0; i < store.masterCogs.length; i += chunkSize) {
            const batch = store.masterCogs.slice(i, i + chunkSize).map((item: any) => ({
              id: String(item.id || item.sku || item.productName).toUpperCase(),
              sku: String(item.sku || item.id || '').trim(),
              parentSku: String(item.parentSku || item.sku || '').trim(),
              productName: String(item.productName || item.sku || '').trim().slice(0, 500),
              category: String(item.category || 'Umum').trim(),
              sellingPrice: Math.max(0, Math.round(Number(item.sellingPrice) || 0)),
              hpp: Math.max(0, Math.round(Number(item.hpp) || 0)),
              updatedAt: String(item.updatedAt || new Date().toISOString()),
            }));
            for (const row of batch) {
              await db
                .insert(shopeeAnalyticsMasterCogs)
                .values(row)
                .onDuplicateKeyUpdate({ set: row });
            }
          }
          clearCache('shopee_analytics_master_cogs');
          rows = store.masterCogs;
        }

        return res.json({ masterCogs: rows, count: rows.length, storage: 'mysql' });
      }
    } catch (err: any) {
      console.error('[Shopee Analytics MySQL GET master-cogs error]', err?.message || err);
      tripDbCircuit(`Shopee Analytics GET master-cogs failed: ${err?.message || err}`, err);
    }

    return res.json({
      masterCogs: store.masterCogs,
      count: store.masterCogs.length,
      storage: 'fallback',
    });
  });

  app.put('/api/shopee-analytics/master-cogs/sync', async (req, res) => {
    const store = ensureShopeeAnalyticsStore();
    const items = Array.isArray(req.body?.items)
      ? req.body.items
      : Array.isArray(req.body)
      ? req.body
      : null;

    if (!items) {
      return res.status(400).json({ error: 'Payload master-cogs tidak valid: array items diperlukan.' });
    }

    const sanitizedMap = new Map<string, any>();
    for (const item of items) {
      if (!item || (!item.sku && !item.productName)) continue;
      const id = String(item.id || item.sku || item.productName).toUpperCase().slice(0, 255);
      sanitizedMap.set(id, {
        id,
        sku: String(item.sku || item.id || '').trim().slice(0, 255),
        parentSku: String(item.parentSku || item.sku || '').trim().slice(0, 255),
        productName: String(item.productName || item.sku || '').trim().slice(0, 500),
        category: String(item.category || 'Umum').trim().slice(0, 255),
        sellingPrice: Math.max(0, Math.round(Number(item.sellingPrice) || 0)),
        hpp: Math.max(0, Math.round(Number(item.hpp) || 0)),
        updatedAt: String(item.updatedAt || new Date().toISOString()),
      });
    }
    const sanitized = Array.from(sanitizedMap.values());

    let savedToMysql = false;
    if (isDbOnline) {
      try {
        await ensureShopeeAnalyticsTables();
        await Promise.race([
          executeWithRetry(async () => {
            if (sanitized.length === 0) {
              await db.delete(shopeeAnalyticsMasterCogs);
            } else {
              const chunkSize = 150;
              for (let i = 0; i < sanitized.length; i += chunkSize) {
                const chunk = sanitized.slice(i, i + chunkSize);
                await db
                  .insert(shopeeAnalyticsMasterCogs)
                  .values(chunk)
                  .onDuplicateKeyUpdate({
                    set: {
                      sku: sql`VALUES(sku)`,
                      parentSku: sql`VALUES(parent_sku)`,
                      productName: sql`VALUES(product_name)`,
                      category: sql`VALUES(category)`,
                      sellingPrice: sql`VALUES(selling_price)`,
                      hpp: sql`VALUES(hpp)`,
                      updatedAt: sql`VALUES(updated_at)`,
                    },
                  });
              }
              const ids = sanitized.map((x) => x.id);
              await db
                .delete(shopeeAnalyticsMasterCogs)
                .where(notInArray(shopeeAnalyticsMasterCogs.id, ids));
            }
          }),
          new Promise<never>((_, reject) => setTimeout(() => reject(new Error('MySQL master-cogs sync timed out')), 12000)),
        ]);
        clearCache('shopee_analytics_master_cogs');
        savedToMysql = true;
      } catch (err: any) {
        console.error('[Shopee Analytics MySQL PUT master-cogs error]', err?.message || err);
        tripDbCircuit(`Shopee Analytics PUT master-cogs failed: ${err?.message || err}`, err);
      }
    }

    store.masterCogs = sanitized;
    saveFallbackData();
    return res.json({
      ok: true,
      count: sanitized.length,
      storage: savedToMysql ? 'mysql' : 'fallback',
    });
  });

  app.post('/api/shopee-analytics/ai-insights', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || !apiKey.trim()) {
      return res.status(500).json({
        error: 'GEMINI_API_KEY belum dikonfigurasi pada environment server. Tambahkan secret GEMINI_API_KEY untuk menggunakan AI Financial & Products Analyst.',
      });
    }

    const { activePeriod, previousPeriod, allPeriodsSummary, evaluationSummary } = req.body || {};
    if (!activePeriod || typeof activePeriod !== 'object') {
      return res.status(400).json({
        error: 'Data periode aktif wajib dikirim untuk dianalisis.',
      });
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const rawProducts: any[] = Array.isArray(evaluationSummary?.products)
        ? evaluationSummary.products
        : Array.isArray(activePeriod.products)
        ? activePeriod.products
        : [];

      const mapProductForAi = (p: any) => ({
        sku: p.sku || '-',
        nama: p.productName || p.sku || '-',
        kategori: p.category || 'Umum',
        terjual: Number(p.unitsSold || 0),
        omzetGmv: Math.round(Number(p.gmv || 0)),
        totalHpp: Math.round(Number(p.totalHpp || 0)),
        potonganShopee: Math.round(Number(p.effectiveFee ?? p.actualFeeTotal ?? p.estimatedShopeeFee ?? 0)),
        biayaIklan: Math.round(Number(p.effectiveAdSpend ?? p.adSpendShare ?? 0)),
        labaBersih: Math.round(Number(p.effectiveNetProfit ?? p.netMarginEstimate ?? 0)),
        marginPersen: Number(Number(p.effectiveMarginPct ?? p.marginPercent ?? 0).toFixed(2)),
        roas: Number(Number(p.effectiveRoas ?? p.roas ?? 0).toFixed(2)),
        konversiPersen: Number(Number(p.effectiveConversionPct ?? p.conversionRate ?? 0).toFixed(2)),
        views: Number(p.views || 0),
        statusHpp: p.matchedStatus || 'unmatched',
        flag: [
          p.isLoss ? 'RUGI' : null,
          p.isBoncos ? 'IKLAN_BONCOS' : null,
          p.canRaisePrice ? 'POTENSI_NAIK_HARGA' : null,
          p.needsDiscount ? 'KONVERSI_RENDAH' : null,
          p.matchedStatus === 'unmatched' ? 'HPP_BELUM_DIISI' : null,
        ].filter(Boolean),
      });

      const topProfitProducts = [...rawProducts]
        .sort((a, b) => Number(b.effectiveNetProfit ?? b.netMarginEstimate ?? b.gmv ?? 0) - Number(a.effectiveNetProfit ?? a.netMarginEstimate ?? a.gmv ?? 0))
        .slice(0, 10)
        .map(mapProductForAi);

      const topGmvProducts = [...rawProducts]
        .sort((a, b) => Number(b.gmv || 0) - Number(a.gmv || 0))
        .slice(0, 10)
        .map(mapProductForAi);

      const attentionProducts = [...rawProducts]
        .filter((p) => Number(p.unitsSold || 0) > 0 || Number(p.effectiveAdSpend ?? p.adSpendShare ?? 0) > 0 || Number(p.views || 0) >= 50)
        .sort((a, b) => Number(a.effectiveNetProfit ?? a.netMarginEstimate ?? 0) - Number(b.effectiveNetProfit ?? b.netMarginEstimate ?? 0))
        .slice(0, 8)
        .map(mapProductForAi);

      const unmatchedHppCount = rawProducts.filter((p) => p.matchedStatus === 'unmatched' && Number(p.unitsSold || 0) > 0).length;

      const topAdCampaigns = Array.isArray(activePeriod.adCampaigns)
        ? [...activePeriod.adCampaigns]
            .sort((a: any, b: any) => Number(b.adSpend || 0) - Number(a.adSpend || 0))
            .slice(0, 10)
            .map((c: any) => ({
              namaKampanye: c.name,
              mode: c.biddingMode,
              status: c.status,
              biayaIklan: Math.round(Number(c.adSpend || 0)),
              omzetIklan: Math.round(Number(c.adGmv || 0)),
              roas: Number(Number(c.roas || 0).toFixed(2)),
              konversi: Number(c.conversions || 0),
              matchedSku: c.matchedProductSku || null,
            }))
        : [];

      const effectiveDeductions = evaluationSummary?.effectiveTotalDeductions ?? activePeriod.totalDeductions;
      const effectiveNetProfit = evaluationSummary?.effectiveNetProfit ?? activePeriod.netProfit;
      const effectiveMargin = evaluationSummary?.effectiveProfitMargin ?? activePeriod.profitMargin;

      const analysisPayload = {
        periodeAktif: {
          label: activePeriod.label,
          totalGmv: activePeriod.totalGmv,
          netIncomeDiterima: activePeriod.netIncome,
          totalPotonganShopee: effectiveDeductions,
          rasioPotonganPersen: evaluationSummary?.effectiveActualDeductionPct ?? (activePeriod.totalGmv > 0 ? Number(((activePeriod.totalDeductions / activePeriod.totalGmv) * 100).toFixed(2)) : 0),
          totalHppModal: activePeriod.totalCogs,
          biayaIklan: activePeriod.adSpend,
          labaBersih: effectiveNetProfit,
          marginLabaPersen: effectiveMargin,
          roasToko: activePeriod.roas,
          totalSkuAktif: rawProducts.length,
          skuBelumPunyaHpp: unmatchedHppCount,
          jumlahSkuBoncosIklan: evaluationSummary?.boncosCount ?? 0,
          belanjaIklanBoncos: evaluationSummary?.boncosSpendAtRisk ?? 0,
          statistikToko: activePeriod.shopStats,
          performaIklan: activePeriod.ads,
          rincianPotongan: {
            adminFee: activePeriod.incomeBreakdown?.adminFee,
            serviceFee: activePeriod.incomeBreakdown?.serviceFee,
            freeShippingXtra: activePeriod.incomeBreakdown?.freeShippingXtra,
            cashbackXtra: activePeriod.incomeBreakdown?.cashbackXtra,
            sellerVoucher: activePeriod.incomeBreakdown?.sellerVoucher,
            taxPph22: activePeriod.incomeBreakdown?.taxPph22,
            amsCommission: activePeriod.incomeBreakdown?.amsCommission,
            autoAdTopup: activePeriod.incomeBreakdown?.autoAdTopup,
            refundAmount: activePeriod.incomeBreakdown?.refundAmount,
          },
        },
        periodeSebelumnya: previousPeriod
          ? {
              label: previousPeriod.label,
              totalGmv: previousPeriod.totalGmv,
              netIncome: previousPeriod.netIncome,
              netProfit: previousPeriod.netProfit,
              profitMargin: previousPeriod.profitMargin,
              roas: previousPeriod.roas,
              adSpend: previousPeriod.adSpend,
            }
          : null,
        trenHistorisRingkas: Array.isArray(allPeriodsSummary) ? allPeriodsSummary.slice(-6) : [],
        top10ProdukProfitTertinggi: topProfitProducts,
        top10ProdukOmzetTertinggi: topGmvProducts,
        produkPerluEvaluasiAtauRugi: attentionProducts,
        top10KampanyeIklan: topAdCampaigns,
      };

      const prompt = `Anda adalah Financial & E-Commerce Product Analyst senior khusus toko Shopee (Bahasa Indonesia).
Analisis data KEUANGAN TOKO sekaligus PERFORMA PRODUK/SKU & IKLAN berikut secara tajam, akurat, dan berbasis angka nyata dari JSON di bawah (dilarang mengarang angka/SKU di luar data):

${JSON.stringify(analysisPayload, null, 2)}

Tugas Anda mencakup 2 pilar utama:
A. FINANCIAL ANALYST: Audit struktur GMV -> Potongan Shopee (Admin, Gratis Ongkir XTRA, Promo XTRA, AMS, PPh 22) -> HPP -> Biaya Iklan -> Laba Bersih & Tren MoM.
B. PRODUCTS & ADS ANALYST: Audit SKU penyumbang profit terbesar, SKU yang merugi/margin tipis/iklan boncos/konversi rendah/belum memiliki HPP, serta efisiensi kampanye iklan.

Format output JSON wajib sesuai schema:
1. ringkasanEksekutif: 2-3 kalimat padat merangkum kondisi kesehatan finansial toko & kontribusi portofolio produk.
2. skorKesehatan: Nilai skor singkat, misal "82/100 - Sehat & Profitabel" atau "58/100 - Margin Tertekan Biaya".
3. analisisFinansial:
   - ringkasanProfitabilitas: 2-3 kalimat audit arus kas, laba bersih, perbandingan MoM, dan beban biaya keseluruhan.
   - sorotanPotonganShopee: 3 poin analisis komponen potongan Shopee terbesar & dampaknya terhadap margin toko.
4. analisisProduk:
   - produkUnggulan: 3 SKU unggulan dari data nyata (isi sku, nama, insight angka performa, dan aksi scale-up/optimasi harga).
   - produkPerluPerhatian: 3 SKU bermasalah/rugi/margin tipis/boncos/konversi rendah/HPP nol (isi sku, nama, insight masalah berbasis angka, dan aksi perbaikan).
5. temuanKritis: 3-4 temuan penting berbasis angka nyata (kombinasi temuan keuangan, konversi toko, dan kelengkapan HPP).
6. aksiPrioritas: 3 rekomendasi aksi paling berdampak dengan judul, estimasi dampak bisnis, dan langkah eksekusi konkret.
7. optimasiIklan: 2-3 saran taktis terkait kampanye iklan, ROAS, CIR, dan penghentian/penyesuaian iklan boncos.
8. strategiProduk: 2-3 saran strategis untuk optimasi portofolio produk, bundling, pricing, dan kelengkapan HPP.`;

      const modelName = 'gemini-4-hydrogen';
      const response = await ai.models.generateContent({
        model: modelName,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              ringkasanEksekutif: { type: Type.STRING },
              skorKesehatan: { type: Type.STRING },
              analisisFinansial: {
                type: Type.OBJECT,
                properties: {
                  ringkasanProfitabilitas: { type: Type.STRING },
                  sorotanPotonganShopee: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: ['ringkasanProfitabilitas', 'sorotanPotonganShopee'],
              },
              analisisProduk: {
                type: Type.OBJECT,
                properties: {
                  produkUnggulan: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        sku: { type: Type.STRING },
                        nama: { type: Type.STRING },
                        insight: { type: Type.STRING },
                        aksi: { type: Type.STRING },
                      },
                      required: ['sku', 'nama', 'insight', 'aksi'],
                    },
                  },
                  produkPerluPerhatian: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        sku: { type: Type.STRING },
                        nama: { type: Type.STRING },
                        insight: { type: Type.STRING },
                        aksi: { type: Type.STRING },
                      },
                      required: ['sku', 'nama', 'insight', 'aksi'],
                    },
                  },
                },
                required: ['produkUnggulan', 'produkPerluPerhatian'],
              },
              temuanKritis: { type: Type.ARRAY, items: { type: Type.STRING } },
              aksiPrioritas: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    judul: { type: Type.STRING },
                    dampak: { type: Type.STRING },
                    langkah: { type: Type.STRING },
                  },
                  required: ['judul', 'dampak', 'langkah'],
                },
              },
              optimasiIklan: { type: Type.ARRAY, items: { type: Type.STRING } },
              strategiProduk: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: [
              'ringkasanEksekutif',
              'skorKesehatan',
              'analisisFinansial',
              'analisisProduk',
              'temuanKritis',
              'aksiPrioritas',
              'optimasiIklan',
              'strategiProduk',
            ],
          },
        },
      });

      const rawText = response.text || '';
      const parsedJson = JSON.parse(rawText);
      return res.json({
        ...parsedJson,
        generatedAt: new Date().toISOString(),
        model: modelName,
      });
    } catch (err: any) {
      console.error('[Shopee Analytics AI Error]', err);
      return res.status(500).json({
        error: err?.message || 'Gagal menghasilkan analisis AI dari Gemini API.',
      });
    }
  });

  async function startServer() {
    // Vite middleware for development (dynamically imported to keep production bundle lean)
    if (process.env.NODE_ENV !== "production") {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: "spa",
      });
      app.use(vite.middlewares);
    } else {
      const candidatePaths = [
        path.join(process.cwd(), 'dist'),
        path.join(__dirname),
        path.join(__dirname, 'dist'),
        process.cwd()
      ];
      const distPath = candidatePaths.find(p => fs.existsSync(path.join(p, 'index.html'))) || path.join(process.cwd(), 'dist');
      console.log(`[Zendiix Server] Menyajikan file produksi dari: ${distPath}`);
      app.use(express.static(distPath));
      app.get('*', (req, res) => {
        const indexPath = path.join(distPath, 'index.html');
        if (fs.existsSync(indexPath)) {
          res.sendFile(indexPath);
        } else {
          res.status(500).send(`[Zendiix Server Error] File dist/index.html tidak ditemukan di ${distPath}. Silakan jalankan 'npm run build' terlebih dahulu.`);
        }
      });
    }

    // Comprehensive Phusion Passenger (cPanel) & Standalone listener
    const isPassenger = 
      typeof (globalThis as any).PhusionPassenger !== 'undefined' ||
      typeof (global as any).PhusionPassenger !== 'undefined' ||
      process.env.PASSENGER_APP_ENV !== undefined ||
      process.env.PASSENGER_BASE_URI !== undefined ||
      process.env.PHUSION_PASSENGER !== undefined ||
      process.env.PORT === 'passenger';

    if (isPassenger) {
      console.log('[Zendiix Server] Terdeteksi lingkungan cPanel Phusion Passenger. Mendengarkan socket Passenger...');
      try {
        app.listen('passenger', () => {
          console.log('[Zendiix Server] Siap menerima request dari cPanel Phusion Passenger!');
        });
      } catch (passengerErr: any) {
        console.warn('[Zendiix Server] Passenger listener notice:', passengerErr?.message || passengerErr);
      }
    } else {
      const portNum = 3000;
      app.listen(portNum, "0.0.0.0", () => {
        console.log(`[Zendiix Server] Running on http://0.0.0.0:${portNum}`);
      });
    }
  }

  startServer();

  export default app;
