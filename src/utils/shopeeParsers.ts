import * as XLSX from 'xlsx';
import Papa from 'papaparse';
import {
  AdCampaignItem,
  AdCampaignStats,
  DailyTrendPoint,
  HppMatchStatus,
  IncomeAdjustmentItem,
  IncomeBreakdown,
  IncomeCourierStat,
  IncomePaymentMethodStat,
  IncomeSkuAggregate,
  MasterCogsItem,
  MonthlyFinancialKPIs,
  ProductMonthlySale,
  ProductVariationItem,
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
  const val = parseIndoNumber(str);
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

function buildTableFromMatrix(
  sheetName: string,
  matrix: unknown[][],
  expectedKeywords: string[]
): SheetTable | null {
  if (!matrix || matrix.length === 0) return null;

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
  if (bestHeaderIdx === -1) return null;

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

  return { sheetName, headers, rawRows, matrix };
}

export async function readWorkbookTables(
  file: File,
  expectedKeywords: string[]
): Promise<{ tables: SheetTable[]; bestTable: SheetTable | null; error?: string }> {
  try {
    const tables: SheetTable[] = [];
    const lowerName = file.name.toLowerCase();
    const isCsv = lowerName.endsWith('.csv') || file.type === 'text/csv';

    if (isCsv) {
      const rawText = (await file.text()).replace(/^\uFEFF/, '');
      const parsedCsv = Papa.parse<string[]>(rawText, {
        skipEmptyLines: false,
      });
      const matrix: unknown[][] = Array.isArray(parsedCsv.data) ? parsedCsv.data : [];
      const csvTable = buildTableFromMatrix('CSV', matrix, expectedKeywords);
      if (csvTable) tables.push(csvTable);
    } else {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array', cellDates: false, raw: true });

      for (const sheetName of workbook.SheetNames) {
        const sheet = workbook.Sheets[sheetName];
        if (!sheet) continue;
        const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
          header: 1,
          defval: '',
          raw: true,
        });
        const tbl = buildTableFromMatrix(sheetName, matrix, expectedKeywords);
        if (tbl) tables.push(tbl);
      }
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
  campaigns?: AdCampaignItem[];
}

export interface ParseProductOverviewOptions {
  masterCogs?: MasterCogsItem[];
  useReadyToShip?: boolean;
}

function findColumnIndex(
  normHeaders: string[],
  candidateKeywords: string[],
  exactOnlyKeywords: string[] = [],
  excludeIndices: number[] = []
): number {
  const isExcluded = (idx: number) => excludeIndices.includes(idx);

  for (const kw of [...candidateKeywords, ...exactOnlyKeywords]) {
    const idx = normHeaders.findIndex((h, i) => !isExcluded(i) && h === kw);
    if (idx !== -1) return idx;
  }
  for (const kw of candidateKeywords) {
    const idx = normHeaders.findIndex((h, i) => !isExcluded(i) && h.includes(kw));
    if (idx !== -1) return idx;
  }
  return -1;
}

function findAllColumnIndices(normHeaders: string[], exactKeyword: string): number[] {
  const out: number[] = [];
  for (let i = 0; i < normHeaders.length; i++) {
    if (normHeaders[i] === exactKeyword) out.push(i);
  }
  return out;
}

function isDeletedPlaceholderProductName(name: string): boolean {
  const lower = String(name || '').trim().toLowerCase();
  if (!lower) return true;
  return (
    lower.startsWith('tidak dapat memperoleh informasi produk') ||
    lower.startsWith('unable to retrieve product information') ||
    lower === 'penghapusan'
  );
}

/**
 * 1. Parser for Shopee Seller Centre "Performa Produk" (.csv / .xlsx), parentskudetail.*.xlsx, AND productoverview*.xlsx
 */
export async function parseProductOverviewFile(
  file: File,
  options?: ParseProductOverviewOptions
): Promise<ParsedFileResult<Omit<ProductMonthlySale, 'hppUnit' | 'totalHpp' | 'netMarginEstimate' | 'marginPercent' | 'matchedStatus'>[]>> {
  const keywords = [
    'kode produk',
    'produk',
    'nama produk',
    'product name',
    'kode variasi',
    'nama variasi',
    'sku',
    'parent sku',
    'sku induk',
    'tanggal',
    'pengunjung produk',
    'jumlah produk dilihat',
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
  const { tables, bestTable, error } = await readWorkbookTables(file, keywords);
  if (!bestTable || error) {
    return {
      data: null,
      warnings: [error || `File produk (${file.name}) kosong atau tidak terbaca.`],
      missingColumns: ['Nama Produk / SKU', 'Unit Terjual', 'Total Penjualan (GMV)'],
    };
  }

  // Locate the best Block 1 header row across sheets using raw 2D matrix
  // Prefer a header row having `Kode Produk` + `Produk` + `Kode Variasi` / `Nama Variasi`
  let selectedTable: SheetTable = bestTable;
  let blockStartRowIdx = -1;
  let bestHeaderScore = -1;

  for (const tbl of tables) {
    const scanLimit = Math.min(tbl.matrix.length, 60);
    for (let r = 0; r < scanLimit; r++) {
      const row = tbl.matrix[r] || [];
      if (isMetadataOrEmptyRow(row)) continue;
      const norm = row.map(normalizeHeaderText);
      const hasKodeProduk = norm.includes('kode produk') || norm.includes('id produk');
      const hasProduk = norm.includes('produk') || norm.includes('nama produk') || norm.includes('product name');
      const hasTanggal = norm.includes('tanggal') || norm.includes('date');
      const hasLegacySku = norm.includes('kode variasi') || norm.includes('sku') || norm.includes('sku induk');

      if (!hasProduk && !hasTanggal && !hasLegacySku) continue;

      let score = 0;
      if (hasKodeProduk && hasProduk) score += 20;
      else if (hasProduk) score += 8;
      if (norm.includes('kode variasi')) score += 6;
      if (norm.includes('nama variasi')) score += 5;
      if (norm.includes('status produk saat ini')) score += 4;
      if (norm.some((h) => h.includes('total penjualan') || h.includes('penjualan pesanan'))) score += 4;
      if (norm.includes('tanggal dibuat') || norm.includes('hari dibuat')) score -= 12;
      if (hasTanggal && !hasProduk && !hasKodeProduk) score += 10;
      score += Math.min(norm.filter(Boolean).length, 15) * 0.1;

      if (score > bestHeaderScore) {
        bestHeaderScore = score;
        selectedTable = tbl;
        blockStartRowIdx = r;
      }
    }
  }

  if (blockStartRowIdx === -1) {
    blockStartRowIdx = selectedTable.matrix.findIndex((r) => !isMetadataOrEmptyRow(r || []));
  }
  if (blockStartRowIdx === -1) {
    return {
      data: null,
      warnings: [`Header tabel tidak ditemukan di "${file.name}".`],
      missingColumns: ['Nama Produk / SKU', 'Unit Terjual', 'Total Penjualan (GMV)'],
    };
  }

  const matrix = selectedTable.matrix;
  const headerRow = matrix[blockStartRowIdx] || [];
  const normHeaders = headerRow.map(normalizeHeaderText);

  const colProductCodeIdx = findColumnIndex(normHeaders, ['kode produk', 'id produk', 'product id']);
  const colNameIdx =
    findColumnIndex(
      normHeaders,
      ['nama produk', 'product name', 'nama barang', 'et title product name'],
      ['produk', 'product']
    );
  const colProductStatusIdx = findColumnIndex(normHeaders, ['status produk saat ini', 'status produk']);
  const colVariantNameIdx = findColumnIndex(
    normHeaders,
    ['nama variasi', 'variation name'],
    ['variasi', 'variant']
  );
  const colVariantStatusIdx = findColumnIndex(normHeaders, ['status variasi saat ini', 'status variasi']);
  const colParentSkuIdx = findColumnIndex(normHeaders, ['sku induk', 'parent sku', 'et title parent sku', 'kode induk']);
  const colDateIdx = findColumnIndex(normHeaders, ['tanggal', 'date', 'waktu'], ['tgl']);

  // Duplicate column names (`Kode Variasi` appears twice in Block 1 of Shopee Performa Produk!)
  const kodeVariasiIndices = findAllColumnIndices(normHeaders, 'kode variasi');
  let colVariationIdIdx = -1;
  let colVariationSkuIdx = -1;
  let colLegacySkuIdx = -1;

  if (kodeVariasiIndices.length >= 2) {
    colVariationIdIdx = kodeVariasiIndices[0];
    colVariationSkuIdx = kodeVariasiIndices[1];
  } else if (kodeVariasiIndices.length === 1) {
    if (colProductCodeIdx !== -1 || colVariantNameIdx !== -1) {
      colVariationIdIdx = kodeVariasiIndices[0];
      colVariationSkuIdx = findColumnIndex(
        normHeaders,
        ['sku variasi', 'variant sku', 'et title variation sku'],
        ['sku'],
        [colVariationIdIdx]
      );
    } else {
      colLegacySkuIdx = kodeVariasiIndices[0];
    }
  } else {
    colVariationSkuIdx = findColumnIndex(
      normHeaders,
      ['sku variasi', 'variant sku', 'et title variation sku'],
      ['sku', 'kode barang']
    );
    colLegacySkuIdx = colVariationSkuIdx;
  }

  // Shopee "productoverview" daily summary export has a Tanggal column and NO product/SKU column
  const isDailyOverview = Boolean(
    colDateIdx !== -1 &&
      colNameIdx === -1 &&
      colProductCodeIdx === -1 &&
      colLegacySkuIdx === -1 &&
      colParentSkuIdx === -1
  );

  if (isDailyOverview && colDateIdx !== -1) {
    const colVisitorsIdx = findColumnIndex(normHeaders, [
      'pengunjung produk kunjungan',
      'pengunjung produk',
      'total pengunjung',
      'pengunjung',
      'visitors',
    ]);
    const colPageViewsIdx = findColumnIndex(normHeaders, [
      'halaman produk dilihat',
      'jumlah produk dilihat',
      'halaman dilihat',
      'produk dilihat',
      'page views',
    ]);
    const colClicksIdx = findColumnIndex(normHeaders, ['produk diklik', 'klik pencarian', 'jumlah klik', 'clicks'], ['klik']);
    const colCartAddsIdx = findColumnIndex(normHeaders, [
      'dimasukkan ke keranjang produk',
      'dimasukkan ke keranjang',
      'produk ditambahkan ke keranjang',
      'cart adds',
    ]);
    const colOrdersIdx = findColumnIndex(
      normHeaders,
      ['total pesanan siap dikirim', 'total pesanan dibuat', 'total pesanan', 'total orders'],
      ['pesanan siap dikirim', 'pesanan dibuat']
    );
    const colBuyersIdx = findColumnIndex(normHeaders, [
      'total pembeli pesanan siap dikirim',
      'total pembeli pesanan dibuat',
      'total pembeli',
      'pembeli',
    ]);
    const colDailyUnitsIdx = findColumnIndex(normHeaders, [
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
    const colDailyGmvIdx = findColumnIndex(normHeaders, [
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
    const colDailyConvIdx = findColumnIndex(normHeaders, [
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

    for (let r = blockStartRowIdx + 1; r < matrix.length; r++) {
      const row = matrix[r] || [];
      if (isMetadataOrEmptyRow(row) || isSummaryTotalRow(row)) continue;
      const isoDate = parseShopeeDate(row[colDateIdx]);
      if (!isoDate) continue;

      const dayVisitors = colVisitorsIdx !== -1 ? Math.max(0, Math.round(parseIndoNumber(row[colVisitorsIdx]))) : 0;
      const dayViews = colPageViewsIdx !== -1 ? Math.max(0, Math.round(parseIndoNumber(row[colPageViewsIdx]))) : 0;
      const dayClicks = colClicksIdx !== -1 ? Math.max(0, Math.round(parseIndoNumber(row[colClicksIdx]))) : 0;
      const dayCartAdds = colCartAddsIdx !== -1 ? Math.max(0, Math.round(parseIndoNumber(row[colCartAddsIdx]))) : 0;
      const dayBuyers = colBuyersIdx !== -1 ? Math.max(0, Math.round(parseIndoNumber(row[colBuyersIdx]))) : 0;
      const dayOrders =
        colOrdersIdx !== -1 ? Math.max(0, Math.round(parseIndoNumber(row[colOrdersIdx]))) : dayBuyers;
      const dayUnits = colDailyUnitsIdx !== -1 ? Math.max(0, Math.round(parseIndoNumber(row[colDailyUnitsIdx]))) : 0;
      const daySales = colDailyGmvIdx !== -1 ? Math.max(0, Math.round(parseIndoNumber(row[colDailyGmvIdx]))) : 0;
      let dayConv = colDailyConvIdx !== -1 ? parseIndoPercent(row[colDailyConvIdx]) : 0;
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
      detectedSheet: selectedTable.sheetName,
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

  // Exact column index resolution for Performa Produk / parentskudetail
  const colCategoryIdx = findColumnIndex(normHeaders, ['kategori', 'category']);

  // GMV: default Pesanan Dibuat, plus Siap Dikirim
  const colGmvCreatedIdx = findColumnIndex(normHeaders, [
    'total penjualan pesanan dibuat idr',
    'penjualan pesanan dibuat idr',
    'total penjualan idr',
    'total penjualan',
    'omzet penjualan',
    'omzet',
    'gmv',
  ]);
  const colGmvReadyIdx = findColumnIndex(normHeaders, [
    'penjualan pesanan siap dikirim idr',
    'total penjualan pesanan siap dikirim idr',
    'penjualan siap dikirim idr',
  ]);
  const colGmvFallbackIdx = findColumnIndex(normHeaders, ['penjualan idr', 'penjualan']);

  // Units: default Produk (Pesanan Dibuat), plus Produk (Pesanan Siap Dikirim)
  const colUnitsCreatedIdx = findColumnIndex(
    normHeaders,
    [
      'produk pesanan dibuat',
      'produk terjual pesanan dibuat',
      'produk dipesan',
      'unit terjual',
      'produk terjual',
      'jumlah terjual',
      'units sold',
      'terjual',
      'qty',
    ]
  );
  const colUnitsReadyIdx = findColumnIndex(normHeaders, [
    'produk pesanan siap dikirim',
    'produk terjual pesanan siap dikirim',
    'produk siap dikirim',
  ]);

  // Orders & Buyers
  const colOrdersCreatedIdx = findColumnIndex(
    normHeaders,
    [],
    ['pesanan dibuat', 'total pesanan dibuat', 'total pesanan', 'total orders']
  );
  const colOrdersReadyIdx = findColumnIndex(
    normHeaders,
    [],
    ['pesanan siap dikirim', 'total pesanan siap dikirim']
  );
  const colBuyersCreatedIdx = findColumnIndex(normHeaders, [
    'total pembeli pesanan dibuat',
    'total pembeli',
    'pembeli',
  ]);

  // Traffic & Funnel
  const colViewsIdx = findColumnIndex(normHeaders, [
    'jumlah produk dilihat',
    'halaman produk dilihat',
    'pengunjung produk kunjungan',
    'pengunjung produk',
    'halaman dilihat',
    'produk dilihat',
  ]);
  const colUniqueViewsIdx = findColumnIndex(normHeaders, ['produk unik dilihat']);
  const colClicksIdx = findColumnIndex(
    normHeaders,
    ['produk diklik', 'jumlah klik', 'clicks'],
    ['klik']
  );
  const colClickRateIdx = findColumnIndex(normHeaders, ['persentase klik', 'ctr']);
  const colConvCreatedIdx = findColumnIndex(normHeaders, [
    'tingkat konversi pesanan pesanan dibuat',
    'tingkat konversi pesanan yang dibuat',
    'tingkat konversi pesanan dibuat',
    'tingkat konversi',
    'conversion rate',
  ]);
  const colConvReadyIdx = findColumnIndex(normHeaders, [
    'tingkat konversi pesanan pesanan siap dikirim',
    'tingkat konversi pesanan siap dikirim',
  ]);
  const colCartVisitorsIdx = findColumnIndex(normHeaders, [
    'pengunjung produk menambahkan produk ke keranjang',
  ]);
  const colCartAddsIdx = findColumnIndex(normHeaders, [
    'dimasukkan ke keranjang produk',
    'dimasukkan ke keranjang',
    'cart adds',
  ]);
  const colCartConvPctIdx = findColumnIndex(normHeaders, [
    'tingkat konversi produk dimasukkan ke keranjang',
  ]);
  const colRepeatRateIdx = findColumnIndex(normHeaders, [
    'tingkat pesanan berulang pesanan dibuat',
    'tingkat pembelian berulang',
    'pembelian ulang pesanan siap dikirim',
    'repeat purchase rate',
  ]);
  const colBounceVisitorsIdx = findColumnIndex(normHeaders, [
    'pengunjung melihat tanpa membeli',
  ]);
  const colBounceRateIdx = findColumnIndex(normHeaders, [
    'tingkat pengunjung melihat tanpa membeli',
  ]);
  const colSearchClicksIdx = findColumnIndex(normHeaders, ['klik pencarian']);
  const colLikesIdx = findColumnIndex(normHeaders, [], ['suka', 'likes']);

  const hasUnitsCol = colUnitsCreatedIdx !== -1 || colUnitsReadyIdx !== -1;
  const hasGmvCol = colGmvCreatedIdx !== -1 || colGmvReadyIdx !== -1 || colGmvFallbackIdx !== -1;
  const missingColumns: string[] = [];
  if (colNameIdx === -1 && colProductCodeIdx === -1 && colLegacySkuIdx === -1) {
    missingColumns.push('Nama Produk / SKU');
  }
  if (!hasUnitsCol) missingColumns.push('Unit Terjual');
  if (!hasGmvCol) missingColumns.push('Penjualan (GMV)');

  if (missingColumns.length > 0 && matrix.length <= blockStartRowIdx + 1) {
    return {
      data: null,
      warnings: [`Kolom wajib tidak ditemukan di "${file.name}": ${missingColumns.join(', ')}`],
      missingColumns,
      detectedSheet: selectedTable.sheetName,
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

  const shortTextHash = (text: string): string => {
    let h = 2166136261;
    const s = text.toLowerCase().trim();
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(36).toUpperCase().slice(0, 4).padStart(4, '0');
  };

  interface RawCandidateRow {
    rawName: string;
    rawProdStatus: string;
    rawVarId: string;
    rawVarName: string;
    rawVarStatus: string;
    rawVarSku: string;
    rawParentSku: string;
    rawProdCode: string;
    rawCategory: string;
    unitsCreated: number;
    unitsReady: number;
    gmvCreated: number;
    gmvReady: number;
    ordersCreated?: number;
    ordersReady?: number;
    buyers?: number;
    views?: number;
    uniqueViews?: number;
    clicks?: number;
    clickRate?: number;
    conversionRate?: number;
    cartAdds?: number;
    cartVisitors?: number;
    cartConversionPct?: number;
    repeatRate?: number;
    bounceVisitors?: number;
    bounceRate?: number;
    searchClicks?: number;
    likes?: number;
    isChildVariant: boolean;
  }

  interface ProductGroup {
    groupKey: string;
    parentRow: RawCandidateRow | null;
    childRows: RawCandidateRow[];
  }

  // Does this export follow Shopee's Performa Produk (Kode Produk + Kode Variasi / Nama Variasi) schema?
  const isVariationSchema =
    colProductCodeIdx !== -1 && (colVariationIdIdx !== -1 || colVariantNameIdx !== -1);
  const isFlatKodeProdukSchema = colProductCodeIdx !== -1 && !isVariationSchema;

  const groupMap = new Map<string, ProductGroup>();
  const useReady = Boolean(options?.useReadyToShip);

  const isSubsequentSectionHeader = (row: unknown[]): boolean => {
    const norm = row.map(normalizeHeaderText).filter(Boolean);
    if (norm.length < 2) return false;
    const hasKodeProduk = norm.includes('kode produk') || norm.includes('id produk');
    const hasProduk = norm.includes('produk') || norm.includes('nama produk') || norm.includes('product name');
    if (hasKodeProduk && hasProduk) return true;
    if (norm.includes('tanggal dibuat') && norm.includes('hari dibuat')) return true;
    return false;
  };

  for (let r = blockStartRowIdx + 1; r < matrix.length; r++) {
    const row = matrix[r] || [];
    if (isMetadataOrEmptyRow(row)) continue;

    // Rule 1: STOP cleanly when a subsequent header row appears (e.g. Tanggal Dibuat or duplicate summary blocks)
    if (isSubsequentSectionHeader(row)) {
      break;
    }

    if (isSummaryTotalRow(row)) continue;

    const rawProdCode = colProductCodeIdx !== -1 ? cleanPlaceholder(row[colProductCodeIdx]) : '';
    const rawName = colNameIdx !== -1 ? cleanPlaceholder(row[colNameIdx]) : '';
    const rawProdStatus = colProductStatusIdx !== -1 ? cleanPlaceholder(row[colProductStatusIdx]) : '';
    const rawVarId = colVariationIdIdx !== -1 ? cleanPlaceholder(row[colVariationIdIdx]) : '';
    const rawVarName = colVariantNameIdx !== -1 ? cleanPlaceholder(row[colVariantNameIdx]) : '';
    const rawVarStatus = colVariantStatusIdx !== -1 ? cleanPlaceholder(row[colVariantStatusIdx]) : '';
    const rawVarSku =
      colVariationSkuIdx !== -1
        ? cleanPlaceholder(row[colVariationSkuIdx])
        : colLegacySkuIdx !== -1
          ? cleanPlaceholder(row[colLegacySkuIdx])
          : '';
    const rawParentSku = colParentSkuIdx !== -1 ? cleanPlaceholder(row[colParentSkuIdx]) : '';
    const rawCategory = colCategoryIdx !== -1 ? cleanPlaceholder(row[colCategoryIdx]) : '';

    if (!rawProdCode && !rawName && !rawVarId && !rawVarName && !rawVarSku && !rawParentSku) {
      continue;
    }

    const unitsCreatedRaw = colUnitsCreatedIdx !== -1 ? parseIndoNumber(row[colUnitsCreatedIdx]) : undefined;
    const unitsReadyRaw = colUnitsReadyIdx !== -1 ? parseIndoNumber(row[colUnitsReadyIdx]) : undefined;
    const unitsCreated = Math.max(0, Math.round(unitsCreatedRaw ?? unitsReadyRaw ?? 0));
    const unitsReady = Math.max(0, Math.round(unitsReadyRaw ?? unitsCreated));

    const gmvCreatedRaw =
      colGmvCreatedIdx !== -1
        ? parseIndoNumber(row[colGmvCreatedIdx])
        : colGmvFallbackIdx !== -1
          ? parseIndoNumber(row[colGmvFallbackIdx])
          : undefined;
    const gmvReadyRaw = colGmvReadyIdx !== -1 ? parseIndoNumber(row[colGmvReadyIdx]) : undefined;
    const gmvCreated = Math.max(0, Math.round(gmvCreatedRaw ?? gmvReadyRaw ?? 0));
    const gmvReady = Math.max(0, Math.round(gmvReadyRaw ?? gmvCreated));

    const views = colViewsIdx !== -1 ? Math.max(0, Math.round(parseIndoNumber(row[colViewsIdx]))) : undefined;
    const uniqueViews = colUniqueViewsIdx !== -1 ? Math.max(0, Math.round(parseIndoNumber(row[colUniqueViewsIdx]))) : undefined;
    const clicks = colClicksIdx !== -1 ? Math.max(0, Math.round(parseIndoNumber(row[colClicksIdx]))) : undefined;
    const clickRate = colClickRateIdx !== -1 ? parseIndoPercent(row[colClickRateIdx]) : undefined;

    const convCreated = colConvCreatedIdx !== -1 ? parseIndoPercent(row[colConvCreatedIdx]) : undefined;
    const convReady = colConvReadyIdx !== -1 ? parseIndoPercent(row[colConvReadyIdx]) : undefined;
    const conversionRate = useReady ? (convReady ?? convCreated) : (convCreated ?? convReady);

    const ordersCreated = colOrdersCreatedIdx !== -1 ? Math.max(0, Math.round(parseIndoNumber(row[colOrdersCreatedIdx]))) : undefined;
    const ordersReady = colOrdersReadyIdx !== -1 ? Math.max(0, Math.round(parseIndoNumber(row[colOrdersReadyIdx]))) : undefined;
    const buyers = colBuyersCreatedIdx !== -1 ? Math.max(0, Math.round(parseIndoNumber(row[colBuyersCreatedIdx]))) : undefined;
    const cartVisitors = colCartVisitorsIdx !== -1 ? Math.max(0, Math.round(parseIndoNumber(row[colCartVisitorsIdx]))) : undefined;
    const cartAdds = colCartAddsIdx !== -1 ? Math.max(0, Math.round(parseIndoNumber(row[colCartAddsIdx]))) : undefined;
    const cartConversionPct = colCartConvPctIdx !== -1 ? parseIndoPercent(row[colCartConvPctIdx]) : undefined;
    const repeatRate = colRepeatRateIdx !== -1 ? parseIndoPercent(row[colRepeatRateIdx]) : undefined;
    const bounceVisitors = colBounceVisitorsIdx !== -1 ? Math.max(0, Math.round(parseIndoNumber(row[colBounceVisitorsIdx]))) : undefined;
    const bounceRate = colBounceRateIdx !== -1 ? parseIndoPercent(row[colBounceRateIdx]) : undefined;
    const searchClicks = colSearchClicksIdx !== -1 ? Math.max(0, Math.round(parseIndoNumber(row[colSearchClicksIdx]))) : undefined;
    const likes = colLikesIdx !== -1 ? Math.max(0, Math.round(parseIndoNumber(row[colLikesIdx]))) : undefined;

    let groupKey = '';
    let isChildVariant = false;

    if (isVariationSchema) {
      // Shopee Performa Produk: Parent when both Kode Variasi (col 1) & Nama Variasi are '-' / empty
      groupKey = (rawProdCode || rawName).toLowerCase();
      isChildVariant = Boolean(rawVarId) || Boolean(rawVarName);
    } else if (isFlatKodeProdukSchema) {
      groupKey = (rawProdCode || rawName || rawParentSku || rawVarSku).toLowerCase();
      isChildVariant = false;
    } else {
      // Legacy parentskudetail without Kode Produk / Nama Variasi
      groupKey = (rawVarSku || rawName || rawParentSku).toLowerCase();
      isChildVariant = false;
    }

    if (!groupKey) continue;

    const candidate: RawCandidateRow = {
      rawName,
      rawProdStatus,
      rawVarId,
      rawVarName,
      rawVarStatus,
      rawVarSku,
      rawParentSku,
      rawProdCode,
      rawCategory,
      unitsCreated,
      unitsReady,
      gmvCreated,
      gmvReady,
      ordersCreated,
      ordersReady,
      buyers,
      views,
      uniqueViews,
      clicks,
      clickRate,
      conversionRate,
      cartAdds,
      cartVisitors,
      cartConversionPct,
      repeatRate,
      bounceVisitors,
      bounceRate,
      searchClicks,
      likes,
      isChildVariant,
    };

    let group = groupMap.get(groupKey);
    if (!group) {
      group = { groupKey, parentRow: null, childRows: [] };
      groupMap.set(groupKey, group);
    }

    if (!isChildVariant) {
      // Deduplicate: only keep first Parent row per Kode Produk
      if (!group.parentRow) {
        group.parentRow = candidate;
      }
    } else {
      group.childRows.push(candidate);
    }
  }

  // Build lookup map from Master HPP for deleted product name recovery
  const masterByCode = new Map<string, MasterCogsItem>();
  if (options?.masterCogs && options.masterCogs.length > 0) {
    for (const m of options.masterCogs) {
      const mSku = (m.sku || '').trim();
      const mParent = (m.parentSku || '').trim();
      if (mSku && !isDeletedPlaceholderProductName(m.productName)) {
        masterByCode.set(mSku.toUpperCase(), m);
      }
      if (mParent && !isDeletedPlaceholderProductName(m.productName) && !masterByCode.has(mParent.toUpperCase())) {
        masterByCode.set(mParent.toUpperCase(), m);
      }
    }
  }

  const parsed: Omit<ProductMonthlySale, 'hppUnit' | 'totalHpp' | 'netMarginEstimate' | 'marginPercent' | 'matchedStatus'>[] = [];
  const seenSkus = new Set<string>();
  let rowIndex = 0;

  for (const group of groupMap.values()) {
    const parent = group.parentRow;
    const refRow = parent || group.childRows[0];
    if (!refRow) continue;

    // Rule 1: Use ONLY Parent row for totals (never sum Parent + Variation rows).
    // Fallback to child aggregation only if a product appeared without a Parent row.
    const unitsSold = parent
      ? useReady
        ? parent.unitsReady
        : parent.unitsCreated
      : group.childRows.reduce((s, c) => s + (useReady ? c.unitsReady : c.unitsCreated), 0);
    const readyToShipUnits = parent
      ? parent.unitsReady
      : group.childRows.reduce((s, c) => s + c.unitsReady, 0);

    const gmv = parent
      ? useReady
        ? parent.gmvReady
        : parent.gmvCreated
      : group.childRows.reduce((s, c) => s + (useReady ? c.gmvReady : c.gmvCreated), 0);
    const readyToShipGmv = parent
      ? parent.gmvReady
      : group.childRows.reduce((s, c) => s + c.gmvReady, 0);

    const views = parent
      ? parent.views
      : group.childRows.some((c) => c.views !== undefined)
        ? group.childRows.reduce((s, c) => s + (c.views || 0), 0)
        : undefined;
    const uniqueViews = parent ? parent.uniqueViews : undefined;
    const clicks = parent
      ? parent.clicks
      : group.childRows.some((c) => c.clicks !== undefined)
        ? group.childRows.reduce((s, c) => s + (c.clicks || 0), 0)
        : undefined;
    const cartAdds = parent
      ? parent.cartAdds
      : group.childRows.some((c) => c.cartAdds !== undefined)
        ? group.childRows.reduce((s, c) => s + (c.cartAdds || 0), 0)
        : undefined;
    const cartVisitors = parent
      ? parent.cartVisitors
      : group.childRows.some((c) => c.cartVisitors !== undefined)
        ? group.childRows.reduce((s, c) => s + (c.cartVisitors || 0), 0)
        : undefined;

    const orders = parent
      ? useReady
        ? parent.ordersReady ?? parent.ordersCreated
        : parent.ordersCreated
      : undefined;
    const readyToShipOrders = parent ? parent.ordersReady : undefined;
    const buyers = parent
      ? parent.buyers
      : group.childRows.some((c) => c.buyers !== undefined)
        ? group.childRows.reduce((s, c) => s + (c.buyers || 0), 0)
        : undefined;

    const clickRate =
      parent?.clickRate !== undefined && parent.clickRate > 0
        ? parent.clickRate
        : views && views > 0 && clicks !== undefined
          ? Number(((clicks / views) * 100).toFixed(2))
          : parent?.clickRate;

    const cartRate =
      views && views > 0 && cartAdds !== undefined
        ? Number(((cartAdds / views) * 100).toFixed(2))
        : undefined;

    const conversionRate =
      parent?.conversionRate !== undefined && parent.conversionRate > 0
        ? parent.conversionRate
        : views && views > 0 && unitsSold > 0
          ? Number(((unitsSold / views) * 100).toFixed(2))
          : parent?.conversionRate;

    const resolvedProdCode =
      refRow.rawProdCode ||
      group.childRows.find((r) => r.rawProdCode)?.rawProdCode ||
      '';
    const resolvedParentSku =
      refRow.rawParentSku ||
      group.childRows.find((r) => r.rawParentSku)?.rawParentSku ||
      '';

    // Rule 2: Deleted Product Name Recovery
    let productName = refRow.rawName;
    if (isDeletedPlaceholderProductName(productName)) {
      const childWithRealName = group.childRows.find(
        (c) => !isDeletedPlaceholderProductName(c.rawName)
      );
      if (childWithRealName) {
        productName = childWithRealName.rawName;
      } else {
        const masterHit =
          (resolvedProdCode && masterByCode.get(resolvedProdCode.toUpperCase())) ||
          (resolvedParentSku && masterByCode.get(resolvedParentSku.toUpperCase()));
        if (masterHit) {
          productName = masterHit.productName;
        }
      }
    }
    if (!productName) {
      productName =
        resolvedParentSku ||
        resolvedProdCode ||
        refRow.rawVarSku ||
        refRow.rawVarName;
    }

    // Rule 4: Include ALL products (including 0-sales products with views > 0 for Zombie SKU detection)
    if (
      unitsSold === 0 &&
      gmv === 0 &&
      (views || 0) === 0 &&
      (clicks || 0) === 0 &&
      (cartAdds || 0) === 0 &&
      !resolvedProdCode &&
      !productName
    ) {
      continue;
    }

    rowIndex += 1;

    const resolvedStatus =
      refRow.rawProdStatus ||
      group.childRows.find((r) => r.rawProdStatus)?.rawProdStatus ||
      undefined;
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

    // Rule 4: `sku` prefers Kode Produk when present so it matches ID Produk in Income & Master HPP
    const baseSku =
      resolvedProdCode ||
      resolvedParentSku ||
      refRow.rawVarSku ||
      productSlug ||
      `PROD-${rowIndex}`;

    let sku = baseSku;
    let suffix = 2;
    while (seenSkus.has(sku.toUpperCase())) {
      sku = `${baseSku}-${suffix}`;
      suffix += 1;
    }
    seenSkus.add(sku.toUpperCase());

    const parentSku = resolvedParentSku || resolvedProdCode || sku;
    const avgSellingPrice = unitsSold > 0 ? Math.round(gmv / unitsSold) : undefined;

    const variations: ProductVariationItem[] | undefined =
      group.childRows.length > 0
        ? group.childRows.map((c, cIdx) => ({
            variationId: c.rawVarId || `VAR-${cIdx + 1}`,
            variationName: c.rawVarName || c.rawVarSku || `Variasi ${cIdx + 1}`,
            variationSku: c.rawVarSku || undefined,
            status: c.rawVarStatus || undefined,
            unitsSold: useReady ? c.unitsReady : c.unitsCreated,
            readyToShipUnits: c.unitsReady,
            gmv: useReady ? c.gmvReady : c.gmvCreated,
            readyToShipGmv: c.gmvReady,
            buyers: c.buyers,
            cartVisitors: c.cartVisitors,
            cartAdds: c.cartAdds,
            repeatRate: c.repeatRate,
          }))
        : undefined;

    parsed.push({
      id: `${sku}__${rowIndex}`,
      sku,
      parentSku,
      productCode: resolvedProdCode || undefined,
      productName,
      status: resolvedStatus,
      category: resolvedCategory,
      unitsSold,
      readyToShipUnits: colUnitsReadyIdx !== -1 ? readyToShipUnits : undefined,
      gmv,
      readyToShipGmv: colGmvReadyIdx !== -1 ? readyToShipGmv : undefined,
      orders,
      readyToShipOrders,
      buyers,
      sellingPrice: avgSellingPrice,
      views,
      uniqueViews,
      clicks,
      cartAdds,
      cartVisitors,
      cartConversionPct: parent?.cartConversionPct,
      clickRate,
      cartRate,
      conversionRate,
      repeatRate: parent?.repeatRate,
      bounceVisitors: parent?.bounceVisitors,
      bounceRate: parent?.bounceRate,
      searchClicks: parent?.searchClicks,
      likes: parent?.likes,
      variations,
    });
  }

  const warnings: string[] = [];
  if (missingColumns.length > 0) {
    warnings.push(`Laporan Produk (${file.name}): kolom berikut tidak ditemukan -> ${missingColumns.join(', ')}.`);
  }
  if (parsed.length === 0) {
    warnings.push(`Laporan Produk (${file.name}): tidak ada baris produk yang valid pada sheet "${selectedTable.sheetName}".`);
  }

  return {
    data: parsed,
    warnings,
    missingColumns,
    detectedSheet: selectedTable.sheetName,
    rowCount: parsed.length,
    reportKind: 'sku',
  };
}

export const parseProductOverview = parseProductOverviewFile;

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

function cleanAdCellText(val: unknown): string {
  const s = String(val ?? '').replace(/\s+/g, ' ').trim();
  if (!s) return '';
  const lower = s.toLowerCase();
  if (lower === '-' || lower === '--' || lower === '---' || lower === 'n/a' || lower === 'null') {
    return '';
  }
  return s;
}

export function stripAdTitleSuffix(name: string): string {
  return String(name || '')
    .replace(/\s*\[\d+\]\s*$/g, '')
    .replace(/\s*\(\d+\)\s*$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * 3. Parser for Data Keseluruhan Iklan Shopee.csv / .xlsx
 */
export async function parseAdsFile(file: File): Promise<ParsedFileResult<AdCampaignStats>> {
  const keywords = [
    'nama iklan',
    'kode produk',
    'dilihat',
    'impresi',
    'jumlah klik',
    'klik',
    'ctr',
    'persentase klik',
    'biaya',
    'omzet penjualan',
    'penjualan langsung',
    'roas',
    'efektivitas iklan',
    'efektifitas iklan',
    'cir',
    'acos',
  ];
  const { bestTable, error } = await readWorkbookTables(file, keywords);
  if (!bestTable || error) {
    return {
      data: null,
      campaigns: [],
      warnings: [error || `File Iklan Shopee (${file.name}) tidak terbaca.`],
      missingColumns: ['Biaya Iklan', 'Omzet Penjualan Iklan', 'Jumlah Klik', 'Dilihat'],
    };
  }

  const headers = bestTable.headers;
  const colOrder = findColumnKey(headers, ['urutan', 'no'], ['no']);
  const colAdName = findColumnKey(headers, ['nama iklan', 'campaign name', 'nama kampanye', 'iklan']);
  const colStatus = findColumnKey(headers, ['status iklan', 'status'], ['status']);
  const colAdType = findColumnKey(headers, ['jenis iklan', 'tipe iklan', 'ad type']);
  const colProdCode = findColumnKey(headers, ['kode produk', 'id produk', 'product id']);
  const colBidding = findColumnKey(headers, ['mode bidding', 'bidding mode', 'strategi bidding']);
  const colPlacement = findColumnKey(headers, ['penempatan iklan', 'penempatan', 'placement']);
  const colStart = findColumnKey(headers, ['tanggal mulai', 'start date']);
  const colEnd = findColumnKey(headers, ['tanggal selesai', 'end date']);

  const colImpr = findColumnKey(headers, ['dilihat', 'impresi', 'impressions'], ['tampilan']);
  const colClicks = findColumnKey(headers, ['jumlah klik', 'clicks'], ['klik']);
  const colCtr = findColumnKey(headers, ['persentase klik', 'ctr']);
  const colCartAdds = findColumnKey(headers, ['tambah ke keranjang', 'dimasukkan ke keranjang', 'cart adds']);
  const colCartRate = findColumnKey(headers, ['persentase tambah ke keranjang', 'cart rate']);
  const colConv = findColumnKey(headers, ['konversi', 'conversions'], ['konversi']);
  const colDirectConv = findColumnKey(headers, ['konversi langsung', 'direct conversions']);
  const colConvRate = findColumnKey(headers, ['tingkat konversi', 'conversion rate']);
  const colDirectConvRate = findColumnKey(headers, ['tingkat konversi langsung', 'direct conversion rate']);
  const colCostPerConv = findColumnKey(headers, ['biaya per konversi', 'cost per conversion']);
  const colDirectCostPerConv = findColumnKey(headers, ['biaya per konversi langsung']);
  const colUnitsSold = findColumnKey(headers, ['produk terjual', 'units sold', 'jumlah terjual']);
  const colDirectUnitsSold = findColumnKey(headers, ['terjual langsung', 'direct units sold']);
  const colAdGmv = findColumnKey(
    headers,
    ['omzet penjualan', 'penjualan dari iklan', 'omzet iklan', 'gmv iklan'],
    ['gmv']
  );
  const colDirectGmv = findColumnKey(headers, ['penjualan langsung gmv langsung', 'penjualan langsung', 'gmv langsung']);
  const colSpend = findColumnKey(
    headers,
    ['biaya iklan', 'total biaya', 'pengeluaran', 'ad spend', 'expense'],
    ['biaya']
  );
  const colRoas = findColumnKey(headers, ['efektifitas iklan', 'efektivitas iklan', 'roas']);
  const colDirectRoas = findColumnKey(headers, ['efektifitas langsung', 'efektivitas langsung', 'direct roas']);
  const colCir = findColumnKey(
    headers,
    [
      'persentase biaya iklan terhadap penjualan dari iklan acos',
      'acos',
      'cir',
    ]
  );
  const colDirectCir = findColumnKey(
    headers,
    [
      'persentase biaya iklan terhadap penjualan dari iklan langsung acos langsung',
      'acos langsung',
      'cir langsung',
    ]
  );
  const colVoucherAmount = findColumnKey(headers, ['voucher amount', 'nilai voucher', 'jumlah voucher']);
  const colVoucheredSales = findColumnKey(headers, ['vouchered sales', 'penjualan dengan voucher']);

  const missingColumns: string[] = [];
  if (!colSpend) missingColumns.push('Biaya Iklan');
  if (!colAdGmv) missingColumns.push('Omzet Penjualan Iklan');

  const summaryRow = bestTable.rawRows.find((r) => isSummaryTotalRow(Object.values(r)));
  const detailRows = bestTable.rawRows.filter((r) => !isSummaryTotalRow(Object.values(r)));

  const campaigns: AdCampaignItem[] = [];
  let idx = 0;

  for (const r of detailRows) {
    idx += 1;
    const name = cleanAdCellText(colAdName ? r[colAdName] : '');
    const productCode = cleanAdCellText(colProdCode ? r[colProdCode] : '');
    const status = cleanAdCellText(colStatus ? r[colStatus] : '') || 'Berjalan';
    const adType = cleanAdCellText(colAdType ? r[colAdType] : '') || 'Iklan Produk';
    const biddingMode = cleanAdCellText(colBidding ? r[colBidding] : '');
    const placement = cleanAdCellText(colPlacement ? r[colPlacement] : '') || 'Semua Penempatan';

    const impressions = colImpr ? Math.max(0, Math.round(parseIndoNumber(r[colImpr]))) : 0;
    const clicks = colClicks ? Math.max(0, Math.round(parseIndoNumber(r[colClicks]))) : 0;
    const adSpend = colSpend ? Math.max(0, Math.round(parseIndoNumber(r[colSpend]))) : 0;
    const adGmv = colAdGmv ? Math.max(0, Math.round(parseIndoNumber(r[colAdGmv]))) : 0;
    const directGmv = colDirectGmv ? Math.max(0, Math.round(parseIndoNumber(r[colDirectGmv]))) : 0;
    const cartAdds = colCartAdds ? Math.max(0, Math.round(parseIndoNumber(r[colCartAdds]))) : 0;
    const conversions = colConv ? Math.max(0, Math.round(parseIndoNumber(r[colConv]))) : 0;
    const directConversions = colDirectConv ? Math.max(0, Math.round(parseIndoNumber(r[colDirectConv]))) : 0;
    const unitsSold = colUnitsSold ? Math.max(0, Math.round(parseIndoNumber(r[colUnitsSold]))) : 0;
    const directUnitsSold = colDirectUnitsSold ? Math.max(0, Math.round(parseIndoNumber(r[colDirectUnitsSold]))) : 0;
    const voucherAmount = colVoucherAmount ? Math.max(0, Math.round(parseIndoNumber(r[colVoucherAmount]))) : 0;
    const voucheredSales = colVoucheredSales ? Math.max(0, Math.round(parseIndoNumber(r[colVoucheredSales]))) : 0;

    if (!name && impressions === 0 && clicks === 0 && adSpend === 0 && adGmv === 0) continue;

    const ctr =
      impressions > 0
        ? Number(((clicks / impressions) * 100).toFixed(2))
        : colCtr
          ? parseIndoPercent(r[colCtr])
          : 0;
    const cartRate =
      clicks > 0 && cartAdds > 0
        ? Number(((cartAdds / clicks) * 100).toFixed(2))
        : colCartRate
          ? parseIndoPercent(r[colCartRate])
          : 0;
    const conversionRate =
      clicks > 0 && conversions > 0
        ? Number(((conversions / clicks) * 100).toFixed(2))
        : colConvRate
          ? parseIndoPercent(r[colConvRate])
          : 0;
    const directConversionRate =
      clicks > 0 && directConversions > 0
        ? Number(((directConversions / clicks) * 100).toFixed(2))
        : colDirectConvRate
          ? parseIndoPercent(r[colDirectConvRate])
          : 0;
    const costPerConversion =
      conversions > 0
        ? Number((adSpend / conversions).toFixed(2))
        : colCostPerConv
          ? Number(parseIndoNumber(r[colCostPerConv]).toFixed(2))
          : 0;
    const directCostPerConversion =
      directConversions > 0
        ? Number((adSpend / directConversions).toFixed(2))
        : colDirectCostPerConv
          ? Number(parseIndoNumber(r[colDirectCostPerConv]).toFixed(2))
          : 0;
    const roas =
      adSpend > 0
        ? Number((adGmv / adSpend).toFixed(2))
        : colRoas
          ? Number(parseIndoNumber(r[colRoas]).toFixed(2))
          : 0;
    const directRoas =
      adSpend > 0
        ? Number((directGmv / adSpend).toFixed(2))
        : colDirectRoas
          ? Number(parseIndoNumber(r[colDirectRoas]).toFixed(2))
          : 0;
    const acos =
      adGmv > 0
        ? Number(((adSpend / adGmv) * 100).toFixed(2))
        : colCir
          ? parseIndoPercent(r[colCir])
          : 0;
    const directAcos =
      directGmv > 0
        ? Number(((adSpend / directGmv) * 100).toFixed(2))
        : colDirectCir
          ? parseIndoPercent(r[colDirectCir])
          : 0;

    const lowerName = name.toLowerCase();
    const lowerBidding = biddingMode.toLowerCase();
    const isAutoStoreCampaign =
      !productCode &&
      (lowerName.includes('otomatis') ||
        lowerBidding.includes('otomatis') ||
        lowerName.includes('iklan toko'));

    campaigns.push({
      id: `${productCode || 'AUTO'}_${idx}`,
      order: colOrder ? Math.round(parseIndoNumber(r[colOrder])) || idx : idx,
      name: name || `Kampanye ${idx}`,
      status,
      adType: isAutoStoreCampaign && !cleanAdCellText(colAdType ? r[colAdType] : '') ? 'Iklan Produk Otomatis' : adType,
      productCode,
      biddingMode: biddingMode || adType,
      placement,
      startDate: cleanAdCellText(colStart ? r[colStart] : '') || undefined,
      endDate: cleanAdCellText(colEnd ? r[colEnd] : '') || undefined,
      impressions,
      clicks,
      ctr,
      cartAdds,
      cartRate,
      conversions,
      directConversions,
      conversionRate,
      directConversionRate,
      costPerConversion,
      directCostPerConversion,
      unitsSold,
      directUnitsSold,
      adGmv,
      directGmv,
      adSpend,
      roas,
      directRoas,
      acos,
      directAcos,
      voucherAmount,
      voucheredSales,
      isAutoStoreCampaign,
    });
  }

  let impressions = 0;
  let clicks = 0;
  let adSpend = 0;
  let adGmv = 0;
  let directGmv = 0;
  let cartAdds = 0;
  let conversions = 0;
  let directConversions = 0;
  let unitsSold = 0;
  let directUnitsSold = 0;
  let voucherAmount = 0;
  let voucheredSales = 0;

  if (summaryRow) {
    if (colImpr) impressions = Math.max(0, Math.round(parseIndoNumber(summaryRow[colImpr])));
    if (colClicks) clicks = Math.max(0, Math.round(parseIndoNumber(summaryRow[colClicks])));
    if (colSpend) adSpend = Math.max(0, Math.round(parseIndoNumber(summaryRow[colSpend])));
    if (colAdGmv) adGmv = Math.max(0, Math.round(parseIndoNumber(summaryRow[colAdGmv])));
    if (colDirectGmv) directGmv = Math.max(0, Math.round(parseIndoNumber(summaryRow[colDirectGmv])));
    if (colCartAdds) cartAdds = Math.max(0, Math.round(parseIndoNumber(summaryRow[colCartAdds])));
    if (colConv) conversions = Math.max(0, Math.round(parseIndoNumber(summaryRow[colConv])));
    if (colDirectConv) directConversions = Math.max(0, Math.round(parseIndoNumber(summaryRow[colDirectConv])));
    if (colUnitsSold) unitsSold = Math.max(0, Math.round(parseIndoNumber(summaryRow[colUnitsSold])));
    if (colDirectUnitsSold) directUnitsSold = Math.max(0, Math.round(parseIndoNumber(summaryRow[colDirectUnitsSold])));
    if (colVoucherAmount) voucherAmount = Math.max(0, Math.round(parseIndoNumber(summaryRow[colVoucherAmount])));
    if (colVoucheredSales) voucheredSales = Math.max(0, Math.round(parseIndoNumber(summaryRow[colVoucheredSales])));
  } else {
    for (const c of campaigns) {
      impressions += c.impressions;
      clicks += c.clicks;
      adSpend += c.adSpend;
      adGmv += c.adGmv;
      directGmv += c.directGmv;
      cartAdds += c.cartAdds;
      conversions += c.conversions;
      directConversions += c.directConversions;
      unitsSold += c.unitsSold;
      directUnitsSold += c.directUnitsSold;
      voucherAmount += c.voucherAmount;
      voucheredSales += c.voucheredSales;
    }
  }

  let autoAdSpend = 0;
  let autoAdGmv = 0;
  let manualAdSpend = 0;
  let manualAdGmv = 0;
  let activeCampaignCount = 0;
  for (const c of campaigns) {
    if (c.status.toLowerCase().includes('berjalan')) activeCampaignCount += 1;
    if (c.isAutoStoreCampaign) {
      autoAdSpend += c.adSpend;
      autoAdGmv += c.adGmv;
    } else {
      manualAdSpend += c.adSpend;
      manualAdGmv += c.adGmv;
    }
  }

  const summaryCtr = summaryRow && colCtr ? parseIndoPercent(summaryRow[colCtr]) : 0;
  const summaryRoas = summaryRow && colRoas ? parseIndoNumber(summaryRow[colRoas]) : 0;
  const summaryCir = summaryRow && colCir ? parseIndoPercent(summaryRow[colCir]) : 0;

  const ctr = impressions > 0 ? Number(((clicks / impressions) * 100).toFixed(2)) : summaryCtr;
  const roas = adSpend > 0 ? Number((adGmv / adSpend).toFixed(2)) : summaryRoas;
  const cir = adGmv > 0 ? Number(((adSpend / adGmv) * 100).toFixed(2)) : summaryCir;
  const cpc = clicks > 0 ? Math.round(adSpend / clicks) : 0;
  const directRoas = adSpend > 0 ? Number((directGmv / adSpend).toFixed(2)) : 0;
  const directCir = directGmv > 0 ? Number(((adSpend / directGmv) * 100).toFixed(2)) : 0;
  const cartRate = clicks > 0 ? Number(((cartAdds / clicks) * 100).toFixed(2)) : 0;
  const conversionRate = clicks > 0 ? Number(((conversions / clicks) * 100).toFixed(2)) : 0;
  const costPerConversion = conversions > 0 ? Math.round(adSpend / conversions) : 0;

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
      directGmv,
      directRoas,
      directCir,
      cartAdds,
      cartRate,
      conversions,
      directConversions,
      conversionRate,
      costPerConversion,
      unitsSold,
      directUnitsSold,
      voucherAmount,
      voucheredSales,
      autoAdSpend,
      autoAdGmv,
      manualAdSpend,
      manualAdGmv,
      campaignCount: campaigns.length,
      activeCampaignCount,
    },
    campaigns,
    warnings,
    missingColumns,
    detectedSheet: bestTable.sheetName,
    rowCount: campaigns.length || detailRows.length,
  };
}

/**
 * Match Shopee Ads campaigns (by Kode Produk first, then cleaned product title) onto ProductMonthlySale rows
 */
export function mergeAdsIntoProducts(
  products: ProductMonthlySale[],
  campaigns: AdCampaignItem[]
): {
  products: ProductMonthlySale[];
  campaigns: AdCampaignItem[];
  matchedCampaignCount: number;
  matchedProductCount: number;
} {
  if (!campaigns || campaigns.length === 0) {
    return {
      products,
      campaigns: campaigns || [],
      matchedCampaignCount: 0,
      matchedProductCount: 0,
    };
  }

  // Clear previous ad fields before re-applying cleanly
  const cleanProducts: ProductMonthlySale[] = products.map((p) => ({
    ...p,
    adSpendShare: 0,
    adRevenue: 0,
    roas: 0,
    adImpressions: 0,
    adClicks: 0,
    adCtr: 0,
    adCartAdds: 0,
    adConversions: 0,
    adConversionRate: 0,
    adUnitsSold: 0,
    adDirectGmv: 0,
    adDirectRoas: 0,
    adAcos: 0,
    adCostPerConversion: 0,
    adVoucherAmount: 0,
    adVoucheredSales: 0,
    adCampaignStatus: undefined,
    adBiddingMode: undefined,
  }));

  // Index products by Kode Produk and normalized name
  const codeToProdIdx = new Map<string, number>();
  const nameToProdIdx = new Map<string, number>();
  const productTokens = cleanProducts.map((p) => {
    const code = (p.productCode || p.parentSku || '').trim();
    if (code && /^\d{5,}$/.test(code)) {
      codeToProdIdx.set(code, cleanProducts.indexOf(p));
    }
    const cleanPName = normalizeKeyToken(stripAdTitleSuffix(p.productName));
    if (cleanPName) {
      nameToProdIdx.set(cleanPName, cleanProducts.indexOf(p));
    }
    return new Set(
      cleanPName.split(' ').filter((t) => t.length >= 2 && !SHOPEE_TITLE_STOPWORDS.has(t))
    );
  });

  const prodAgg = new Map<number, AdCampaignItem[]>();
  let matchedCampaignCount = 0;

  const updatedCampaigns: AdCampaignItem[] = campaigns.map((c) => {
    if (c.isAutoStoreCampaign) {
      return {
        ...c,
        matchedProductSku: undefined,
        matchedProductName: 'Semua Produk (Otomatis Toko)',
      };
    }

    let matchedIdx: number | undefined;
    const cCode = (c.productCode || '').trim();
    if (cCode && codeToProdIdx.has(cCode)) {
      matchedIdx = codeToProdIdx.get(cCode);
    }

    if (matchedIdx === undefined) {
      const cleanAdName = normalizeKeyToken(stripAdTitleSuffix(c.name));
      if (cleanAdName && nameToProdIdx.has(cleanAdName)) {
        matchedIdx = nameToProdIdx.get(cleanAdName);
      } else if (cleanAdName) {
        const adTokens = new Set(
          cleanAdName.split(' ').filter((t) => t.length >= 2 && !SHOPEE_TITLE_STOPWORDS.has(t))
        );
        if (adTokens.size > 0) {
          let bestIdx = -1;
          let bestScore = 0;
          for (let i = 0; i < productTokens.length; i++) {
            const pt = productTokens[i];
            if (pt.size === 0) continue;
            let hits = 0;
            for (const t of adTokens) {
              if (pt.has(t)) hits += 1;
            }
            const union = new Set([...adTokens, ...pt]).size;
            const jaccard = union > 0 ? hits / union : 0;
            const minSize = Math.min(adTokens.size, pt.size);
            const containment = minSize > 0 ? hits / minSize : 0;
            const score = Math.max(jaccard, hits >= 2 ? containment * 0.92 : 0);
            if (score > bestScore && (jaccard >= 0.65 || (hits >= 2 && containment >= 0.85))) {
              bestScore = score;
              bestIdx = i;
            }
          }
          if (bestIdx >= 0) matchedIdx = bestIdx;
        }
      }
    }

    if (matchedIdx !== undefined && cleanProducts[matchedIdx]) {
      matchedCampaignCount += 1;
      const arr = prodAgg.get(matchedIdx) || [];
      arr.push(c);
      prodAgg.set(matchedIdx, arr);
      const p = cleanProducts[matchedIdx];
      return {
        ...c,
        matchedProductSku: p.sku,
        matchedProductName: p.productName,
      };
    }

    return {
      ...c,
      matchedProductSku: undefined,
      matchedProductName: undefined,
    };
  });

  for (const [pIdx, list] of prodAgg.entries()) {
    const p = cleanProducts[pIdx];
    const adSpend = list.reduce((s, x) => s + x.adSpend, 0);
    const adGmv = list.reduce((s, x) => s + x.adGmv, 0);
    const directGmv = list.reduce((s, x) => s + x.directGmv, 0);
    const impressions = list.reduce((s, x) => s + x.impressions, 0);
    const clicks = list.reduce((s, x) => s + x.clicks, 0);
    const cartAdds = list.reduce((s, x) => s + x.cartAdds, 0);
    const conversions = list.reduce((s, x) => s + x.conversions, 0);
    const unitsSold = list.reduce((s, x) => s + x.unitsSold, 0);
    const voucherAmount = list.reduce((s, x) => s + x.voucherAmount, 0);
    const voucheredSales = list.reduce((s, x) => s + x.voucheredSales, 0);

    const activeCamp =
      list.find((x) => x.status.toLowerCase().includes('berjalan')) || list[0];
    const firstCode = list.find((x) => x.productCode)?.productCode;

    p.productCode = p.productCode || firstCode;
    p.adSpendShare = adSpend;
    p.adRevenue = adGmv;
    p.roas = adSpend > 0 ? Number((adGmv / adSpend).toFixed(2)) : 0;
    p.adImpressions = impressions;
    p.adClicks = clicks;
    p.adCtr = impressions > 0 ? Number(((clicks / impressions) * 100).toFixed(2)) : 0;
    p.adCartAdds = cartAdds;
    p.adConversions = conversions;
    p.adConversionRate = clicks > 0 ? Number(((conversions / clicks) * 100).toFixed(2)) : 0;
    p.adUnitsSold = unitsSold;
    p.adDirectGmv = directGmv;
    p.adDirectRoas = adSpend > 0 ? Number((directGmv / adSpend).toFixed(2)) : 0;
    p.adAcos = adGmv > 0 ? Number(((adSpend / adGmv) * 100).toFixed(2)) : 0;
    p.adCostPerConversion = conversions > 0 ? Math.round(adSpend / conversions) : 0;
    p.adVoucherAmount = voucherAmount;
    p.adVoucheredSales = voucheredSales;
    p.adCampaignStatus = activeCamp?.status;
    p.adBiddingMode = activeCamp?.biddingMode;
  }

  return {
    products: cleanProducts,
    campaigns: updatedCampaigns,
    matchedCampaignCount,
    matchedProductCount: prodAgg.size,
  };
}

export function attachAdsReportToPeriod(
  period: MonthlyFinancialKPIs,
  adsStats: AdCampaignStats,
  campaigns: AdCampaignItem[]
): MonthlyFinancialKPIs {
  const merged = mergeAdsIntoProducts(period.products, campaigns);
  const feeRate =
    period.totalGmv > 0 && period.totalDeductions > 0
      ? period.totalDeductions / period.totalGmv
      : 0.165;

  const updatedProducts: ProductMonthlySale[] = merged.products.map((prod) => {
    const estFee =
      prod.actualFeeTotal !== undefined && prod.actualFeeTotal > 0
        ? prod.actualFeeTotal
        : prod.estimatedShopeeFee !== undefined && prod.estimatedShopeeFee > 0
          ? prod.estimatedShopeeFee
          : Math.round(prod.gmv * feeRate);
    const adSpendShare = prod.adSpendShare || 0;
    const netMarginEstimate = Math.round(prod.gmv - estFee - prod.totalHpp - adSpendShare);
    const marginPercent = prod.gmv > 0 ? (netMarginEstimate / prod.gmv) * 100 : 0;
    return {
      ...prod,
      netMarginEstimate,
      marginPercent,
    };
  });

  const netIncome = period.incomeBreakdown.netDisbursedIncome || period.netIncome;
  const totalGmv = period.incomeBreakdown.totalGrossGmv || period.totalGmv;
  const adSpend = adsStats.adSpend;
  const netProfit = netIncome - period.totalCogs - adSpend;
  const profitMargin = totalGmv > 0 ? (netProfit / totalGmv) * 100 : 0;
  const roas = adSpend > 0 ? adsStats.adGmv / adSpend : adsStats.roas;

  return {
    ...period,
    adSpend,
    netProfit,
    roas: Number(roas.toFixed(2)),
    profitMargin: Number(profitMargin.toFixed(2)),
    ads: adsStats,
    adCampaigns: merged.campaigns,
    products: updatedProducts,
    updatedAt: new Date().toISOString(),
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

export interface ParseIncomeOptions {
  includeAutoAdTopupInDeductions?: boolean;
}

export interface ParsedIncomeSheetResult {
  sheetName: string;
  sellerUsername?: string;
  periodStart?: string;
  periodEnd?: string;
  detectedPeriodId?: string;
  hasBlock1Summary: boolean;
  hasBlock2Adjustments: boolean;
  hasBlock5Detail: boolean;
  totalPendapatan: number;
  hargaAsliProduk: number;
  refundAmount: number;
  totalPengeluaranRaw: number;
  rawDisbursedIncome: number;
  shippingFeeNet: number;
  buyerPaidShipping: number;
  orderLevelShippingCost: number;
  shopeeShippingSubsidy: number;
  returnShippingFee: number;
  platformTotal: number;
  platformAdminFee: number;
  platformProcessFee: number;
  freeShippingXtraTotal: number;
  freeShippingXtraSubSum: number;
  serviceTotal: number;
  transactionFee: number;
  promoXtraFee: number;
  campaignFee: number;
  amsCommission: number;
  autoAdTopup: number;
  biayaPromosiTotal: number;
  voucherSubsidiTotal: number;
  sellerVoucher: number;
  sellerCashback: number;
  shopeeDiscount: number;
  biayaLainnyaTotal: number;
  pajakTotal: number;
  pph22: number;
  adjustmentSummaryTotal: number | null;
  adjustments: IncomeAdjustmentItem[];
  orderCount: number;
  skuRowCount: number;
  orderGrossGmv: number;
  orderNetDisbursed: number;
  orderAdminFee: number;
  orderProcessFee: number;
  orderFreeShippingXtra: number;
  orderServiceFee: number;
  orderCampaignFee: number;
  orderAmsCommission: number;
  orderAutoAdTopup: number;
  orderPph22: number;
  orderReturnShippingFee: number;
  orderVoucher: number;
  orderCashback: number;
  paymentMethodBreakdown: IncomePaymentMethodStat[];
  courierBreakdown: IncomeCourierStat[];
  skuFees: IncomeSkuAggregate[];
}

function isStrictNumericCell(val: unknown): boolean {
  if (typeof val === 'number') return Number.isFinite(val);
  if (val === null || val === undefined) return false;
  const s = String(val).trim();
  if (!s || s === '-' || s === '--' || s === '---') return false;
  if (/^\d{4}[-/]\d{1,2}[-/]\d{1,2}/.test(s)) return false;
  if (/^\d{1,2}[-/]\d{1,2}[-/]\d{4}/.test(s)) return false;
  const cleaned = s.replace(/rp\.?|idr|\s+/gi, '');
  if (!/\d/.test(cleaned)) return false;
  return /^[+-]?\(?[+-]?[\d.,]+\)?%?$/.test(cleaned);
}

function normalizeIncomeDateCell(val: unknown): string {
  if (typeof val === 'number' && val > 25000 && val < 90000) {
    const parsed = XLSX.SSF.parse_date_code(val);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      return `${parsed.y}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`;
    }
  }
  const s = String(val ?? '').trim();
  if (!s || s === '-') return '';
  const iso = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (iso) {
    return `${iso[1]}-${iso[2].padStart(2, '0')}-${iso[3].padStart(2, '0')}`;
  }
  const dmy = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  }
  return s;
}

function cleanIncomeCellText(val: unknown): string {
  const s = String(val ?? '').replace(/\s+/g, ' ').trim();
  if (!s || s === '-' || s === '--' || s === '---') return '';
  return s;
}

function normalizeIncomeText(val: unknown): string {
  return String(val ?? '')
    .toLowerCase()
    .replace(/[\r\n]+/g, ' ')
    .replace(/[()[\]:/\\._-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getLabelAndRightValue(row: unknown[]): {
  labelCol: number;
  labelRaw: string;
  labelNorm: string;
  firstTextRight: string;
  firstNumericRight: number | null;
} {
  let labelCol = -1;
  let labelRaw = '';
  for (let c = 0; c < row.length; c++) {
    const s = String(row[c] ?? '').replace(/\s+/g, ' ').trim();
    if (!s || s === '-' || s === '--' || s === 'Rp' || s === 'rp') continue;
    if (isStrictNumericCell(row[c])) continue;
    labelCol = c;
    labelRaw = s;
    break;
  }
  if (labelCol === -1) {
    return { labelCol: -1, labelRaw: '', labelNorm: '', firstTextRight: '', firstNumericRight: null };
  }

  let firstTextRight = '';
  let firstNumericRight: number | null = null;
  for (let c = labelCol + 1; c < row.length; c++) {
    const raw = row[c];
    const s = String(raw ?? '').trim();
    if (!firstTextRight && s && s !== '-' && s !== '--') {
      firstTextRight = s;
    }
    if (firstNumericRight === null && isStrictNumericCell(raw)) {
      firstNumericRight = parseIndoNumber(raw);
    }
    if (firstTextRight && firstNumericRight !== null) break;
  }

  return {
    labelCol,
    labelRaw,
    labelNorm: normalizeIncomeText(labelRaw),
    firstTextRight,
    firstNumericRight,
  };
}

/**
 * Parse a single worksheet (XLSX WorkSheet or 2D matrix) from Shopee Seller Centre
 * "Laporan Penghasilan" export (supports stacked 5-block sheets or multi-sheet workbooks).
 */
export function parseIncomeSheet(
  sheetOrMatrix: XLSX.WorkSheet | unknown[][],
  sheetName = 'Sheet1'
): ParsedIncomeSheetResult {
  const matrix: unknown[][] = Array.isArray(sheetOrMatrix)
    ? sheetOrMatrix
    : XLSX.utils.sheet_to_json<unknown[]>(sheetOrMatrix, {
        header: 1,
        defval: '',
        raw: true,
      });

  const res: ParsedIncomeSheetResult = {
    sheetName,
    hasBlock1Summary: false,
    hasBlock2Adjustments: false,
    hasBlock5Detail: false,
    totalPendapatan: 0,
    hargaAsliProduk: 0,
    refundAmount: 0,
    totalPengeluaranRaw: 0,
    rawDisbursedIncome: 0,
    shippingFeeNet: 0,
    buyerPaidShipping: 0,
    orderLevelShippingCost: 0,
    shopeeShippingSubsidy: 0,
    returnShippingFee: 0,
    platformTotal: 0,
    platformAdminFee: 0,
    platformProcessFee: 0,
    freeShippingXtraTotal: 0,
    freeShippingXtraSubSum: 0,
    serviceTotal: 0,
    transactionFee: 0,
    promoXtraFee: 0,
    campaignFee: 0,
    amsCommission: 0,
    autoAdTopup: 0,
    biayaPromosiTotal: 0,
    voucherSubsidiTotal: 0,
    sellerVoucher: 0,
    sellerCashback: 0,
    shopeeDiscount: 0,
    biayaLainnyaTotal: 0,
    pajakTotal: 0,
    pph22: 0,
    adjustmentSummaryTotal: null,
    adjustments: [],
    orderCount: 0,
    skuRowCount: 0,
    orderGrossGmv: 0,
    orderNetDisbursed: 0,
    orderAdminFee: 0,
    orderProcessFee: 0,
    orderFreeShippingXtra: 0,
    orderServiceFee: 0,
    orderCampaignFee: 0,
    orderAmsCommission: 0,
    orderAutoAdTopup: 0,
    orderPph22: 0,
    orderReturnShippingFee: 0,
    orderVoucher: 0,
    orderCashback: 0,
    paymentMethodBreakdown: [],
    courierBreakdown: [],
    skuFees: [],
  };

  if (!matrix || matrix.length === 0) return res;

  let block1Stopped = false;
  let inAdjustmentSection = false;
  let adjHeaderMap: {
    noCol: number;
    dateCol: number;
    typeCol: number;
    reasonCol: number;
    amountCol: number;
    orderCol: number;
    releaseCol: number;
  } | null = null;

  let block5HeaderIdx = -1;
  let block5HeadersNorm: string[] = [];

  for (let r = 0; r < matrix.length; r++) {
    const row = matrix[r] || [];
    const normCells = row.map(normalizeIncomeText);

    // Check for Block 5 header first: must contain BOTH "lihat berdasarkan", "no pesanan", and "nama produk"
    const hasViewBy = normCells.some((c) => c === 'lihat berdasarkan');
    const hasOrderNo = normCells.some((c) => c === 'no pesanan');
    const hasProdName = normCells.some((c) => c === 'nama produk');
    if (hasViewBy && hasOrderNo && hasProdName) {
      block1Stopped = true;
      inAdjustmentSection = false;
      adjHeaderMap = null;
      block5HeaderIdx = r;
      block5HeadersNorm = normCells;
      break; // Parse Block 5 cleanly in dedicated loop below
    }

    // Check for Block 3 & 4 headers -> skip and stop Block 1
    const isBlock3Header =
      normCells.some((c) => c.includes('estimasi ongkos kirim')) &&
      normCells.some((c) => c.includes('ongkos kirim yang dibayarkan ke jasa kirim'));
    const isBlock4Header =
      !hasViewBy &&
      normCells.some((c) => c === 'no pesanan') &&
      normCells.some((c) => c === 'biaya platform') &&
      normCells.some((c) => c.includes('biaya gratis ongkir xtra'));

    if (isBlock3Header || isBlock4Header) {
      block1Stopped = true;
      inAdjustmentSection = false;
      adjHeaderMap = null;
      continue;
    }

    // Check Block 2 adjustment table header
    const hasAdjDate = normCells.some((c) => c.includes('tanggal penyesuaian dibuat'));
    const hasAdjAmount = normCells.some((c) => c === 'biaya penyesuaian');
    if (hasAdjDate && hasAdjAmount) {
      block1Stopped = true;
      inAdjustmentSection = true;
      res.hasBlock2Adjustments = true;
      adjHeaderMap = {
        noCol: normCells.findIndex((c) => c === 'no'),
        dateCol: normCells.findIndex((c) => c.includes('tanggal penyesuaian dibuat')),
        typeCol: normCells.findIndex((c) => c.includes('tipe penyesuaian')),
        reasonCol: normCells.findIndex((c) => c.includes('alasan penyesuaian')),
        amountCol: normCells.findIndex((c) => c === 'biaya penyesuaian'),
        orderCol: normCells.findIndex((c) => c.includes('no pesanan terhubung')),
        releaseCol: normCells.findIndex((c) => c.includes('tanggal dana dilepaskan')),
      };
      continue;
    }

    // Read Block 2 adjustment transaction rows
    if (adjHeaderMap) {
      const nonEmpty = row.some((cell) => String(cell ?? '').trim() !== '');
      if (!nonEmpty) {
        adjHeaderMap = null;
        continue;
      }
      const rawDate = adjHeaderMap.dateCol >= 0 ? normalizeIncomeDateCell(row[adjHeaderMap.dateCol]) : '';
      const rawType = adjHeaderMap.typeCol >= 0 ? cleanIncomeCellText(row[adjHeaderMap.typeCol]) : '';
      const rawAmount = adjHeaderMap.amountCol >= 0 ? parseIndoNumber(row[adjHeaderMap.amountCol]) : 0;
      const rawOrder = adjHeaderMap.orderCol >= 0 ? cleanIncomeCellText(row[adjHeaderMap.orderCol]) : '';

      if (!rawDate && !rawType && !rawOrder && rawAmount === 0) {
        adjHeaderMap = null;
        continue;
      }
      if (isSummaryTotalRow(row)) {
        adjHeaderMap = null;
        continue;
      }

      res.adjustments.push({
        no: adjHeaderMap.noCol >= 0 ? Math.round(parseIndoNumber(row[adjHeaderMap.noCol])) || undefined : undefined,
        date: rawDate,
        type: rawType || 'Penyesuaian',
        reason: adjHeaderMap.reasonCol >= 0 ? cleanIncomeCellText(row[adjHeaderMap.reasonCol]) || undefined : undefined,
        amount: Math.round(rawAmount),
        orderNo: rawOrder,
        releaseDate: adjHeaderMap.releaseCol >= 0 ? normalizeIncomeDateCell(row[adjHeaderMap.releaseCol]) || undefined : undefined,
      });
      continue;
    }

    const { labelRaw, labelNorm, firstTextRight, firstNumericRight } = getLabelAndRightValue(row);
    if (!labelNorm) continue;

    // Stop Block 1 rules
    if (
      labelRaw.toLowerCase().startsWith('catatan:') ||
      labelNorm.startsWith('catatan') ||
      labelNorm.includes('ringkasan biaya penyesuaian') ||
      labelNorm.includes('rincian transaksi penyesuaian')
    ) {
      block1Stopped = true;
      if (labelNorm.includes('penyesuaian')) {
        inAdjustmentSection = true;
        res.hasBlock2Adjustments = true;
      }
      continue;
    }

    // Block 2 summary lines (can appear right after Ringkasan Biaya Penyesuaian)
    if (inAdjustmentSection) {
      if (labelNorm === 'total penyesuaian' && firstNumericRight !== null) {
        res.adjustmentSummaryTotal = Math.round(firstNumericRight);
        res.hasBlock2Adjustments = true;
      }
      continue;
    }

    // Metadata extraction (Rincian Laporan)
    if (labelNorm === 'username penjual' || labelNorm === 'username') {
      if (firstTextRight) res.sellerUsername = firstTextRight;
      continue;
    }
    if (labelNorm === 'dari' || labelNorm === 'tanggal mulai') {
      const startDate = normalizeIncomeDateCell(row.find((c, idx) => idx > 0 && String(c ?? '').trim() !== ''));
      if (startDate) {
        res.periodStart = startDate;
        const ymMatch = startDate.match(/^(\d{4})-(\d{2})/);
        if (ymMatch) res.detectedPeriodId = `${ymMatch[1]}-${ymMatch[2]}`;
      }
      continue;
    }
    if (labelNorm === 'ke' || labelNorm === 'sampai' || labelNorm === 'tanggal akhir') {
      const endDate = normalizeIncomeDateCell(row.find((c, idx) => idx > 0 && String(c ?? '').trim() !== ''));
      if (endDate) {
        res.periodEnd = endDate;
        if (!res.detectedPeriodId) {
          const ymMatch = endDate.match(/^(\d{4})-(\d{2})/);
          if (ymMatch) res.detectedPeriodId = `${ymMatch[1]}-${ymMatch[2]}`;
        }
      }
      continue;
    }

    if (block1Stopped || firstNumericRight === null) continue;
    const numVal = Math.round(firstNumericRight);

    // Block 1 vertical summary rows (variable value column: first valid numeric cell to right of label)
    if (labelNorm === '1 total pendapatan' || labelNorm === 'total pendapatan') {
      res.totalPendapatan = numVal;
      res.hasBlock1Summary = true;
    } else if (labelNorm === 'harga asli produk') {
      res.hargaAsliProduk = numVal;
      res.hasBlock1Summary = true;
    } else if (labelNorm === 'jumlah pengembalian dana ke pembeli') {
      res.refundAmount = Math.abs(numVal);
      res.hasBlock1Summary = true;
    } else if (labelNorm === 'voucher subsidi' || labelNorm === 'voucher dan subsidi') {
      res.voucherSubsidiTotal = Math.abs(numVal);
      res.hasBlock1Summary = true;
    } else if (
      labelNorm === 'voucher disponsor oleh penjual' ||
      labelNorm === 'voucher co fund disponsor oleh penjual'
    ) {
      res.sellerVoucher += Math.abs(numVal);
      res.hasBlock1Summary = true;
    } else if (
      labelNorm === 'cashback koin disponsori penjual' ||
      labelNorm === 'cashback koin co fund disponsori penjual'
    ) {
      res.sellerCashback += Math.abs(numVal);
      res.hasBlock1Summary = true;
    } else if (labelNorm === 'diskon produk dari shopee') {
      res.shopeeDiscount = Math.abs(numVal);
      res.hasBlock1Summary = true;
    } else if (labelNorm === '2 total pengeluaran' || labelNorm === 'total pengeluaran') {
      res.totalPengeluaranRaw = Math.abs(numVal);
      res.hasBlock1Summary = true;
    } else if (labelNorm === 'total biaya pengiriman') {
      res.shippingFeeNet = numVal < 0 ? Math.abs(numVal) : 0;
      res.hasBlock1Summary = true;
    } else if (labelNorm === 'ongkir dibayar pembeli') {
      res.buyerPaidShipping = Math.max(0, numVal);
      res.hasBlock1Summary = true;
    } else if (labelNorm.includes('ongkir yang diteruskan oleh shopee ke jasa kirim')) {
      res.orderLevelShippingCost = Math.abs(numVal);
      res.hasBlock1Summary = true;
    } else if (labelNorm === 'gratis ongkir dari shopee') {
      res.shopeeShippingSubsidy = Math.max(0, numVal);
      res.hasBlock1Summary = true;
    } else if (labelNorm === 'ongkos kirim pengembalian barang') {
      res.returnShippingFee = Math.abs(numVal);
      res.hasBlock1Summary = true;
    } else if (labelNorm === 'biaya platform') {
      res.platformTotal = Math.abs(numVal);
      res.hasBlock1Summary = true;
    } else if (labelNorm === 'biaya administrasi') {
      res.platformAdminFee = Math.abs(numVal);
      res.hasBlock1Summary = true;
    } else if (labelNorm === 'biaya proses pesanan') {
      res.platformProcessFee = Math.abs(numVal);
      res.hasBlock1Summary = true;
    } else if (labelNorm === 'biaya gratis ongkir xtra') {
      res.freeShippingXtraTotal = Math.abs(numVal);
      res.hasBlock1Summary = true;
    } else if (labelNorm.startsWith('biaya gratis ongkir xtra')) {
      res.freeShippingXtraSubSum += Math.abs(numVal);
      res.hasBlock1Summary = true;
    } else if (labelNorm === 'biaya layanan') {
      res.serviceTotal = Math.abs(numVal);
      res.hasBlock1Summary = true;
    } else if (labelNorm === 'biaya transaksi') {
      res.transactionFee = Math.abs(numVal);
      res.hasBlock1Summary = true;
    } else if (labelNorm === 'biaya layanan promo xtra') {
      res.promoXtraFee = Math.abs(numVal);
      res.hasBlock1Summary = true;
    } else if (labelNorm === 'biaya promosi') {
      res.biayaPromosiTotal = Math.abs(numVal);
      res.hasBlock1Summary = true;
    } else if (labelNorm === 'biaya kampanye') {
      res.campaignFee = Math.abs(numVal);
      res.hasBlock1Summary = true;
    } else if (labelNorm === 'biaya komisi ams') {
      res.amsCommission = Math.abs(numVal);
      res.hasBlock1Summary = true;
    } else if (labelNorm.includes('biaya isi saldo otomatis')) {
      res.autoAdTopup = Math.abs(numVal);
      res.hasBlock1Summary = true;
    } else if (labelNorm === 'biaya lainnya') {
      res.biayaLainnyaTotal = Math.abs(numVal);
      res.hasBlock1Summary = true;
    } else if (labelNorm === 'pajak') {
      res.pajakTotal = Math.abs(numVal);
      res.hasBlock1Summary = true;
    } else if (labelNorm === 'pph 22') {
      res.pph22 = Math.abs(numVal);
      res.hasBlock1Summary = true;
    } else if (labelNorm === '3 total yang dilepas' || labelNorm === 'total yang dilepas') {
      res.rawDisbursedIncome = numVal;
      res.hasBlock1Summary = true;
    }
  }

  // Block 5: 54-column Detail Table (Order vs Sku)
  if (block5HeaderIdx >= 0) {
    res.hasBlock5Detail = true;
    const findExactOrPartial = (exact: string[], partial: string[] = []): number => {
      for (const e of exact) {
        const idx = block5HeadersNorm.findIndex((h) => h === e);
        if (idx >= 0) return idx;
      }
      for (const p of partial) {
        const idx = block5HeadersNorm.findIndex((h) => h.includes(p));
        if (idx >= 0) return idx;
      }
      return -1;
    };

    const colViewBy = findExactOrPartial(['lihat berdasarkan']);
    const colOrderNo = findExactOrPartial(['no pesanan']);
    const colProdId = findExactOrPartial(['id produk']);
    const colProdName = findExactOrPartial(['nama produk']);
    const colTotalIncome = findExactOrPartial(['total penghasilan']);
    const colPrice = findExactOrPartial(['harga produk']);
    const colRefund = findExactOrPartial(['jumlah pengembalian dana ke pembeli']);
    const colShipPaidCourier = findExactOrPartial(['ongkos kirim yang dibayarkan ke jasa kirim']);
    const colFreeShipShopee = findExactOrPartial(['gratis ongkir dari shopee']);
    const colReturnShip = findExactOrPartial(['ongkos kirim pengembalian barang']);
    const colVoucherSeller = findExactOrPartial(['voucher disponsor oleh penjual']);
    const colCashbackSeller = findExactOrPartial(['cashback koin disponsori penjual']);
    const colVoucherCofund = findExactOrPartial(['voucher co fund disponsor oleh penjual']);
    const colCashbackCofund = findExactOrPartial(['cashback koin co fund disponsori penjual']);
    const colAdminFee = findExactOrPartial(['biaya administrasi']);
    const colProcessFee = findExactOrPartial(['biaya proses pesanan']);
    const colTransFee = findExactOrPartial(['biaya transaksi']);
    const colPromoXtra = findExactOrPartial(['biaya layanan promo xtra']);
    const colCampaignFee = findExactOrPartial(['biaya kampanye']);
    const colAmsFee = findExactOrPartial(['biaya komisi ams']);
    const colAutoAdTopup = findExactOrPartial(['biaya isi saldo otomatis dari penghasilan'], ['isi saldo otomatis']);
    const colPph22 = findExactOrPartial(['pph 22']);
    const colBuyerPaidTotal = findExactOrPartial(['jumlah dibayar pembeli']);
    const colPayMethod = findExactOrPartial(['metode pembayaran pembeli']);
    const colCourierService = findExactOrPartial(['jasa kirim']);
    const colCourierName = findExactOrPartial(['nama kurir']);

    const freeShipXtraCols: number[] = [];
    block5HeadersNorm.forEach((h, idx) => {
      if (h.startsWith('biaya gratis ongkir xtra')) {
        freeShipXtraCols.push(idx);
      }
    });

    const payMap = new Map<string, IncomePaymentMethodStat>();
    const courierMap = new Map<string, IncomeCourierStat>();
    const skuMap = new Map<string, IncomeSkuAggregate>();

    const cellNum = (row: unknown[], idx: number): number => {
      if (idx < 0 || idx >= row.length) return 0;
      const v = row[idx];
      if (v === '-' || v === '--' || v === '' || v === null || v === undefined) return 0;
      return Math.round(parseIndoNumber(v));
    };

    let consecutiveEmpty = 0;
    for (let r = block5HeaderIdx + 1; r < matrix.length; r++) {
      const row = matrix[r] || [];
      const hasAnyContent = row.some((c) => String(c ?? '').trim() !== '');
      if (!hasAnyContent) {
        consecutiveEmpty++;
        if (consecutiveEmpty >= 2) break;
        continue;
      }
      consecutiveEmpty = 0;

      const firstCell = String(row[0] ?? '').trim().toLowerCase();
      if (firstCell.startsWith('catatan:') || isSummaryTotalRow(row)) break;

      const viewBy = colViewBy >= 0 ? String(row[colViewBy] ?? '').trim().toLowerCase() : '';
      const orderNo = colOrderNo >= 0 ? cleanIncomeCellText(row[colOrderNo]) : '';
      if (!viewBy && !orderNo) break;

      const priceVal = cellNum(row, colPrice);
      const totalIncomeVal = cellNum(row, colTotalIncome);
      const refundVal = Math.abs(cellNum(row, colRefund));
      const adminVal = Math.abs(cellNum(row, colAdminFee));
      const processVal = Math.abs(cellNum(row, colProcessFee));
      const freeShipXtraVal = freeShipXtraCols.reduce((s, cIdx) => s + Math.abs(cellNum(row, cIdx)), 0);
      const transVal = Math.abs(cellNum(row, colTransFee));
      const promoXtraVal = Math.abs(cellNum(row, colPromoXtra));
      const serviceVal = transVal + promoXtraVal;
      const campaignVal = Math.abs(cellNum(row, colCampaignFee));
      const amsVal = Math.abs(cellNum(row, colAmsFee));
      const autoAdVal = Math.abs(cellNum(row, colAutoAdTopup));
      const pph22Val = Math.abs(cellNum(row, colPph22));
      const returnShipVal = Math.abs(cellNum(row, colReturnShip));
      const voucherVal =
        Math.abs(cellNum(row, colVoucherSeller)) + Math.abs(cellNum(row, colVoucherCofund));
      const cashbackVal =
        Math.abs(cellNum(row, colCashbackSeller)) + Math.abs(cellNum(row, colCashbackCofund));

      if (viewBy === 'order') {
        res.orderCount += 1;
        res.orderGrossGmv += priceVal;
        res.orderNetDisbursed += totalIncomeVal;
        res.orderAdminFee += adminVal;
        res.orderProcessFee += processVal;
        res.orderFreeShippingXtra += freeShipXtraVal;
        res.orderServiceFee += serviceVal;
        res.orderCampaignFee += campaignVal;
        res.orderAmsCommission += amsVal;
        res.orderAutoAdTopup += autoAdVal;
        res.orderPph22 += pph22Val;
        res.orderReturnShippingFee += returnShipVal;
        res.orderVoucher += voucherVal;
        res.orderCashback += cashbackVal;

        const method =
          (colPayMethod >= 0 ? cleanIncomeCellText(row[colPayMethod]) : '') || 'Lainnya';
        const buyerPaid = cellNum(row, colBuyerPaidTotal);
        const payStat = payMap.get(method) || {
          method,
          orderCount: 0,
          grossProductValue: 0,
          buyerPaidTotal: 0,
          netIncome: 0,
        };
        payStat.orderCount += 1;
        payStat.grossProductValue += priceVal;
        payStat.buyerPaidTotal += buyerPaid;
        payStat.netIncome += totalIncomeVal;
        payMap.set(method, payStat);

        const courier =
          (colCourierName >= 0 ? cleanIncomeCellText(row[colCourierName]) : '') ||
          (colCourierService >= 0 ? cleanIncomeCellText(row[colCourierService]) : '') ||
          'Lainnya';
        const shipCost = Math.abs(cellNum(row, colShipPaidCourier));
        const shipSubsidy = Math.max(0, cellNum(row, colFreeShipShopee));
        const cStat = courierMap.get(courier) || {
          courier,
          orderCount: 0,
          shippingCost: 0,
          shopeeShippingSubsidy: 0,
        };
        cStat.orderCount += 1;
        cStat.shippingCost += shipCost;
        cStat.shopeeShippingSubsidy += shipSubsidy;
        courierMap.set(courier, cStat);
      } else if (viewBy === 'sku') {
        const rawProdId = colProdId >= 0 ? cleanIncomeCellText(row[colProdId]) : '';
        const rawProdName = colProdName >= 0 ? cleanIncomeCellText(row[colProdName]) : '';
        if (!rawProdId && !rawProdName) continue;

        res.skuRowCount += 1;
        const aggKey = rawProdId || `NAME::${normalizeKeyToken(rawProdName)}`;
        const rowActualFee =
          adminVal +
          processVal +
          freeShipXtraVal +
          serviceVal +
          campaignVal +
          amsVal +
          pph22Val +
          returnShipVal +
          voucherVal +
          cashbackVal;

        const existing = skuMap.get(aggKey);
        if (existing) {
          existing.skuRowCount += 1;
          existing.grossProductValue += priceVal;
          existing.netIncome += totalIncomeVal;
          existing.refundAmount += refundVal;
          existing.adminFee += adminVal;
          existing.processFee += processVal;
          existing.freeShippingXtra += freeShipXtraVal;
          existing.transactionFee += transVal;
          existing.servicePromoXtraFee += promoXtraVal;
          existing.serviceFee += serviceVal;
          existing.campaignFee += campaignVal;
          existing.amsCommission += amsVal;
          existing.taxPph22 += pph22Val;
          existing.returnShippingFee += returnShipVal;
          existing.sellerVoucher += voucherVal;
          existing.sellerCashback += cashbackVal;
          existing.actualFeeTotal += rowActualFee;
          if (!existing.productName && rawProdName) existing.productName = rawProdName;
        } else {
          skuMap.set(aggKey, {
            productId: rawProdId || aggKey,
            productName: rawProdName || rawProdId,
            skuRowCount: 1,
            grossProductValue: priceVal,
            netIncome: totalIncomeVal,
            refundAmount: refundVal,
            adminFee: adminVal,
            processFee: processVal,
            freeShippingXtra: freeShipXtraVal,
            transactionFee: transVal,
            servicePromoXtraFee: promoXtraVal,
            serviceFee: serviceVal,
            campaignFee: campaignVal,
            amsCommission: amsVal,
            taxPph22: pph22Val,
            returnShippingFee: returnShipVal,
            sellerVoucher: voucherVal,
            sellerCashback: cashbackVal,
            actualFeeTotal: rowActualFee,
          });
        }
      }
    }

    res.paymentMethodBreakdown = Array.from(payMap.values()).sort(
      (a, b) => b.orderCount - a.orderCount
    );
    res.courierBreakdown = Array.from(courierMap.values()).sort(
      (a, b) => b.orderCount - a.orderCount
    );
    res.skuFees = Array.from(skuMap.values()).sort(
      (a, b) => b.grossProductValue - a.grossProductValue
    );
  }

  return res;
}

/**
 * Merge parsed results from one or more worksheets of a Shopee Laporan Penghasilan export
 * into a unified IncomeBreakdown (with Block 1 / 2 / 5 cleanly separated and anti-double-counting enforced).
 */
export function mergeParsedIncomeSheets(
  sheetResults: ParsedIncomeSheetResult[],
  options?: ParseIncomeOptions
): IncomeBreakdown {
  const includeAutoAdTopup = Boolean(options?.includeAutoAdTopupInDeductions);

  let sellerUsername: string | undefined;
  let periodStart: string | undefined;
  let periodEnd: string | undefined;
  let detectedPeriodId: string | undefined;

  let hasBlock1 = false;
  let totalPendapatan = 0;
  let hargaAsliProduk = 0;
  let refundAmount = 0;
  let totalPengeluaranRaw = 0;
  let rawDisbursedIncome = 0;
  let shippingFeeNet = 0;
  let buyerPaidShipping = 0;
  let orderLevelShippingCost = 0;
  let shopeeShippingSubsidy = 0;
  let returnShippingFee = 0;
  let platformTotal = 0;
  let platformAdminFee = 0;
  let platformProcessFee = 0;
  let freeShippingXtraTotal = 0;
  let freeShippingXtraSubSum = 0;
  let serviceTotal = 0;
  let transactionFee = 0;
  let promoXtraFee = 0;
  let campaignFee = 0;
  let amsCommission = 0;
  let autoAdTopup = 0;
  let biayaPromosiTotal = 0;
  let sellerVoucher = 0;
  let sellerCashback = 0;
  let shopeeDiscount = 0;
  let biayaLainnyaTotal = 0;
  let pajakTotal = 0;
  let pph22 = 0;

  let adjustmentSummaryTotal: number | null = null;
  const adjustments: IncomeAdjustmentItem[] = [];

  let orderCount = 0;
  let skuRowCount = 0;
  let orderGrossGmv = 0;
  let orderNetDisbursed = 0;
  let orderAdminFee = 0;
  let orderProcessFee = 0;
  let orderFreeShippingXtra = 0;
  let orderServiceFee = 0;
  let orderCampaignFee = 0;
  let orderAmsCommission = 0;
  let orderAutoAdTopup = 0;
  let orderPph22 = 0;
  let orderReturnShippingFee = 0;
  let orderVoucher = 0;
  let orderCashback = 0;

  const payMap = new Map<string, IncomePaymentMethodStat>();
  const courierMap = new Map<string, IncomeCourierStat>();
  const skuMap = new Map<string, IncomeSkuAggregate>();

  for (const s of sheetResults) {
    if (!sellerUsername && s.sellerUsername) sellerUsername = s.sellerUsername;
    if (!periodStart && s.periodStart) periodStart = s.periodStart;
    if (!periodEnd && s.periodEnd) periodEnd = s.periodEnd;
    if (!detectedPeriodId && s.detectedPeriodId) detectedPeriodId = s.detectedPeriodId;

    if (s.hasBlock1Summary) {
      hasBlock1 = true;
      totalPendapatan += s.totalPendapatan;
      hargaAsliProduk += s.hargaAsliProduk;
      refundAmount += s.refundAmount;
      totalPengeluaranRaw += s.totalPengeluaranRaw;
      rawDisbursedIncome += s.rawDisbursedIncome;
      shippingFeeNet += s.shippingFeeNet;
      buyerPaidShipping += s.buyerPaidShipping;
      orderLevelShippingCost += s.orderLevelShippingCost;
      shopeeShippingSubsidy += s.shopeeShippingSubsidy;
      returnShippingFee += s.returnShippingFee;
      platformTotal += s.platformTotal;
      platformAdminFee += s.platformAdminFee;
      platformProcessFee += s.platformProcessFee;
      freeShippingXtraTotal += s.freeShippingXtraTotal;
      freeShippingXtraSubSum += s.freeShippingXtraSubSum;
      serviceTotal += s.serviceTotal;
      transactionFee += s.transactionFee;
      promoXtraFee += s.promoXtraFee;
      campaignFee += s.campaignFee;
      amsCommission += s.amsCommission;
      autoAdTopup += s.autoAdTopup;
      biayaPromosiTotal += s.biayaPromosiTotal;
      sellerVoucher += s.sellerVoucher;
      sellerCashback += s.sellerCashback;
      shopeeDiscount += s.shopeeDiscount;
      biayaLainnyaTotal += s.biayaLainnyaTotal;
      pajakTotal += s.pajakTotal;
      pph22 += s.pph22;
    }

    if (s.adjustmentSummaryTotal !== null) {
      adjustmentSummaryTotal = (adjustmentSummaryTotal ?? 0) + s.adjustmentSummaryTotal;
    }
    if (s.adjustments.length > 0) {
      adjustments.push(...s.adjustments);
    }

    if (s.hasBlock5Detail) {
      orderCount += s.orderCount;
      skuRowCount += s.skuRowCount;
      orderGrossGmv += s.orderGrossGmv;
      orderNetDisbursed += s.orderNetDisbursed;
      orderAdminFee += s.orderAdminFee;
      orderProcessFee += s.orderProcessFee;
      orderFreeShippingXtra += s.orderFreeShippingXtra;
      orderServiceFee += s.orderServiceFee;
      orderCampaignFee += s.orderCampaignFee;
      orderAmsCommission += s.orderAmsCommission;
      orderAutoAdTopup += s.orderAutoAdTopup;
      orderPph22 += s.orderPph22;
      orderReturnShippingFee += s.orderReturnShippingFee;
      orderVoucher += s.orderVoucher;
      orderCashback += s.orderCashback;

      for (const p of s.paymentMethodBreakdown) {
        const prev = payMap.get(p.method);
        if (prev) {
          prev.orderCount += p.orderCount;
          prev.grossProductValue += p.grossProductValue;
          prev.buyerPaidTotal += p.buyerPaidTotal;
          prev.netIncome += p.netIncome;
        } else {
          payMap.set(p.method, { ...p });
        }
      }

      for (const c of s.courierBreakdown) {
        const prev = courierMap.get(c.courier);
        if (prev) {
          prev.orderCount += c.orderCount;
          prev.shippingCost += c.shippingCost;
          prev.shopeeShippingSubsidy += c.shopeeShippingSubsidy;
        } else {
          courierMap.set(c.courier, { ...c });
        }
      }

      for (const sk of s.skuFees) {
        const key = sk.productId || `NAME::${normalizeKeyToken(sk.productName)}`;
        const prev = skuMap.get(key);
        if (prev) {
          prev.skuRowCount += sk.skuRowCount;
          prev.grossProductValue += sk.grossProductValue;
          prev.netIncome += sk.netIncome;
          prev.refundAmount += sk.refundAmount;
          prev.adminFee += sk.adminFee;
          prev.processFee += sk.processFee;
          prev.freeShippingXtra += sk.freeShippingXtra;
          prev.transactionFee += sk.transactionFee;
          prev.servicePromoXtraFee += sk.servicePromoXtraFee;
          prev.serviceFee += sk.serviceFee;
          prev.campaignFee += sk.campaignFee;
          prev.amsCommission += sk.amsCommission;
          prev.taxPph22 += sk.taxPph22;
          prev.returnShippingFee += sk.returnShippingFee;
          prev.sellerVoucher += sk.sellerVoucher;
          prev.sellerCashback += sk.sellerCashback;
          prev.actualFeeTotal += sk.actualFeeTotal;
        } else {
          skuMap.set(key, { ...sk });
        }
      }
    }
  }

  // Prefer Block 1 authoritative store totals; fallback to Block 5 Order rows only if Block 1 is absent
  const totalGrossGmv = hasBlock1
    ? hargaAsliProduk || totalPendapatan + refundAmount
    : orderGrossGmv;
  const resolvedRefund = hasBlock1 ? refundAmount : 0;
  const resolvedPendapatan = hasBlock1
    ? totalPendapatan || Math.max(0, totalGrossGmv - resolvedRefund)
    : orderGrossGmv;
  const resolvedRawDisbursed = hasBlock1 ? rawDisbursedIncome : orderNetDisbursed;

  const adminFee = hasBlock1
    ? platformTotal || platformAdminFee + platformProcessFee
    : orderAdminFee + orderProcessFee;
  const freeShippingXtra = hasBlock1
    ? freeShippingXtraTotal || freeShippingXtraSubSum
    : orderFreeShippingXtra;
  const serviceFee = hasBlock1
    ? serviceTotal || transactionFee + promoXtraFee
    : orderServiceFee;

  const promoSubSum = campaignFee + amsCommission + autoAdTopup;
  const resolvedCampaignFee = hasBlock1 ? campaignFee : orderCampaignFee;
  const resolvedAmsCommission = hasBlock1
    ? amsCommission || (promoSubSum === 0 ? biayaPromosiTotal : 0)
    : orderAmsCommission;
  const resolvedAutoAdTopup = hasBlock1 ? autoAdTopup : orderAutoAdTopup;
  const resolvedTaxPph22 = hasBlock1 ? pph22 || pajakTotal : orderPph22;
  const resolvedShippingFeeNet = hasBlock1 ? shippingFeeNet : orderReturnShippingFee;
  const resolvedSellerVoucher = hasBlock1 ? sellerVoucher : orderVoucher;
  const resolvedCashback = hasBlock1 ? sellerCashback : orderCashback;
  const otherFees = hasBlock1 ? biayaLainnyaTotal + shopeeDiscount : 0;

  // CRITICAL Anti-Double-Counting:
  // marketplaceDeductions EXCLUDES autoAdTopup (`Biaya Isi Saldo Otomatis (dari Penghasilan)`)
  const marketplaceDeductions =
    adminFee +
    freeShippingXtra +
    serviceFee +
    resolvedCampaignFee +
    resolvedAmsCommission +
    resolvedTaxPph22 +
    resolvedShippingFeeNet +
    resolvedSellerVoucher +
    resolvedCashback +
    otherFees;

  const totalDeductions = includeAutoAdTopup
    ? marketplaceDeductions + resolvedAutoAdTopup
    : marketplaceDeductions;

  const effectiveNetIncome = includeAutoAdTopup
    ? resolvedRawDisbursed || Math.max(0, resolvedPendapatan - totalDeductions)
    : resolvedRawDisbursed > 0
      ? resolvedRawDisbursed + resolvedAutoAdTopup
      : Math.max(0, resolvedPendapatan - marketplaceDeductions);

  const adjustmentNet =
    adjustmentSummaryTotal !== null
      ? adjustmentSummaryTotal
      : adjustments.reduce((s, a) => s + a.amount, 0);
  const adjustmentTotal = Math.abs(adjustmentNet);

  return {
    totalGrossGmv,
    netDisbursedIncome: effectiveNetIncome,
    adminFee,
    serviceFee,
    freeShippingXtra,
    cashbackXtra: resolvedCashback,
    shippingAdjustment: resolvedShippingFeeNet,
    sellerVoucher: resolvedSellerVoucher,
    otherFees: otherFees + resolvedCampaignFee + resolvedAmsCommission + resolvedTaxPph22,
    totalDeductions,
    sellerUsername,
    periodStart,
    periodEnd,
    detectedPeriodId,
    totalPendapatan: resolvedPendapatan,
    refundAmount: resolvedRefund,
    platformAdminFee: hasBlock1 ? platformAdminFee : orderAdminFee,
    platformProcessFee: hasBlock1 ? platformProcessFee : orderProcessFee,
    transactionFee: hasBlock1 ? transactionFee : 0,
    promoXtraFee: hasBlock1 ? promoXtraFee : orderServiceFee,
    amsCommission: resolvedAmsCommission,
    campaignFee: resolvedCampaignFee,
    autoAdTopup: resolvedAutoAdTopup,
    shippingFeeNet: resolvedShippingFeeNet,
    buyerPaidShipping,
    orderLevelShippingCost,
    shopeeShippingSubsidy,
    returnShippingFee: hasBlock1 ? returnShippingFee : orderReturnShippingFee,
    taxPph22: resolvedTaxPph22,
    rawTotalPengeluaran: totalPengeluaranRaw || marketplaceDeductions + resolvedAutoAdTopup,
    rawDisbursedIncome: resolvedRawDisbursed,
    marketplaceDeductions,
    includeAutoAdTopupInDeductions: includeAutoAdTopup,
    adjustmentTotal,
    adjustmentNet,
    adjustments: adjustments.length > 0 ? adjustments : undefined,
    orderCount,
    skuRowCount,
    orderLevelAutoAdTopup: orderAutoAdTopup,
    paymentMethodBreakdown: Array.from(payMap.values()).sort((a, b) => b.orderCount - a.orderCount),
    courierBreakdown: Array.from(courierMap.values()).sort((a, b) => b.orderCount - a.orderCount),
    skuFees: Array.from(skuMap.values()).sort((a, b) => b.grossProductValue - a.grossProductValue),
  };
}

/**
 * 5. Parser for Income.sudah dilepas*.xlsx / Shopee Laporan Penghasilan (.xlsx or .csv)
 */
export async function parseIncomeFile(
  file: File,
  options?: ParseIncomeOptions
): Promise<ParsedFileResult<IncomeBreakdown>> {
  let workbook: XLSX.WorkBook;
  try {
    if (file.name.toLowerCase().endsWith('.csv')) {
      const text = await file.text();
      workbook = XLSX.read(text, { type: 'string', cellDates: false });
    } else {
      const buffer = await file.arrayBuffer();
      workbook = XLSX.read(buffer, { type: 'array', cellDates: false });
    }
  } catch (err: any) {
    return {
      data: null,
      warnings: [err?.message || `File Penghasilan Shopee (${file.name}) tidak terbaca.`],
      missingColumns: ['Total Gross GMV', 'Dana Bersih Dilepas', 'Potongan Admin & Layanan'],
    };
  }

  const sheetResults: ParsedIncomeSheetResult[] = [];
  for (const name of workbook.SheetNames) {
    const ws = workbook.Sheets[name];
    if (!ws) continue;
    sheetResults.push(parseIncomeSheet(ws, name));
  }

  const recognizedMultiBlock = sheetResults.some(
    (s) => s.hasBlock1Summary || s.hasBlock5Detail || s.hasBlock2Adjustments
  );

  if (recognizedMultiBlock) {
    const merged = mergeParsedIncomeSheets(sheetResults, options);
    const missingColumns: string[] = [];
    if (merged.totalGrossGmv === 0 && (merged.totalPendapatan || 0) === 0) {
      missingColumns.push('Harga Asli Produk / 1. Total Pendapatan');
    }
    if ((merged.rawDisbursedIncome || 0) === 0 && merged.netDisbursedIncome === 0) {
      missingColumns.push('3. Total yang Dilepas / Total Penghasilan');
    }

    const warnings: string[] = [];
    if (missingColumns.length > 0) {
      warnings.push(
        `Laporan Income (${file.name}): kolom wajib tidak ditemukan -> ${missingColumns.join(', ')}.`
      );
    }

    const detectedSheets = sheetResults
      .filter((s) => s.hasBlock1Summary || s.hasBlock5Detail)
      .map((s) => s.sheetName)
      .join(', ');

    return {
      data: merged,
      warnings,
      missingColumns,
      detectedSheet: detectedSheets || workbook.SheetNames[0],
      rowCount: (merged.orderCount || 0) + (merged.skuRowCount || 0),
    };
  }

  // Fallback for legacy flat Income tables or simple Key-Value sheets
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

  if (matchedCols === 0) {
    for (const table of tables) {
      for (const row of table.matrix) {
        if (!row || row.length < 2) continue;
        const { labelNorm: k, firstNumericRight } = getLabelAndRightValue(row);
        if (!k || firstNumericRight === null) continue;
        const v = firstNumericRight;
        if ((k.includes('harga asli produk') || k.includes('total harga produk') || k.includes('total penjualan')) && !breakdown.totalGrossGmv) {
          breakdown.totalGrossGmv = Math.round(v);
          matchedCols++;
        } else if ((k.includes('total penghasilan') || k.includes('dana dilepas')) && !breakdown.netDisbursedIncome) {
          breakdown.netDisbursedIncome = Math.round(v);
          matchedCols++;
        } else if (k.includes('administrasi') || k.includes('admin fee')) {
          breakdown.adminFee += Math.abs(Math.round(v));
          matchedCols++;
        } else if (k.includes('biaya layanan') || k.includes('service fee')) {
          breakdown.serviceFee += Math.abs(Math.round(v));
          matchedCols++;
        } else if (k.includes('gratis ongkir')) {
          breakdown.freeShippingXtra += Math.abs(Math.round(v));
          matchedCols++;
        } else if (k.includes('cashback')) {
          breakdown.cashbackXtra += Math.abs(Math.round(v));
          matchedCols++;
        } else if (k.includes('selisih ongkir') || k.includes('penyesuaian ongkir')) {
          breakdown.shippingAdjustment += Math.abs(Math.round(v));
          matchedCols++;
        } else if (k.includes('voucher')) {
          breakdown.sellerVoucher += Math.abs(Math.round(v));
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
    breakdown.marketplaceDeductions = itemizedSum;
    if (breakdown.totalGrossGmv > 0 && breakdown.netDisbursedIncome === 0) {
      breakdown.netDisbursedIncome = breakdown.totalGrossGmv - itemizedSum;
    } else if (breakdown.netDisbursedIncome > 0 && breakdown.totalGrossGmv === 0) {
      breakdown.totalGrossGmv = breakdown.netDisbursedIncome + itemizedSum;
    }
  } else if (breakdown.totalGrossGmv > 0 && breakdown.netDisbursedIncome > 0) {
    breakdown.totalDeductions = Math.max(0, breakdown.totalGrossGmv - breakdown.netDisbursedIncome);
    breakdown.marketplaceDeductions = breakdown.totalDeductions;
    breakdown.otherFees = breakdown.totalDeductions;
  }

  breakdown.rawDisbursedIncome = breakdown.netDisbursedIncome;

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

/**
 * Match Block 5 per-SKU actual fees from Laporan Penghasilan onto ProductMonthlySale rows
 * by ID Produk (productCode/parentSku/sku) first, then normalized Nama Produk.
 */
export function mergeIncomeSkuFeesIntoProducts(
  products: ProductMonthlySale[],
  skuFees: IncomeSkuAggregate[] | undefined
): { products: ProductMonthlySale[]; matchedCount: number } {
  if (!skuFees || skuFees.length === 0 || products.length === 0) {
    return { products, matchedCount: 0 };
  }

  const byId = new Map<string, IncomeSkuAggregate>();
  const byNormName = new Map<string, IncomeSkuAggregate>();
  for (const s of skuFees) {
    if (s.productId && !s.productId.startsWith('NAME::')) {
      byId.set(s.productId.trim(), s);
    }
    const norm = normalizeKeyToken(stripAdTitleSuffix(s.productName));
    if (norm && !byNormName.has(norm)) {
      byNormName.set(norm, s);
    }
  }

  let matchedCount = 0;
  const updated = products.map((p) => {
    const candidates = [p.productCode, p.parentSku, p.sku]
      .map((x) => String(x ?? '').trim())
      .filter(Boolean);
    let feeItem: IncomeSkuAggregate | undefined;
    for (const c of candidates) {
      if (byId.has(c)) {
        feeItem = byId.get(c);
        break;
      }
    }

    if (!feeItem) {
      const normP = normalizeKeyToken(stripAdTitleSuffix(p.productName));
      if (normP && byNormName.has(normP)) {
        feeItem = byNormName.get(normP);
      }
    }

    if (!feeItem) return p;
    matchedCount += 1;

    const actualFeeTotal = Math.round(feeItem.actualFeeTotal);
    const adminFee = Math.round(feeItem.adminFee + feeItem.processFee);
    const denomGmv = p.gmv > 0 ? p.gmv : feeItem.grossProductValue;
    const deductionRateUsed =
      denomGmv > 0 ? Number(((actualFeeTotal / denomGmv) * 100).toFixed(2)) : p.deductionRateUsed;
    const netMarginEstimate = Math.round(
      p.gmv - actualFeeTotal - p.totalHpp - (p.adSpendShare || 0)
    );
    const marginPercent = p.gmv > 0 ? (netMarginEstimate / p.gmv) * 100 : 0;

    const recoveredName =
      isDeletedPlaceholderProductName(p.productName) &&
      feeItem.productName &&
      !isDeletedPlaceholderProductName(feeItem.productName)
        ? feeItem.productName
        : p.productName;

    return {
      ...p,
      productName: recoveredName,
      productCode: p.productCode || (!feeItem.productId.startsWith('NAME::') ? feeItem.productId : undefined),
      adminFee,
      actualFeeTotal,
      deductionRateUsed,
      netMarginEstimate,
      marginPercent,
    };
  });

  return { products: updated, matchedCount };
}

/**
 * Fallback product builder when Laporan Penghasilan is uploaded standalone without parentskudetail
 */
export function buildProductsFromIncomeSkuFees(
  skuFees: IncomeSkuAggregate[] | undefined,
  masterCogs: MasterCogsItem[],
  periodId: string
): ProductMonthlySale[] {
  if (!skuFees || skuFees.length === 0) return [];

  return skuFees.map((sk, idx) => {
    const cleanId = sk.productId && !sk.productId.startsWith('NAME::') ? sk.productId : `INC-SKU-${idx + 1}`;
    const match = matchProductHpp(cleanId, cleanId, sk.productName, masterCogs);
    const unitsSold = Math.max(1, sk.skuRowCount);
    const totalHpp = Math.round(match.hppUnit * unitsSold);
    const actualFeeTotal = Math.round(sk.actualFeeTotal);
    const gmv = Math.round(sk.grossProductValue);
    const deductionRateUsed =
      gmv > 0 ? Number(((actualFeeTotal / gmv) * 100).toFixed(2)) : 0;
    const netMarginEstimate = Math.round(gmv - actualFeeTotal - totalHpp);
    const marginPercent = gmv > 0 ? (netMarginEstimate / gmv) * 100 : 0;

    return {
      id: `${periodId}_${cleanId}_${idx}`,
      sku: cleanId,
      parentSku: cleanId,
      productCode: !sk.productId.startsWith('NAME::') ? sk.productId : undefined,
      productName: sk.productName || cleanId,
      category: match.category || 'Umum',
      unitsSold,
      gmv,
      sellingPrice: unitsSold > 0 ? Math.round(gmv / unitsSold) : gmv,
      hppUnit: match.hppUnit,
      totalHpp,
      adminFee: Math.round(sk.adminFee + sk.processFee),
      actualFeeTotal,
      deductionRateUsed,
      netMarginEstimate,
      marginPercent,
      matchedStatus: match.matchedStatus,
    };
  });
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
): { hppUnit: number; category: string; matchedStatus: HppMatchStatus; matchedName?: string } {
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
      return { hppUnit: exact.hpp, category: exact.category || 'Umum', matchedStatus: 'exact', matchedName: exact.productName };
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
      matchedName: normalizedMatch.productName,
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
        matchedName: bestItem.productName,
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
    const estFee =
      prod.actualFeeTotal !== undefined && prod.actualFeeTotal > 0
        ? prod.actualFeeTotal
        : Math.round(prod.gmv * estFeeRate);
    const adSpendShare = prod.adSpendShare || 0;
    const netMarginEstimate = Math.round(prod.gmv - estFee - totalHpp - adSpendShare);
    const marginPercent = prod.gmv > 0 ? (netMarginEstimate / prod.gmv) * 100 : 0;

    const recoveredName =
      isDeletedPlaceholderProductName(prod.productName) &&
      match.matchedStatus !== 'unmatched' &&
      match.matchedName &&
      !isDeletedPlaceholderProductName(match.matchedName)
        ? match.matchedName
        : prod.productName;

    return {
      ...prod,
      productName: recoveredName,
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
  let directGmv = 0;
  let adCartAdds = 0;
  let adConversions = 0;
  let adDirectConversions = 0;
  let adUnitsSold = 0;
  let adDirectUnitsSold = 0;
  let voucherAmount = 0;
  let voucheredSales = 0;
  let autoAdSpend = 0;
  let autoAdGmv = 0;
  let manualAdSpend = 0;
  let manualAdGmv = 0;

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
    refundAmount: 0,
    platformAdminFee: 0,
    platformProcessFee: 0,
    transactionFee: 0,
    promoXtraFee: 0,
    amsCommission: 0,
    campaignFee: 0,
    autoAdTopup: 0,
    shippingFeeNet: 0,
    taxPph22: 0,
    rawDisbursedIncome: 0,
    marketplaceDeductions: 0,
    adjustmentTotal: 0,
    adjustmentNet: 0,
    adjustments: [],
    orderCount: 0,
    skuRowCount: 0,
    paymentMethodBreakdown: [],
    courierBreakdown: [],
  };

  const payAggMap = new Map<string, IncomePaymentMethodStat>();
  const courierAggMap = new Map<string, IncomeCourierStat>();

  const productMap = new Map<string, ProductMonthlySale>();
  const campaignMap = new Map<string, AdCampaignItem>();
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
    directGmv += p.ads.directGmv || 0;
    adCartAdds += p.ads.cartAdds || 0;
    adConversions += p.ads.conversions || 0;
    adDirectConversions += p.ads.directConversions || 0;
    adUnitsSold += p.ads.unitsSold || 0;
    adDirectUnitsSold += p.ads.directUnitsSold || 0;
    voucherAmount += p.ads.voucherAmount || 0;
    voucheredSales += p.ads.voucheredSales || 0;
    autoAdSpend += p.ads.autoAdSpend || 0;
    autoAdGmv += p.ads.autoAdGmv || 0;
    manualAdSpend += p.ads.manualAdSpend || 0;
    manualAdGmv += p.ads.manualAdGmv || 0;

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
    inc.refundAmount = (inc.refundAmount || 0) + (p.incomeBreakdown.refundAmount || 0);
    inc.platformAdminFee = (inc.platformAdminFee || 0) + (p.incomeBreakdown.platformAdminFee || 0);
    inc.platformProcessFee = (inc.platformProcessFee || 0) + (p.incomeBreakdown.platformProcessFee || 0);
    inc.transactionFee = (inc.transactionFee || 0) + (p.incomeBreakdown.transactionFee || 0);
    inc.promoXtraFee = (inc.promoXtraFee || 0) + (p.incomeBreakdown.promoXtraFee || 0);
    inc.amsCommission = (inc.amsCommission || 0) + (p.incomeBreakdown.amsCommission || 0);
    inc.campaignFee = (inc.campaignFee || 0) + (p.incomeBreakdown.campaignFee || 0);
    inc.autoAdTopup = (inc.autoAdTopup || 0) + (p.incomeBreakdown.autoAdTopup || 0);
    inc.shippingFeeNet = (inc.shippingFeeNet || 0) + (p.incomeBreakdown.shippingFeeNet || 0);
    inc.taxPph22 = (inc.taxPph22 || 0) + (p.incomeBreakdown.taxPph22 || 0);
    inc.rawDisbursedIncome =
      (inc.rawDisbursedIncome || 0) +
      (p.incomeBreakdown.rawDisbursedIncome ?? p.incomeBreakdown.netDisbursedIncome);
    inc.marketplaceDeductions =
      (inc.marketplaceDeductions || 0) +
      (p.incomeBreakdown.marketplaceDeductions ?? p.incomeBreakdown.totalDeductions);
    inc.adjustmentTotal = (inc.adjustmentTotal || 0) + (p.incomeBreakdown.adjustmentTotal || 0);
    inc.adjustmentNet = (inc.adjustmentNet || 0) + (p.incomeBreakdown.adjustmentNet || 0);
    inc.orderCount = (inc.orderCount || 0) + (p.incomeBreakdown.orderCount || 0);
    inc.skuRowCount = (inc.skuRowCount || 0) + (p.incomeBreakdown.skuRowCount || 0);
    if (Array.isArray(p.incomeBreakdown.adjustments)) {
      inc.adjustments?.push(...p.incomeBreakdown.adjustments);
    }
    if (Array.isArray(p.incomeBreakdown.paymentMethodBreakdown)) {
      for (const pm of p.incomeBreakdown.paymentMethodBreakdown) {
        const prevPm = payAggMap.get(pm.method);
        if (prevPm) {
          prevPm.orderCount += pm.orderCount;
          prevPm.grossProductValue += pm.grossProductValue;
          prevPm.buyerPaidTotal += pm.buyerPaidTotal;
          prevPm.netIncome += pm.netIncome;
        } else {
          payAggMap.set(pm.method, { ...pm });
        }
      }
    }
    if (Array.isArray(p.incomeBreakdown.courierBreakdown)) {
      for (const cr of p.incomeBreakdown.courierBreakdown) {
        const prevCr = courierAggMap.get(cr.courier);
        if (prevCr) {
          prevCr.orderCount += cr.orderCount;
          prevCr.shippingCost += cr.shippingCost;
          prevCr.shopeeShippingSubsidy += cr.shopeeShippingSubsidy;
        } else {
          courierAggMap.set(cr.courier, { ...cr });
        }
      }
    }

    if (Array.isArray(p.adCampaigns)) {
      for (const c of p.adCampaigns) {
        const cKey = (c.productCode || c.name).trim().toLowerCase();
        const ex = campaignMap.get(cKey);
        if (ex) {
          ex.impressions += c.impressions;
          ex.clicks += c.clicks;
          ex.cartAdds += c.cartAdds;
          ex.conversions += c.conversions;
          ex.directConversions += c.directConversions;
          ex.unitsSold += c.unitsSold;
          ex.directUnitsSold += c.directUnitsSold;
          ex.adGmv += c.adGmv;
          ex.directGmv += c.directGmv;
          ex.adSpend += c.adSpend;
          ex.voucherAmount += c.voucherAmount;
          ex.voucheredSales += c.voucheredSales;
          ex.ctr = ex.impressions > 0 ? Number(((ex.clicks / ex.impressions) * 100).toFixed(2)) : 0;
          ex.cartRate = ex.clicks > 0 ? Number(((ex.cartAdds / ex.clicks) * 100).toFixed(2)) : 0;
          ex.conversionRate = ex.clicks > 0 ? Number(((ex.conversions / ex.clicks) * 100).toFixed(2)) : 0;
          ex.directConversionRate = ex.clicks > 0 ? Number(((ex.directConversions / ex.clicks) * 100).toFixed(2)) : 0;
          ex.costPerConversion = ex.conversions > 0 ? Number((ex.adSpend / ex.conversions).toFixed(2)) : 0;
          ex.directCostPerConversion = ex.directConversions > 0 ? Number((ex.adSpend / ex.directConversions).toFixed(2)) : 0;
          ex.roas = ex.adSpend > 0 ? Number((ex.adGmv / ex.adSpend).toFixed(2)) : 0;
          ex.directRoas = ex.adSpend > 0 ? Number((ex.directGmv / ex.adSpend).toFixed(2)) : 0;
          ex.acos = ex.adGmv > 0 ? Number(((ex.adSpend / ex.adGmv) * 100).toFixed(2)) : 0;
          ex.directAcos = ex.directGmv > 0 ? Number(((ex.adSpend / ex.directGmv) * 100).toFixed(2)) : 0;
          if (c.status.toLowerCase().includes('berjalan')) ex.status = c.status;
        } else {
          campaignMap.set(cKey, { ...c });
        }
      }
    }

    for (const prod of p.products) {
      const key = prod.sku.toUpperCase();
      const existing = productMap.get(key);
      if (existing) {
        existing.unitsSold += prod.unitsSold;
        existing.readyToShipUnits = (existing.readyToShipUnits || 0) + (prod.readyToShipUnits || 0);
        existing.gmv += prod.gmv;
        existing.readyToShipGmv = (existing.readyToShipGmv || 0) + (prod.readyToShipGmv || 0);
        existing.orders = (existing.orders || 0) + (prod.orders || 0);
        existing.readyToShipOrders = (existing.readyToShipOrders || 0) + (prod.readyToShipOrders || 0);
        existing.buyers = (existing.buyers || 0) + (prod.buyers || 0);
        existing.totalHpp += prod.totalHpp;
        existing.views = (existing.views || 0) + (prod.views || 0);
        existing.uniqueViews = (existing.uniqueViews || 0) + (prod.uniqueViews || 0);
        existing.clicks = (existing.clicks || 0) + (prod.clicks || 0);
        existing.cartAdds = (existing.cartAdds || 0) + (prod.cartAdds || 0);
        existing.cartVisitors = (existing.cartVisitors || 0) + (prod.cartVisitors || 0);
        existing.bounceVisitors = (existing.bounceVisitors || 0) + (prod.bounceVisitors || 0);
        existing.searchClicks = (existing.searchClicks || 0) + (prod.searchClicks || 0);
        existing.likes = (existing.likes || 0) + (prod.likes || 0);
        existing.adRevenue = (existing.adRevenue || 0) + (prod.adRevenue || 0);
        existing.adImpressions = (existing.adImpressions || 0) + (prod.adImpressions || 0);
        existing.adClicks = (existing.adClicks || 0) + (prod.adClicks || 0);
        existing.adCartAdds = (existing.adCartAdds || 0) + (prod.adCartAdds || 0);
        existing.adConversions = (existing.adConversions || 0) + (prod.adConversions || 0);
        existing.adUnitsSold = (existing.adUnitsSold || 0) + (prod.adUnitsSold || 0);
        existing.adDirectGmv = (existing.adDirectGmv || 0) + (prod.adDirectGmv || 0);
        existing.adVoucherAmount = (existing.adVoucherAmount || 0) + (prod.adVoucherAmount || 0);
        existing.adVoucheredSales = (existing.adVoucheredSales || 0) + (prod.adVoucheredSales || 0);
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
          (existing.views || 0) > 0
            ? Number((((existing.cartAdds || 0) / (existing.views || 1)) * 100).toFixed(2))
            : existing.cartRate;
        existing.conversionRate =
          (existing.views || 0) > 0 ? Number(((existing.unitsSold / (existing.views || 1)) * 100).toFixed(2)) : existing.conversionRate;
        existing.roas =
          (existing.adSpendShare || 0) > 0
            ? Number((((existing.adRevenue || 0) / (existing.adSpendShare || 1))).toFixed(2))
            : existing.roas;
        existing.adCtr =
          (existing.adImpressions || 0) > 0
            ? Number((((existing.adClicks || 0) / (existing.adImpressions || 1)) * 100).toFixed(2))
            : existing.adCtr;
        existing.adConversionRate =
          (existing.adClicks || 0) > 0
            ? Number((((existing.adConversions || 0) / (existing.adClicks || 1)) * 100).toFixed(2))
            : existing.adConversionRate;
        existing.adDirectRoas =
          (existing.adSpendShare || 0) > 0
            ? Number((((existing.adDirectGmv || 0) / (existing.adSpendShare || 1))).toFixed(2))
            : existing.adDirectRoas;
        existing.adAcos =
          (existing.adRevenue || 0) > 0
            ? Number((((existing.adSpendShare || 0) / (existing.adRevenue || 1)) * 100).toFixed(2))
            : existing.adAcos;
        existing.adCostPerConversion =
          (existing.adConversions || 0) > 0
            ? Math.round((existing.adSpendShare || 0) / (existing.adConversions || 1))
            : existing.adCostPerConversion;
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
  const cpc = clicks > 0 ? Math.round(adSpend / clicks) : 0;
  const directRoas = adSpend > 0 ? directGmv / adSpend : 0;
  const directCir = directGmv > 0 ? (adSpend / directGmv) * 100 : 0;
  const adCartRate = clicks > 0 ? (adCartAdds / clicks) * 100 : 0;
  const adConvRate = clicks > 0 ? (adConversions / clicks) * 100 : 0;
  const costPerConv = adConversions > 0 ? Math.round(adSpend / adConversions) : 0;
  const ctr = impressions > 0 ? (clicks / impressions) * 100 : 0;
  const conversionRate = visitors > 0 ? (totalOrders / visitors) * 100 : 0;
  const repeatPurchaseRate = totalOrders > 0 ? repeatWeightedSum / totalOrders : 0;
  const totalWithCanceled = totalOrders + healthAgg.canceled;
  const mergedCampaigns = Array.from(campaignMap.values());
  inc.paymentMethodBreakdown = Array.from(payAggMap.values()).sort(
    (a, b) => b.orderCount - a.orderCount
  );
  inc.courierBreakdown = Array.from(courierAggMap.values()).sort(
    (a, b) => b.orderCount - a.orderCount
  );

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
      directGmv,
      directRoas: Number(directRoas.toFixed(2)),
      directCir: Number(directCir.toFixed(2)),
      cartAdds: adCartAdds,
      cartRate: Number(adCartRate.toFixed(2)),
      conversions: adConversions,
      directConversions: adDirectConversions,
      conversionRate: Number(adConvRate.toFixed(2)),
      costPerConversion: costPerConv,
      unitsSold: adUnitsSold,
      directUnitsSold: adDirectUnitsSold,
      voucherAmount,
      voucheredSales,
      autoAdSpend,
      autoAdGmv,
      manualAdSpend,
      manualAdGmv,
      campaignCount: mergedCampaigns.length,
      activeCampaignCount: mergedCampaigns.filter((c) => c.status.toLowerCase().includes('berjalan')).length,
    },
    adCampaigns: mergedCampaigns.length > 0 ? mergedCampaigns : undefined,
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
