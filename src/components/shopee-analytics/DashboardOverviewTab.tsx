import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Check,
  Copy,
  Download,
  Search,
  TrendingDown,
  X,
} from 'lucide-react';
import {
  AnalysisSettings,
  MonthlyFinancialKPIs,
  ProductMonthlySale,
} from '../../types/shopeeAnalytics';
import {
  buildProductTrends,
  computeProfitBridge,
  EvaluatedProduct,
  evaluatePeriodWithSettings,
  PeriodEvaluationSummary,
  productLookupKey,
} from '../../utils/shopeeIntelligence';
import {
  formatCompactRupiah,
  formatNumber,
  formatPercent,
  formatRupiah,
} from '../../utils/shopeeParsers';
import { ProductMiniSparkline, ProductTrendChart } from './ProductTrendVisuals';

interface DashboardOverviewTabProps {
  allPeriods: MonthlyFinancialKPIs[];
  activePeriod: MonthlyFinancialKPIs | null;
  previousPeriod: MonthlyFinancialKPIs | null;
  evaluation: PeriodEvaluationSummary;
  settings: AnalysisSettings;
  onOpenUploadModal: () => void;
  onOpenMasterModal: () => void;
  onGoToProductsAds: () => void;
  onQuickUpdateSkuHpp: (skuItem: ProductMonthlySale, newHppUnit: number) => Promise<void>;
}

interface DonutSlice {
  id: string;
  label: string;
  value: number;
  color: string;
  barClass: string;
}

type TableFilterChip = 'all' | 'with_ads' | 'boncos' | 'low_margin' | 'profit_drop' | 'new_product' | 'loss';
type InsightTabKey = 'raise_price' | 'discount' | 'boncos';
type ProductSortKey =
  | 'profit_desc'
  | 'gmv_desc'
  | 'units_desc'
  | 'margin_desc'
  | 'conv_desc'
  | 'conv_asc'
  | 'ad_spend_desc'
  | 'ad_gmv_desc'
  | 'roas_desc'
  | 'roas_asc'
  | 'profit_gain_desc'
  | 'profit_drop_desc';

function computeDelta(current: number, prev: number | undefined): {
  pct: number;
  hasPrev: boolean;
} {
  if (prev === undefined || prev === 0) {
    return { pct: 0, hasPrev: false };
  }
  return {
    pct: ((current - prev) / Math.abs(prev)) * 100,
    hasPrev: true,
  };
}

