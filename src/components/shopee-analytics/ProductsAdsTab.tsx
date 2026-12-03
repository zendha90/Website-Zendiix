import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  Download,
  Edit3,
  Loader2,
  Megaphone,
  Search,
  Store,
  Upload,
  X,
} from 'lucide-react';
import {
  AdCampaignItem,
  AnalysisSettings,
  MonthlyFinancialKPIs,
  ProductMonthlySale,
} from '../../types/shopeeAnalytics';
import {
  buildProductTrends,
  EvaluatedProduct,
  evaluatePeriodWithSettings,
  productLookupKey,
  ProductTrendSummary,
} from '../../utils/shopeeIntelligence';
import {
  formatCompactRupiah,
  formatNumber,
  formatPercent,
  formatRupiah,
  triggerFileDownload,
} from '../../utils/shopeeParsers';
import { ProductMiniSparkline, ProductTrendChart } from './ProductTrendVisuals';

interface ProductsAdsTabProps {
  allPeriods: MonthlyFinancialKPIs[];
  activePeriod: MonthlyFinancialKPIs | null;
  settings: AnalysisSettings;
  onQuickUpdateSkuHpp: (skuItem: ProductMonthlySale, newHppUnit: number) => Promise<void>;
  onImportAdsFile?: (file: File) => Promise<void>;
}

type SortKey =
  | 'gmv'
  | 'unitsSold'
  | 'effectiveAdSpend'
  | 'effectiveRoas'
  | 'totalHpp'
  | 'effectiveNetProfit'
  | 'effectiveMarginPct';

type AdSortKey =
  | 'spend_desc'
  | 'gmv_desc'
  | 'roas_desc'
  | 'roas_asc'
  | 'clicks_desc'
  | 'conv_desc'
  | 'acos_desc';

