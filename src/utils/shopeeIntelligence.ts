import {
  AnalysisSettings,
  DailyTrendPoint,
  MonthlyFinancialKPIs,
  ProductMonthlySale,
} from '../types/shopeeAnalytics';
import { formatPercent, formatRupiah } from './shopeeParsers';

const STORAGE_ANALYSIS_SETTINGS_KEY = 'shopee_analytics_settings_v1';

export const DEFAULT_ANALYSIS_SETTINGS: AnalysisSettings = {
  deductionMode: 'mixed',
  manualDeductionPct: 17,
  convHighPct: 10,
  marginLowPct: 10,
  minSalesUnits: 5,
  viewsHigh: 50,
  convLowPct: 2,
  roasMin: 2,
};

export function loadAnalysisSettings(): AnalysisSettings {
  try {
    const raw = localStorage.getItem(STORAGE_ANALYSIS_SETTINGS_KEY);
    if (!raw) return DEFAULT_ANALYSIS_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_ANALYSIS_SETTINGS,
      ...parsed,
    };
  } catch {
    return DEFAULT_ANALYSIS_SETTINGS;
  }
}

export function saveAnalysisSettings(settings: AnalysisSettings): void {
  try {
    localStorage.setItem(STORAGE_ANALYSIS_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export interface EvaluatedProduct extends ProductMonthlySale {
  effectiveFee: number;
  effectiveFeeRate: number;
  effectiveAdSpend: number;
  effectiveNetProfit: number;
  effectiveMarginPct: number;
  effectiveRoas: number;
  effectiveConversionPct: number;
  effectiveSellingPrice: number;
  prevUnitsSold: number | null;
  prevGmv: number | null;
  prevNetProfit: number | null;
  prevMarginPct: number | null;
  profitDelta: number | null;
  isBoncos: boolean;
  isLowMargin: boolean;
  isProfitDrop: boolean;
  isNewProduct: boolean;
  isLoss: boolean;
  canRaisePrice: boolean;
  needsDiscount: boolean;
  recommendation: string;
}

export interface PeriodEvaluationSummary {
  products: EvaluatedProduct[];
  effectiveTotalDeductions: number;
  effectiveActualDeductionPct: number;
  effectiveNetProfit: number;
  effectiveProfitMargin: number;
  boncosCount: number;
  boncosSpendAtRisk: number;
  raisePriceCount: number;
  discountCount: number;
  activeAdsCount: number;
  totalUnitsSold: number;
}

function productLookupKey(p: ProductMonthlySale): string {
  return (p.sku || p.productName).trim().toUpperCase();
}

export function evaluatePeriodWithSettings(
  activePeriod: MonthlyFinancialKPIs | null,
  previousPeriod: MonthlyFinancialKPIs | null,
  settings: AnalysisSettings
): PeriodEvaluationSummary {
  if (!activePeriod) {
    return {
      products: [],
      effectiveTotalDeductions: 0,
      effectiveActualDeductionPct: 0,
      effectiveNetProfit: 0,
      effectiveProfitMargin: 0,
      boncosCount: 0,
      boncosSpendAtRisk: 0,
      raisePriceCount: 0,
      discountCount: 0,
      activeAdsCount: 0,
      totalUnitsSold: 0,
    };
  }

  const periodFallbackFeeRate =
    activePeriod.totalGmv > 0
      ? activePeriod.totalDeductions / activePeriod.totalGmv
      : settings.manualDeductionPct / 100;

  const prevMap = new Map<string, EvaluatedProduct>();
  if (previousPeriod) {
    for (const pr of previousPeriod.products) {
      const feeRate =
        settings.deductionMode === 'manual'
          ? settings.manualDeductionPct / 100
          : pr.actualFeeTotal && pr.gmv > 0
          ? pr.actualFeeTotal / pr.gmv
          : pr.estimatedShopeeFee && pr.gmv > 0
          ? pr.estimatedShopeeFee / pr.gmv
          : settings.deductionMode === 'mixed'
          ? settings.manualDeductionPct / 100
          : periodFallbackFeeRate;
      const fee = Math.round(pr.gmv * feeRate);
      const adSpend = pr.adSpendShare ?? 0;
      const net = pr.gmv - fee - pr.totalHpp - adSpend;
      const marginPct = pr.gmv > 0 ? (net / pr.gmv) * 100 : 0;

      prevMap.set(productLookupKey(pr), {
        ...pr,
        effectiveFee: fee,
        effectiveFeeRate: Number((feeRate * 100).toFixed(2)),
        effectiveAdSpend: adSpend,
        effectiveNetProfit: net,
        effectiveMarginPct: Number(marginPct.toFixed(2)),
        effectiveRoas: pr.roas ?? (adSpend > 0 ? Number(((pr.adRevenue || 0) / adSpend).toFixed(2)) : 0),
        effectiveConversionPct:
          pr.conversionRate ??
          ((pr.views || 0) > 0 ? Number(((pr.unitsSold / (pr.views || 1)) * 100).toFixed(2)) : 0),
        effectiveSellingPrice:
          pr.sellingPrice && pr.sellingPrice > 0
            ? pr.sellingPrice
            : pr.unitsSold > 0
            ? Math.round(pr.gmv / pr.unitsSold)
            : 0,
        prevUnitsSold: null,
        prevGmv: null,
        prevNetProfit: null,
        prevMarginPct: null,
        profitDelta: null,
        isBoncos: false,
        isLowMargin: false,
        isProfitDrop: false,
        isNewProduct: false,
        isLoss: net < 0,
        canRaisePrice: false,
        needsDiscount: false,
        recommendation: '',
      });
    }
  }

  let effectiveTotalDeductions = 0;
  let effectiveNetProfit = 0;
  let boncosCount = 0;
  let boncosSpendAtRisk = 0;
  let raisePriceCount = 0;
  let discountCount = 0;
  let activeAdsCount = 0;
  let totalUnitsSold = 0;

  const evaluated: EvaluatedProduct[] = activePeriod.products.map((prod) => {
    const actualFee =
      prod.actualFeeTotal !== undefined && prod.actualFeeTotal > 0
        ? prod.actualFeeTotal
        : prod.estimatedShopeeFee !== undefined && prod.estimatedShopeeFee > 0
        ? prod.estimatedShopeeFee
        : prod.adminFee !== undefined && prod.adminFee > 0
        ? prod.adminFee
        : 0;

    let effectiveFee = 0;
    if (settings.deductionMode === 'manual') {
      effectiveFee = Math.round(prod.gmv * (settings.manualDeductionPct / 100));
    } else if (settings.deductionMode === 'auto') {
      effectiveFee =
        actualFee > 0 ? actualFee : Math.round(prod.gmv * periodFallbackFeeRate);
    } else {
      // mixed: actual first, fallback manual slider %
      effectiveFee =
        actualFee > 0
          ? actualFee
          : Math.round(prod.gmv * (settings.manualDeductionPct / 100));
    }

    const effectiveFeeRate =
      prod.gmv > 0 ? Number(((effectiveFee / prod.gmv) * 100).toFixed(2)) : settings.manualDeductionPct;
    const effectiveAdSpend = prod.adSpendShare ?? 0;
    const itemNetProfit = Math.round(
      prod.gmv - effectiveFee - prod.totalHpp - effectiveAdSpend
    );
    const effectiveMarginPct =
      prod.gmv > 0 ? Number(((itemNetProfit / prod.gmv) * 100).toFixed(2)) : 0;

    const adRevenue = prod.adRevenue ?? 0;
    const effectiveRoas =
      effectiveAdSpend > 0
        ? Number((adRevenue > 0 ? adRevenue / effectiveAdSpend : prod.roas || 0).toFixed(2))
        : prod.roas || 0;

    const views = prod.views ?? 0;
    const effectiveConversionPct =
      prod.conversionRate !== undefined && prod.conversionRate > 0
        ? Number(prod.conversionRate.toFixed(2))
        : views > 0
        ? Number(((prod.unitsSold / views) * 100).toFixed(2))
        : 0;

    const effectiveSellingPrice =
      prod.sellingPrice && prod.sellingPrice > 0
        ? prod.sellingPrice
        : prod.unitsSold > 0
        ? Math.round(prod.gmv / prod.unitsSold)
        : 0;

    const prev = prevMap.get(productLookupKey(prod));
    const isNewProduct = Boolean(previousPeriod && !prev && prod.unitsSold > 0);
    const profitDelta = prev ? itemNetProfit - prev.effectiveNetProfit : null;
    const isProfitDrop = Boolean(profitDelta !== null && profitDelta < 0);

    const isBoncos = effectiveAdSpend > 0 && effectiveRoas < settings.roasMin;
    const isLowMargin =
      prod.unitsSold >= settings.minSalesUnits && effectiveMarginPct < settings.marginLowPct;
    const isLoss = itemNetProfit < 0;

    const canRaisePrice =
      prod.unitsSold >= settings.minSalesUnits &&
      effectiveConversionPct >= settings.convHighPct &&
      !isLoss;
    const needsDiscount =
      views >= settings.viewsHigh &&
      effectiveConversionPct <= settings.convLowPct;

    if (effectiveAdSpend > 0) activeAdsCount++;
    if (isBoncos) {
      boncosCount++;
      boncosSpendAtRisk += effectiveAdSpend;
    }
    if (canRaisePrice) raisePriceCount++;
    if (needsDiscount) discountCount++;
    totalUnitsSold += prod.unitsSold;
    effectiveTotalDeductions += effectiveFee;

    // Generate concise Indonesian recommendation
    let recommendation = 'Performa stabil. Pertahankan stok dan pantau konsistensi konversi.';
    if (isLoss) {
      recommendation = `Produk merugi (${formatRupiah(itemNetProfit)}). Evaluasi HPP, kurangi beban iklan (${formatRupiah(effectiveAdSpend)}), atau naikkan harga jual.`;
    } else if (isBoncos) {
      recommendation = `Iklan boncos (ROAS ${effectiveRoas.toFixed(2)}x < ${settings.roasMin}x) dengan spend ${formatRupiah(effectiveAdSpend)}. Turunkan bid CPC atau matikan kata kunci non-konversi.`;
    } else if (canRaisePrice) {
      recommendation = `Konversi sangat tinggi (${formatPercent(effectiveConversionPct, 1)}) & laku ${prod.unitsSold} unit. Uji naikkan harga jual 3%–7% untuk maksimalkan margin.`;
    } else if (needsDiscount && prod.unitsSold === 0) {
      recommendation = `Zombie SKU: dilihat ${views}x namun belum terjual. Perbaiki foto utama, judul SEO, atau pasang promo pancingan pembelian pertama.`;
    } else if (needsDiscount) {
      recommendation = `Traffic tinggi (${views} views) tapi konversi rendah (${formatPercent(effectiveConversionPct, 1)}). Tambahkan voucher coret atau bundling aksesoris.`;
    } else if (isLowMargin) {
      recommendation = `Margin tipis (${formatPercent(effectiveMarginPct, 1)} < ${settings.marginLowPct}%). Pertimbangkan naikkan harga jual atau paket hemat 2+ pcs.`;
    }

    return {
      ...prod,
      effectiveFee,
      effectiveFeeRate,
      effectiveAdSpend,
      effectiveNetProfit: itemNetProfit,
      effectiveMarginPct,
      effectiveRoas,
      effectiveConversionPct,
      effectiveSellingPrice,
      prevUnitsSold: prev ? prev.unitsSold : null,
      prevGmv: prev ? prev.gmv : null,
      prevNetProfit: prev ? prev.effectiveNetProfit : null,
      prevMarginPct: prev ? prev.effectiveMarginPct : null,
      profitDelta,
      isBoncos,
      isLowMargin,
      isProfitDrop,
      isNewProduct,
      isLoss,
      canRaisePrice,
      needsDiscount,
      recommendation,
    };
  });

  // Ensure store-level consistency with period adSpend when products don't carry per-SKU adSpendShare
  const sumProdAdSpend = evaluated.reduce((s, p) => s + p.effectiveAdSpend, 0);

  const resolvedTotalDeductions =
    settings.deductionMode === 'auto' && activePeriod.totalDeductions > 0
      ? activePeriod.totalDeductions
      : effectiveTotalDeductions;

  const resolvedNetProfit =
    settings.deductionMode === 'auto' && activePeriod.totalDeductions > 0
      ? activePeriod.netProfit
      : activePeriod.totalGmv -
        resolvedTotalDeductions -
        activePeriod.totalCogs -
        (sumProdAdSpend > 0 ? sumProdAdSpend : activePeriod.adSpend);

  const effectiveActualDeductionPct =
    activePeriod.totalGmv > 0
      ? Number(((resolvedTotalDeductions / activePeriod.totalGmv) * 100).toFixed(2))
      : 0;
  const effectiveProfitMargin =
    activePeriod.totalGmv > 0
      ? Number(((resolvedNetProfit / activePeriod.totalGmv) * 100).toFixed(2))
      : 0;

  return {
    products: evaluated,
    effectiveTotalDeductions: resolvedTotalDeductions,
    effectiveActualDeductionPct,
    effectiveNetProfit: resolvedNetProfit,
    effectiveProfitMargin,
    boncosCount,
    boncosSpendAtRisk,
    raisePriceCount,
    discountCount,
    activeAdsCount,
    totalUnitsSold,
  };
}

export interface ProfitBridgeStep {
  key: 'volume' | 'price' | 'fee' | 'ads' | 'new_products' | 'other';
  label: string;
  delta: number;
}

export interface ProfitBridgeResult {
  prevProfit: number;
  currentProfit: number;
  profitDelta: number;
  revenueDelta: number;
  topMover: EvaluatedProduct | null;
  steps: ProfitBridgeStep[];
}

export function computeProfitBridge(
  activePeriod: MonthlyFinancialKPIs | null,
  previousPeriod: MonthlyFinancialKPIs | null,
  activeEval: PeriodEvaluationSummary,
  settings: AnalysisSettings
): ProfitBridgeResult | null {
  if (!activePeriod || !previousPeriod) return null;

  const prevEval = evaluatePeriodWithSettings(previousPeriod, null, settings);
  const prevProfit = prevEval.effectiveNetProfit;
  const currentProfit = activeEval.effectiveNetProfit;
  const profitDelta = currentProfit - prevProfit;
  const revenueDelta = activePeriod.totalGmv - previousPeriod.totalGmv;

  const prevByKey = new Map<string, EvaluatedProduct>();
  for (const pp of prevEval.products) {
    prevByKey.set(productLookupKey(pp), pp);
  }

  let volumeDelta = 0;
  let priceDelta = 0;
  let feeDelta = 0;
  let adsDelta = 0;
  let newProductsDelta = 0;

  let topMover: EvaluatedProduct | null = null;
  let maxAbsDelta = -1;

  for (const cur of activeEval.products) {
    if (cur.profitDelta !== null && Math.abs(cur.profitDelta) > maxAbsDelta) {
      maxAbsDelta = Math.abs(cur.profitDelta);
      topMover = cur;
    }

    const prev = prevByKey.get(productLookupKey(cur));
    if (!prev) {
      newProductsDelta += cur.effectiveNetProfit;
      continue;
    }

    const prevPrice = prev.unitsSold > 0 ? prev.gmv / prev.unitsSold : cur.effectiveSellingPrice;
    const curPrice = cur.unitsSold > 0 ? cur.gmv / cur.unitsSold : cur.effectiveSellingPrice;
    const prevUnitCogs = prev.unitsSold > 0 ? prev.totalHpp / prev.unitsSold : prev.hppUnit;
    const prevFeeRate = prev.gmv > 0 ? prev.effectiveFee / prev.gmv : settings.manualDeductionPct / 100;
    const prevUnitMarginExAds = prevPrice * (1 - prevFeeRate) - prevUnitCogs;

    volumeDelta += (cur.unitsSold - prev.unitsSold) * prevUnitMarginExAds;
    priceDelta += cur.unitsSold * (curPrice - prevPrice);
    feeDelta += prev.effectiveFee - cur.effectiveFee;
    adsDelta += prev.effectiveAdSpend - cur.effectiveAdSpend;
  }

  // Account for discontinued products + unallocated store ad/deduction variances in "Lain-lain"
  const roundedSteps: ProfitBridgeStep[] = [
    { key: 'volume', label: 'Volume', delta: Math.round(volumeDelta) },
    { key: 'price', label: 'Harga', delta: Math.round(priceDelta) },
    { key: 'fee', label: 'Fee marketplace', delta: Math.round(feeDelta) },
    { key: 'ads', label: 'Iklan', delta: Math.round(adsDelta) },
    { key: 'new_products', label: 'Produk baru', delta: Math.round(newProductsDelta) },
  ];

  const explained = roundedSteps.reduce((s, st) => s + st.delta, 0);
  const otherDelta = Math.round(profitDelta - explained);
  roundedSteps.push({ key: 'other', label: 'Lain-lain', delta: otherDelta });

  return {
    prevProfit,
    currentProfit,
    profitDelta,
    revenueDelta,
    topMover,
    steps: roundedSteps,
  };
}

export interface ParetoAbcRow {
  product: EvaluatedProduct;
  profitSharePct: number;
  cumulativeProfitPct: number;
  abcClass: 'A' | 'B' | 'C';
}

export function computeParetoAbc(products: EvaluatedProduct[]): {
  rows: ParetoAbcRow[];
  top5SharePct: number;
  classCounts: { A: number; B: number; C: number };
} {
  const profitable = [...products]
    .filter((p) => p.effectiveNetProfit > 0)
    .sort((a, b) => b.effectiveNetProfit - a.effectiveNetProfit);
  const totalProfit = profitable.reduce((s, p) => s + p.effectiveNetProfit, 0);

  let cumulative = 0;
  const classCounts = { A: 0, B: 0, C: 0 };

  const rows: ParetoAbcRow[] = profitable.map((product) => {
    const share = totalProfit > 0 ? (product.effectiveNetProfit / totalProfit) * 100 : 0;
    const prevCum = cumulative;
    cumulative += share;
    const abcClass: 'A' | 'B' | 'C' =
      prevCum < 80 ? 'A' : prevCum < 95 ? 'B' : 'C';
    classCounts[abcClass]++;
    return {
      product,
      profitSharePct: Number(share.toFixed(1)),
      cumulativeProfitPct: Number(Math.min(100, cumulative).toFixed(1)),
      abcClass,
    };
  });

  const top5SharePct = rows
    .slice(0, 5)
    .reduce((s, r) => s + r.profitSharePct, 0);

  return {
    rows,
    top5SharePct: Number(top5SharePct.toFixed(1)),
    classCounts,
  };
}

export interface DayOfWeekAverage {
  dayIndex: number; // 0=Senin .. 6=Minggu
  dayName: string;
  avgSales: number;
  avgOrders: number;
  sampleDays: number;
}

const DAY_NAMES_ID = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];

export function computeDayOfWeekAverages(daily: DailyTrendPoint[]): DayOfWeekAverage[] {
  const buckets = Array.from({ length: 7 }, (_, i) => ({
    dayIndex: i,
    dayName: DAY_NAMES_ID[i],
    sumSales: 0,
    sumOrders: 0,
    count: 0,
  }));

  for (const pt of daily) {
    const dt = new Date(pt.date);
    if (Number.isNaN(dt.getTime())) continue;
    const mondayIdx = (dt.getDay() + 6) % 7;
    buckets[mondayIdx].sumSales += pt.sales;
    buckets[mondayIdx].sumOrders += pt.orders;
    buckets[mondayIdx].count++;
  }

  return buckets.map((b) => ({
    dayIndex: b.dayIndex,
    dayName: b.dayName,
    avgSales: b.count > 0 ? Math.round(b.sumSales / b.count) : 0,
    avgOrders: b.count > 0 ? Math.round(b.sumOrders / b.count) : 0,
    sampleDays: b.count,
  }));
}

export interface PriceBandSummary {
  bandLabel: string;
  productCount: number;
  unitsSold: number;
  gmv: number;
  netProfit: number;
  avgMarginPct: number;
}

export function computePriceBands(products: EvaluatedProduct[]): PriceBandSummary[] {
  const defs = [
    { label: '< Rp 25.000', min: 0, max: 25000 },
    { label: 'Rp 25.000 – 45.000', min: 25000, max: 45000 },
    { label: 'Rp 45.000 – 75.000', min: 45000, max: 75000 },
    { label: '> Rp 75.000', min: 75000, max: Number.POSITIVE_INFINITY },
  ];

  return defs.map((d) => {
    const items = products.filter(
      (p) => p.effectiveSellingPrice >= d.min && p.effectiveSellingPrice < d.max && p.unitsSold > 0
    );
    const unitsSold = items.reduce((s, p) => s + p.unitsSold, 0);
    const gmv = items.reduce((s, p) => s + p.gmv, 0);
    const netProfit = items.reduce((s, p) => s + p.effectiveNetProfit, 0);
    const avgMarginPct = gmv > 0 ? Number(((netProfit / gmv) * 100).toFixed(1)) : 0;
    return {
      bandLabel: d.label,
      productCount: items.length,
      unitsSold,
      gmv,
      netProfit,
      avgMarginPct,
    };
  });
}
