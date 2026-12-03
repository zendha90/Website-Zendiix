import * as XLSX from 'xlsx';
import {
  AdCampaignStats,
  DailyTrendPoint,
  HppMatchStatus,
  IncomeBreakdown,
  MasterCogsItem,
  MonthlyFinancialKPIs,
  ProductMonthlySale,
  ShopStats,
  StoreFunnelMetrics,
} from '../types/shopeeAnalytics';

export const INDONESIAN_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export function getMonthLabel(month: number, year: number): string {
  const mName = INDONESIAN_MONTHS[month - 1] || `Bulan ${month}`;
  return `${mName} ${year}`;
}

export function formatRupiah(value: number): string {
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  const sign = safe < 0 ? '-' : '';
  return `${sign}Rp ${Math.abs(safe).toLocaleString('id-ID')}`;
}

export function formatCompactRupiah(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  const abs = Math.abs(safe);
  const sign = safe < 0 ? '-' : '';
  if (abs >= 1_000_000_000) {
    return `${sign}Rp ${(abs / 1_000_000_000).toFixed(2).replace('.', ',')}M`;
  }
  if (abs >= 1_000_000) {
    return `${sign}Rp ${(abs / 1_000_000).toFixed(1).replace('.', ',')}jt`;
  }
  if (abs >= 1_000) {
    return `${sign}Rp ${(abs / 1_000).toFixed(0)}rb`;
  }
  return formatRupiah(safe);
}

export function formatNumber(value: number): string {
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  return safe.toLocaleString('id-ID');
}

export function formatPercent(value: number, digits = 2): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `${safe.toFixed(digits).replace('.', ',')}%`;
}

/**
 * Parse Indonesian or international formatted numbers like:
 * "Rp 1.250.000", "1.250.000,50", "3,82%", "(250.000)", "1,250,000.00"
 */
export function parseIndoNumber(raw: unknown): number {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : 0;
  }
  if (raw === null || raw === undefined) return 0;
  let str = String(raw).trim();
  if (!str || str === '-' || str === '--') return 0;

  let negative = false;
  if (str.startsWith('(') && str.endsWith(')')) {
    negative = true;
    str = str.slice(1, -1).trim();
  }
  if (str.startsWith('-')) {
    negative = true;
    str = str.slice(1).trim();
  }

  // Strip currency prefix & percent & spaces
  str = str
    .replace(/rp\.?/gi, '')
    .replace(/idr/gi, '')
    .replace(/%/g, '')
    .replace(/\s+/g, '');

  // Keep only digits, dots, commas
  str = str.replace(/[^0-9.,]/g, '');
  if (!str) return 0;

  const dotCount = (str.match(/\./g) || []).length;
  const commaCount = (str.match(/,/g) || []).length;

  let normalized = str;
  if (dotCount > 0 && commaCount > 0) {
    // Whichever separator appears last is the decimal separator
    const lastDot = str.lastIndexOf('.');
    const lastComma = str.lastIndexOf(',');
    if (lastComma > lastDot) {
      // Indonesian style: 1.250.000,75
      normalized = str.replace(/\./g, '').replace(',', '.');
    } else {
      // US style: 1,250,000.75
      normalized = str.replace(/,/g, '');
    }
  } else if (commaCount > 0) {
    // Only commas: e.g. "3,82" or "1,250,000"
    const parts = str.split(',');
    if (parts.length > 2 || (parts[1] && parts[1].length === 3 && parts[0].length >= 1 && Number(parts[0]) >= 1 && parts.every((p, i) => i === 0 || p.length === 3))) {
      // Ambiguous: treat >=1,000 three-digit groups as thousands unless <= 100% check handles percent
      normalized = str.replace(/,/g, '');
    } else {
      normalized = str.replace(',', '.');
    }
  } else if (dotCount > 0) {
    const parts = str.split('.');
    if (parts.length > 2 || (parts[1] && parts[1].length === 3)) {
      // Indonesian thousands separator: "1.250.000" or "25.000"
      normalized = str.replace(/\./g, '');
    } else {
      normalized = str;
    }
  }

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) return 0;
  return negative ? -parsed : parsed;
}

export function parseIndoPercent(raw: unknown): number {
  if (typeof raw === 'number') {
    // Shopee Excel often stores 3.82% as 0.0382 in raw cell values
    if (raw > 0 && raw < 1) {
      return Number((raw * 100).toFixed(2));
    }
    return Number.isFinite(raw) ? raw : 0;
  }
  const str = String(raw || '').trim();
  if (!str) return 0;
  const val = parseIndoNumber(str.replace(',', '.'));
  if (!str.includes('%') && val > 0 && val < 1) {
    return Number((val * 100).toFixed(2));
  }
  return Number(val.toFixed(2));
}