export const ProductsAdsTab: React.FC<ProductsAdsTabProps> = ({
  allPeriods,
  activePeriod,
  settings,
  onQuickUpdateSkuHpp,
  onImportAdsFile,
}) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'matched' | 'fuzzy' | 'unmatched'>('ALL');
  const [adProductFilter, setAdProductFilter] = useState<'ALL' | 'with_ads' | 'boncos' | 'organic'>('ALL');
  const [sortKey, setSortKey] = useState<SortKey>('gmv');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [pageSize, setPageSize] = useState<number>(25);
  const [page, setPage] = useState<number>(1);

  const [adSearch, setAdSearch] = useState('');
  const [adStatusFilter, setAdStatusFilter] = useState<'ALL' | 'Berjalan' | 'Dijeda' | 'Berakhir' | 'boncos'>('ALL');
  const [adSortKey, setAdSortKey] = useState<AdSortKey>('spend_desc');
  const [importingAds, setImportingAds] = useState(false);
  const adsFileInputRef = useRef<HTMLInputElement | null>(null);

  const [editingRowId, setEditingRowId] = useState<string | null>(null);
  const [editingHppValue, setEditingHppValue] = useState<string>('');
  const [savingRowId, setSavingRowId] = useState<string | null>(null);
  const [trendDrawerItem, setTrendDrawerItem] = useState<{
    product: EvaluatedProduct;
    trend: ProductTrendSummary | undefined;
  } | null>(null);

  const previousPeriod = useMemo(() => {
    if (!activePeriod || activePeriod.periodId.startsWith('YTD-')) return null;
    const sorted = [...allPeriods].sort((a, b) => a.periodId.localeCompare(b.periodId));
    const idx = sorted.findIndex((p) => p.periodId === activePeriod.periodId);
    return idx > 0 ? sorted[idx - 1] : null;
  }, [allPeriods, activePeriod]);

  const evaluation = useMemo(
    () => evaluatePeriodWithSettings(activePeriod, previousPeriod, settings),
    [activePeriod, previousPeriod, settings]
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

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const p of evaluation.products) {
      if (p.category) set.add(p.category);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [evaluation.products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return evaluation.products
      .filter((p) => {
        if (categoryFilter !== 'ALL' && p.category !== categoryFilter) return false;
        if (statusFilter === 'matched' && p.matchedStatus !== 'exact' && p.matchedStatus !== 'normalized') {
          return false;
        }
        if (statusFilter === 'fuzzy' && p.matchedStatus !== 'fuzzy') return false;
        if (statusFilter === 'unmatched' && p.matchedStatus !== 'unmatched' && p.hppUnit > 0) {
          return false;
        }
        if (adProductFilter === 'with_ads' && p.effectiveAdSpend <= 0) return false;
        if (adProductFilter === 'boncos' && !p.isBoncos) return false;
        if (adProductFilter === 'organic' && p.effectiveAdSpend > 0) return false;
        if (!q) return true;
        return (
          p.productName.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.parentSku.toLowerCase().includes(q) ||
          (p.productCode || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const diff = (a[sortKey] as number) - (b[sortKey] as number);
        return sortDir === 'asc' ? diff : -diff;
      });
  }, [evaluation.products, search, categoryFilter, statusFilter, adProductFilter, sortKey, sortDir]);

  const campaigns: AdCampaignItem[] = useMemo(
    () => activePeriod?.adCampaigns || [],
    [activePeriod?.adCampaigns]
  );

  const filteredCampaigns = useMemo(() => {
    const q = adSearch.trim().toLowerCase();
    const list = campaigns.filter((c) => {
      if (adStatusFilter === 'Berjalan' && !c.status.toLowerCase().includes('berjalan')) return false;
      if (adStatusFilter === 'Dijeda' && !c.status.toLowerCase().includes('dijeda')) return false;
      if (adStatusFilter === 'Berakhir' && !c.status.toLowerCase().includes('berakhir')) return false;
      if (adStatusFilter === 'boncos' && !(c.adSpend > 0 && c.roas < settings.roasMin)) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.productCode.toLowerCase().includes(q) ||
        (c.matchedProductName || '').toLowerCase().includes(q) ||
        (c.matchedProductSku || '').toLowerCase().includes(q)
      );
    });

    return list.sort((a, b) => {
      switch (adSortKey) {
        case 'gmv_desc':
          return b.adGmv - a.adGmv;
        case 'roas_desc':
          return b.roas - a.roas;
        case 'roas_asc':
          return a.roas - b.roas;
        case 'clicks_desc':
          return b.clicks - a.clicks;
        case 'conv_desc':
          return b.conversions - a.conversions;
        case 'acos_desc':
          return b.acos - a.acos;
        case 'spend_desc':
        default:
          return b.adSpend - a.adSpend;
      }
    });
  }, [campaigns, adSearch, adStatusFilter, adSortKey, settings.roasMin]);

  const totalPages = useMemo(() => {
    if (pageSize <= 0) return 1;
    return Math.max(1, Math.ceil(filteredProducts.length / pageSize));
  }, [filteredProducts.length, pageSize]);

  const currentPageRows = useMemo(() => {
    if (pageSize <= 0) return filteredProducts;
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * pageSize;
    return filteredProducts.slice(start, start + pageSize);
  }, [filteredProducts, page, pageSize, totalPages]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  };

  const handleAdsFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onImportAdsFile) return;
    setImportingAds(true);
    try {
      await onImportAdsFile(file);
    } finally {
      setImportingAds(false);
    }
  };

  const handleExportCsv = () => {
    if (!activePeriod) return;
    const headers = [
      'SKU',
      'Kode Produk',
      'Nama Produk',
      'Kategori',
      'Unit Terjual',
      'GMV (Rp)',
      'HPP Satuan (Rp)',
      'Total HPP (Rp)',
      'Potongan Platform (Rp)',
      'Biaya Iklan (Rp)',
      'Omzet Iklan (Rp)',
      'ROAS',
      'ACOS (%)',
      'Klik Iklan',
      'Konversi Iklan',
      'Net Profit (Rp)',
      'Margin (%)',
      'Status HPP',
    ];
    const escapeCell = (val: unknown) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const rows = filteredProducts.map((p) =>
      [
        p.sku,
        p.productCode || p.parentSku,
        p.productName,
        p.category,
        p.unitsSold,
        p.gmv,
        p.hppUnit,
        p.totalHpp,
        p.effectiveFee,
        p.effectiveAdSpend,
        p.adRevenue || 0,
        p.effectiveRoas.toFixed(2),
        (p.adAcos || 0).toFixed(2),
        p.adClicks || 0,
        p.adConversions || 0,
        p.effectiveNetProfit,
        p.effectiveMarginPct.toFixed(2),
        p.matchedStatus,
      ]
        .map(escapeCell)
        .join(',')
    );
    const csv = '\uFEFF' + [headers.map(escapeCell).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    triggerFileDownload(blob, `shopee-profitabilitas-produk-${activePeriod.periodId}.csv`);
  };

  const handleExportCampaignsCsv = () => {
    if (!activePeriod || filteredCampaigns.length === 0) return;
    const headers = [
      'Urutan',
      'Nama Iklan',
      'Status',
      'Jenis Iklan',
      'Kode Produk',
      'Mode Bidding',
      'Dilihat',
      'Jumlah Klik',
      'CTR (%)',
      'Tambah ke Keranjang',
      'Konversi',
      'Konversi Langsung',
      'Tingkat Konversi (%)',
      'Biaya per Konversi',
      'Produk Terjual',
      'Terjual Langsung',
      'Omzet Penjualan',
      'Penjualan Langsung',
      'Biaya Iklan',
      'ROAS',
      'ROAS Langsung',
      'ACOS (%)',
      'Voucher Amount',
      'Vouchered Sales',
      'Produk Terkait',
    ];
    const escapeCell = (val: unknown) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const rows = filteredCampaigns.map((c) =>
      [
        c.order ?? '',
        c.name,
        c.status,
        c.adType,
        c.productCode || '-',
        c.biddingMode,
        c.impressions,
        c.clicks,
        c.ctr.toFixed(2),
        c.cartAdds,
        c.conversions,
        c.directConversions,
        c.conversionRate.toFixed(2),
        c.costPerConversion.toFixed(2),
        c.unitsSold,
        c.directUnitsSold,
        c.adGmv,
        c.directGmv,
        c.adSpend,
        c.roas.toFixed(2),
        c.directRoas.toFixed(2),
        c.acos.toFixed(2),
        c.voucherAmount,
        c.voucheredSales,
        c.matchedProductName || '',
      ]
        .map(escapeCell)
        .join(',')
    );
    const csv = '\uFEFF' + [headers.map(escapeCell).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    triggerFileDownload(blob, `shopee-kampanye-iklan-${activePeriod.periodId}.csv`);
  };

  const startEditHpp = (prod: EvaluatedProduct) => {
    setEditingRowId(prod.id);
    setEditingHppValue(String(prod.hppUnit || 0));
  };

  const commitEditHpp = async (prod: EvaluatedProduct) => {
    const num = Math.max(0, Math.round(Number(editingHppValue.replace(/[^0-9]/g, '')) || 0));
    setSavingRowId(prod.id);
    try {
      await onQuickUpdateSkuHpp(prod, num);
      setEditingRowId(null);
    } finally {
      setSavingRowId(null);
    }
  };

  if (!activePeriod) {
    return (
      <div className="bg-white border border-slate-200/80 rounded-xl p-8 text-center text-sm text-slate-500">
        Pilih atau unggah periode terlebih dahulu untuk melihat performa produk dan iklan.
      </div>
    );
  }

  const s = activePeriod.shopStats;
  const a = activePeriod.ads;
  const aov = s.totalOrders > 0 ? activePeriod.totalGmv / s.totalOrders : 0;
  const isYtd = activePeriod.periodId.startsWith('YTD-');

  return (
    <div className="space-y-6">
      <input
        ref={adsFileInputRef}
        type="file"
        accept=".csv,.xlsx,.xls"
        className="hidden"
        onChange={handleAdsFileSelected}
      />

      {/* Top Row: Shop Stats & Ads Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Shop Stats Card */}
        <div className="bg-white border border-slate-200/80 rounded-xl p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <Store className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Statistik Toko &amp; Funnel Konversi</h3>
                <p className="text-xs text-slate-500">Periode {activePeriod.label}</p>
              </div>
            </div>
            <span className="text-xs font-mono tabular-nums font-semibold text-indigo-700">
              CR {formatPercent(s.conversionRate, 2)}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
              <p className="text-[11px] font-medium text-slate-500">Total Pengunjung</p>
              <p className="text-base font-bold font-mono tabular-nums text-slate-900 mt-1">
                {formatNumber(s.visitors)}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
              <p className="text-[11px] font-medium text-slate-500">Halaman Dilihat</p>
              <p className="text-base font-bold font-mono tabular-nums text-slate-900 mt-1">
                {formatNumber(s.pageViews)}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
              <p className="text-[11px] font-medium text-slate-500">Total Pesanan</p>
              <p className="text-base font-bold font-mono tabular-nums text-slate-900 mt-1">
                {formatNumber(s.totalOrders)}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
              <p className="text-[11px] font-medium text-slate-500">Total Pembeli</p>
              <p className="text-base font-bold font-mono tabular-nums text-slate-900 mt-1">
                {formatNumber(s.totalBuyers)}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
              <p className="text-[11px] font-medium text-slate-500">Repeat Purchase</p>
              <p className="text-base font-bold font-mono tabular-nums text-teal-700 mt-1">
                {formatPercent(s.repeatPurchaseRate, 2)}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
              <p className="text-[11px] font-medium text-slate-500">Rata-rata Order (AOV)</p>
              <p className="text-base font-bold font-mono tabular-nums text-slate-900 mt-1">
                {formatRupiah(aov)}
              </p>
            </div>
          </div>
        </div>

        {/* Ads Performance Card */}
        <div className="bg-white border border-slate-200/80 rounded-xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
                <Megaphone className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Performa Iklan Shopee</h3>
                <p className="text-xs text-slate-500">
                  {campaigns.length > 0
                    ? `${campaigns.length} kampanye (${a.activeCampaignCount ?? campaigns.filter((c) => c.status.toLowerCase().includes('berjalan')).length} berjalan)`
                    : 'Efektivitas biaya & pengembalian iklan'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {onImportAdsFile && (
                <button
                  type="button"
                  disabled={importingAds || isYtd}
                  onClick={() => adsFileInputRef.current?.click()}
                  title={isYtd ? 'Pilih periode bulan tertentu untuk import CSV iklan' : 'Import atau perbarui Data Keseluruhan Iklan Shopee (.csv)'}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700 disabled:opacity-40 transition-colors whitespace-nowrap"
                >
                  {importingAds ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-600" />
                  ) : (
                    <Upload className="w-3.5 h-3.5 text-teal-600" />
                  )}
                  Import CSV Iklan
                </button>
              )}
              <span className="text-xs font-mono tabular-nums font-bold text-purple-700">
                ROAS {a.roas.toFixed(2).replace('.', ',')}x
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
              <p className="text-[11px] font-medium text-slate-500">Dilihat &amp; Klik</p>
              <p className="text-sm font-bold font-mono tabular-nums text-slate-900 mt-1">
                {formatNumber(a.impressions)}
              </p>
              <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
                {formatNumber(a.clicks)} klik · {formatPercent(a.ctr, 2)}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
              <p className="text-[11px] font-medium text-slate-500">Total Biaya Iklan</p>
              <p className="text-sm font-bold font-mono tabular-nums text-rose-600 mt-1">
                {formatRupiah(a.adSpend)}
              </p>
              <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
                CPC {formatRupiah(a.cpc)}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
              <p className="text-[11px] font-medium text-slate-500">Omzet Penjualan Iklan</p>
              <p className="text-sm font-bold font-mono tabular-nums text-teal-700 mt-1">
                {formatRupiah(a.adGmv)}
              </p>
              <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
                {a.directGmv ? `Langsung ${formatCompactRupiah(a.directGmv)}` : `ROAS ${a.roas.toFixed(2)}x`}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
              <p className="text-[11px] font-medium text-slate-500">ACOS / CIR</p>
              <p className="text-sm font-bold font-mono tabular-nums text-amber-700 mt-1">
                {formatPercent(a.cir, 2)}
              </p>
              <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
                {a.directRoas ? `ROAS Langsung ${a.directRoas.toFixed(2)}x` : `Target ≥ ${settings.roasMin}x`}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
              <p className="text-[11px] font-medium text-slate-500">Keranjang Iklan</p>
              <p className="text-sm font-bold font-mono tabular-nums text-slate-900 mt-1">
                {formatNumber(a.cartAdds || 0)}
              </p>
              <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
                Rate {formatPercent(a.cartRate || 0, 2)}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
              <p className="text-[11px] font-medium text-slate-500">Konversi Iklan</p>
              <p className="text-sm font-bold font-mono tabular-nums text-slate-900 mt-1">
                {formatNumber(a.conversions || 0)}
              </p>
              <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
                CR {formatPercent(a.conversionRate || 0, 2)}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
              <p className="text-[11px] font-medium text-slate-500">Terjual dari Iklan</p>
              <p className="text-sm font-bold font-mono tabular-nums text-slate-900 mt-1">
                {formatNumber(a.unitsSold || 0)} pcs
              </p>
              <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
                {a.costPerConversion ? `${formatCompactRupiah(a.costPerConversion)} / konv` : 'Dari laporan CPC'}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
              <p className="text-[11px] font-medium text-slate-500">Voucher &amp; Porsi Otomatis</p>
              <p className="text-sm font-bold font-mono tabular-nums text-slate-900 mt-1">
                {a.voucheredSales ? formatCompactRupiah(a.voucheredSales) : '—'}
              </p>
              <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5 truncate">
                {(a.autoAdSpend || 0) > 0
                  ? `Otomatis ${formatCompactRupiah(a.autoAdSpend || 0)}`
                  : a.voucherAmount
                    ? `Voucher ${formatCompactRupiah(a.voucherAmount)}`
                    : 'Tidak ada iklan otomatis'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Campaign Breakdown Table */}
      <div className="bg-white border border-slate-200/80 rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Rincian Kampanye Iklan Shopee ({formatNumber(filteredCampaigns.length)} Kampanye)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {campaigns.length > 0
                ? 'Menampilkan performa lengkap tiap kampanye (termasuk Iklan Produk Otomatis & iklan per SKU) beserta kecocokan ke produk.'
                : 'Belum ada rincian per kampanye untuk periode ini. Import Data Keseluruhan Iklan Shopee (.csv) untuk melihat rincian tiap iklan.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {campaigns.length > 0 && (
              <button
                type="button"
                onClick={handleExportCampaignsCsv}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV Kampanye
              </button>
            )}
          </div>
        </div>

        {campaigns.length > 0 ? (
          <>
            {/* Auto vs Product Campaigns Summary Line */}
            {((a.autoAdSpend || 0) > 0 || (a.manualAdSpend || 0) > 0) && (
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 px-3.5 py-2.5 rounded-lg bg-slate-50 border border-slate-200/70 text-xs text-slate-600">
                <span>
                  <strong className="text-slate-900">Iklan Produk Otomatis (Toko):</strong>{' '}
                  <span className="font-mono tabular-nums">
                    Biaya {formatRupiah(a.autoAdSpend || 0)} · Omzet {formatRupiah(a.autoAdGmv || 0)}
                    {(a.autoAdSpend || 0) > 0
                      ? ` · ROAS ${((a.autoAdGmv || 0) / Math.max(1, a.autoAdSpend || 1)).toFixed(2)}x`
                      : ''}
                  </span>
                </span>
                <span aria-hidden="true" className="text-slate-300">
                  |
                </span>
                <span>
                  <strong className="text-slate-900">Iklan Per Produk:</strong>{' '}
                  <span className="font-mono tabular-nums">
                    Biaya {formatRupiah(a.manualAdSpend || 0)} · Omzet {formatRupiah(a.manualAdGmv || 0)}
                    {(a.manualAdSpend || 0) > 0
                      ? ` · ROAS ${((a.manualAdGmv || 0) / Math.max(1, a.manualAdSpend || 1)).toFixed(2)}x`
                      : ''}
                  </span>
                </span>
              </div>
            )}

            {/* Campaign Filters */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={adSearch}
                  onChange={(e) => setAdSearch(e.target.value)}
                  placeholder="Cari nama iklan atau Kode Produk..."
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
                />
              </div>

              <select
                value={adStatusFilter}
                onChange={(e) => setAdStatusFilter(e.target.value as any)}
                className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
              >
                <option value="ALL">Semua Status Kampanye ({campaigns.length})</option>
                <option value="Berjalan">Berjalan</option>
                <option value="Dijeda">Dijeda</option>
                <option value="Berakhir">Berakhir</option>
                <option value="boncos">Iklan Boncos (ROAS &lt; {settings.roasMin}x)</option>
              </select>

              <select
                value={adSortKey}
                onChange={(e) => setAdSortKey(e.target.value as AdSortKey)}
                className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
              >
                <option value="spend_desc">Urutkan: Biaya Terbesar</option>
                <option value="gmv_desc">Urutkan: Omzet Iklan Terbesar</option>
                <option value="roas_desc">Urutkan: ROAS Tertinggi</option>
                <option value="roas_asc">Urutkan: ROAS Terendah</option>
                <option value="clicks_desc">Urutkan: Klik Terbanyak</option>
                <option value="conv_desc">Urutkan: Konversi Terbanyak</option>
                <option value="acos_desc">Urutkan: ACOS Tertinggi</option>
              </select>
            </div>

            <div className="overflow-x-auto border border-slate-200/80 rounded-lg">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-2.5 px-3">Nama Iklan &amp; Kode Produk</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Dilihat &amp; Klik</th>
                    <th className="py-2.5 px-3 text-right">Keranjang &amp; Konv.</th>
                    <th className="py-2.5 px-3 text-right">Terjual</th>
                    <th className="py-2.5 px-3 text-right">Biaya Iklan</th>
                    <th className="py-2.5 px-3 text-right">Omzet Iklan</th>
                    <th className="py-2.5 px-3 text-right">ROAS &amp; ACOS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredCampaigns.map((c) => {
                    const isBoncosCamp = c.adSpend > 0 && c.roas < settings.roasMin;
                    const statusColor = c.status.toLowerCase().includes('berjalan')
                      ? 'text-teal-700'
                      : c.status.toLowerCase().includes('dijeda')
                        ? 'text-amber-700'
                        : 'text-slate-500';
                    return (
                      <tr key={c.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-3 max-w-[300px]">
                          <div className="font-semibold text-slate-900 truncate" title={c.name}>
                            {c.name}
                          </div>
                          <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-1.5 mt-0.5">
                            <span className="font-mono">
                              {c.isAutoStoreCampaign ? 'Otomatis Toko' : c.productCode || 'Tanpa Kode'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="truncate max-w-[160px]" title={c.biddingMode}>
                              {c.biddingMode || c.adType}
                            </span>
                            {c.matchedProductSku && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-teal-700 font-medium font-mono">
                                  Link: {c.matchedProductSku}
                                </span>
                              </>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span className={`font-semibold text-[11px] ${statusColor}`}>
                            {c.status}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                          <span className="text-slate-800 font-medium">{formatNumber(c.impressions)}</span>
                          <span className="block text-[11px] text-slate-500">
                            {formatNumber(c.clicks)} klik · {formatPercent(c.ctr, 2)}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                          <span className="text-slate-800 font-medium">
                            {formatNumber(c.conversions)} konv ({formatPercent(c.conversionRate, 1)})
                          </span>
                          <span className="block text-[11px] text-slate-500">
                            {formatNumber(c.cartAdds)} keranjang · Langsung {formatNumber(c.directConversions)}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                          <span className="text-slate-900 font-semibold">{formatNumber(c.unitsSold)} pcs</span>
                          <span className="block text-[11px] text-slate-500">
                            Langsung {formatNumber(c.directUnitsSold)} pcs
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                          <span className="font-semibold text-rose-600">{formatRupiah(c.adSpend)}</span>
                          <span className="block text-[11px] text-slate-500">
                            {c.conversions > 0 ? `${formatCompactRupiah(c.costPerConversion)} /konv` : '0 konversi'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                          <span className="font-semibold text-slate-900">{formatRupiah(c.adGmv)}</span>
                          <span className="block text-[11px] text-slate-500">
                            Langsung {formatCompactRupiah(c.directGmv)}
                            {c.voucheredSales > 0 ? ` · Vcr ${formatCompactRupiah(c.voucheredSales)}` : ''}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                          <span
                            className={`font-bold ${
                              isBoncosCamp ? 'text-rose-600' : 'text-teal-700'
                            }`}
                          >
                            {c.roas.toFixed(2).replace('.', ',')}x
                          </span>
                          <span className="block text-[11px] text-slate-500">
                            ACOS {formatPercent(c.acos, 1)} · Direct {c.directRoas.toFixed(2).replace('.', ',')}x
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredCampaigns.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-500">
                        Tidak ada kampanye yang cocok dengan filter pencarian.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          onImportAdsFile && (
            <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/60 p-6 text-center space-y-2.5">
              <p className="text-xs text-slate-600">
                Unggah file <span className="font-mono font-semibold text-slate-800">Data_Keseluruhan_Iklan_Shopee*.csv</span> untuk melihat rincian kampanye &amp; otomatis menghubungkan Biaya Iklan, Omzet Iklan, dan ROAS ke tiap produk.
              </p>
              <button
                type="button"
                disabled={importingAds || isYtd}
                onClick={() => adsFileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold disabled:opacity-40 transition-colors"
              >
                {importingAds ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Upload className="w-3.5 h-3.5" />
                )}
                Import CSV Iklan Shopee
              </button>
            </div>
          )
        )}
      </div>

      {/* Product Profitability Table */}
      <div className="bg-white border border-slate-200/80 rounded-xl p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Tabel Profitabilitas Produk ({formatNumber(filteredProducts.length)} SKU)
            </h3>
            <p className="text-xs text-slate-500">
              Menggabungkan penjualan, HPP, potongan Shopee ({formatPercent(evaluation.effectiveActualDeductionPct, 1)}), dan beban iklan langsung per produk.
              {(a.autoAdSpend || 0) > 0 && (
                <span>
                  {' '}Catatan: {formatRupiah(a.autoAdSpend || 0)} dari Iklan Produk Otomatis dicatat pada level toko.
                </span>
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 mb-4">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari nama produk, SKU, atau Kode Produk..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
          >
            <option value="ALL">Semua Kategori ({categories.length})</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as any);
              setPage(1);
            }}
            className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
          >
            <option value="ALL">Semua Status HPP</option>
            <option value="matched">Cocok (Exact / Normalized)</option>
            <option value="fuzzy">Fuzzy Match (Periksa)</option>
            <option value="unmatched">Belum Ada HPP</option>
          </select>

          <select
            value={adProductFilter}
            onChange={(e) => {
              setAdProductFilter(e.target.value as any);
              setPage(1);
            }}
            className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
          >
            <option value="ALL">Semua Status Iklan</option>
            <option value="with_ads">Beriklan ({evaluation.activeAdsCount})</option>
            <option value="boncos">Iklan Boncos ({evaluation.boncosCount})</option>
            <option value="organic">Organik / Non-Iklan</option>
          </select>

          <select
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setPage(1);
            }}
            className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
          >
            <option value={25}>Tampilkan 25 / halaman</option>
            <option value={50}>Tampilkan 50 / halaman</option>
            <option value={100}>Tampilkan 100 / halaman</option>
            <option value={0}>Tampilkan Semua ({filteredProducts.length})</option>
          </select>
        </div>

        {/* Table */}
        <div className="overflow-x-auto border border-slate-200/80 rounded-lg">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 px-3">SKU / Produk</th>
                <th className="py-2.5 px-3">Status HPP</th>
                <th className="py-2.5 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('unitsSold')}
                    className="inline-flex items-center gap-1 hover:text-slate-800 whitespace-nowrap"
                  >
                    Terjual
                    {sortKey === 'unitsSold' ? (
                      sortDir === 'desc' ? <ArrowDown className="w-3 h-3" /> : <ArrowUp className="w-3 h-3" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-40" />
                    )}
                  </button>
                </th>
                <th className="py-2.5 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('gmv')}
                    className="inline-flex items-center gap-1 hover:text-slate-800 whitespace-nowrap"
                  >
                    Omzet (GMV)
                    {sortKey === 'gmv' ? (
                      sortDir === 'desc' ? <ArrowDown className="w-3 h-3" /> : <ArrowUp className="w-3 h-3" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-40" />
                    )}
                  </button>
                </th>
                <th className="py-2.5 px-3 text-right">HPP / Unit</th>
                <th className="py-2.5 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('totalHpp')}
                    className="inline-flex items-center gap-1 hover:text-slate-800 whitespace-nowrap"
                  >
                    Total HPP &amp; Fee
                    {sortKey === 'totalHpp' ? (
                      sortDir === 'desc' ? <ArrowDown className="w-3 h-3" /> : <ArrowUp className="w-3 h-3" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-40" />
                    )}
                  </button>
                </th>
                <th className="py-2.5 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('effectiveAdSpend')}
                    className="inline-flex items-center gap-1 hover:text-slate-800 whitespace-nowrap"
                  >
                    Iklan &amp; ROAS
                    {sortKey === 'effectiveAdSpend' ? (
                      sortDir === 'desc' ? <ArrowDown className="w-3 h-3" /> : <ArrowUp className="w-3 h-3" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-40" />
                    )}
                  </button>
                </th>
                <th className="py-2.5 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('effectiveNetProfit')}
                    className="inline-flex items-center gap-1 hover:text-slate-800 whitespace-nowrap"
                  >
                    Est. Laba
                    {sortKey === 'effectiveNetProfit' ? (
                      sortDir === 'desc' ? <ArrowDown className="w-3 h-3" /> : <ArrowUp className="w-3 h-3" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-40" />
                    )}
                  </button>
                </th>
                <th className="py-2.5 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('effectiveMarginPct')}
                    className="inline-flex items-center gap-1 hover:text-slate-800 whitespace-nowrap"
                  >
                    Margin
                    {sortKey === 'effectiveMarginPct' ? (
                      sortDir === 'desc' ? <ArrowDown className="w-3 h-3" /> : <ArrowUp className="w-3 h-3" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-40" />
                    )}
                  </button>
                </th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">
                  Tren ({trendPeriodsSlice.length} Bln)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {currentPageRows.map((prod) => {
                const isEditing = editingRowId === prod.id;
                const prodTrend = productTrends.byKey.get(productLookupKey(prod));
                const statusLabel =
                  prod.matchedStatus === 'exact'
                    ? 'Exact SKU'
                    : prod.matchedStatus === 'normalized'
                      ? 'Normalized'
                      : prod.matchedStatus === 'fuzzy'
                        ? 'Fuzzy Match'
                        : 'Unmatched';
                const statusColor =
                  prod.matchedStatus === 'exact' || prod.matchedStatus === 'normalized'
                    ? 'text-teal-700'
                    : prod.matchedStatus === 'fuzzy'
                      ? 'text-amber-700'
                      : 'text-rose-700';

                return (
                  <tr key={prod.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 max-w-[260px]">
                      <button
                        type="button"
                        onClick={() => setTrendDrawerItem({ product: prod, trend: prodTrend })}
                        className="text-left group w-full"
                      >
                        <div className="font-semibold text-slate-900 group-hover:text-teal-700 truncate" title={prod.productName}>
                          {prod.productName}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 truncate">
                          {prod.sku} · {prod.category}
                          {prod.productCode ? ` · ${prod.productCode}` : ''}
                        </div>
                      </button>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className={`text-[11px] font-semibold ${statusColor}`}>
                        {statusLabel}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      <span>{formatNumber(prod.unitsSold)}</span>
                      <span className="block text-[11px] text-slate-400">
                        @{formatCompactRupiah(prod.effectiveSellingPrice)}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                      {formatRupiah(prod.gmv)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                      {isEditing ? (
                        <div className="inline-flex items-center gap-1 justify-end">
                          <input
                            type="number"
                            value={editingHppValue}
                            onChange={(e) => setEditingHppValue(e.target.value)}
                            className="w-24 px-2 py-1 text-right text-xs border border-teal-500 rounded bg-white font-mono"
                            autoFocus
                          />
                          <button
                            type="button"
                            disabled={savingRowId === prod.id}
                            onClick={() => commitEditHpp(prod)}
                            className="p-1 rounded bg-teal-600 text-white hover:bg-teal-700"
                            title="Simpan HPP"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingRowId(null)}
                            className="p-1 rounded bg-slate-200 text-slate-700 hover:bg-slate-300"
                            title="Batal"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => startEditHpp(prod)}
                          className="inline-flex items-center gap-1 text-slate-700 hover:text-teal-700 group"
                          title="Edit HPP satuan di Master Katalog"
                        >
                          <span>{formatRupiah(prod.hppUnit)}</span>
                          <Edit3 className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                        </button>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      <span>{formatCompactRupiah(prod.totalHpp)}</span>
                      <span className="block text-[11px] text-slate-400">
                        Fee {formatCompactRupiah(prod.effectiveFee)}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                      {prod.effectiveAdSpend > 0 ? (
                        <>
                          <span className="font-semibold text-rose-600">
                            {formatCompactRupiah(prod.effectiveAdSpend)}
                          </span>
                          <span
                            className={`block text-[11px] font-semibold ${
                              prod.isBoncos ? 'text-rose-600' : 'text-teal-700'
                            }`}
                          >
                            {prod.effectiveRoas.toFixed(2).replace('.', ',')}x · Omzet {formatCompactRupiah(prod.adRevenue || 0)}
                          </span>
                        </>
                      ) : (
                        <span className="text-[11px] text-slate-400">Organik</span>
                      )}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                        prod.effectiveNetProfit >= 0 ? 'text-teal-700' : 'text-rose-600'
                      }`}
                    >
                      {formatRupiah(prod.effectiveNetProfit)}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                        prod.effectiveMarginPct >= 10
                          ? 'text-teal-700'
                          : prod.effectiveMarginPct >= 0
                            ? 'text-amber-700'
                            : 'text-rose-600'
                      }`}
                    >
                      {formatPercent(prod.effectiveMarginPct, 1)}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setTrendDrawerItem({ product: prod, trend: prodTrend })}
                        className="inline-flex items-center justify-end hover:opacity-80 transition-opacity"
                        title="Lihat grafik tren & rincian iklan produk"
                      >
                        <ProductMiniSparkline trend={prodTrend} metric="netProfit" />
                      </button>
                    </td>
                  </tr>
                );
              })}

              {currentPageRows.length === 0 && (
                <tr>
                  <td colSpan={10} className="py-8 text-center text-slate-500">
                    Tidak ada SKU yang cocok dengan filter pencarian.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {pageSize > 0 && totalPages > 1 && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mt-4 text-xs text-slate-600">
            <span>
              Menampilkan {(Math.min(page, totalPages) - 1) * pageSize + 1} –{' '}
              {Math.min(Math.min(page, totalPages) * pageSize, filteredProducts.length)} dari{' '}
              {filteredProducts.length} SKU
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-40 hover:bg-slate-50"
              >
                Sebelumnya
              </button>
              <span className="px-2 font-mono tabular-nums">
                Hal {Math.min(page, totalPages)} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-40 hover:bg-slate-50"
              >
                Berikutnya
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Product Detail & Trend Slide-Over Drawer */}
      {trendDrawerItem && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setTrendDrawerItem(null)}
          />
          <aside className="relative z-10 w-full max-w-lg bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col">
            <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="text-[11px] font-mono font-semibold text-teal-700">
                  {trendDrawerItem.product.sku} · {trendDrawerItem.product.category}
                  {trendDrawerItem.product.productCode ? ` · ${trendDrawerItem.product.productCode}` : ''}
                </span>
                <h3 className="text-base font-bold text-slate-900 mt-1 leading-snug">
                  {trendDrawerItem.product.productName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setTrendDrawerItem(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 shrink-0"
                aria-label="Tutup tren produk"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {trendDrawerItem.product.effectiveAdSpend > 0 && (
                <div className="rounded-xl border border-slate-200 p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Ringkasan Iklan Produk
                    </h4>
                    <span className="text-[11px] font-semibold text-slate-600">
                      {trendDrawerItem.product.adCampaignStatus || 'Berjalan'}
                      {trendDrawerItem.product.adBiddingMode ? ` · ${trendDrawerItem.product.adBiddingMode}` : ''}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-xs font-mono tabular-nums">
                    <div className="p-2.5 rounded-lg bg-slate-50">
                      <p className="font-sans text-[11px] text-slate-500">Biaya Iklan</p>
                      <p className="font-bold text-rose-600 mt-0.5">
                        {formatRupiah(trendDrawerItem.product.effectiveAdSpend)}
                      </p>
                    </div>
                    <div className="p-2.5 rounded-lg bg-slate-50">
                      <p className="font-sans text-[11px] text-slate-500">Omzet Iklan</p>
                      <p className="font-bold text-teal-700 mt-0.5">
                        {formatRupiah(trendDrawerItem.product.adRevenue || 0)}
                      </p>
                    </div>
                    <div className="p-2.5 rounded-lg bg-slate-50">
                      <p className="font-sans text-[11px] text-slate-500">ROAS / ACOS</p>
                      <p className={`font-bold mt-0.5 ${trendDrawerItem.product.isBoncos ? 'text-rose-600' : 'text-slate-900'}`}>
                        {trendDrawerItem.product.effectiveRoas.toFixed(2)}x · {formatPercent(trendDrawerItem.product.adAcos || 0, 1)}
                      </p>
                    </div>
                    <div className="p-2.5 rounded-lg bg-slate-50">
                      <p className="font-sans text-[11px] text-slate-500">Dilihat / Klik</p>
                      <p className="font-semibold text-slate-900 mt-0.5">
                        {formatNumber(trendDrawerItem.product.adImpressions || 0)} / {formatNumber(trendDrawerItem.product.adClicks || 0)}
                      </p>
                    </div>
                    <div className="p-2.5 rounded-lg bg-slate-50">
                      <p className="font-sans text-[11px] text-slate-500">Konversi / Terjual</p>
                      <p className="font-semibold text-slate-900 mt-0.5">
                        {formatNumber(trendDrawerItem.product.adConversions || 0)} / {formatNumber(trendDrawerItem.product.adUnitsSold || 0)} pcs
                      </p>
                    </div>
                    <div className="p-2.5 rounded-lg bg-slate-50">
                      <p className="font-sans text-[11px] text-slate-500">Langsung / Voucher</p>
                      <p className="font-semibold text-slate-900 mt-0.5">
                        {formatCompactRupiah(trendDrawerItem.product.adDirectGmv || 0)}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {trendDrawerItem.trend ? (
                <ProductTrendChart
                  trend={trendDrawerItem.trend}
                  compact
                  showMonthlyTable
                />
              ) : (
                <p className="text-xs text-slate-500">
                  Belum ada data histori untuk produk ini.
                </p>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};