export const DashboardOverviewTab: React.FC<DashboardOverviewTabProps> = ({
  allPeriods,
  activePeriod,
  previousPeriod,
  evaluation,
  settings,
  onOpenUploadModal,
  onOpenMasterModal,
  onGoToProductsAds,
  onQuickUpdateSkuHpp,
}) => {
  const [hoveredSliceId, setHoveredSliceId] = useState<string | null>(null);
  const [hoveredBridgeKey, setHoveredBridgeKey] = useState<string | null>(null);
  const [hoveredScatterId, setHoveredScatterId] = useState<string | null>(null);
  const [insightTab, setInsightTab] = useState<InsightTabKey>('raise_price');

  // Product table filter/search/sort state
  const [filterChip, setFilterChip] = useState<TableFilterChip>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<ProductSortKey>('profit_desc');

  // Slide-over drawer state
  const [selectedSkuId, setSelectedSkuId] = useState<string | null>(null);
  const [editingHppValue, setEditingHppValue] = useState<string>('');
  const [savingHpp, setSavingHpp] = useState(false);
  const [copiedRec, setCopiedRec] = useState(false);

  const tableSectionRef = useRef<HTMLDivElement | null>(null);

  const prevEvaluation = useMemo(
    () =>
      previousPeriod
        ? evaluatePeriodWithSettings(previousPeriod, null, settings)
        : null,
    [previousPeriod, settings]
  );

  const profitBridge = useMemo(
    () => computeProfitBridge(activePeriod, previousPeriod, evaluation, settings),
    [activePeriod, previousPeriod, evaluation, settings]
  );

  const trendPeriodsSlice = useMemo(() => {
    if (!activePeriod || allPeriods.length === 0) return [];
    if (activePeriod.periodId.startsWith('YTD-')) {
      return allPeriods.filter((p) => p.year === activePeriod.year);
    }
    return allPeriods.filter((p) => p.periodId <= activePeriod.periodId);
  }, [allPeriods, activePeriod]);

  const productTrends = useMemo(
    () => buildProductTrends(trendPeriodsSlice, settings),
    [trendPeriodsSlice, settings]
  );

  const unmatchedCount = useMemo(() => {
    if (!activePeriod) return 0;
    return activePeriod.products.filter(
      (p) => p.matchedStatus === 'unmatched' || p.hppUnit <= 0
    ).length;
  }, [activePeriod]);

  const breakdownSlices = useMemo<DonutSlice[]>(() => {
    if (!activePeriod) return [];
    const inc = activePeriod.incomeBreakdown;
    const netProfitPositive = Math.max(0, evaluation.effectiveNetProfit);
    const refundVal = inc.refundAmount || 0;
    const amsAndCampaign = (inc.amsCommission || 0) + (inc.campaignFee || 0);
    const taxPph22 = inc.taxPph22 || 0;
    const autoAdIncluded =
      settings.includeAutoAdTopupInDeductions && (inc.autoAdTopup || 0) > 0
        ? inc.autoAdTopup || 0
        : 0;
    const pureOtherFees = Math.max(
      0,
      (inc.otherFees || 0) - amsAndCampaign - taxPph22
    );
    const totalOtherFees =
      (inc.shippingAdjustment || 0) + (inc.sellerVoucher || 0) + pureOtherFees;
    const platformSum =
      (inc.adminFee || 0) +
      (inc.serviceFee || 0) +
      (inc.freeShippingXtra || 0) +
      (inc.cashbackXtra || 0) +
      amsAndCampaign +
      taxPph22 +
      autoAdIncluded +
      totalOtherFees;
    const deductionScale =
      platformSum > 0 && evaluation.effectiveTotalDeductions > 0
        ? evaluation.effectiveTotalDeductions / platformSum
        : 1;

    return [
      {
        id: 'net_profit',
        label: 'Laba Bersih Toko',
        value: netProfitPositive,
        color: '#0d9488',
        barClass: 'bg-teal-600',
      },
      {
        id: 'total_cogs',
        label: 'Total HPP (Modal Produk)',
        value: Math.max(0, activePeriod.totalCogs),
        color: '#475569',
        barClass: 'bg-slate-600',
      },
      {
        id: 'ad_spend',
        label: 'Biaya Iklan Shopee',
        value: Math.max(0, activePeriod.adSpend),
        color: '#e11d48',
        barClass: 'bg-rose-600',
      },
      {
        id: 'refund_amount',
        label: 'Pengembalian Dana (Refund)',
        value: Math.max(0, refundVal),
        color: '#f43f5e',
        barClass: 'bg-rose-400',
      },
      {
        id: 'admin_fee',
        label: 'Biaya Platform (Admin & Proses)',
        value: Math.max(0, Math.round((inc.adminFee || 0) * deductionScale)),
        color: '#d97706',
        barClass: 'bg-amber-600',
      },
      {
        id: 'service_fee',
        label: 'Biaya Layanan & Promo XTRA',
        value: Math.max(0, Math.round((inc.serviceFee || 0) * deductionScale)),
        color: '#4f46e5',
        barClass: 'bg-indigo-600',
      },
      {
        id: 'xtra_programs',
        label: 'Gratis Ongkir XTRA & Cashback',
        value: Math.max(
          0,
          Math.round(((inc.freeShippingXtra || 0) + (inc.cashbackXtra || 0)) * deductionScale)
        ),
        color: '#7c3aed',
        barClass: 'bg-purple-600',
      },
      {
        id: 'ams_campaign_tax',
        label: 'Komisi AMS, Kampanye & PPh 22',
        value: Math.max(
          0,
          Math.round((amsAndCampaign + taxPph22) * deductionScale)
        ),
        color: '#0284c7',
        barClass: 'bg-sky-600',
      },
      {
        id: 'auto_ad_topup_included',
        label: 'Isi Saldo Iklan Otomatis',
        value: Math.max(0, Math.round(autoAdIncluded * deductionScale)),
        color: '#db2777',
        barClass: 'bg-pink-600',
      },
      {
        id: 'other_deductions',
        label: 'Ongkir Netto, Voucher & Lainnya',
        value: Math.max(0, Math.round(totalOtherFees * deductionScale)),
        color: '#2563eb',
        barClass: 'bg-blue-600',
      },
    ].filter((s) => s.value > 0);
  }, [activePeriod, evaluation, settings.includeAutoAdTopupInDeductions]);

  const totalSliceValue = useMemo(
    () => breakdownSlices.reduce((acc, s) => acc + s.value, 0),
    [breakdownSlices]
  );

  // Top 10 by Net Profit for horizontal bar chart
  const top10ProfitProducts = useMemo(() => {
    return [...evaluation.products]
      .sort((a, b) => b.effectiveNetProfit - a.effectiveNetProfit)
      .slice(0, 10);
  }, [evaluation.products]);

  // Ad Spend vs Omzet Iklan Scatter Points
  const scatterProducts = useMemo(() => {
    return evaluation.products.filter((p) => p.effectiveAdSpend > 0);
  }, [evaluation.products]);

  // Actionable Insights lists
  const insightLists = useMemo(() => {
    const raisePrice = evaluation.products
      .filter((p) => p.canRaisePrice)
      .sort((a, b) => b.effectiveConversionPct - a.effectiveConversionPct);
    const discount = evaluation.products
      .filter((p) => p.needsDiscount)
      .sort((a, b) => (b.views || 0) - (a.views || 0));
    const boncos = evaluation.products
      .filter((p) => p.isBoncos)
      .sort((a, b) => b.effectiveAdSpend - a.effectiveAdSpend);
    return { raisePrice, discount, boncos };
  }, [evaluation.products]);

  // Categories for table dropdown
  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const p of evaluation.products) {
      if (p.category) set.add(p.category);
    }
    return Array.from(set).sort();
  }, [evaluation.products]);

  // Quick filter chip counts
  const chipCounts = useMemo(() => {
    return {
      all: evaluation.products.length,
      with_ads: evaluation.products.filter((p) => p.effectiveAdSpend > 0).length,
      boncos: evaluation.products.filter((p) => p.isBoncos).length,
      low_margin: evaluation.products.filter((p) => p.isLowMargin).length,
      profit_drop: evaluation.products.filter((p) => p.isProfitDrop).length,
      new_product: evaluation.products.filter((p) => p.isNewProduct).length,
      loss: evaluation.products.filter((p) => p.isLoss).length,
    };
  }, [evaluation.products]);

  // Filtered & sorted table rows
  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = evaluation.products.filter((p) => {
      if (filterChip === 'with_ads' && p.effectiveAdSpend <= 0) return false;
      if (filterChip === 'boncos' && !p.isBoncos) return false;
      if (filterChip === 'low_margin' && !p.isLowMargin) return false;
      if (filterChip === 'profit_drop' && !p.isProfitDrop) return false;
      if (filterChip === 'new_product' && !p.isNewProduct) return false;
      if (filterChip === 'loss' && !p.isLoss) return false;

      if (categoryFilter !== 'ALL' && p.category !== categoryFilter) return false;
      if (
        q &&
        !p.productName.toLowerCase().includes(q) &&
        !p.sku.toLowerCase().includes(q) &&
        !(p.productCode || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    list.sort((a, b) => {
      switch (sortBy) {
        case 'gmv_desc':
          return b.gmv - a.gmv;
        case 'units_desc':
          return b.unitsSold - a.unitsSold;
        case 'margin_desc':
          return b.effectiveMarginPct - a.effectiveMarginPct;
        case 'conv_desc':
          return b.effectiveConversionPct - a.effectiveConversionPct;
        case 'conv_asc':
          return a.effectiveConversionPct - b.effectiveConversionPct;
        case 'ad_spend_desc':
          return b.effectiveAdSpend - a.effectiveAdSpend;
        case 'ad_gmv_desc':
          return (b.adRevenue || 0) - (a.adRevenue || 0);
        case 'roas_desc':
          return b.effectiveRoas - a.effectiveRoas;
        case 'roas_asc':
          return (a.effectiveAdSpend > 0 ? a.effectiveRoas : Infinity) - (b.effectiveAdSpend > 0 ? b.effectiveRoas : Infinity);
        case 'profit_gain_desc':
          return (b.profitDelta ?? -Infinity) - (a.profitDelta ?? -Infinity);
        case 'profit_drop_desc':
          return (a.profitDelta ?? 0) - (b.profitDelta ?? 0);
        case 'profit_desc':
        default:
          return b.effectiveNetProfit - a.effectiveNetProfit;
      }
    });

    return list;
  }, [evaluation.products, filterChip, categoryFilter, searchQuery, sortBy]);

  const selectedProduct = useMemo(
    () => evaluation.products.find((p) => p.id === selectedSkuId) || null,
    [evaluation.products, selectedSkuId]
  );

  const openProductDrawer = (prod: EvaluatedProduct) => {
    setSelectedSkuId(prod.id);
    setEditingHppValue(String(prod.hppUnit || 0));
    setCopiedRec(false);
  };

  const handleScrollToBoncos = () => {
    setFilterChip(evaluation.boncosCount > 0 ? 'boncos' : 'all');
    setTimeout(() => {
      tableSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
  };

  const handleSaveDrawerHpp = async () => {
    if (!selectedProduct) return;
    const numeric = Math.max(0, Math.round(Number(editingHppValue) || 0));
    setSavingHpp(true);
    try {
      await onQuickUpdateSkuHpp(selectedProduct, numeric);
    } finally {
      setSavingHpp(false);
    }
  };

  const handleCopyRecommendation = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedRec(true);
      setTimeout(() => setCopiedRec(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleDownloadCsv = () => {
    if (!activePeriod) return;
    const headers = [
      'SKU',
      'Kode Produk',
      'Nama Produk',
      'Kategori',
      'Terjual (Unit)',
      'Harga Jual',
      'Omzet (GMV)',
      'HPP Total',
      'Potongan Platform',
      'Biaya Iklan',
      'Omzet Iklan',
      'ROAS',
      'ACOS (%)',
      'Klik Iklan',
      'Konversi Iklan',
      'Net Profit',
      'Margin (%)',
      'Views',
      'Clicks',
      'Cart Adds',
      'Click Rate (%)',
      'Cart Rate (%)',
      'Konversi (%)',
      'Rekomendasi',
    ];
    const escapeCell = (val: string | number) => {
      const s = String(val ?? '').replace(/"/g, '""');
      return `"${s}"`;
    };
    const rows = filteredProducts.map((p) =>
      [
        p.sku,
        p.productCode || p.parentSku,
        p.productName,
        p.category,
        p.unitsSold,
        p.effectiveSellingPrice,
        p.gmv,
        p.totalHpp,
        p.effectiveFee,
        p.effectiveAdSpend,
        p.adRevenue ?? 0,
        p.effectiveRoas.toFixed(2),
        (p.adAcos ?? 0).toFixed(2),
        p.adClicks ?? 0,
        p.adConversions ?? 0,
        p.effectiveNetProfit,
        p.effectiveMarginPct.toFixed(2),
        p.views ?? 0,
        p.clicks ?? 0,
        p.cartAdds ?? 0,
        (p.clickRate ?? 0).toFixed(2),
        (p.cartRate ?? 0).toFixed(2),
        p.effectiveConversionPct.toFixed(2),
        p.recommendation,
      ]
        .map(escapeCell)
        .join(',')
    );
    const csv = '\uFEFF' + [headers.map(escapeCell).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `shopee-produk-${activePeriod.periodId}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (!activePeriod) {
    return (
      <div className="bg-white border border-slate-200/80 rounded-xl p-10 text-center">
        <div className="w-12 h-12 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center mx-auto mb-4">
          <BarChart3 className="w-6 h-6" />
        </div>
        <h3 className="text-lg font-bold text-slate-900">Belum Ada Data Periode Tersimpan</h3>
        <p className="text-sm text-slate-500 max-w-md mx-auto mt-1 mb-6">
          Unggah 5 laporan bulanan Shopee Seller Centre atau impor database cadangan untuk mulai memantau profitabilitas toko Anda.
        </p>
        <button
          type="button"
          onClick={onOpenUploadModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold transition-colors whitespace-nowrap"
        >
          + Upload Bulan Baru
        </button>
      </div>
    );
  }

  const refundAmt = activePeriod.incomeBreakdown.refundAmount || 0;
  const effectiveNetIncome = Math.max(
    0,
    activePeriod.totalGmv - refundAmt - evaluation.effectiveTotalDeductions
  );
  const prevRefundAmt = previousPeriod?.incomeBreakdown.refundAmount || 0;
  const prevEffectiveNetIncome = previousPeriod
    ? Math.max(
        0,
        previousPeriod.totalGmv -
          prevRefundAmt -
          (prevEvaluation?.effectiveTotalDeductions ?? previousPeriod.totalDeductions)
      )
    : undefined;

  const kpiCards = [
    {
      id: 'gmv',
      title: 'Total GMV (Omzet Kotor)',
      value: formatRupiah(activePeriod.totalGmv),
      subtext: `${formatNumber(activePeriod.shopStats.totalOrders)} pesanan siap dikirim`,
      delta: computeDelta(activePeriod.totalGmv, previousPeriod?.totalGmv),
      invertColor: false,
    },
    {
      id: 'net_income',
      title: 'Penghasilan Bersih (Dilepas)',
      value: formatRupiah(effectiveNetIncome),
      subtext:
        (activePeriod.incomeBreakdown.autoAdTopup || 0) > 0 &&
        !settings.includeAutoAdTopupInDeductions
          ? `Dilepas ${formatCompactRupiah(activePeriod.incomeBreakdown.rawDisbursedIncome ?? effectiveNetIncome)} + Auto Top-Up`
          : activePeriod.totalGmv > 0
            ? `${formatPercent((effectiveNetIncome / activePeriod.totalGmv) * 100, 1)} dari GMV`
            : 'Dari laporan Income Shopee',
      delta: computeDelta(effectiveNetIncome, prevEffectiveNetIncome),
      invertColor: false,
    },
    {
      id: 'net_profit',
      title: 'Laba Bersih (Net Profit)',
      value: formatRupiah(evaluation.effectiveNetProfit),
      subtext: 'Net Income - HPP - Biaya Iklan',
      delta: computeDelta(
        evaluation.effectiveNetProfit,
        prevEvaluation?.effectiveNetProfit
      ),
      invertColor: false,
      valueClass:
        evaluation.effectiveNetProfit >= 0 ? 'text-slate-900' : 'text-rose-600',
    },
    {
      id: 'margin',
      title: 'Margin Laba Bersih',
      value: formatPercent(evaluation.effectiveProfitMargin, 2),
      subtext: 'Rasio laba bersih terhadap GMV',
      delta: computeDelta(
        evaluation.effectiveProfitMargin,
        prevEvaluation?.effectiveProfitMargin
      ),
      invertColor: false,
    },
    {
      id: 'deductions',
      title: 'Total Potongan Shopee',
      value: formatRupiah(evaluation.effectiveTotalDeductions),
      subtext: `${formatPercent(evaluation.effectiveActualDeductionPct, 1)} beban platform (${settings.deductionMode})`,
      delta: computeDelta(
        evaluation.effectiveTotalDeductions,
        prevEvaluation?.effectiveTotalDeductions
      ),
      invertColor: true,
    },
    {
      id: 'cogs',
      title: 'Total HPP (Modal Produk)',
      value: formatRupiah(activePeriod.totalCogs),
      subtext: `${formatNumber(activePeriod.products.length)} SKU terjual`,
      delta: computeDelta(activePeriod.totalCogs, previousPeriod?.totalCogs),
      invertColor: true,
    },
    {
      id: 'ad_spend',
      title: 'Biaya Iklan Shopee',
      value: formatRupiah(activePeriod.adSpend),
      subtext: `Omzet Iklan ${formatCompactRupiah(activePeriod.ads.adGmv)}`,
      delta: computeDelta(activePeriod.adSpend, previousPeriod?.adSpend),
      invertColor: true,
    },
    {
      id: 'roas',
      title: 'ROAS Iklan',
      value: `${activePeriod.roas.toFixed(2).replace('.', ',')}x`,
      subtext: `CIR ${formatPercent(activePeriod.ads.cir, 2)} • CPC ${formatRupiah(activePeriod.ads.cpc)}`,
      delta: computeDelta(activePeriod.roas, previousPeriod?.roas),
      invertColor: false,
    },
  ];

  // SVG Donut Geometry
  const radius = 72;
  const circumference = 2 * Math.PI * radius;
  let cumulativeOffset = 0;
  const activeHoveredSlice =
    breakdownSlices.find((s) => s.id === hoveredSliceId) || null;

  // Waterfall SVG Calculations
  const waterfallData = (() => {
    if (!profitBridge) return null;
    const bars: {
      key: string;
      label: string;
      fullLabel: string;
      hint: string;
      start: number;
      end: number;
      delta: number;
      isTotal: boolean;
    }[] = [];

    let running = profitBridge.prevProfit;
    bars.push({
      key: 'prev',
      label: previousPeriod?.label.split(' ')[0] || 'Lalu',
      fullLabel: `Laba ${previousPeriod?.label || 'Bulan Lalu'}`,
      hint: 'Posisi awal laba bersih bulan sebelumnya',
      start: 0,
      end: profitBridge.prevProfit,
      delta: profitBridge.prevProfit,
      isTotal: true,
    });

    for (const step of profitBridge.steps) {
      const next = running + step.delta;
      bars.push({
        key: step.key,
        label: step.shortLabel,
        fullLabel: step.label,
        hint: step.hint,
        start: running,
        end: next,
        delta: step.delta,
        isTotal: false,
      });
      running = next;
    }

    bars.push({
      key: 'curr',
      label: activePeriod.label.split(' ')[0] || 'Kini',
      fullLabel: `Laba ${activePeriod.label}`,
      hint: 'Posisi akhir laba bersih bulan ini',
      start: 0,
      end: profitBridge.currentProfit,
      delta: profitBridge.currentProfit,
      isTotal: true,
    });

    const allPoints = bars.flatMap((b) => [b.start, b.end, 0]);
    const minVal = Math.min(...allPoints);
    const maxVal = Math.max(...allPoints);
    const span = Math.max(1, maxVal - minVal);
    return { bars, minVal, maxVal, span };
  })();

  // Scatter plot bounds
  const scatterBounds = (() => {
    const maxSpend = Math.max(
      100000,
      ...scatterProducts.map((p) => p.effectiveAdSpend)
    );
    const maxRev = Math.max(
      300000,
      ...scatterProducts.map((p) => p.adRevenue || p.effectiveAdSpend * p.effectiveRoas)
    );
    return { maxSpend: maxSpend * 1.12, maxRev: maxRev * 1.12 };
  })();

  const activeInsightRows =
    insightTab === 'raise_price'
      ? insightLists.raisePrice
      : insightTab === 'discount'
      ? insightLists.discount
      : insightLists.boncos;

  return (
    <div className="space-y-6">
      {/* Warnings Banner (Unmatched HPP or Parser Missing Columns) */}
      {(unmatchedCount > 0 || (activePeriod.warnings && activePeriod.warnings.length > 0)) && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-1 text-sm">
              {unmatchedCount > 0 && (
                <p className="font-semibold text-amber-900">
                  {unmatchedCount} SKU pada periode ini belum memiliki HPP di Master Katalog sehingga modal terhitung Rp 0.
                </p>
              )}
              {activePeriod.warnings && activePeriod.warnings.length > 0 && (
                <ul className="list-disc list-inside text-xs text-amber-800 space-y-0.5">
                  {activePeriod.warnings.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          {unmatchedCount > 0 && (
            <button
              type="button"
              onClick={onOpenMasterModal}
              className="px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              Lengkapi Master HPP
            </button>
          )}
        </div>
      )}

      {/* Prioritas Bulan Ini Card */}
      <div className="bg-white border border-slate-200/80 rounded-xl px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
            <span className="font-semibold text-rose-700">Prioritas Bulan Ini</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {evaluation.products.length} produk · {formatNumber(evaluation.totalUnitsSold)} unit ·{' '}
              {evaluation.activeAdsCount} beriklan · Potongan aktual{' '}
              {formatPercent(evaluation.effectiveActualDeductionPct, 1)}
            </span>
          </div>

          <h2 className="text-base sm:text-lg font-bold text-slate-900">
            {evaluation.boncosCount > 0 ? (
              <>
                {evaluation.boncosCount} Produk Iklan Boncos{' '}
                <span className="text-rose-600 font-mono tabular-nums font-semibold">
                  (Spend berisiko {formatRupiah(evaluation.boncosSpendAtRisk)})
                </span>
              </>
            ) : (
              'Tidak Ada Iklan Boncos Terdeteksi'
            )}
          </h2>
          <p className="text-xs text-slate-500">
            Kriteria iklan boncos: spend &gt; Rp 0 dengan ROAS di bawah{' '}
            <span className="font-mono font-semibold text-slate-700">{settings.roasMin}x</span>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 shrink-0">
          <div className="flex items-center divide-x divide-slate-200 text-xs">
            <button
              type="button"
              onClick={() => setInsightTab('raise_price')}
              className="pr-3.5 text-left hover:opacity-80 transition-opacity"
            >
              <span className="block text-[11px] text-slate-500">Harga</span>
              <span className="block text-sm font-bold font-mono tabular-nums text-teal-700">
                {evaluation.raisePriceCount}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setInsightTab('discount')}
              className="px-3.5 text-left hover:opacity-80 transition-opacity"
            >
              <span className="block text-[11px] text-slate-500">Promo</span>
              <span className="block text-sm font-bold font-mono tabular-nums text-amber-700">
                {evaluation.discountCount}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setInsightTab('boncos')}
              className="pl-3.5 text-left hover:opacity-80 transition-opacity"
            >
              <span className="block text-[11px] text-slate-500">Iklan</span>
              <span className="block text-sm font-bold font-mono tabular-nums text-rose-600">
                {evaluation.boncosCount}
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleScrollToBoncos}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <span>
              {evaluation.boncosCount > 0
                ? `Lihat ${evaluation.boncosCount} produk`
                : 'Lihat tabel produk'}
            </span>
            <ArrowDownRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 8 KPI Summary Matrix */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-px bg-slate-200/80 border border-slate-200/80 rounded-xl overflow-hidden">
        {kpiCards.map((card) => {
          const isPositiveDelta = card.delta.pct >= 0;
          const deltaGood = card.invertColor ? !isPositiveDelta : isPositiveDelta;

          return (
            <div
              key={card.id}
              className="bg-white p-4 flex flex-col justify-between gap-2.5 hover:bg-slate-50/50 transition-colors"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-slate-500 truncate">{card.title}</p>
                {card.delta.hasPrev ? (
                  <span
                    className={`inline-flex items-center gap-0.5 text-[11px] font-mono tabular-nums font-semibold shrink-0 ${
                      deltaGood ? 'text-teal-600' : 'text-rose-600'
                    }`}
                  >
                    {isPositiveDelta ? (
                      <ArrowUpRight className="w-3 h-3" />
                    ) : (
                      <ArrowDownRight className="w-3 h-3" />
                    )}
                    {Math.abs(card.delta.pct).toFixed(1).replace('.', ',')}%
                  </span>
                ) : (
                  <span className="text-[11px] text-slate-400 shrink-0">—</span>
                )}
              </div>

              <p
                className={`text-xl font-bold font-mono tabular-nums tracking-tight ${
                  card.valueClass || 'text-slate-900'
                }`}
              >
                {card.value}
              </p>

              <p className="text-[11px] text-slate-500 truncate">{card.subtext}</p>
            </div>
          );
        })}
      </div>

      {/* Kenapa Laba Bulan Ini Berubah? */}
      <div className="bg-white border border-slate-200/80 rounded-xl p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Kenapa Laba Bulan Ini Berubah?
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {previousPeriod
                ? `Ringkasan komponen omzet, modal barang, potongan Shopee, dan iklan antara ${previousPeriod.label} dan ${activePeriod.label}.`
                : 'Ringkasan selisih omzet, modal, potongan Shopee, dan iklan terhadap bulan sebelumnya.'}
            </p>
          </div>
          {previousPeriod && (
            <span className="text-xs font-mono font-medium text-slate-500 self-start md:self-auto shrink-0">
              {previousPeriod.label} → {activePeriod.label}
            </span>
          )}
        </div>

        {profitBridge && waterfallData ? (
          <>
            <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-200/80 border-y border-slate-100 py-3">
              <div className="pb-3 md:pb-0 md:pr-5">
                <p className="text-[11px] font-medium text-slate-500">
                  Selisih Laba Bersih
                </p>
                <p
                  className={`text-lg font-bold font-mono tabular-nums mt-0.5 ${
                    profitBridge.profitDelta >= 0 ? 'text-teal-700' : 'text-rose-600'
                  }`}
                >
                  {profitBridge.profitDelta >= 0 ? '+' : ''}
                  {formatRupiah(profitBridge.profitDelta)}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5 font-mono tabular-nums">
                  {formatCompactRupiah(profitBridge.prevProfit)} →{' '}
                  {formatCompactRupiah(profitBridge.currentProfit)}
                </p>
              </div>

              <div className="py-3 md:py-0 md:px-5">
                <p className="text-[11px] font-medium text-slate-500">
                  Produk Paling Berpengaruh
                </p>
                {profitBridge.topMover ? (
                  <button
                    type="button"
                    onClick={() => openProductDrawer(profitBridge.topMover!)}
                    className="text-left group w-full mt-0.5"
                  >
                    <p className="text-sm font-bold text-slate-900 group-hover:text-teal-700 truncate">
                      {profitBridge.topMover.productName}
                    </p>
                    {profitBridge.topMoverIsMom ? (
                      <p
                        className={`text-xs font-mono tabular-nums font-semibold mt-0.5 ${
                          (profitBridge.topMover.profitDelta ?? 0) >= 0
                            ? 'text-teal-600'
                            : 'text-rose-600'
                        }`}
                      >
                        {(profitBridge.topMover.profitDelta ?? 0) >= 0 ? '+' : ''}
                        {formatRupiah(profitBridge.topMover.profitDelta ?? 0)} vs bulan lalu
                      </p>
                    ) : (
                      <p className="text-xs font-mono tabular-nums font-semibold mt-0.5 text-teal-600">
                        {formatRupiah(profitBridge.topMover.effectiveNetProfit)} (laba tertinggi bulan ini)
                      </p>
                    )}
                  </button>
                ) : (
                  <p className="text-xs text-slate-500 mt-1">Belum ada data produk</p>
                )}
              </div>

              <div className="pt-3 md:pt-0 md:pl-5">
                <p className="text-[11px] font-medium text-slate-500">
                  Selisih Omzet (GMV)
                </p>
                <p
                  className={`text-lg font-bold font-mono tabular-nums mt-0.5 ${
                    profitBridge.revenueDelta >= 0 ? 'text-teal-700' : 'text-rose-600'
                  }`}
                >
                  {profitBridge.revenueDelta >= 0 ? '+' : ''}
                  {formatRupiah(profitBridge.revenueDelta)}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5 font-mono tabular-nums">
                  {formatCompactRupiah(previousPeriod?.totalGmv ?? 0)} →{' '}
                  {formatCompactRupiah(activePeriod.totalGmv)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left: Clean Waterfall Chart */}
              <div className="lg:col-span-7 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span>Alur perubahan dari laba bulan lalu ke bulan ini</span>
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2 h-2 rounded-xs bg-teal-600" />
                      Menambah laba
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2 h-2 rounded-xs bg-rose-600" />
                      Mengurangi laba
                    </span>
                  </div>
                </div>

                <div className="overflow-x-auto pb-1">
                  <div className="min-w-[520px]">
                    <svg viewBox="0 0 680 245" className="w-full h-60 overflow-visible">
                      {(() => {
                        const chartTop = 32;
                        const chartBottom = 190;
                        const chartHeight = chartBottom - chartTop;
                        const { minVal, span } = waterfallData;
                        const yOf = (val: number) =>
                          chartBottom - ((val - minVal) / span) * chartHeight;
                        const zeroY = yOf(0);
                        const colWidth = 680 / waterfallData.bars.length;
                        const barWidth = Math.min(54, colWidth * 0.54);

                        return (
                          <>
                            {/* Zero baseline */}
                            <line
                              x1={10}
                              x2={670}
                              y1={zeroY}
                              y2={zeroY}
                              stroke="#cbd5e1"
                              strokeDasharray="3 3"
                            />
                            <text
                              x={10}
                              y={Math.max(12, zeroY - 4)}
                              className="fill-slate-400 text-[9px] font-mono"
                            >
                              Rp 0
                            </text>

                            {waterfallData.bars.map((bar, idx) => {
                              const xCenter = idx * colWidth + colWidth / 2;
                              const xLeft = xCenter - barWidth / 2;
                              const yStart = yOf(bar.start);
                              const yEnd = yOf(bar.end);
                              const rectY = Math.min(yStart, yEnd);
                              const rectH = Math.max(4, Math.abs(yEnd - yStart));
                              const isHovered = hoveredBridgeKey === bar.key;
                              const isNegativeBar = bar.delta < 0;

                              const fill = bar.isTotal
                                ? bar.key === 'curr'
                                  ? '#0f766e'
                                  : '#334155'
                                : bar.delta >= 0
                                ? '#0d9488'
                                : '#e11d48';

                              const nextBar = waterfallData.bars[idx + 1];
                              const connectorY = yEnd;
                              const labelY = isNegativeBar
                                ? Math.min(208, rectY + rectH + 13)
                                : Math.max(14, rectY - 7);

                              return (
                                <g
                                  key={bar.key}
                                  onMouseEnter={() => setHoveredBridgeKey(bar.key)}
                                  onMouseLeave={() => setHoveredBridgeKey(null)}
                                  className="cursor-pointer"
                                >
                                  {nextBar && (
                                    <line
                                      x1={xLeft + barWidth}
                                      x2={(idx + 1) * colWidth + colWidth / 2 - barWidth / 2}
                                      y1={connectorY}
                                      y2={connectorY}
                                      stroke="#cbd5e1"
                                      strokeWidth="1"
                                      strokeDasharray="3 3"
                                    />
                                  )}

                                  <rect
                                    x={xLeft}
                                    y={rectY}
                                    width={barWidth}
                                    height={rectH}
                                    rx={4}
                                    fill={fill}
                                    opacity={hoveredBridgeKey && !isHovered ? 0.45 : 1}
                                  />

                                  <text
                                    x={xCenter}
                                    y={labelY}
                                    textAnchor="middle"
                                    className={`text-[10px] font-mono font-semibold ${
                                      bar.isTotal
                                        ? 'fill-slate-800'
                                        : isNegativeBar
                                        ? 'fill-rose-700'
                                        : 'fill-teal-700'
                                    }`}
                                  >
                                    {bar.isTotal
                                      ? formatCompactRupiah(bar.delta)
                                      : `${bar.delta >= 0 ? '+' : ''}${formatCompactRupiah(bar.delta)}`}
                                  </text>

                                  <text
                                    x={xCenter}
                                    y={228}
                                    textAnchor="middle"
                                    className="fill-slate-600 text-[11px] font-semibold"
                                  >
                                    {bar.label}
                                  </text>
                                </g>
                              );
                            })}
                          </>
                        );
                      })()}
                    </svg>
                  </div>
                </div>

                {hoveredBridgeKey && (
                  <div className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs inline-flex flex-wrap items-center gap-2 font-mono tabular-nums">
                    {(() => {
                      const b = waterfallData.bars.find((x) => x.key === hoveredBridgeKey);
                      if (!b) return null;
                      return (
                        <>
                          <span className="font-sans font-semibold">{b.fullLabel}:</span>
                          <span>
                            {!b.isTotal && b.delta >= 0 ? '+' : ''}
                            {formatRupiah(b.delta)}
                          </span>
                          <span className="font-sans text-slate-300 text-[11px]">
                            ({b.hint})
                          </span>
                        </>
                      );
                    })()}
                  </div>
                )}
              </div>

              {/* Right: Clear 4-Step Breakdown List */}
              <div className="lg:col-span-5 border border-slate-200/80 rounded-xl divide-y divide-slate-100 bg-slate-50/40">
                <div className="px-4 py-2.5 flex items-center justify-between text-[11px] font-semibold text-slate-500">
                  <span>Rincian Perubahan per Komponen</span>
                  <span>Dampak ke Laba</span>
                </div>

                {profitBridge.steps.map((step) => {
                  const isGood = step.delta >= 0;
                  const isHighlighted = hoveredBridgeKey === step.key;
                  return (
                    <div
                      key={step.key}
                      onMouseEnter={() => setHoveredBridgeKey(step.key)}
                      onMouseLeave={() => setHoveredBridgeKey(null)}
                      className={`px-4 py-2.5 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                        isHighlighted ? 'bg-teal-50/70' : 'hover:bg-white'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-800">{step.label}</p>
                        <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
                          {formatCompactRupiah(step.prevValue)} → {formatCompactRupiah(step.currValue)}
                        </p>
                        <p className="text-[10px] text-slate-400 truncate mt-0.5">{step.hint}</p>
                      </div>
                      <span
                        className={`text-xs font-mono tabular-nums font-bold shrink-0 ${
                          isGood ? 'text-teal-700' : 'text-rose-600'
                        }`}
                      >
                        {step.delta >= 0 ? '+' : ''}
                        {formatRupiah(step.delta)}
                      </span>
                    </div>
                  );
                })}

                <div className="px-4 py-2.5 bg-white rounded-b-xl flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-700">Total Perubahan Laba</span>
                  <span
                    className={`font-mono tabular-nums font-bold ${
                      profitBridge.profitDelta >= 0 ? 'text-teal-700' : 'text-rose-600'
                    }`}
                  >
                    {profitBridge.profitDelta >= 0 ? '+' : ''}
                    {formatRupiah(profitBridge.profitDelta)}
                  </span>
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200/70 text-xs text-slate-600">
            Perbandingan laba membutuhkan minimal 2 bulan laporan tersimpan. Pilih bulan kedua atau lebih baru untuk melihat rincian perubahan laba dibanding bulan sebelumnya.
          </div>
        )}
      </div>

      {/* Middle Section: Interactive Donut + Fee & Cost Structure Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-slate-200/80 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Komposisi Alokasi GMV</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Distribusi omzet kotor ke laba bersih, modal HPP, iklan, dan potongan platform.
            </p>
          </div>

          <div className="my-5 flex flex-col items-center justify-center relative">
            <svg viewBox="0 0 200 200" className="w-52 h-52 -rotate-90">
              <circle
                cx="100"
                cy="100"
                r={radius}
                fill="none"
                stroke="#f1f5f9"
                strokeWidth="24"
              />
              {breakdownSlices.map((slice) => {
                const ratio = totalSliceValue > 0 ? slice.value / totalSliceValue : 0;
                const segLength = ratio * circumference;
                const dashArray = `${Math.max(0, segLength - 1.5)} ${circumference}`;
                const dashOffset = -cumulativeOffset;
                cumulativeOffset += segLength;
                const isHovered = hoveredSliceId === slice.id;

                return (
                  <circle
                    key={slice.id}
                    cx="100"
                    cy="100"
                    r={radius}
                    fill="none"
                    stroke={slice.color}
                    strokeWidth={isHovered ? 28 : 24}
                    strokeDasharray={dashArray}
                    strokeDashoffset={dashOffset}
                    className="transition-all duration-150 cursor-pointer"
                    onMouseEnter={() => setHoveredSliceId(slice.id)}
                    onMouseLeave={() => setHoveredSliceId(null)}
                  />
                );
              })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-6">
              <span className="text-[11px] font-medium text-slate-500 truncate max-w-[120px]">
                {activeHoveredSlice ? activeHoveredSlice.label : 'Net Margin'}
              </span>
              <span className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                {activeHoveredSlice
                  ? formatCompactRupiah(activeHoveredSlice.value)
                  : formatPercent(evaluation.effectiveProfitMargin, 1)}
              </span>
              {activeHoveredSlice && totalSliceValue > 0 && (
                <span className="text-[11px] font-mono tabular-nums text-slate-500">
                  {formatPercent((activeHoveredSlice.value / totalSliceValue) * 100, 1)}
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-x-4 gap-y-2 pt-3 border-t border-slate-100">
            {breakdownSlices.map((slice) => (
              <div
                key={slice.id}
                onMouseEnter={() => setHoveredSliceId(slice.id)}
                onMouseLeave={() => setHoveredSliceId(null)}
                className={`flex items-center justify-between gap-2 text-xs py-0.5 cursor-pointer transition-opacity ${
                  hoveredSliceId && hoveredSliceId !== slice.id ? 'opacity-50' : 'opacity-100'
                }`}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: slice.color }}
                  />
                  <span className="text-slate-600 truncate">{slice.label}</span>
                </div>
                <span className="font-mono tabular-nums font-semibold text-slate-800 shrink-0">
                  {totalSliceValue > 0
                    ? `${((slice.value / totalSliceValue) * 100).toFixed(1).replace('.', ',')}%`
                    : '0%'}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200/80 rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Rincian Potongan &amp; Profitabilitas</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Proporsi tiap komponen biaya terhadap GMV ({formatRupiah(activePeriod.totalGmv)})
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums font-medium text-slate-500 shrink-0">
              {activePeriod.label}
            </span>
          </div>

          <div className="space-y-3.5">
            {breakdownSlices.map((slice) => {
              const pctOfGmv =
                activePeriod.totalGmv > 0 ? (slice.value / activePeriod.totalGmv) * 100 : 0;
              return (
                <div key={slice.id} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-700">{slice.label}</span>
                    <div className="flex items-center gap-3 font-mono tabular-nums shrink-0">
                      <span className="text-slate-500">{formatPercent(pctOfGmv, 1)}</span>
                      <span className="font-semibold text-slate-900 w-28 text-right">
                        {formatRupiah(slice.value)}
                      </span>
                    </div>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${slice.barClass}`}
                      style={{ width: `${Math.min(100, Math.max(1, pctOfGmv))}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <p className="text-slate-500">Pengunjung</p>
              <p className="font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                {formatNumber(activePeriod.shopStats.visitors)}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Konversi Toko</p>
              <p className="font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                {formatPercent(activePeriod.shopStats.conversionRate, 2)}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Repeat Buyer</p>
              <p className="font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                {formatPercent(activePeriod.shopStats.repeatPurchaseRate, 1)}
              </p>
            </div>
            <div>
              <p className="text-slate-500">AOV / Pesanan</p>
              <p className="font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                {formatRupiah(
                  activePeriod.shopStats.totalOrders > 0
                    ? activePeriod.totalGmv / activePeriod.shopStats.totalOrders
                    : 0
                )}
              </p>
            </div>
          </div>

          {/* Extended Shopee Laporan Penghasilan Audit Details */}
          {(() => {
            const inc = activePeriod.incomeBreakdown;
            const hasExtendedIncome =
              (inc.autoAdTopup || 0) > 0 ||
              (inc.amsCommission || 0) > 0 ||
              (inc.taxPph22 || 0) > 0 ||
              (inc.platformAdminFee || 0) > 0 ||
              (inc.adjustmentTotal || 0) > 0 ||
              (inc.paymentMethodBreakdown?.length || 0) > 0 ||
              (inc.courierBreakdown?.length || 0) > 0;
            if (!hasExtendedIncome) return null;

            return (
              <div className="mt-5 pt-4 border-t border-slate-100 space-y-4">
                {/* Separated Auto Ad Top-up & Disbursed Reconciliation */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  {(inc.autoAdTopup || 0) > 0 && (
                    <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-800">
                          Isi Saldo Iklan Otomatis
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {settings.includeAutoAdTopupInDeductions
                            ? 'Disertakan ke Total Potongan Shopee'
                            : 'Dipisahkan agar tidak double-count dengan Biaya Iklan'}
                        </p>
                      </div>
                      <span className="font-mono tabular-nums font-bold text-rose-600 shrink-0">
                        {formatRupiah(inc.autoAdTopup || 0)}
                      </span>
                    </div>
                  )}

                  {(inc.rawDisbursedIncome || 0) > 0 && (
                    <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-800">
                          Total Dilepas Shopee (Rekening)
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {inc.sellerUsername ? `Akun: ${inc.sellerUsername}` : 'Sesuai baris 3. Total yang Dilepas'}
                        </p>
                      </div>
                      <span className="font-mono tabular-nums font-bold text-blue-700 shrink-0">
                        {formatRupiah(inc.rawDisbursedIncome || 0)}
                      </span>
                    </div>
                  )}
                </div>

                {/* Exact Itemized Shopee Fees */}
                {((inc.platformAdminFee || 0) > 0 ||
                  (inc.platformProcessFee || 0) > 0 ||
                  (inc.amsCommission || 0) > 0 ||
                  (inc.taxPph22 || 0) > 0) && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2 text-[11px] bg-slate-50/50 border border-slate-200/70 rounded-lg p-3">
                    {(inc.platformAdminFee || 0) > 0 && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">Biaya Admin</span>
                        <span className="font-mono tabular-nums font-semibold text-slate-800">
                          {formatRupiah(inc.platformAdminFee || 0)}
                        </span>
                      </div>
                    )}
                    {(inc.platformProcessFee || 0) > 0 && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">Biaya Proses</span>
                        <span className="font-mono tabular-nums font-semibold text-slate-800">
                          {formatRupiah(inc.platformProcessFee || 0)}
                        </span>
                      </div>
                    )}
                    {(inc.freeShippingXtra || 0) > 0 && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">Gratis Ongkir XTRA</span>
                        <span className="font-mono tabular-nums font-semibold text-slate-800">
                          {formatRupiah(inc.freeShippingXtra)}
                        </span>
                      </div>
                    )}
                    {(inc.serviceFee || 0) > 0 && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">Layanan Promo XTRA</span>
                        <span className="font-mono tabular-nums font-semibold text-slate-800">
                          {formatRupiah(inc.serviceFee)}
                        </span>
                      </div>
                    )}
                    {(inc.amsCommission || 0) > 0 && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">Komisi AMS</span>
                        <span className="font-mono tabular-nums font-semibold text-slate-800">
                          {formatRupiah(inc.amsCommission || 0)}
                        </span>
                      </div>
                    )}
                    {(inc.taxPph22 || 0) > 0 && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">Pajak PPh 22</span>
                        <span className="font-mono tabular-nums font-semibold text-slate-800">
                          {formatRupiah(inc.taxPph22 || 0)}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {/* Block 2: Ringkasan Penyesuaian */}
                {((inc.adjustmentTotal || 0) > 0 || (inc.adjustments?.length || 0) > 0) && (
                  <div className="border border-amber-200/80 bg-amber-50/40 rounded-lg p-3 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-amber-900">
                        Ringkasan Penyesuaian ({inc.adjustments?.length || 0} transaksi)
                      </span>
                      <span className="font-mono tabular-nums font-bold text-rose-700">
                        {formatRupiah(inc.adjustmentNet ?? -(inc.adjustmentTotal || 0))}
                      </span>
                    </div>
                    {inc.adjustments && inc.adjustments.length > 0 && (
                      <div className="space-y-1 text-[11px] text-slate-700 max-h-28 overflow-y-auto">
                        {inc.adjustments.map((adj, idx) => (
                          <div
                            key={`${adj.orderNo}_${idx}`}
                            className="flex items-center justify-between gap-2 border-t border-amber-200/50 pt-1"
                          >
                            <span className="truncate">
                              <span className="font-mono text-slate-500 mr-1.5">{adj.date}</span>
                              {adj.type}
                              {adj.orderNo ? (
                                <span className="font-mono text-slate-500 ml-1.5">#{adj.orderNo}</span>
                              ) : null}
                            </span>
                            <span className="font-mono tabular-nums font-semibold text-rose-700 shrink-0">
                              {formatRupiah(adj.amount)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Block 5 Order Distributions: Payment Method & Courier */}
                {((inc.paymentMethodBreakdown?.length || 0) > 0 ||
                  (inc.courierBreakdown?.length || 0) > 0) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
                    {inc.paymentMethodBreakdown && inc.paymentMethodBreakdown.length > 0 && (
                      <div className="border border-slate-200/70 rounded-lg p-2.5 space-y-1.5">
                        <p className="font-semibold text-slate-700">
                          Metode Pembayaran ({formatNumber(inc.orderCount || 0)} order)
                        </p>
                        <div className="space-y-1 max-h-24 overflow-y-auto">
                          {inc.paymentMethodBreakdown.slice(0, 5).map((pm) => (
                            <div key={pm.method} className="flex items-center justify-between gap-2">
                              <span className="text-slate-600 truncate">{pm.method}</span>
                              <span className="font-mono tabular-nums text-slate-900 font-semibold shrink-0">
                                {formatNumber(pm.orderCount)}x
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    {inc.courierBreakdown && inc.courierBreakdown.length > 0 && (
                      <div className="border border-slate-200/70 rounded-lg p-2.5 space-y-1.5">
                        <p className="font-semibold text-slate-700">
                          Kurir Pengiriman ({formatNumber(inc.orderCount || 0)} order)
                        </p>
                        <div className="space-y-1 max-h-24 overflow-y-auto">
                          {inc.courierBreakdown.slice(0, 5).map((cr) => (
                            <div key={cr.courier} className="flex items-center justify-between gap-2">
                              <span className="text-slate-600 truncate">{cr.courier}</span>
                              <span className="font-mono tabular-nums text-slate-900 font-semibold shrink-0">
                                {formatNumber(cr.orderCount)}x
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      </div>

      {/* Visualizations Row: Top 10 Net Profit Bar + Ad Spend vs Omzet Scatter */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Top 10 Produk by Net Profit */}
        <div className="lg:col-span-6 bg-white border border-slate-200/80 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Top 10 Produk by Net Profit</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Klik baris produk untuk membuka detail unit economics &amp; rekomendasi.
              </p>
            </div>
            <span className="text-xs font-mono text-slate-500 shrink-0">
              {top10ProfitProducts.length} SKU
            </span>
          </div>

          <div className="space-y-2.5">
            {(() => {
              const maxAbs = Math.max(
                1,
                ...top10ProfitProducts.map((p) => Math.abs(p.effectiveNetProfit))
              );
              return top10ProfitProducts.map((prod, idx) => {
                const widthPct = Math.max(
                  4,
                  (Math.abs(prod.effectiveNetProfit) / maxAbs) * 100
                );
                return (
                  <button
                    key={prod.id}
                    type="button"
                    onClick={() => openProductDrawer(prod)}
                    className="w-full text-left group p-2 rounded-lg hover:bg-slate-50 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs mb-1">
                      <span className="font-medium text-slate-800 group-hover:text-teal-700 truncate">
                        <span className="font-mono text-slate-400 mr-1.5">{idx + 1}.</span>
                        {prod.productName}
                      </span>
                      <span
                        className={`font-mono tabular-nums font-semibold shrink-0 ${
                          prod.effectiveNetProfit >= 0 ? 'text-teal-700' : 'text-rose-600'
                        }`}
                      >
                        {formatCompactRupiah(prod.effectiveNetProfit)} ({formatPercent(prod.effectiveMarginPct, 1)})
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          prod.effectiveNetProfit >= 0 ? 'bg-teal-600' : 'bg-rose-600'
                        }`}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </button>
                );
              });
            })()}
            {top10ProfitProducts.length === 0 && (
              <p className="text-xs text-slate-500 py-8 text-center">
                Belum ada data produk pada periode ini.
              </p>
            )}
          </div>
        </div>

        {/* Ad Spend vs Omzet Iklan Scatter Plot */}
        <div className="lg:col-span-6 bg-white border border-slate-200/80 rounded-xl p-5 flex flex-col justify-between space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Ad Spend vs Omzet Iklan (Zona ROAS)</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Pemetaan efisiensi iklan per SKU terhadap garis batas ROAS {settings.roasMin}x &amp; 3x.
              </p>
            </div>
            <div className="flex items-center gap-2 text-[11px] font-medium shrink-0">
              <span className="inline-flex items-center gap-1 text-rose-700">
                <span className="w-2 h-2 rounded-full bg-rose-600" /> &lt;{settings.roasMin}x
              </span>
              <span className="inline-flex items-center gap-1 text-amber-700">
                <span className="w-2 h-2 rounded-full bg-amber-500" /> {settings.roasMin}–3x
              </span>
              <span className="inline-flex items-center gap-1 text-teal-700">
                <span className="w-2 h-2 rounded-full bg-teal-600" /> &gt;3x
              </span>
            </div>
          </div>

          {scatterProducts.length > 0 ? (
            <div className="relative">
              <svg viewBox="0 0 480 270" className="w-full h-64">
                {(() => {
                  const padL = 56;
                  const padR = 18;
                  const padT = 16;
                  const padB = 34;
                  const w = 480 - padL - padR;
                  const h = 270 - padT - padB;
                  const { maxSpend, maxRev } = scatterBounds;

                  const xOf = (spend: number) => padL + (spend / maxSpend) * w;
                  const yOf = (rev: number) => padT + h - (rev / maxRev) * h;

                  const lineEndpoint = (roasTarget: number) => {
                    const spendAtMaxRev = maxRev / Math.max(0.1, roasTarget);
                    const s = Math.min(maxSpend, spendAtMaxRev);
                    const r = s * roasTarget;
                    return { x2: xOf(s), y2: yOf(r) };
                  };

                  const lineRoasMin = lineEndpoint(settings.roasMin);
                  const lineRoas3 = lineEndpoint(Math.max(3, settings.roasMin + 1));

                  return (
                    <>
                      {/* Grid */}
                      {[0.25, 0.5, 0.75, 1].map((t) => {
                        const gy = padT + h - t * h;
                        return (
                          <g key={t}>
                            <line
                              x1={padL}
                              x2={padL + w}
                              y1={gy}
                              y2={gy}
                              stroke="#f1f5f9"
                            />
                            <text
                              x={padL - 6}
                              y={gy + 3}
                              textAnchor="end"
                              className="fill-slate-400 text-[9px] font-mono"
                            >
                              {formatCompactRupiah(maxRev * t)}
                            </text>
                          </g>
                        );
                      })}

                      {/* Axes */}
                      <line x1={padL} x2={padL + w} y1={padT + h} y2={padT + h} stroke="#cbd5e1" />
                      <line x1={padL} x2={padL} y1={padT} y2={padT + h} stroke="#cbd5e1" />

                      {/* Diagonal ROAS Reference Lines */}
                      <line
                        x1={padL}
                        y1={padT + h}
                        x2={lineRoasMin.x2}
                        y2={lineRoasMin.y2}
                        stroke="#e11d48"
                        strokeWidth="1.2"
                        strokeDasharray="4 3"
                      />
                      <text
                        x={Math.min(padL + w - 26, lineRoasMin.x2 - 4)}
                        y={Math.max(padT + 10, lineRoasMin.y2 - 4)}
                        className="fill-rose-600 text-[9px] font-mono font-semibold"
                      >
                        {settings.roasMin}x
                      </text>

                      <line
                        x1={padL}
                        y1={padT + h}
                        x2={lineRoas3.x2}
                        y2={lineRoas3.y2}
                        stroke="#0d9488"
                        strokeWidth="1.2"
                        strokeDasharray="4 3"
                      />
                      <text
                        x={Math.min(padL + w - 24, lineRoas3.x2 + 4)}
                        y={Math.max(padT + 12, lineRoas3.y2 + 8)}
                        className="fill-teal-700 text-[9px] font-mono font-semibold"
                      >
                        {Math.max(3, settings.roasMin + 1)}x
                      </text>

                      {/* Data Dots */}
                      {scatterProducts.map((p) => {
                        const adRev = p.adRevenue || p.effectiveAdSpend * p.effectiveRoas;
                        const cx = xOf(p.effectiveAdSpend);
                        const cy = yOf(adRev);
                        const color =
                          p.effectiveRoas < settings.roasMin
                            ? '#e11d48'
                            : p.effectiveRoas <= 3
                            ? '#d97706'
                            : '#0d9488';
                        const isHovered = hoveredScatterId === p.id;
                        return (
                          <circle
                            key={p.id}
                            cx={cx}
                            cy={cy}
                            r={isHovered ? 7.5 : 5.5}
                            fill={color}
                            fillOpacity={0.85}
                            stroke="#ffffff"
                            strokeWidth="1.5"
                            className="cursor-pointer transition-all"
                            onMouseEnter={() => setHoveredScatterId(p.id)}
                            onMouseLeave={() => setHoveredScatterId(null)}
                            onClick={() => openProductDrawer(p)}
                          />
                        );
                      })}

                      <text
                        x={padL + w / 2}
                        y={264}
                        textAnchor="middle"
                        className="fill-slate-500 text-[10px] font-medium"
                      >
                        Biaya Iklan (Max {formatCompactRupiah(maxSpend)}) →
                      </text>
                    </>
                  );
                })()}
              </svg>

              {(() => {
                const hovered = scatterProducts.find((p) => p.id === hoveredScatterId);
                if (!hovered) return null;
                return (
                  <div className="mt-1 px-3 py-2 rounded-lg bg-slate-900 text-white text-xs flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold truncate max-w-[220px]">
                      {hovered.productName}
                    </span>
                    <span className="font-mono tabular-nums text-slate-200">
                      Spend {formatCompactRupiah(hovered.effectiveAdSpend)} • Omzet{' '}
                      {formatCompactRupiah(
                        hovered.adRevenue || hovered.effectiveAdSpend * hovered.effectiveRoas
                      )}{' '}
                      • ROAS {hovered.effectiveRoas.toFixed(2)}x
                    </span>
                  </div>
                );
              })()}
            </div>
          ) : (
            <div className="py-12 text-center text-xs text-slate-500 bg-slate-50 rounded-lg border border-slate-200/60">
              Belum ada SKU dengan data biaya iklan per produk pada periode ini.
            </div>
          )}
        </div>
      </div>

      {/* Actionable Insights (3 Tabs) */}
      <div className="bg-white border border-slate-200/80 rounded-xl p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Actionable Insights
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Rekomendasi otomatis berdasarkan konversi, views, margin, dan performa ROAS tiap SKU.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-lg self-start">
            <button
              type="button"
              onClick={() => setInsightTab('raise_price')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                insightTab === 'raise_price'
                  ? 'bg-white text-teal-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>Naikkan Harga</span>
              <span className="font-mono tabular-nums text-[11px] opacity-75">
                {insightLists.raisePrice.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setInsightTab('discount')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                insightTab === 'discount'
                  ? 'bg-white text-amber-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>Turunkan Harga / Diskon</span>
              <span className="font-mono tabular-nums text-[11px] opacity-75">
                {insightLists.discount.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setInsightTab('boncos')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                insightTab === 'boncos'
                  ? 'bg-white text-rose-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>Iklan Boncos</span>
              <span className="font-mono tabular-nums text-[11px] opacity-75">
                {insightLists.boncos.length}
              </span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 pr-3">Produk</th>
                <th className="py-2.5 px-3 text-right">Terjual</th>
                <th className="py-2.5 px-3 text-right">Harga Jual</th>
                <th className="py-2.5 px-3 text-right">Funnel &amp; Konversi</th>
                <th className="py-2.5 px-3 text-right">Spend / ROAS</th>
                <th className="py-2.5 pl-3">Aksi Disarankan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {activeInsightRows.slice(0, 8).map((prod) => (
                <tr
                  key={prod.id}
                  onClick={() => openProductDrawer(prod)}
                  className="hover:bg-slate-50 cursor-pointer transition-colors"
                >
                  <td className="py-2.5 pr-3 max-w-[230px]">
                    <div className="font-semibold text-slate-900 truncate">{prod.productName}</div>
                    <div className="text-[11px] font-mono text-slate-500">{prod.sku}</div>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                    {formatNumber(prod.unitsSold)} pcs
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800">
                    {formatRupiah(prod.effectiveSellingPrice)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                    <span className="font-semibold text-slate-800">
                      {formatPercent(prod.effectiveConversionPct, 1)}
                    </span>
                    <span className="text-slate-400 mx-1">·</span>
                    <span className="text-slate-700">{formatNumber(prod.views || 0)} views</span>
                    <span className="block text-[11px] text-slate-500">
                      Klik {formatNumber(prod.clicks || 0)} · Keranjang {formatNumber(prod.cartAdds || 0)}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                    <span className="text-slate-700">
                      {formatCompactRupiah(prod.effectiveAdSpend)}
                    </span>
                    <span
                      className={`block text-[11px] font-semibold ${
                        prod.isBoncos ? 'text-rose-600' : 'text-teal-700'
                      }`}
                    >
                      {prod.effectiveAdSpend > 0
                        ? `ROAS ${prod.effectiveRoas.toFixed(2)}x`
                        : 'Non-Iklan'}
                    </span>
                  </td>
                  <td className="py-2.5 pl-3 text-slate-600 max-w-xs">
                    <p className="line-clamp-2">{prod.recommendation}</p>
                  </td>
                </tr>
              ))}
              {activeInsightRows.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-slate-500">
                    Tidak ada SKU yang masuk kriteria kategori insight ini pada pengaturan threshold saat ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Upgraded Product Performance Table */}
      <div
        ref={tableSectionRef}
        className="bg-white border border-slate-200/80 rounded-xl p-5 space-y-4 scroll-mt-24"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Performa &amp; Profitabilitas Semua Produk ({filteredProducts.length} SKU)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Klik baris mana saja untuk membuka laci unit economics, detail iklan produk, perbandingan MoM, dan edit HPP cepat.
              {(activePeriod.ads.autoAdSpend || 0) > 0 && (
                <span>
                  {' '}Catatan: {formatRupiah(activePeriod.ads.autoAdSpend || 0)} Iklan Produk Otomatis dicatat di level toko.
                </span>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Download CSV
            </button>
            <button
              type="button"
              onClick={onGoToProductsAds}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-700 text-xs font-semibold transition-colors whitespace-nowrap"
            >
              Buka Tab Produk &amp; Iklan →
            </button>
          </div>
        </div>

        {/* Quick Filter Chips */}
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: 'Semua', count: chipCounts.all },
              { id: 'with_ads', label: 'Beriklan', count: chipCounts.with_ads },
              { id: 'boncos', label: 'Iklan boncos', count: chipCounts.boncos },
              { id: 'low_margin', label: 'Margin tipis', count: chipCounts.low_margin },
              { id: 'profit_drop', label: 'Profit turun', count: chipCounts.profit_drop },
              { id: 'new_product', label: 'Produk baru', count: chipCounts.new_product },
              { id: 'loss', label: 'Rugi', count: chipCounts.loss },
            ] as { id: TableFilterChip; label: string; count: number }[]
          ).map((chip) => {
            const active = filterChip === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setFilterChip(chip.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-teal-600 border-teal-600 text-white'
                    : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <span>{chip.label}</span>
                <span
                  className={`font-mono tabular-nums text-[11px] ${
                    active ? 'text-teal-100' : 'text-slate-400'
                  }`}
                >
                  {chip.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search, Category & Sort Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <div className="sm:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama produk, SKU, atau Kode Produk..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 bg-white text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
            />
          </div>

          <div className="sm:col-span-3">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
            >
              <option value="ALL">Semua Kategori</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-4">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as ProductSortKey)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
            >
              <option value="profit_desc">Urutkan: Profit Tertinggi</option>
              <option value="gmv_desc">Urutkan: Omzet Tertinggi</option>
              <option value="units_desc">Urutkan: Terjual Terbanyak</option>
              <option value="margin_desc">Urutkan: Margin Tertinggi</option>
              <option value="conv_desc">Urutkan: Konversi Tertinggi</option>
              <option value="conv_asc">Urutkan: Konversi Terendah</option>
              <option value="ad_spend_desc">Urutkan: Spend Iklan Tertinggi</option>
              <option value="ad_gmv_desc">Urutkan: Omzet Iklan Tertinggi</option>
              <option value="roas_desc">Urutkan: ROAS Tertinggi</option>
              <option value="roas_asc">Urutkan: ROAS Terendah (Beriklan)</option>
              <option value="profit_gain_desc">Urutkan: Tren Profit Naik Terbesar</option>
              <option value="profit_drop_desc">Urutkan: Profit Drop Terbesar</option>
            </select>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 pr-3">SKU &amp; Produk</th>
                <th className="py-2.5 px-3 text-right">Terjual</th>
                <th className="py-2.5 px-3 text-right">Omzet (GMV)</th>
                <th className="py-2.5 px-3 text-right">HPP &amp; Fee</th>
                <th className="py-2.5 px-3 text-right">Iklan &amp; ROAS</th>
                <th className="py-2.5 px-3 text-right">Funnel &amp; Konversi</th>
                <th className="py-2.5 px-3 text-right">Tren ({trendPeriodsSlice.length} Bln)</th>
                <th className="py-2.5 pl-3 text-right">Net Profit &amp; Margin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredProducts.map((prod) => (
                <tr
                  key={prod.id}
                  onClick={() => openProductDrawer(prod)}
                  className="hover:bg-teal-50/40 cursor-pointer transition-colors"
                >
                  <td className="py-3 pr-3 max-w-[260px]">
                    <div className="font-semibold text-slate-900 truncate">{prod.productName}</div>
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mt-0.5 text-[11px] text-slate-500">
                      <span className="font-mono">{prod.sku}</span>
                      {prod.productCode && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">{prod.productCode}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>{prod.category}</span>
                      {prod.isBoncos && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-rose-600">Iklan boncos</span>
                        </>
                      )}
                      {prod.isLoss && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-rose-700">Rugi</span>
                        </>
                      )}
                      {prod.isNewProduct && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-blue-600">Baru</span>
                        </>
                      )}
                    </div>
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                    {formatNumber(prod.unitsSold)} pcs
                    <span className="block text-[11px] text-slate-400">
                      @{formatCompactRupiah(prod.effectiveSellingPrice)}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                    {formatRupiah(prod.gmv)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                    <span className="text-slate-700">{formatCompactRupiah(prod.totalHpp)}</span>
                    <span className="block text-[11px] text-slate-400">
                      Fee {formatCompactRupiah(prod.effectiveFee)} ({formatPercent(prod.effectiveFeeRate, 1)})
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                    {prod.effectiveAdSpend > 0 ? (
                      <>
                        <span className="font-semibold text-rose-600">
                          {formatCompactRupiah(prod.effectiveAdSpend)}
                        </span>
                        <span className="text-slate-400 mx-1">·</span>
                        <span
                          className={`font-semibold ${
                            prod.isBoncos ? 'text-rose-600' : 'text-teal-700'
                          }`}
                        >
                          {prod.effectiveRoas.toFixed(2).replace('.', ',')}x
                        </span>
                        <span className="block text-[11px] text-slate-500">
                          Omzet {formatCompactRupiah(prod.adRevenue || 0)}
                          {prod.adAcos ? ` · ACOS ${formatPercent(prod.adAcos, 1)}` : ''}
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="text-slate-400">—</span>
                        <span className="block text-[11px] text-slate-400">Organik</span>
                      </>
                    )}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                    <span className="font-semibold text-slate-800">
                      {formatPercent(prod.effectiveConversionPct, 1)}
                    </span>
                    <span className="text-slate-400 mx-1">·</span>
                    <span className="text-slate-700">{formatNumber(prod.views || 0)} views</span>
                    <span className="block text-[11px] text-slate-400">
                      Klik {formatNumber(prod.clicks || 0)} · Keranjang {formatNumber(prod.cartAdds || 0)}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right whitespace-nowrap">
                    <ProductMiniSparkline
                      trend={productTrends.byKey.get(productLookupKey(prod))}
                      metric="netProfit"
                    />
                  </td>
                  <td className="py-3 pl-3 text-right font-mono tabular-nums whitespace-nowrap">
                    <span
                      className={`font-bold ${
                        prod.effectiveNetProfit >= 0 ? 'text-teal-700' : 'text-rose-600'
                      }`}
                    >
                      {formatRupiah(prod.effectiveNetProfit)}
                    </span>
                    <div className="flex items-center justify-end gap-1.5 text-[11px]">
                      <span className="text-slate-500">
                        {formatPercent(prod.effectiveMarginPct, 1)}
                      </span>
                      {prod.profitDelta !== null && (
                        <span
                          className={
                            prod.profitDelta >= 0 ? 'text-teal-600' : 'text-rose-600'
                          }
                        >
                          ({prod.profitDelta >= 0 ? '+' : ''}
                          {formatCompactRupiah(prod.profitDelta)})
                        </span>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {filteredProducts.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500">
                    Tidak ada produk yang cocok dengan filter aktif.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Right-Side Slide-Over Product Detail Drawer */}
      {selectedProduct && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setSelectedSkuId(null)}
          />
          <aside className="relative z-10 w-full max-w-lg bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col">
            {/* Drawer Header */}
            <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="text-[11px] font-mono font-semibold text-teal-700">
                  {selectedProduct.sku} · {selectedProduct.category}
                </span>
                <h3 className="text-base font-bold text-slate-900 mt-1 leading-snug">
                  {selectedProduct.productName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSkuId(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 shrink-0"
                aria-label="Tutup detail produk"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Drawer Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* 4 Headline Metrics */}
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/70">
                  <p className="text-[11px] text-slate-500">Total Profit</p>
                  <p
                    className={`text-base font-bold font-mono tabular-nums mt-0.5 ${
                      selectedProduct.effectiveNetProfit >= 0
                        ? 'text-teal-700'
                        : 'text-rose-600'
                    }`}
                  >
                    {formatRupiah(selectedProduct.effectiveNetProfit)}
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/70">
                  <p className="text-[11px] text-slate-500">Margin</p>
                  <p className="text-base font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                    {formatPercent(selectedProduct.effectiveMarginPct, 2)}
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/70">
                  <p className="text-[11px] text-slate-500">ROAS Iklan</p>
                  <p
                    className={`text-base font-bold font-mono tabular-nums mt-0.5 ${
                      selectedProduct.isBoncos ? 'text-rose-600' : 'text-slate-900'
                    }`}
                  >
                    {selectedProduct.effectiveAdSpend > 0
                      ? `${selectedProduct.effectiveRoas.toFixed(2)}x`
                      : 'Non-Iklan'}
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/70">
                  <p className="text-[11px] text-slate-500">Konversi</p>
                  <p className="text-base font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                    {formatPercent(selectedProduct.effectiveConversionPct, 2)}
                  </p>
                </div>
              </div>

              {/* Bridge Profit / Unit */}
              <div className="rounded-xl border border-slate-200 p-4 space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Bridge Profit / Unit
                </h4>
                {(() => {
                  const qty = Math.max(1, selectedProduct.unitsSold);
                  const priceUnit = selectedProduct.effectiveSellingPrice;
                  const feeUnit = Math.round(selectedProduct.effectiveFee / qty);
                  const hppUnit = selectedProduct.hppUnit;
                  const adsUnit = Math.round(selectedProduct.effectiveAdSpend / qty);
                  const netUnit = Math.round(selectedProduct.effectiveNetProfit / qty);
                  return (
                    <div className="space-y-1.5 text-xs font-mono tabular-nums">
                      <div className="flex justify-between">
                        <span className="font-sans text-slate-600">Harga Jual / unit</span>
                        <span className="font-semibold text-slate-900">
                          {formatRupiah(priceUnit)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="font-sans text-slate-600">
                          − Fee Shopee ({formatPercent(selectedProduct.effectiveFeeRate, 1)})
                        </span>
                        <span className="text-amber-700">-{formatRupiah(feeUnit)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="font-sans text-slate-600">− Modal HPP / unit</span>
                        <span className="text-slate-700">-{formatRupiah(hppUnit)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="font-sans text-slate-600">− Beban Iklan / unit</span>
                        <span className="text-rose-600">-{formatRupiah(adsUnit)}</span>
                      </div>
                      <div className="pt-2 border-t border-slate-200 flex justify-between font-bold">
                        <span className="font-sans text-slate-900">= Net Profit / unit</span>
                        <span className={netUnit >= 0 ? 'text-teal-700' : 'text-rose-600'}>
                          {formatRupiah(netUnit)}
                        </span>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {(selectedProduct.effectiveAdSpend > 0 || (selectedProduct.adImpressions || 0) > 0) && (
                <div className="rounded-xl border border-slate-200 p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Performa Iklan Produk Ini
                    </h4>
                    <span className="text-[11px] font-semibold text-slate-600">
                      {selectedProduct.adCampaignStatus || 'Berjalan'}
                      {selectedProduct.adBiddingMode ? ` · ${selectedProduct.adBiddingMode}` : ''}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-xs font-mono tabular-nums">
                    <div className="p-2 rounded-lg bg-slate-50">
                      <p className="font-sans text-[11px] text-slate-500">Biaya Iklan</p>
                      <p className="font-bold text-rose-600 mt-0.5">
                        {formatRupiah(selectedProduct.effectiveAdSpend)}
                      </p>
                    </div>
                    <div className="p-2 rounded-lg bg-slate-50">
                      <p className="font-sans text-[11px] text-slate-500">Omzet Iklan</p>
                      <p className="font-bold text-teal-700 mt-0.5">
                        {formatRupiah(selectedProduct.adRevenue || 0)}
                      </p>
                    </div>
                    <div className="p-2 rounded-lg bg-slate-50">
                      <p className="font-sans text-[11px] text-slate-500">ACOS / Direct ROAS</p>
                      <p className="font-semibold text-slate-900 mt-0.5">
                        {formatPercent(selectedProduct.adAcos || 0, 1)} · {(selectedProduct.adDirectRoas || 0).toFixed(2)}x
                      </p>
                    </div>
                    <div className="p-2 rounded-lg bg-slate-50">
                      <p className="font-sans text-[11px] text-slate-500">Dilihat / Klik</p>
                      <p className="font-semibold text-slate-900 mt-0.5">
                        {formatNumber(selectedProduct.adImpressions || 0)} / {formatNumber(selectedProduct.adClicks || 0)}
                      </p>
                    </div>
                    <div className="p-2 rounded-lg bg-slate-50">
                      <p className="font-sans text-[11px] text-slate-500">CTR / CR Iklan</p>
                      <p className="font-semibold text-slate-900 mt-0.5">
                        {formatPercent(selectedProduct.adCtr || 0, 2)} / {formatPercent(selectedProduct.adConversionRate || 0, 1)}
                      </p>
                    </div>
                    <div className="p-2 rounded-lg bg-slate-50">
                      <p className="font-sans text-[11px] text-slate-500">Konv / Terjual</p>
                      <p className="font-semibold text-slate-900 mt-0.5">
                        {formatNumber(selectedProduct.adConversions || 0)} / {formatNumber(selectedProduct.adUnitsSold || 0)} pcs
                      </p>
                    </div>
                  </div>
                  {(selectedProduct.adDirectGmv || selectedProduct.adVoucheredSales || selectedProduct.adCartAdds) ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-[11px] text-slate-500 font-mono tabular-nums">
                      <span>Keranjang Iklan: {formatNumber(selectedProduct.adCartAdds || 0)}</span>
                      <span>Langsung: {formatCompactRupiah(selectedProduct.adDirectGmv || 0)}</span>
                      <span>Vouchered: {formatCompactRupiah(selectedProduct.adVoucheredSales || 0)}</span>
                    </div>
                  ) : null}
                </div>
              )}

              {/* Quick Edit HPP */}
              <div className="rounded-xl border border-slate-200 p-4 space-y-2">
                <label className="block text-xs font-bold text-slate-700">
                  Edit Cepat HPP / Unit (Master Katalog)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    value={editingHppValue}
                    onChange={(e) => setEditingHppValue(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-lg border border-slate-200 text-xs font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
                  />
                  <button
                    type="button"
                    disabled={savingHpp}
                    onClick={handleSaveDrawerHpp}
                    className="px-3.5 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold transition-colors disabled:opacity-50 whitespace-nowrap"
                  >
                    {savingHpp ? 'Menyimpan...' : 'Simpan HPP'}
                  </button>
                </div>
              </div>

              {/* Bulan Lalu vs Bulan Ini + Tren Historis Produk */}
              <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Tren Produk ({trendPeriodsSlice.length} Bulan)
                  </h4>
                  <span className="text-[11px] font-mono text-slate-500">
                    {selectedProduct.prevUnitsSold !== null ? 'MoM Aktif' : 'Periode Tunggal'}
                  </span>
                </div>

                {selectedProduct.prevUnitsSold !== null && (
                  <div className="grid grid-cols-2 gap-3 text-xs pb-3 border-b border-slate-100">
                    <div>
                      <p className="text-slate-500">Terjual (MoM)</p>
                      <p className="font-mono font-semibold text-slate-900 mt-0.5">
                        {formatNumber(selectedProduct.prevUnitsSold)} →{' '}
                        {formatNumber(selectedProduct.unitsSold)} pcs
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Omzet (MoM)</p>
                      <p className="font-mono font-semibold text-slate-900 mt-0.5">
                        {formatCompactRupiah(selectedProduct.prevGmv || 0)} →{' '}
                        {formatCompactRupiah(selectedProduct.gmv)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Net Profit (MoM)</p>
                      <p className="font-mono font-semibold text-slate-900 mt-0.5">
                        {formatCompactRupiah(selectedProduct.prevNetProfit || 0)} →{' '}
                        {formatCompactRupiah(selectedProduct.effectiveNetProfit)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Margin (MoM)</p>
                      <p className="font-mono font-semibold text-slate-900 mt-0.5">
                        {formatPercent(selectedProduct.prevMarginPct || 0, 1)} →{' '}
                        {formatPercent(selectedProduct.effectiveMarginPct, 1)}
                      </p>
                    </div>
                  </div>
                )}

                {(() => {
                  const drawerTrend = productTrends.byKey.get(
                    productLookupKey(selectedProduct)
                  );
                  if (!drawerTrend) {
                    return (
                      <p className="text-xs text-slate-500">
                        Belum ada data tren historis untuk SKU ini.
                      </p>
                    );
                  }
                  return (
                    <ProductTrendChart
                      trend={drawerTrend}
                      compact
                      showMonthlyTable={drawerTrend.points.length > 1}
                    />
                  );
                })()}
              </div>

              {/* Funnel & Traffic Metrics */}
              <div className="rounded-xl border border-slate-200 p-4 space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Funnel &amp; Retensi SKU
                </h4>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="p-2 rounded-lg bg-slate-50">
                    <p className="text-[11px] text-slate-500">Views</p>
                    <p className="text-xs font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                      {formatNumber(selectedProduct.views || 0)}
                    </p>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-50">
                    <p className="text-[11px] text-slate-500">Clicks</p>
                    <p className="text-xs font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                      {formatNumber(selectedProduct.clicks || 0)}
                    </p>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-50">
                    <p className="text-[11px] text-slate-500">Cart Adds</p>
                    <p className="text-xs font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                      {formatNumber(selectedProduct.cartAdds || 0)}
                    </p>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-50">
                    <p className="text-[11px] text-slate-500">Click Rate</p>
                    <p className="text-xs font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                      {formatPercent(
                        selectedProduct.clickRate ??
                          ((selectedProduct.views || 0) > 0
                            ? ((selectedProduct.clicks || 0) / (selectedProduct.views || 1)) * 100
                            : 0),
                        1
                      )}
                    </p>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-50">
                    <p className="text-[11px] text-slate-500">Cart Rate</p>
                    <p className="text-xs font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                      {formatPercent(
                        selectedProduct.cartRate ??
                          ((selectedProduct.clicks || 0) > 0
                            ? ((selectedProduct.cartAdds || 0) / (selectedProduct.clicks || 1)) * 100
                            : 0),
                        1
                      )}
                    </p>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-50">
                    <p className="text-[11px] text-slate-500">Repeat</p>
                    <p className="text-xs font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                      {formatPercent(selectedProduct.repeatRate || 0, 1)}
                    </p>
                  </div>
                </div>
              </div>

              {/* Automated Recommendation Box */}
              <div className="rounded-xl bg-teal-50/70 border border-teal-200 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-teal-900 flex items-center gap-1.5">
                    <TrendingDown className="w-3.5 h-3.5 text-teal-700" />
                    Rekomendasi Otomatis
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyRecommendation(selectedProduct.recommendation)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-teal-200 hover:bg-teal-50 text-[11px] font-semibold text-teal-800 transition-colors"
                  >
                    {copiedRec ? (
                      <>
                        <Check className="w-3 h-3 text-teal-600" />
                        Tersalin
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        Salin rekomendasi
                      </>
                    )}
                  </button>
                </div>
                <p className="text-xs text-teal-950 leading-relaxed">
                  {selectedProduct.recommendation}
                </p>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};