function normalizeHeaderText(val: unknown): string {
  return String(val ?? '')
    .toLowerCase()
    .replace(/[\r\n]+/g, ' ')
    .replace(/[()[\]:/\\_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const METADATA_PREFIXES = [
  'catatan',
  'definisi',
  'waktu data',
  'periode',
  'nama toko',
  'username',
  'shop id',
  'keterangan',
  'note',
  'exported',
];

function isMetadataOrEmptyRow(row: unknown[]): boolean {
  const nonEmpty = row.map((c) => String(c ?? '').trim()).filter(Boolean);
  if (nonEmpty.length === 0) return true;
  if (nonEmpty.length === 1) {
    const first = nonEmpty[0].toLowerCase();
    if (METADATA_PREFIXES.some((p) => first.startsWith(p))) return true;
  }
  const joined = nonEmpty.join(' ').toLowerCase();
  if (joined.startsWith('catatan:') || joined.startsWith('definisi:') || joined.startsWith('waktu data:')) {
    return true;
  }
  return false;
}

function isSummaryTotalRow(row: unknown[]): boolean {
  const firstFew = row
    .slice(0, 4)
    .map((c) => normalizeHeaderText(c))
    .filter(Boolean);
  return firstFew.some(
    (cell) =>
      cell === 'total' ||
      cell === 'jumlah' ||
      cell === 'grand total' ||
      cell === 'ringkasan' ||
      cell === 'keseluruhan' ||
      cell.startsWith('total (')
  );
}

export interface SheetTable {
  sheetName: string;
  headers: string[];
  rawRows: Record<string, unknown>[];
  matrix: unknown[][];
}

export async function readWorkbookTables(
  file: File,
  expectedKeywords: string[]
): Promise<{ tables: SheetTable[]; bestTable: SheetTable | null; error?: string }> {
  try {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array', cellDates: false });
    const tables: SheetTable[] = [];

    for (const sheetName of workbook.SheetNames) {
      const sheet = workbook.Sheets[sheetName];
      if (!sheet) continue;
      const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
        header: 1,
        defval: '',
        raw: true,
      });
      if (!matrix || matrix.length === 0) continue;

      // Scan top 30 rows to detect real header row (skipping Shopee note/metadata rows)
      let bestHeaderIdx = -1;
      let bestScore = -1;

      const scanLimit = Math.min(matrix.length, 30);
      for (let r = 0; r < scanLimit; r++) {
        const row = matrix[r] || [];
        if (isMetadataOrEmptyRow(row)) continue;
        const normalizedCells = row.map(normalizeHeaderText).filter(Boolean);
        if (normalizedCells.length < 2) continue;

        let score = 0;
        for (const kw of expectedKeywords) {
          if (normalizedCells.some((cell) => cell.includes(kw))) {
            score += 3;
          }
        }
        // Extra weight for having multiple populated header cells
        score += Math.min(normalizedCells.length, 10) * 0.2;

        if (score > bestScore) {
          bestScore = score;
          bestHeaderIdx = r;
        }
      }

      if (bestHeaderIdx === -1) {
        bestHeaderIdx = matrix.findIndex((r) => !isMetadataOrEmptyRow(r || []));
      }
      if (bestHeaderIdx === -1) continue;

      const rawHeaderRow = matrix[bestHeaderIdx] || [];
      const headers = rawHeaderRow.map((h, idx) => {
        const clean = String(h ?? '').replace(/[\r\n]+/g, ' ').trim();
        return clean || `Kolom_${idx + 1}`;
      });

      const rawRows: Record<string, unknown>[] = [];
      for (let r = bestHeaderIdx + 1; r < matrix.length; r++) {
        const row = matrix[r] || [];
        if (isMetadataOrEmptyRow(row)) continue;
        const obj: Record<string, unknown> = {};
        let hasValue = false;
        for (let c = 0; c < headers.length; c++) {
          const val = row[c];
          if (val !== '' && val !== null && val !== undefined) hasValue = true;
          obj[headers[c]] = val;
        }
        if (hasValue) rawRows.push(obj);
      }

      tables.push({ sheetName, headers, rawRows, matrix });
    }

    if (tables.length === 0) {
      return { tables: [], bestTable: null, error: 'File tidak memiliki sheet atau baris data yang valid.' };
    }

    // Rank sheets by keyword matches in headers
    let bestTable = tables[0];
    let topSheetScore = -1;
    for (const t of tables) {
      const normHeaders = t.headers.map(normalizeHeaderText);
      let s = 0;
      for (const kw of expectedKeywords) {
        if (normHeaders.some((h) => h.includes(kw))) s += 5;
      }
      if (t.rawRows.length > 0) s += 1;
      if (s > topSheetScore) {
        topSheetScore = s;
        bestTable = t;
      }
    }

    return { tables, bestTable };
  } catch (err: any) {
    return {
      tables: [],
      bestTable: null,
      error: err?.message || 'Gagal membaca file Excel/CSV.',
    };
  }
}

function findColumnKey(
  headers: string[],
  candidateKeywords: string[],
  exactOnlyKeywords: string[] = []
): string | null {
  const normPairs = headers.map((h) => ({ orig: h, norm: normalizeHeaderText(h) }));
  // Exact match first (both candidateKeywords and exactOnlyKeywords)
  for (const kw of [...candidateKeywords, ...exactOnlyKeywords]) {
    const found = normPairs.find((p) => p.norm === kw);
    if (found) return found.orig;
  }
  // Substring match only for specific candidateKeywords (never overly generic exactOnlyKeywords like "produk")
  for (const kw of candidateKeywords) {
    const found = normPairs.find((p) => p.norm.includes(kw));
    if (found) return found.orig;
  }
  return null;
}

function parseShopeeDate(raw: unknown): string | null {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 20000 && raw < 80000) {
    const utcMs = Math.round((raw - 25569) * 86400 * 1000);
    const d = new Date(utcMs);
    if (!Number.isNaN(d.getTime())) {
      const y = d.getUTCFullYear();
      const m = String(d.getUTCMonth() + 1).padStart(2, '0');
      const day = String(d.getUTCDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    }
  }

  const str = String(raw ?? '').trim();
  if (!str) return null;

  // DD-MM-YYYY or DD/MM/YYYY (e.g., "01-11-2026")
  const dmy = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?:\s.*)?$/);
  if (dmy) {
    const day = Number(dmy[1]);
    const mon = Number(dmy[2]);
    const yr = Number(dmy[3]);
    if (mon >= 1 && mon <= 12 && day >= 1 && day <= 31) {
      return `${yr}-${String(mon).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }

  // YYYY-MM-DD or YYYY/MM/DD
  const ymd = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:\s.*)?$/);
  if (ymd) {
    const yr = Number(ymd[1]);
    const mon = Number(ymd[2]);
    const day = Number(ymd[3]);
    if (mon >= 1 && mon <= 12 && day >= 1 && day <= 31) {
      return `${yr}-${String(mon).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }

  return null;
}

export interface ProductOverviewDailySummary {
  daily: DailyTrendPoint[];
  funnel: StoreFunnelMetrics;
  totalGmv: number;
  totalUnits: number;
  visitors: number;
  pageViews: number;
  clicks: number;
  cartAdds: number;
  orders: number;
  buyers: number;
  conversionRate: number;
}

export interface ParsedFileResult<T> {
  data: T | null;
  warnings: string[];
  missingColumns: string[];
  detectedSheet?: string;
  rowCount?: number;
  reportKind?: 'sku' | 'daily_overview';
  dailyOverview?: ProductOverviewDailySummary;
}

/**
 * 1. Parser for parentskudetail.*.xlsx (per-SKU) AND productoverview*.xlsx (daily aggregate or per-SKU)
 */
export async function parseProductOverviewFile(
  file: File
): Promise<ParsedFileResult<Omit<ProductMonthlySale, 'hppUnit' | 'totalHpp' | 'netMarginEstimate' | 'marginPercent' | 'matchedStatus'>[]>> {
  const keywords = [
    'nama produk',
    'product name',
    'kode variasi',
    'sku',
    'parent sku',
    'sku induk',
    'tanggal',
    'pengunjung produk',
    'halaman produk dilihat',
    'produk terjual',
    'produk pesanan siap dikirim',
    'produk pesanan dibuat',
    'unit terjual',
    'terjual',
    'penjualan',
    'omzet',
    'total penjualan',
  ];
  const { bestTable, error } = await readWorkbookTables(file, keywords);
  if (!bestTable || error) {
    return {
      data: null,
      warnings: [error || `File produk (${file.name}) kosong atau tidak terbaca.`],
      missingColumns: ['Nama Produk / SKU', 'Unit Terjual', 'Total Penjualan (GMV)'],
    };
  }

  const headers = bestTable.headers;
  const colSku = findColumnKey(
    headers,
    ['sku variasi', 'variant sku', 'et_title_variation_sku', 'kode variasi'],
    ['sku', 'kode barang']
  );
  const colParentSku = findColumnKey(headers, ['sku induk', 'parent sku', 'et_title_parent_sku', 'kode induk']);
  const colProductCode = findColumnKey(headers, ['kode produk', 'id produk', 'product id']);
  const colName =
    findColumnKey(
      headers,
      ['nama produk', 'product name', 'nama barang', 'et_title_product_name'],
      ['produk', 'product']
    ) || findColumnKey(headers, ['nama variasi', 'variation name']);
  const colVariantRaw = findColumnKey(
    headers,
    ['nama variasi', 'variation name', 'varian', 'variant'],
    ['variasi']
  );
  const colVariantName = colVariantRaw && colVariantRaw !== colName ? colVariantRaw : null;
  const colDate = findColumnKey(headers, ['tanggal', 'date', 'waktu'], ['tgl']);

  // Shopee "productoverview" export has a Tanggal column with aggregate daily metrics and NO product/SKU column
  const isDailyOverview = Boolean(colDate && !colName && !colSku && !colParentSku);

  if (isDailyOverview && colDate) {
    const colVisitors = findColumnKey(headers, [
      'pengunjung produk kunjungan',
      'pengunjung produk',
      'total pengunjung',
      'pengunjung',
      'visitors',
    ]);
    const colPageViews = findColumnKey(headers, [
      'halaman produk dilihat',
      'halaman dilihat',
      'produk dilihat',
      'page views',
    ]);
    const colClicks = findColumnKey(headers, ['klik pencarian', 'jumlah klik', 'clicks'], ['klik']);
    const colCartAdds = findColumnKey(headers, [
      'dimasukkan ke keranjang produk',
      'dimasukkan ke keranjang',
      'produk ditambahkan ke keranjang',
      'cart adds',
    ]);
    const colOrders = findColumnKey(headers, [
      'total pesanan siap dikirim',
      'total pesanan dibuat',
      'total pesanan',
      'pesanan siap dikirim',
      'total orders',
    ]);
    const colBuyers = findColumnKey(headers, [
      'total pembeli pesanan siap dikirim',
      'total pembeli pesanan dibuat',
      'total pembeli',
      'pembeli',
    ]);
    const colDailyUnits = findColumnKey(headers, [
      'produk pesanan siap dikirim',
      'produk terjual pesanan siap dikirim',
      'produk pesanan dibuat',
      'produk terjual pesanan dibuat',
      'produk siap dikirim',
      'produk dipesan',
      'unit terjual',
      'produk terjual',
      'jumlah terjual',
      'units sold',
      'terjual',
    ]);
    const colDailyGmv = findColumnKey(headers, [
      'penjualan pesanan siap dikirim idr',
      'total penjualan pesanan dibuat idr',
      'penjualan pesanan dibuat idr',
      'total penjualan idr',
      'penjualan idr',
      'total penjualan',
      'omzet penjualan',
      'omzet',
      'gmv',
      'penjualan',
    ]);
    const colDailyConv = findColumnKey(headers, [
      'tingkat konversi pesanan siap dikirim',
      'tingkat konversi pesanan yang dibuat',
      'tingkat konversi pesanan dibuat',
      'tingkat konversi',
      'conversion rate',
      'konversi',
    ]);

    const daily: DailyTrendPoint[] = [];
    let totalGmv = 0;
    let totalUnits = 0;
    let visitors = 0;
    let pageViews = 0;
    let clicks = 0;
    let cartAdds = 0;
    let orders = 0;
    let buyers = 0;
    let convSum = 0;
    let convCount = 0;

    for (const row of bestTable.rawRows) {
      if (isSummaryTotalRow(Object.values(row))) continue;
      const isoDate = parseShopeeDate(row[colDate]);
      if (!isoDate) continue;

      const dayVisitors = colVisitors ? Math.max(0, Math.round(parseIndoNumber(row[colVisitors]))) : 0;
      const dayViews = colPageViews ? Math.max(0, Math.round(parseIndoNumber(row[colPageViews]))) : 0;
      const dayClicks = colClicks ? Math.max(0, Math.round(parseIndoNumber(row[colClicks]))) : 0;
      const dayCartAdds = colCartAdds ? Math.max(0, Math.round(parseIndoNumber(row[colCartAdds]))) : 0;
      const dayBuyers = colBuyers ? Math.max(0, Math.round(parseIndoNumber(row[colBuyers]))) : 0;
      const dayOrders = colOrders
        ? Math.max(0, Math.round(parseIndoNumber(row[colOrders])))
        : dayBuyers;
      const dayUnits = colDailyUnits ? Math.max(0, Math.round(parseIndoNumber(row[colDailyUnits]))) : 0;
      const daySales = colDailyGmv ? Math.max(0, Math.round(parseIndoNumber(row[colDailyGmv]))) : 0;
      let dayConv = colDailyConv ? parseIndoPercent(row[colDailyConv]) : 0;
      if (!dayConv && dayVisitors > 0 && dayOrders > 0) {
        dayConv = Number(((dayOrders / dayVisitors) * 100).toFixed(2));
      }

      daily.push({
        date: isoDate,
        sales: daySales,
        orders: dayOrders || dayUnits,
        visitors: dayVisitors,
        clicks: dayClicks,
        conversion: dayConv,
      });

      totalGmv += daySales;
      totalUnits += dayUnits;
      visitors += dayVisitors;
      pageViews += dayViews;
      clicks += dayClicks;
      cartAdds += dayCartAdds;
      buyers += dayBuyers;
      orders += dayOrders;
      if (dayConv > 0) {
        convSum += dayConv;
        convCount += 1;
      }
    }

    daily.sort((a, b) => a.date.localeCompare(b.date));

    const effectiveOrders = orders || buyers || totalUnits;
    const conversionRate =
      visitors > 0 && effectiveOrders > 0
        ? Number(((effectiveOrders / visitors) * 100).toFixed(2))
        : convCount > 0
          ? Number((convSum / convCount).toFixed(2))
          : 0;

    const warnings: string[] = [];
    if (daily.length === 0) {
      warnings.push(`Ikhtisar Produk Harian (${file.name}): tidak ditemukan baris tanggal yang valid.`);
    }

    return {
      data: [],
      warnings,
      missingColumns: [],
      detectedSheet: bestTable.sheetName,
      rowCount: daily.length,
      reportKind: 'daily_overview',
      dailyOverview: {
        daily,
        funnel: {
          views: pageViews || visitors,
          clicks,
          cartAdds,
          orders: effectiveOrders,
        },
        totalGmv,
        totalUnits,
        visitors,
        pageViews,
        clicks,
        cartAdds,
        orders: effectiveOrders,
        buyers,
        conversionRate,
      },
    };
  }

  const colCategory = findColumnKey(headers, ['kategori', 'category']);
  const colUnits = findColumnKey(headers, [
    'produk terjual pesanan siap dikirim',
    'produk terjual pesanan dibuat',
    'produk pesanan siap dikirim',
    'produk pesanan dibuat',
    'produk siap dikirim',
    'produk dipesan',
    'unit terjual',
    'produk terjual',
    'jumlah terjual',
    'units sold',
    'terjual',
    'qty',
  ]);
  const colGmv = findColumnKey(headers, [
    'penjualan pesanan siap dikirim idr',
    'total penjualan pesanan dibuat idr',
    'penjualan pesanan dibuat idr',
    'total penjualan idr',
    'total penjualan',
    'penjualan idr',
    'omzet penjualan',
    'omzet',
    'gmv',
    'penjualan',
  ]);
  const colViews = findColumnKey(headers, [
    'halaman produk dilihat',
    'pengunjung produk kunjungan',
    'pengunjung produk',
    'halaman dilihat',
    'produk dilihat',
  ]);
  const colClicks = findColumnKey(headers, ['klik pencarian', 'jumlah klik', 'clicks'], ['klik']);
  const colCartAdds = findColumnKey(headers, [
    'dimasukkan ke keranjang produk',
    'dimasukkan ke keranjang',
    'cart adds',
  ]);
  const colConv = findColumnKey(headers, [
    'tingkat konversi pesanan siap dikirim',
    'tingkat konversi pesanan yang dibuat',
    'tingkat konversi pesanan dibuat',
    'tingkat konversi',
    'conversion rate',
  ]);

  const missingColumns: string[] = [];
  if (!colName && !colSku) missingColumns.push('Nama Produk / SKU');
  if (!colUnits) missingColumns.push('Unit Terjual');
  if (!colGmv) missingColumns.push('Penjualan (GMV)');

  if (missingColumns.length > 0 && bestTable.rawRows.length === 0) {
    return {
      data: null,
      warnings: [`Kolom wajib tidak ditemukan di "${file.name}": ${missingColumns.join(', ')}`],
      missingColumns,
      detectedSheet: bestTable.sheetName,
      reportKind: 'sku',
    };
  }

  const cleanPlaceholder = (val: unknown): string => {
    const s = String(val ?? '').replace(/\s+/g, ' ').trim();
    if (!s) return '';
    const lower = s.toLowerCase();
    if (
      lower === '-' ||
      lower === '--' ||
      lower === '---' ||
      lower === 'n/a' ||
      lower === 'na' ||
      lower === 'null' ||
      lower === 'undefined'
    ) {
      return '';
    }
    return s;
  };

  interface RawCandidateRow {
    rawName: string;
    rawVariant: string;
    rawSku: string;
    rawParent: string;
    rawProdCode: string;
    rawCategory: string;
    units: number;
    gmv: number;
    views?: number;
    clicks?: number;
    cartAdds?: number;
    conversionRate?: number;
    groupKey: string;
    isChildVariant: boolean;
  }

  const shortTextHash = (text: string): string => {
    let h = 2166136261;
    const s = text.toLowerCase().trim();
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(36).toUpperCase().slice(0, 4).padStart(4, '0');
  };

  interface ProductGroup {
    groupKey: string;
    parentRow: RawCandidateRow | null;
    childRows: RawCandidateRow[];
  }

  const groupMap = new Map<string, ProductGroup>();

  for (const row of bestTable.rawRows) {
    const values = Object.values(row);
    if (isSummaryTotalRow(values)) continue;

    const rawName = cleanPlaceholder(colName ? row[colName] : '');
    const rawVariant = cleanPlaceholder(colVariantName ? row[colVariantName] : '');
    const rawSku = cleanPlaceholder(colSku ? row[colSku] : '');
    const rawParent = cleanPlaceholder(colParentSku ? row[colParentSku] : '');
    const rawProdCode = cleanPlaceholder(colProductCode ? row[colProductCode] : '');
    const rawCategory = cleanPlaceholder(colCategory ? row[colCategory] : '');
    const units = colUnits ? parseIndoNumber(row[colUnits]) : 0;
    const gmv = colGmv ? parseIndoNumber(row[colGmv]) : 0;

    if (!rawName && !rawVariant && !rawSku && !rawParent && !rawProdCode) continue;
    if (units === 0 && gmv === 0) continue;

    // Group by unique product identity (Kode Produk or full product name), never merging different products
    const groupKey = (rawProdCode || rawName || rawParent || rawSku).toLowerCase();
    const isChildVariant =
      Boolean(rawVariant) ||
      Boolean(rawSku && rawSku !== rawParent && rawSku !== rawProdCode);

    const candidate: RawCandidateRow = {
      rawName,
      rawVariant,
      rawSku,
      rawParent,
      rawProdCode,
      rawCategory,
      units,
      gmv,
      views: colViews ? Math.max(0, Math.round(parseIndoNumber(row[colViews]))) : undefined,
      clicks: colClicks ? Math.max(0, Math.round(parseIndoNumber(row[colClicks]))) : undefined,
      cartAdds: colCartAdds ? Math.max(0, Math.round(parseIndoNumber(row[colCartAdds]))) : undefined,
      conversionRate: colConv ? parseIndoPercent(row[colConv]) : undefined,
      groupKey,
      isChildVariant,
    };

    let group = groupMap.get(groupKey);
    if (!group) {
      group = { groupKey, parentRow: null, childRows: [] };
      groupMap.set(groupKey, group);
    }

    if (!isChildVariant && !group.parentRow) {
      group.parentRow = candidate;
    } else {
      group.childRows.push(candidate);
    }
  }

  const parsed: Omit<ProductMonthlySale, 'hppUnit' | 'totalHpp' | 'netMarginEstimate' | 'marginPercent' | 'matchedStatus'>[] = [];
  const seenSkus = new Set<string>();
  let rowIndex = 0;

  for (const group of groupMap.values()) {
    const refRow = group.parentRow || group.childRows[0];
    if (!refRow) continue;

    rowIndex += 1;

    // Merge all variations into 1 product row per product
    const hasChildren = group.childRows.length > 0;
    const childUnits = group.childRows.reduce((s, r) => s + r.units, 0);
    const childGmv = group.childRows.reduce((s, r) => s + r.gmv, 0);

    let totalUnits = 0;
    let totalGmv = 0;
    if (group.parentRow && hasChildren) {
      totalUnits = group.parentRow.units >= childUnits ? group.parentRow.units : childUnits;
      totalGmv = group.parentRow.gmv >= childGmv ? group.parentRow.gmv : childGmv;
    } else if (group.parentRow) {
      totalUnits = group.parentRow.units;
      totalGmv = group.parentRow.gmv;
    } else {
      totalUnits = childUnits;
      totalGmv = childGmv;
    }

    const roundedUnits = Math.max(0, Math.round(totalUnits));
    const roundedGmv = Math.max(0, Math.round(totalGmv));
    const avgSellingPrice = roundedUnits > 0 ? Math.round(roundedGmv / roundedUnits) : undefined;

    const childHasViews = group.childRows.some((r) => r.views !== undefined);
    const childHasClicks = group.childRows.some((r) => r.clicks !== undefined);
    const childHasCartAdds = group.childRows.some((r) => r.cartAdds !== undefined);
    const childHasConv = group.childRows.some((r) => r.conversionRate !== undefined && r.conversionRate > 0);

    const views =
      group.parentRow?.views !== undefined && group.parentRow.views > 0
        ? group.parentRow.views
        : childHasViews
          ? group.childRows.reduce((s, r) => s + (r.views || 0), 0)
          : group.parentRow?.views;

    const clicks =
      group.parentRow?.clicks !== undefined && group.parentRow.clicks > 0
        ? group.parentRow.clicks
        : childHasClicks
          ? group.childRows.reduce((s, r) => s + (r.clicks || 0), 0)
          : group.parentRow?.clicks;

    const cartAdds =
      group.parentRow?.cartAdds !== undefined && group.parentRow.cartAdds > 0
        ? group.parentRow.cartAdds
        : childHasCartAdds
          ? group.childRows.reduce((s, r) => s + (r.cartAdds || 0), 0)
          : group.parentRow?.cartAdds;

    let conversionRate: number | undefined;
    if (group.parentRow?.conversionRate !== undefined && group.parentRow.conversionRate > 0) {
      conversionRate = group.parentRow.conversionRate;
    } else if (childHasConv) {
      let weightedSum = 0;
      let weightTotal = 0;
      for (const r of group.childRows) {
        if (r.conversionRate !== undefined && r.conversionRate > 0) {
          const w = r.views && r.views > 0 ? r.views : r.units > 0 ? r.units : 1;
          weightedSum += r.conversionRate * w;
          weightTotal += w;
        }
      }
      conversionRate = weightTotal > 0 ? Number((weightedSum / weightTotal).toFixed(2)) : undefined;
    } else if (views && views > 0 && roundedUnits > 0) {
      conversionRate = Number(((roundedUnits / views) * 100).toFixed(2));
    } else {
      conversionRate = group.parentRow?.conversionRate;
    }

    const productName =
      refRow.rawName ||
      refRow.rawParent ||
      refRow.rawProdCode ||
      refRow.rawSku ||
      refRow.rawVariant;

    const resolvedParent =
      refRow.rawParent ||
      group.childRows.find((r) => r.rawParent)?.rawParent ||
      '';
    const resolvedProdCode =
      refRow.rawProdCode ||
      group.childRows.find((r) => r.rawProdCode)?.rawProdCode ||
      '';
    const resolvedCategory =
      refRow.rawCategory ||
      group.childRows.find((r) => r.rawCategory)?.rawCategory ||
      'Umum';

    const cleanNorm = normalizeSkuCode(productName);
    const productSlug = cleanNorm
      ? cleanNorm.length <= 16
        ? cleanNorm
        : `${cleanNorm.slice(0, 12)}-${shortTextHash(productName)}`
      : '';

    const singleVariantSku = !hasChildren ? refRow.rawSku : '';
    const parentRowSku = group.parentRow?.rawSku || singleVariantSku || '';
    const baseSku =
      resolvedParent ||
      (parentRowSku && parentRowSku !== resolvedProdCode ? parentRowSku : '') ||
      productSlug ||
      resolvedProdCode ||
      `PROD-${rowIndex}`;

    let sku = baseSku;
    let suffix = 2;
    while (seenSkus.has(sku.toUpperCase())) {
      sku = `${baseSku}-${suffix}`;
      suffix += 1;
    }
    seenSkus.add(sku.toUpperCase());

    const parentSku = resolvedParent || resolvedProdCode || sku;

    parsed.push({
      id: `${sku}__${rowIndex}`,
      sku,
      parentSku,
      productName,
      category: resolvedCategory,
      unitsSold: roundedUnits,
      gmv: roundedGmv,
      sellingPrice: avgSellingPrice,
      views,
      clicks,
      cartAdds,
      conversionRate,
    });
  }

  const warnings: string[] = [];
  if (missingColumns.length > 0) {
    warnings.push(`Laporan Produk (${file.name}): kolom berikut tidak ditemukan -> ${missingColumns.join(', ')}.`);
  }
  if (parsed.length === 0) {
    warnings.push(`Laporan Produk (${file.name}): tidak ada baris SKU dengan penjualan > 0 pada sheet "${bestTable.sheetName}".`);
  }

  return {
    data: parsed,
    warnings,
    missingColumns,
    detectedSheet: bestTable.sheetName,
    rowCount: parsed.length,
    reportKind: 'sku',
  };
}

/**
 * 2. Parser for shopee-shop-stats.xlsx
 */
export async function parseShopStatsFile(file: File): Promise<ParsedFileResult<ShopStats>> {
  const keywords = [
    'total pesanan',
    'pesanan',
    'total pembeli',
    'pembeli',
    'pengunjung',
    'halaman dilihat',
    'tingkat konversi',
    'pembelian berulang',
    'visitors',
    'orders',
    'conversion',
  ];
  const { tables, bestTable, error } = await readWorkbookTables(file, keywords);
  if (!bestTable || error) {
    return {
      data: null,
      warnings: [error || `File Statistik Toko (${file.name}) tidak terbaca.`],
      missingColumns: ['Total Pesanan', 'Total Pengunjung', 'Tingkat Konversi'],
    };
  }

  const stats: ShopStats = {
    totalOrders: 0,
    totalBuyers: 0,
    visitors: 0,
    pageViews: 0,
    conversionRate: 0,
    repeatPurchaseRate: 0,
  };

  let matchedFields = 0;

  // Try column-based aggregation first (time series rows in Shopee Shop Stats)
  const headers = bestTable.headers;
  const colOrders = findColumnKey(headers, ['total pesanan pesanan dibuat', 'total pesanan siap dikirim', 'total pesanan', 'jumlah pesanan', 'total orders', 'pesanan']);
  const colBuyers = findColumnKey(headers, ['total pembeli pesanan dibuat', 'total pembeli', 'jumlah pembeli', 'pembeli']);
  const colVisitors = findColumnKey(headers, ['total pengunjung', 'pengunjung toko', 'visitors', 'pengunjung']);
  const colPageViews = findColumnKey(headers, ['halaman dilihat', 'produk dilihat', 'page views', 'jumlah dilihat']);
  const colConv = findColumnKey(headers, ['tingkat konversi pesanan dibuat', 'tingkat konversi', 'conversion rate', 'konversi']);
  const colRepeat = findColumnKey(headers, ['tingkat pembelian berulang', 'persentase pembelian berulang', 'repeat purchase rate', 'pembelian berulang']);

  if (colOrders || colVisitors) {
    let convSum = 0;
    let convCount = 0;
    let repeatSum = 0;
    let repeatCount = 0;

    // Check if there is an explicit Summary/Total row first
    const summaryRow = bestTable.rawRows.find((r) => isSummaryTotalRow(Object.values(r)));
    const rowsToSum = summaryRow ? [summaryRow] : bestTable.rawRows;

    for (const r of rowsToSum) {
      if (colOrders) stats.totalOrders += Math.round(parseIndoNumber(r[colOrders]));
      if (colBuyers) stats.totalBuyers += Math.round(parseIndoNumber(r[colBuyers]));
      if (colVisitors) stats.visitors += Math.round(parseIndoNumber(r[colVisitors]));
      if (colPageViews) stats.pageViews += Math.round(parseIndoNumber(r[colPageViews]));
      if (colConv) {
        const v = parseIndoPercent(r[colConv]);
        if (v > 0) {
          convSum += v;
          convCount += 1;
        }
      }
      if (colRepeat) {
        const v = parseIndoPercent(r[colRepeat]);
        if (v > 0) {
          repeatSum += v;
          repeatCount += 1;
        }
      }
    }

    if (colOrders) matchedFields++;
    if (colBuyers) matchedFields++;
    if (colVisitors) matchedFields++;
    if (colPageViews) matchedFields++;
    if (convCount > 0) {
      stats.conversionRate = Number((convSum / convCount).toFixed(2));
      matchedFields++;
    } else if (stats.visitors > 0 && stats.totalOrders > 0) {
      stats.conversionRate = Number(((stats.totalOrders / stats.visitors) * 100).toFixed(2));
    }
    if (repeatCount > 0) {
      stats.repeatPurchaseRate = Number((repeatSum / repeatCount).toFixed(2));
      matchedFields++;
    }
  }

  // Fallback: Key-Value matrix scan across sheets (many Shopee Shop Stats exports use metric name in col A and value in col B)
  if (matchedFields < 2) {
    for (const t of tables) {
      for (const row of t.matrix) {
        if (!row || row.length < 2) continue;
        const keyText = normalizeHeaderText(row[0]);
        const valRaw = row[1];
        if (!keyText) continue;

        if ((keyText.includes('total pesanan') || keyText === 'pesanan') && !stats.totalOrders) {
          stats.totalOrders = Math.round(parseIndoNumber(valRaw));
          matchedFields++;
        } else if ((keyText.includes('pembeli') && !keyText.includes('ulang')) && !stats.totalBuyers) {
          stats.totalBuyers = Math.round(parseIndoNumber(valRaw));
          matchedFields++;
        } else if (keyText.includes('pengunjung') && !stats.visitors) {
          stats.visitors = Math.round(parseIndoNumber(valRaw));
          matchedFields++;
        } else if ((keyText.includes('halaman dilihat') || keyText.includes('dilihat')) && !stats.pageViews) {
          stats.pageViews = Math.round(parseIndoNumber(valRaw));
          matchedFields++;
        } else if (keyText.includes('konversi') && !stats.conversionRate) {
          stats.conversionRate = parseIndoPercent(valRaw);
          matchedFields++;
        } else if (keyText.includes('berulang') && !stats.repeatPurchaseRate) {
          stats.repeatPurchaseRate = parseIndoPercent(valRaw);
          matchedFields++;
        }
      }
    }
  }

  const missingColumns: string[] = [];
  if (!stats.totalOrders) missingColumns.push('Total Pesanan');
  if (!stats.visitors) missingColumns.push('Total Pengunjung');

  const warnings: string[] = [];
  if (matchedFields === 0) {
    warnings.push(`Statistik Toko (${file.name}): kolom/metrik pesanan dan pengunjung tidak terdeteksi.`);
  } else if (missingColumns.length > 0) {
    warnings.push(`Statistik Toko (${file.name}): metrik berikut bernilai 0 atau tidak ditemukan -> ${missingColumns.join(', ')}.`);
  }

  return {
    data: stats,
    warnings,
    missingColumns,
    detectedSheet: bestTable.sheetName,
    rowCount: bestTable.rawRows.length,
  };
}

/**
 * 3. Parser for Data Keseluruhan Iklan Shopee.csv / .xlsx
 */
export async function parseAdsFile(file: File): Promise<ParsedFileResult<AdCampaignStats>> {
  const keywords = [
    'dilihat',
    'impresi',
    'jumlah klik',
    'klik',
    'ctr',
    'persentase klik',
    'biaya',
    'omzet penjualan',
    'roas',
    'efektivitas iklan',
    'cir',
    'acos',
  ];
  const { bestTable, error } = await readWorkbookTables(file, keywords);
  if (!bestTable || error) {
    return {
      data: null,
      warnings: [error || `File Iklan Shopee (${file.name}) tidak terbaca.`],
      missingColumns: ['Biaya Iklan', 'Omzet Penjualan Iklan', 'Jumlah Klik', 'Dilihat'],
    };
  }

  const headers = bestTable.headers;
  const colImpr = findColumnKey(headers, ['dilihat', 'impresi', 'impressions', 'tampilan']);
  const colClicks = findColumnKey(headers, ['jumlah klik', 'klik', 'clicks']);
  const colCtr = findColumnKey(headers, ['persentase klik', 'ctr']);
  const colSpend = findColumnKey(headers, ['biaya iklan', 'biaya', 'total biaya', 'pengeluaran', 'ad spend', 'expense']);
  const colAdGmv = findColumnKey(headers, ['omzet penjualan', 'penjualan langsung', 'penjualan dari iklan', 'omzet iklan', 'gmv iklan', 'gmv']);
  const colRoas = findColumnKey(headers, ['roas', 'efektivitas iklan']);
  const colCir = findColumnKey(headers, ['cir', 'acos', 'persentase biaya']);

  const missingColumns: string[] = [];
  if (!colSpend) missingColumns.push('Biaya Iklan');
  if (!colAdGmv) missingColumns.push('Omzet Penjualan Iklan');

  const summaryRow = bestTable.rawRows.find((r) => isSummaryTotalRow(Object.values(r)));
  const rowsToUse = summaryRow
    ? [summaryRow]
    : bestTable.rawRows.filter((r) => !isSummaryTotalRow(Object.values(r)));

  let impressions = 0;
  let clicks = 0;
  let adSpend = 0;
  let adGmv = 0;

  for (const r of rowsToUse) {
    if (colImpr) impressions += Math.round(parseIndoNumber(r[colImpr]));
    if (colClicks) clicks += Math.round(parseIndoNumber(r[colClicks]));
    if (colSpend) adSpend += Math.round(parseIndoNumber(r[colSpend]));
    if (colAdGmv) adGmv += Math.round(parseIndoNumber(r[colAdGmv]));
  }

  const summaryCtr = summaryRow && colCtr ? parseIndoPercent(summaryRow[colCtr]) : 0;
  const summaryRoas = summaryRow && colRoas ? parseIndoNumber(summaryRow[colRoas]) : 0;
  const summaryCir = summaryRow && colCir ? parseIndoPercent(summaryRow[colCir]) : 0;

  const ctr = impressions > 0 ? Number(((clicks / impressions) * 100).toFixed(2)) : summaryCtr;
  const roas = adSpend > 0 ? Number((adGmv / adSpend).toFixed(2)) : summaryRoas;
  const cir = adGmv > 0 ? Number(((adSpend / adGmv) * 100).toFixed(2)) : summaryCir;
  const cpc = clicks > 0 ? Math.round(adSpend / clicks) : 0;

  const warnings: string[] = [];
  if (missingColumns.length > 0) {
    warnings.push(`Laporan Iklan (${file.name}): kolom wajib tidak ditemukan -> ${missingColumns.join(', ')}.`);
  }

  return {
    data: {
      impressions,
      clicks,
      ctr,
      adSpend,
      adGmv,
      roas,
      cir,
      cpc,
    },
    warnings,
    missingColumns,
    detectedSheet: bestTable.sheetName,
    rowCount: rowsToUse.length,
  };
}

/**
 * 4. Parser for Daftar Harga.xlsx AND/OR Shopee mass_update_basic_info_*.xlsx
 */
export async function parseMasterPriceFile(file: File): Promise<ParsedFileResult<MasterCogsItem[]>> {
  const keywords = [
    'sku',
    'kode',
    'nama produk',
    'product name',
    'harga beli',
    'hpp',
    'cogs',
    'modal',
    'harga jual',
    'harga',
    'kategori',
    'parent sku',
    'sku induk',
  ];
  const { tables, bestTable, error } = await readWorkbookTables(file, keywords);
  if (!bestTable || error) {
    return {
      data: null,
      warnings: [error || `File Master HPP (${file.name}) tidak terbaca.`],
      missingColumns: ['SKU / Nama Produk', 'Harga Beli (HPP)'],
    };
  }

  const nowIso = new Date().toISOString();
  const itemMap = new Map<string, MasterCogsItem>();

  // Process all non-empty product sheets (e.g. Daftar Harga.xlsx often has Softlens + Aksesoris sheets)
  for (const table of tables) {
    const headers = table.headers;
    const colSku = findColumnKey(headers, ['kode variasi', 'kode barang', 'kode produk', 'et_title_variation_sku', 'variation sku'], ['sku']);
    const colParent = findColumnKey(headers, ['sku induk', 'parent sku', 'et_title_parent_sku', 'kode induk']);
    const colName = findColumnKey(headers, ['nama produk', 'nama barang', 'product name', 'et_title_product_name'], ['produk']);
    const colCat = findColumnKey(headers, ['kategori', 'category', 'et_title_category']);
    const colHpp = findColumnKey(headers, ['harga beli', 'hpp', 'cogs', 'harga modal', 'modal']);
    const colSell = findColumnKey(headers, ['harga jual', 'harga', 'price', 'et_title_price']);

    if (!colName && !colSku) continue;
    if (!colHpp && !colSell) continue;

    for (const row of table.rawRows) {
      if (isSummaryTotalRow(Object.values(row))) continue;
      const cleanVal = (v: unknown) => {
        const s = String(v ?? '').trim();
        return s === '-' || s === '--' || s === '---' ? '' : s;
      };
      const rawSku = colSku ? cleanVal(row[colSku]) : '';
      const rawParent = colParent ? cleanVal(row[colParent]) : '';
      const rawName = colName ? cleanVal(row[colName]) : '';
      const rawCat = colCat ? cleanVal(row[colCat]) : '';
      const hppVal = colHpp ? parseIndoNumber(row[colHpp]) : 0;
      const sellVal = colSell ? parseIndoNumber(row[colSell]) : 0;

      if (!rawName && !rawSku) continue;
      if (hppVal <= 0 && sellVal <= 0) continue;

      const sku = rawSku || rawParent || normalizeKeyToken(rawName).toUpperCase().replace(/\s+/g, '-').slice(0, 24);
      const id = sku.toUpperCase();

      itemMap.set(id, {
        id,
        sku,
        parentSku: rawParent || sku,
        productName: rawName || sku,
        category: rawCat || (table.sheetName !== 'Sheet1' ? table.sheetName : 'Umum'),
        sellingPrice: Math.max(0, Math.round(sellVal)),
        hpp: Math.max(0, Math.round(hppVal)),
        updatedAt: nowIso,
      });
    }
  }

  const items = Array.from(itemMap.values());
  const warnings: string[] = [];
  if (items.length === 0) {
    warnings.push(`Master HPP (${file.name}): tidak ada item dengan kolom Nama Produk/SKU & Harga Beli/HPP yang valid.`);
  }

  return {
    data: items,
    warnings,
    missingColumns: items.length === 0 ? ['SKU / Nama Produk', 'Harga Beli (HPP)'] : [],
    detectedSheet: bestTable.sheetName,
    rowCount: items.length,
  };
}

/**
 * 5. Parser for Income.sudah dilepas.xlsx
 */
export async function parseIncomeFile(file: File): Promise<ParsedFileResult<IncomeBreakdown>> {
  const keywords = [
    'penghasilan',
    'dana dilepas',
    'total penghasilan',
    'harga asli produk',
    'total harga produk',
    'biaya administrasi',
    'biaya layanan',
    'gratis ongkir',
    'cashback',
    'voucher',
    'selisih ongkir',
    'penyesuaian',
    'net income',
    'admin fee',
  ];
  const { tables, bestTable, error } = await readWorkbookTables(file, keywords);
  if (!bestTable || error) {
    return {
      data: null,
      warnings: [error || `File Penghasilan Shopee (${file.name}) tidak terbaca.`],
      missingColumns: ['Total Gross GMV', 'Dana Bersih Dilepas', 'Potongan Admin & Layanan'],
    };
  }

  const breakdown: IncomeBreakdown = {
    totalGrossGmv: 0,
    netDisbursedIncome: 0,
    adminFee: 0,
    serviceFee: 0,
    freeShippingXtra: 0,
    cashbackXtra: 0,
    shippingAdjustment: 0,
    sellerVoucher: 0,
    otherFees: 0,
    totalDeductions: 0,
  };

  let matchedCols = 0;

  // Try transaction-level table first (each row = 1 order released)
  for (const table of tables) {
    const headers = table.headers;
    const colGross = findColumnKey(headers, ['harga asli produk', 'total harga produk', 'subtotal produk', 'total penjualan', 'gross gmv', 'total gross']);
    const colNet = findColumnKey(headers, ['total penghasilan', 'dana dilepas', 'penghasilan bersih', 'jumlah yang dilepas', 'net disbursed', 'net income']);
    const colAdmin = findColumnKey(headers, ['biaya administrasi', 'biaya admin', 'admin fee']);
    const colService = findColumnKey(headers, ['biaya layanan', 'service fee']);
    const colFreeShip = findColumnKey(headers, ['gratis ongkir xtra', 'gratis ongkir', 'biaya program gratis ongkir', 'free shipping']);
    const colCashback = findColumnKey(headers, ['cashback xtra', 'promo cashback', 'cashback']);
    const colShipAdj = findColumnKey(headers, ['selisih ongkir', 'penyesuaian ongkir', 'ongkir ditanggung penjual', 'shipping adjustment']);
    const colVoucher = findColumnKey(headers, ['voucher ditanggung penjual', 'voucher penjual', 'seller voucher', 'diskon penjual']);
    const colOther = findColumnKey(headers, ['biaya transaksi', 'biaya lainnya', 'potongan lain', 'other fees']);

    if (colGross || colNet) {
      for (const row of table.rawRows) {
        if (isSummaryTotalRow(Object.values(row))) continue;
        if (colGross) breakdown.totalGrossGmv += Math.round(parseIndoNumber(row[colGross]));
        if (colNet) breakdown.netDisbursedIncome += Math.round(parseIndoNumber(row[colNet]));
        if (colAdmin) breakdown.adminFee += Math.abs(Math.round(parseIndoNumber(row[colAdmin])));
        if (colService) breakdown.serviceFee += Math.abs(Math.round(parseIndoNumber(row[colService])));
        if (colFreeShip) breakdown.freeShippingXtra += Math.abs(Math.round(parseIndoNumber(row[colFreeShip])));
        if (colCashback) breakdown.cashbackXtra += Math.abs(Math.round(parseIndoNumber(row[colCashback])));
        if (colShipAdj) breakdown.shippingAdjustment += Math.abs(Math.round(parseIndoNumber(row[colShipAdj])));
        if (colVoucher) breakdown.sellerVoucher += Math.abs(Math.round(parseIndoNumber(row[colVoucher])));
        if (colOther) breakdown.otherFees += Math.abs(Math.round(parseIndoNumber(row[colOther])));
      }
      if (colGross) matchedCols++;
      if (colNet) matchedCols++;
      if (colAdmin) matchedCols++;
      if (colService) matchedCols++;
      break;
    }
  }

  // Fallback: Summary sheet Key-Value pairs
  if (matchedCols === 0) {
    for (const table of tables) {
      for (const row of table.matrix) {
        if (!row || row.length < 2) continue;
        const k = normalizeHeaderText(row[0]);
        const v = row[1];
        if (!k) continue;
        if ((k.includes('harga asli produk') || k.includes('total harga produk') || k.includes('total penjualan')) && !breakdown.totalGrossGmv) {
          breakdown.totalGrossGmv = Math.round(parseIndoNumber(v));
          matchedCols++;
        } else if ((k.includes('total penghasilan') || k.includes('dana dilepas')) && !breakdown.netDisbursedIncome) {
          breakdown.netDisbursedIncome = Math.round(parseIndoNumber(v));
          matchedCols++;
        } else if (k.includes('administrasi') || k.includes('admin fee')) {
          breakdown.adminFee += Math.abs(Math.round(parseIndoNumber(v)));
          matchedCols++;
        } else if (k.includes('biaya layanan') || k.includes('service fee')) {
          breakdown.serviceFee += Math.abs(Math.round(parseIndoNumber(v)));
          matchedCols++;
        } else if (k.includes('gratis ongkir')) {
          breakdown.freeShippingXtra += Math.abs(Math.round(parseIndoNumber(v)));
          matchedCols++;
        } else if (k.includes('cashback')) {
          breakdown.cashbackXtra += Math.abs(Math.round(parseIndoNumber(v)));
          matchedCols++;
        } else if (k.includes('selisih ongkir') || k.includes('penyesuaian ongkir')) {
          breakdown.shippingAdjustment += Math.abs(Math.round(parseIndoNumber(v)));
          matchedCols++;
        } else if (k.includes('voucher')) {
          breakdown.sellerVoucher += Math.abs(Math.round(parseIndoNumber(v)));
          matchedCols++;
        }
      }
    }
  }

  const itemizedSum =
    breakdown.adminFee +
    breakdown.serviceFee +
    breakdown.freeShippingXtra +
    breakdown.cashbackXtra +
    breakdown.shippingAdjustment +
    breakdown.sellerVoucher +
    breakdown.otherFees;

  if (itemizedSum > 0) {
    breakdown.totalDeductions = itemizedSum;
    if (breakdown.totalGrossGmv > 0 && breakdown.netDisbursedIncome === 0) {
      breakdown.netDisbursedIncome = breakdown.totalGrossGmv - itemizedSum;
    } else if (breakdown.netDisbursedIncome > 0 && breakdown.totalGrossGmv === 0) {
      breakdown.totalGrossGmv = breakdown.netDisbursedIncome + itemizedSum;
    }
  } else if (breakdown.totalGrossGmv > 0 && breakdown.netDisbursedIncome > 0) {
    breakdown.totalDeductions = Math.max(0, breakdown.totalGrossGmv - breakdown.netDisbursedIncome);
    breakdown.otherFees = breakdown.totalDeductions;
  }

  const missingColumns: string[] = [];
  if (breakdown.totalGrossGmv === 0) missingColumns.push('Total Gross GMV / Harga Asli Produk');
  if (breakdown.netDisbursedIncome === 0) missingColumns.push('Total Penghasilan / Dana Dilepas');

  const warnings: string[] = [];
  if (missingColumns.length > 0) {
    warnings.push(`Laporan Income (${file.name}): kolom wajib tidak ditemukan -> ${missingColumns.join(', ')}.`);
  }

  return {
    data: breakdown,
    warnings,
    missingColumns,
    detectedSheet: bestTable.sheetName,
    rowCount: bestTable.rawRows.length,
  };
}

function normalizeKeyToken(text: string): string {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeSkuCode(sku: string): string {
  return String(sku || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

const SHOPEE_TITLE_STOPWORDS = new Set([
  'softlens',
  'soflens',
  'lens',
  'lensa',
  'mata',
  'promo',
  'beli',
  'gratis',
  'b1g1',
  'free',
  'new',
  'murah',
  'ori',
  'original',
  'korea',
  'natural',
  'normal',
  'minus',
  'beda',
  'diameter',
  'mm',
  'pcs',
  'ml',
  'box',
  'pasang',
  'warna',
  'untuk',
  'dan',
  'atau',
  'dengan',
  'yang',
  'isi',
  'set',
  'best',
  'seller',
]);

function extractBaseProductName(name: string): string {
  const trimmed = String(name || '').trim();
  const dashSplit = trimmed.split(/\s+-\s+/);
  return dashSplit[0]?.trim() || trimmed;
}

function isPlaceholderSku(sku: string): boolean {
  const s = String(sku || '').trim().toUpperCase();
  return !s || s === '-' || s === '--' || s === '---' || s.startsWith('SKU-');
}

/**
 * Match SKU / Product Name against Master HPP & Katalog (Exact -> Normalized -> Fuzzy)
 */
export function matchProductHpp(
  sku: string,
  parentSku: string,
  productName: string,
  masterCogs: MasterCogsItem[]
): { hppUnit: number; category: string; matchedStatus: HppMatchStatus } {
  if (!masterCogs || masterCogs.length === 0) {
    return { hppUnit: 0, category: 'Umum', matchedStatus: 'unmatched' };
  }

  const skuUpper = isPlaceholderSku(sku) ? '' : sku.trim().toUpperCase();
  const parentUpper = isPlaceholderSku(parentSku) ? '' : parentSku.trim().toUpperCase();
  const nameLower = productName.trim().toLowerCase();
  const baseNameLower = extractBaseProductName(productName).toLowerCase();

  // 1. Exact SKU match
  if (skuUpper || parentUpper) {
    const exact = masterCogs.find((m) => {
      const mSku = m.sku.trim().toUpperCase();
      return (skuUpper && mSku === skuUpper) || (parentUpper && mSku === parentUpper);
    });
    if (exact) {
      return { hppUnit: exact.hpp, category: exact.category || 'Umum', matchedStatus: 'exact' };
    }
  }

  // 2. Normalized SKU or Exact Product Name / Base Name match
  const normSku = skuUpper ? normalizeSkuCode(skuUpper) : '';
  const normParent = parentUpper ? normalizeSkuCode(parentUpper) : '';
  const normalizedMatch = masterCogs.find((m) => {
    const mSkuNorm = normalizeSkuCode(m.sku);
    const mParentNorm = normalizeSkuCode(m.parentSku);
    const mNameLower = m.productName.trim().toLowerCase();
    const mBaseLower = extractBaseProductName(m.productName).toLowerCase();
    return (
      (normSku && mSkuNorm === normSku) ||
      (normParent && (mSkuNorm === normParent || mParentNorm === normParent)) ||
      (nameLower && mNameLower === nameLower) ||
      (baseNameLower && (mNameLower === baseNameLower || mBaseLower === baseNameLower))
    );
  });
  if (normalizedMatch) {
    return {
      hppUnit: normalizedMatch.hpp,
      category: normalizedMatch.category || 'Umum',
      matchedStatus: 'normalized',
    };
  }

  // 3. Token-based Fuzzy & Base-Title Containment Match
  const baseForTokens = extractBaseProductName(productName);
  const fullTokens = new Set(normalizeKeyToken(productName).split(' ').filter((t) => t.length >= 2));
  const baseTokens = new Set(normalizeKeyToken(baseForTokens).split(' ').filter((t) => t.length >= 2));
  const targetDistinctive = new Set(
    Array.from(baseTokens).filter((t) => !SHOPEE_TITLE_STOPWORDS.has(t) && !/^\d+$/.test(t))
  );

  if (baseTokens.size > 0 || fullTokens.size > 0) {
    let bestItem: MasterCogsItem | null = null;
    let bestScore = 0;

    for (const item of masterCogs) {
      const candBase = extractBaseProductName(item.productName);
      const candTokens = normalizeKeyToken(candBase).split(' ').filter((t) => t.length >= 2);
      if (candTokens.length === 0) continue;

      let hitsFull = 0;
      for (const ct of candTokens) {
        if (fullTokens.has(ct)) hitsFull++;
      }
      let hitsBase = 0;
      for (const ct of candTokens) {
        if (baseTokens.has(ct)) hitsBase++;
      }

      const unionFull = new Set([...fullTokens, ...candTokens]).size;
      const unionBase = new Set([...baseTokens, ...candTokens]).size;
      const jaccard = Math.max(
        unionFull > 0 ? hitsFull / unionFull : 0,
        unionBase > 0 ? hitsBase / unionBase : 0
      );

      // Distinctive containment check for long SEO Shopee product titles vs concise Master HPP names
      const candDistinctive = candTokens.filter((t) => !SHOPEE_TITLE_STOPWORDS.has(t) && !/^\d+$/.test(t));
      let distinctiveHits = 0;
      for (const dt of candDistinctive) {
        if (targetDistinctive.has(dt)) distinctiveHits++;
      }
      const distinctiveRatio =
        candDistinctive.length > 0 && targetDistinctive.size > 0
          ? distinctiveHits / Math.min(candDistinctive.length, targetDistinctive.size)
          : 0;

      const qualifiesContainment =
        (distinctiveHits >= 2 && distinctiveRatio >= 0.75) ||
        (candDistinctive.length === 1 && targetDistinctive.size === 1 && distinctiveHits === 1);

      const effectiveScore = qualifiesContainment ? Math.max(jaccard, 0.5 + distinctiveRatio * 0.4) : jaccard;

      if (effectiveScore > bestScore && (jaccard >= 0.45 || qualifiesContainment)) {
        bestScore = effectiveScore;
        bestItem = item;
      }
    }

    if (bestItem) {
      return {
        hppUnit: bestItem.hpp,
        category: bestItem.category || 'Umum',
        matchedStatus: 'fuzzy',
      };
    }
  }

  return { hppUnit: 0, category: 'Umum', matchedStatus: 'unmatched' };
}

/**
 * Recalculate a single MonthlyFinancialKPIs period against current Master HPP catalog
 */
export function recalculatePeriodWithCatalog(
  period: MonthlyFinancialKPIs,
  masterCogs: MasterCogsItem[]
): MonthlyFinancialKPIs {
  const updatedProducts: ProductMonthlySale[] = period.products.map((prod) => {
    const match = matchProductHpp(prod.sku, prod.parentSku, prod.productName, masterCogs);
    const hppUnit = match.matchedStatus !== 'unmatched' ? match.hppUnit : prod.hppUnit;
    const totalHpp = Math.round(hppUnit * prod.unitsSold);
    const estFeeRate = period.totalGmv > 0 ? period.totalDeductions / period.totalGmv : 0.165;
    const estFee = Math.round(prod.gmv * estFeeRate);
    const netMarginEstimate = prod.gmv - estFee - totalHpp;
    const marginPercent = prod.gmv > 0 ? (netMarginEstimate / prod.gmv) * 100 : 0;

    return {
      ...prod,
      category: match.matchedStatus !== 'unmatched' ? match.category : prod.category,
      hppUnit,
      totalHpp,
      netMarginEstimate,
      marginPercent,
      matchedStatus: match.matchedStatus !== 'unmatched' ? match.matchedStatus : prod.matchedStatus,
    };
  });

  const totalCogs = updatedProducts.reduce((sum, p) => sum + p.totalHpp, 0);
  const netIncome = period.incomeBreakdown.netDisbursedIncome || period.netIncome;
  const totalGmv = period.incomeBreakdown.totalGrossGmv || period.totalGmv;
  const totalDeductions =
    period.incomeBreakdown.totalDeductions || Math.max(0, totalGmv - netIncome);
  const netProfit = netIncome - totalCogs - period.adSpend;
  const profitMargin = totalGmv > 0 ? (netProfit / totalGmv) * 100 : 0;
  const roas = period.adSpend > 0 ? period.ads.adGmv / period.adSpend : 0;

  return {
    ...period,
    totalGmv,
    netIncome,
    totalDeductions,
    totalCogs,
    netProfit,
    roas: Number(roas.toFixed(2)),
    profitMargin: Number(profitMargin.toFixed(2)),
    products: updatedProducts,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Dynamic Year-To-Date (YTD) aggregator for any year's periods
 */
export function aggregateYtdPeriod(
  periods: MonthlyFinancialKPIs[],
  yearLabel: string
): MonthlyFinancialKPIs | null {
  if (periods.length === 0) return null;
  const sorted = [...periods].sort((a, b) => a.periodId.localeCompare(b.periodId));

  let totalGmv = 0;
  let netIncome = 0;
  let totalDeductions = 0;
  let totalCogs = 0;
  let adSpend = 0;
  let adGmv = 0;
  let impressions = 0;
  let clicks = 0;

  let totalOrders = 0;
  let totalBuyers = 0;
  let visitors = 0;
  let pageViews = 0;
  let repeatWeightedSum = 0;

  const inc: IncomeBreakdown = {
    totalGrossGmv: 0,
    netDisbursedIncome: 0,
    adminFee: 0,
    serviceFee: 0,
    freeShippingXtra: 0,
    cashbackXtra: 0,
    shippingAdjustment: 0,
    sellerVoucher: 0,
    otherFees: 0,
    totalDeductions: 0,
  };

  const productMap = new Map<string, ProductMonthlySale>();
  const funnelAgg = { views: 0, clicks: 0, cartAdds: 0, orders: 0 };
  const healthAgg = {
    canceled: 0,
    canceledValue: 0,
    returned: 0,
    newBuyers: 0,
    existingBuyers: 0,
  };
  const channelMap = new Map<string, { channel: string; visitors: number; clicks: number; orders: number; sales: number }>();
  const dailyAgg: MonthlyFinancialKPIs['daily'] = [];

  for (const p of sorted) {
    totalGmv += p.totalGmv;
    netIncome += p.netIncome;
    totalDeductions += p.totalDeductions;
    totalCogs += p.totalCogs;
    adSpend += p.adSpend;
    adGmv += p.ads.adGmv;
    impressions += p.ads.impressions;
    clicks += p.ads.clicks;

    totalOrders += p.shopStats.totalOrders;
    totalBuyers += p.shopStats.totalBuyers;
    visitors += p.shopStats.visitors;
    pageViews += p.shopStats.pageViews;
    repeatWeightedSum += p.shopStats.repeatPurchaseRate * p.shopStats.totalOrders;

    if (p.funnel) {
      funnelAgg.views += p.funnel.views || 0;
      funnelAgg.clicks += p.funnel.clicks || 0;
      funnelAgg.cartAdds += p.funnel.cartAdds || 0;
      funnelAgg.orders += p.funnel.orders || 0;
    } else {
      funnelAgg.views += p.shopStats.visitors || 0;
      funnelAgg.clicks += p.ads.clicks || 0;
      funnelAgg.orders += p.shopStats.totalOrders || 0;
    }

    if (p.orderHealth) {
      healthAgg.canceled += p.orderHealth.canceled || 0;
      healthAgg.canceledValue += p.orderHealth.canceledValue || 0;
      healthAgg.returned += p.orderHealth.returned || 0;
      healthAgg.newBuyers += p.orderHealth.newBuyers || 0;
      healthAgg.existingBuyers += p.orderHealth.existingBuyers || 0;
    }

    if (Array.isArray(p.channels)) {
      for (const ch of p.channels) {
        const key = ch.channel.trim().toLowerCase();
        const existingCh = channelMap.get(key);
        if (existingCh) {
          existingCh.visitors += ch.visitors || 0;
          existingCh.clicks += ch.clicks || 0;
          existingCh.orders += ch.orders || 0;
          existingCh.sales += ch.sales || 0;
        } else {
          channelMap.set(key, {
            channel: ch.channel,
            visitors: ch.visitors || 0,
            clicks: ch.clicks || 0,
            orders: ch.orders || 0,
            sales: ch.sales || 0,
          });
        }
      }
    }

    if (Array.isArray(p.daily)) {
      dailyAgg.push(...p.daily);
    }

    inc.totalGrossGmv += p.incomeBreakdown.totalGrossGmv;
    inc.netDisbursedIncome += p.incomeBreakdown.netDisbursedIncome;
    inc.adminFee += p.incomeBreakdown.adminFee;
    inc.serviceFee += p.incomeBreakdown.serviceFee;
    inc.freeShippingXtra += p.incomeBreakdown.freeShippingXtra;
    inc.cashbackXtra += p.incomeBreakdown.cashbackXtra;
    inc.shippingAdjustment += p.incomeBreakdown.shippingAdjustment;
    inc.sellerVoucher += p.incomeBreakdown.sellerVoucher;
    inc.otherFees += p.incomeBreakdown.otherFees;
    inc.totalDeductions += p.incomeBreakdown.totalDeductions;

    for (const prod of p.products) {
      const key = prod.sku.toUpperCase();
      const existing = productMap.get(key);
      if (existing) {
        existing.unitsSold += prod.unitsSold;
        existing.gmv += prod.gmv;
        existing.totalHpp += prod.totalHpp;
        existing.views = (existing.views || 0) + (prod.views || 0);
        existing.clicks = (existing.clicks || 0) + (prod.clicks || 0);
        existing.cartAdds = (existing.cartAdds || 0) + (prod.cartAdds || 0);
        existing.adRevenue = (existing.adRevenue || 0) + (prod.adRevenue || 0);
        existing.adminFee = (existing.adminFee || 0) + (prod.adminFee || 0);
        existing.actualFeeTotal = (existing.actualFeeTotal || 0) + (prod.actualFeeTotal || 0);
        existing.estimatedShopeeFee = (existing.estimatedShopeeFee || 0) + (prod.estimatedShopeeFee || 0);
        existing.adSpendShare = (existing.adSpendShare || 0) + (prod.adSpendShare || 0);
        existing.netMarginEstimate += prod.netMarginEstimate;
        existing.hppUnit = existing.unitsSold > 0 ? Math.round(existing.totalHpp / existing.unitsSold) : existing.hppUnit;
        existing.sellingPrice = existing.unitsSold > 0 ? Math.round(existing.gmv / existing.unitsSold) : existing.sellingPrice;
        existing.clickRate =
          (existing.views || 0) > 0
            ? Number((((existing.clicks || 0) / (existing.views || 1)) * 100).toFixed(2))
            : existing.clickRate;
        existing.cartRate =
          (existing.clicks || 0) > 0
            ? Number((((existing.cartAdds || 0) / (existing.clicks || 1)) * 100).toFixed(2))
            : existing.cartRate;
        existing.conversionRate =
          (existing.views || 0) > 0 ? Number(((existing.unitsSold / (existing.views || 1)) * 100).toFixed(2)) : existing.conversionRate;
        existing.roas =
          (existing.adSpendShare || 0) > 0
            ? Number((((existing.adRevenue || 0) / (existing.adSpendShare || 1))).toFixed(2))
            : existing.roas;
        existing.marginPercent = existing.gmv > 0 ? (existing.netMarginEstimate / existing.gmv) * 100 : 0;
      } else {
        productMap.set(key, { ...prod });
      }
    }
  }

  const netProfit = netIncome - totalCogs - adSpend;
  const profitMargin = totalGmv > 0 ? (netProfit / totalGmv) * 100 : 0;
  const roas = adSpend > 0 ? adGmv / adSpend : 0;
  const cir = adGmv > 0 ? (adSpend / adGmv) * 100 : 0;
  const ctr = impressions > 0 ? (clicks / impressions) * 100 : 0;
  const cpc = clicks > 0 ? Math.round(adSpend / clicks) : 0;
  const conversionRate = visitors > 0 ? (totalOrders / visitors) * 100 : 0;
  const repeatPurchaseRate = totalOrders > 0 ? repeatWeightedSum / totalOrders : 0;
  const totalWithCanceled = totalOrders + healthAgg.canceled;

  return {
    periodId: `YTD-${yearLabel}`,
    month: 0,
    year: sorted[0].year,
    label: `YTD ${yearLabel} (${sorted.length} Bulan)`,
    totalGmv,
    netIncome,
    totalDeductions,
    totalCogs,
    adSpend,
    netProfit,
    roas: Number(roas.toFixed(2)),
    profitMargin: Number(profitMargin.toFixed(2)),
    shopStats: {
      totalOrders,
      totalBuyers,
      visitors,
      pageViews,
      conversionRate: Number(conversionRate.toFixed(2)),
      repeatPurchaseRate: Number(repeatPurchaseRate.toFixed(2)),
    },
    ads: {
      impressions,
      clicks,
      ctr: Number(ctr.toFixed(2)),
      adSpend,
      adGmv,
      roas: Number(roas.toFixed(2)),
      cir: Number(cir.toFixed(2)),
      cpc,
    },
    incomeBreakdown: inc,
    products: Array.from(productMap.values()),
    funnel: funnelAgg,
    orderHealth: {
      ...healthAgg,
      cancelRate: totalWithCanceled > 0 ? Number(((healthAgg.canceled / totalWithCanceled) * 100).toFixed(2)) : 0,
    },
    daily: dailyAgg,
    channels: Array.from(channelMap.values()).map((c) => ({
      ...c,
      conversionRate: c.visitors > 0 ? Number(((c.orders / c.visitors) * 100).toFixed(2)) : 0,
    })),
    warnings: [],
    source: 'demo',
    updatedAt: new Date().toISOString(),
  };
}

export type ReportSlotKey =
  | 'productOverview'
  | 'productDaily'
  | 'shopStats'
  | 'ads'
  | 'masterPrice'
  | 'income';

export function classifyDroppedFiles(files: File[]): Partial<Record<ReportSlotKey, File>> {
  const assigned: Partial<Record<ReportSlotKey, File>> = {};
  for (const file of files) {
    const name = file.name.toLowerCase();
    if (name.includes('parentskudetail') || name.includes('parent_sku') || name.includes('rincian_produk')) {
      assigned.productOverview = file;
    } else if (name.includes('productoverview') || name.includes('ikhtisar_produk') || name.includes('ikhtisar produk')) {
      assigned.productDaily = file;
    } else if (name.includes('produk')) {
      if (!assigned.productOverview) {
        assigned.productOverview = file;
      } else {
        assigned.productDaily = file;
      }
    } else if (name.includes('shop-stats') || name.includes('statistik') || name.includes('shop_stats')) {
      assigned.shopStats = file;
    } else if (name.includes('iklan') || name.includes('ads') || name.endsWith('.csv')) {
      assigned.ads = file;
    } else if (name.includes('daftar harga') || name.includes('mass_update') || name.includes('hpp') || name.includes('cogs')) {
      assigned.masterPrice = file;
    } else if (name.includes('income') || name.includes('dilepas') || name.includes('penghasilan')) {
      assigned.income = file;
    }
  }
  return assigned;
}

/**
 * Build real downloadable Shopee sample files
 */
export function buildSampleReportFiles(month: number, year: number): Record<ReportSlotKey, File> {
  const mStr = String(month).padStart(2, '0');

  // 1. parentskudetail (per-SKU)
  const prodWs = XLSX.utils.aoa_to_sheet([
    ['Catatan: Data contoh laporan rincian produk per SKU Shopee Seller Centre'],
    ['Kode Variasi', 'SKU Induk', 'Nama Produk', 'Kategori', 'Produk (Pesanan Siap Dikirim)', 'Penjualan (Pesanan Siap Dikirim) (IDR)'],
    ['ZDX-MCR-ALM-00', 'ZDX-MCR', 'Macaron Almond Brown Normal (0.00)', 'Softlens Natural', 440, 17160000],
    ['ZDX-MCR-BRY-00', 'ZDX-MCR', 'Macaron Berry Blue Normal (0.00)', 'Softlens Natural', 350, 13650000],
    ['ZDX-NMD-CRM-00', 'ZDX-NMD', 'New More Dubai Caramel Brown Normal', 'Softlens Natural', 310, 13950000],
    ['ZDX-NMD-GLX-175', 'ZDX-NMD', 'New More Dubai Galaxy Grey Minus -1.75', 'Softlens Minus', 235, 10575000],
    ['ZDX-NBK-BLK-300', 'ZDX-NBK', 'Newbluk Black Big Eyes Minus -3.00', 'Softlens Big Eyes', 260, 10920000],
    ['ZDX-AVN-HNY-00', 'ZDX-AVN', 'Avenue Honey Grey Silicone Hydrogel', 'Softlens Premium', 180, 11700000],
    ['ZDX-SOL-APLUS-60', 'ZDX-CARE', 'Cairan Pembersih Softlens A+ 60ml', 'Cairan & Perawatan', 295, 8260000],
    ['ZDX-CASE-BEAR3', 'ZDX-ACC', 'Lenscase 3in1 We Are Bears + Pinset', 'Aksesoris Softlens', 340, 6630000],
    ['Total', '', '', '', 2410, 92845000],
  ]);
  const prodWb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(prodWb, prodWs, 'parentskudetail');
  const prodBuf = XLSX.write(prodWb, { type: 'array', bookType: 'xlsx' });

  // 2. productoverview (daily aggregate)
  const dailyWs = XLSX.utils.aoa_to_sheet([
    ['Tanggal', 'Pengunjung Produk (Kunjungan)', 'Halaman Produk Dilihat', 'Klik Pencarian', 'Dimasukkan ke Keranjang (Produk)', 'Total Pembeli (Pesanan Siap Dikirim)', 'Produk (Pesanan Siap Dikirim)', 'Penjualan (Pesanan Siap Dikirim) (IDR)', 'Tingkat Konversi (Pesanan Siap Dikirim)'],
    [`01-${mStr}-${year}`, 188, 435, 118, 68, 14, 23, 1343475, '7,45%'],
    [`02-${mStr}-${year}`, 167, 435, 93, 52, 13, 20, 1387193, '7,78%'],
  ]);
  const dailyWb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(dailyWb, dailyWs, 'Sheet1');
  const dailyBuf = XLSX.write(dailyWb, { type: 'array', bookType: 'xlsx' });

  // 3. shopee-shop-stats.xlsx
  const shopWs = XLSX.utils.aoa_to_sheet([
    ['Periode', `01/${mStr}/${year} - 30/${mStr}/${year}`],
    ['Total Pesanan (Pesanan Siap Dikirim)', 'Total Pembeli', 'Total Pengunjung', 'Halaman Dilihat', 'Tingkat Konversi (Pesanan Dibuat)', 'Tingkat Pembelian Berulang'],
    [1620, 1315, 36800, 99400, '4,40%', '22,50%'],
  ]);
  const shopWb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(shopWb, shopWs, 'Shop Stats');
  const shopBuf = XLSX.write(shopWb, { type: 'array', bookType: 'xlsx' });

  // 4. Data Keseluruhan Iklan Shopee.csv
  const adsCsv = [
    'Catatan,Laporan Data Keseluruhan Iklan Shopee',
    'Urutan,Nama Iklan,Status,Dilihat,Jumlah Klik,Persentase Klik,Biaya,Omzet Penjualan,Efektivitas Iklan (ROAS),CIR',
    '1,Iklan Pencarian Softlens Natural,Berjalan,320000,12400,3.88%,4100000,33600000,8.20,12.20%',
    '2,Iklan Produk Serupa Softlens Premium,Berjalan,185000,6450,3.49%,2350000,15900000,6.77,14.78%',
    'Total,,,505000,18850,3.73%,6450000,49500000,7.67,13.03%',
  ].join('\n');

  // 5. Daftar Harga.xlsx
  const priceWs = XLSX.utils.aoa_to_sheet([
    ['SKU', 'SKU Induk', 'Nama Produk', 'Kategori', 'Harga Jual', 'Harga Beli'],
    ['ZDX-MCR-ALM-00', 'ZDX-MCR', 'Macaron Almond Brown Normal (0.00)', 'Softlens Natural', 39000, 21500],
    ['ZDX-MCR-BRY-00', 'ZDX-MCR', 'Macaron Berry Blue Normal (0.00)', 'Softlens Natural', 39000, 21500],
    ['ZDX-NMD-CRM-00', 'ZDX-NMD', 'New More Dubai Caramel Brown Normal', 'Softlens Natural', 45000, 24000],
    ['ZDX-NMD-GLX-175', 'ZDX-NMD', 'New More Dubai Galaxy Grey Minus -1.75', 'Softlens Minus', 45000, 24500],
    ['ZDX-NBK-BLK-300', 'ZDX-NBK', 'Newbluk Black Big Eyes Minus -3.00', 'Softlens Big Eyes', 42000, 23000],
    ['ZDX-AVN-HNY-00', 'ZDX-AVN', 'Avenue Honey Grey Silicone Hydrogel', 'Softlens Premium', 65000, 34000],
    ['ZDX-SOL-APLUS-60', 'ZDX-CARE', 'Cairan Pembersih Softlens A+ 60ml', 'Cairan & Perawatan', 28000, 15500],
    ['ZDX-CASE-BEAR3', 'ZDX-ACC', 'Lenscase 3in1 We Are Bears + Pinset', 'Aksesoris Softlens', 19500, 8500],
  ]);
  const priceWb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(priceWb, priceWs, 'Daftar Harga');
  const priceBuf = XLSX.write(priceWb, { type: 'array', bookType: 'xlsx' });

  // 6. Income.sudah dilepas.xlsx
  const incWs = XLSX.utils.aoa_to_sheet([
    ['Waktu Data: Penghasilan Sudah Dilepas Shopee'],
    ['No. Pesanan', 'Harga Asli Produk', 'Total Penghasilan', 'Biaya Administrasi', 'Biaya Layanan', 'Gratis Ongkir Xtra', 'Cashback Xtra', 'Selisih Ongkir', 'Voucher Ditanggung Penjual', 'Biaya Lainnya'],
    ['ORD-2026-001', 46422500, 38530000, 3017000, 1950000, 1856000, 742000, 120000, 145000, 62500],
    ['ORD-2026-002', 46422500, 38540000, 3017500, 1950000, 1857000, 743000, 110000, 142500, 62500],
  ]);
  const incWb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(incWb, incWs, 'Income');
  const incBuf = XLSX.write(incWb, { type: 'array', bookType: 'xlsx' });

  return {
    productOverview: new File([prodBuf], `parentskudetail_${year}_${mStr}.xlsx`, {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    productDaily: new File([dailyBuf], `productoverview_${year}_${mStr}.xlsx`, {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    shopStats: new File([shopBuf], `shopee-shop-stats_${year}_${mStr}.xlsx`, {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    ads: new File([adsCsv], `Data Keseluruhan Iklan Shopee_${year}_${mStr}.csv`, {
      type: 'text/csv;charset=utf-8',
    }),
    masterPrice: new File([priceBuf], 'Daftar Harga.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    income: new File([incBuf], `Income.sudah dilepas_${year}_${mStr}.xlsx`, {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
  };
}

export function triggerFileDownload(file: File | Blob, filename: string) {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
