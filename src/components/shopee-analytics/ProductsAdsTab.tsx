import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Download,
  Edit3,
  Megaphone,
  Search,
  Store,
  Check,
  X,
} from 'lucide-react';
import {
  AnalysisSettings,
  MonthlyFinancialKPIs,
  ProductMonthlySale,
} from '../../types/shopeeAnalytics';
import {
  buildProductTrends,
  productLookupKey,
  ProductTrendSummary,
} from '../../utils/shopeeIntelligence';
import {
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
}

type SortKey = 'gmv' | 'unitsSold' | 'netMarginEstimate' | 'marginPercent' | 'totalHpp';

export const ProductsAdsTab: React.FC<ProductsAdsTabProps> = ({
  allPeriods,
  activePeriod,
  settings,
  onQuickUpdateSkuHpp,
}) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'matched' | 'fuzzy' | 'unmatched'>('ALL');
  const [sortKey, setSortKey] = useState<SortKey>('gmv');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [pageSize, setPageSize] = useState<number>(25);
  const [page, setPage] = useState<number>(1);

  const [editingRowId, setEditingRowId] = useState<string | null>(null);
  const [editingHppValue, setEditingHppValue] = useState<string>('');
  const [savingRowId, setSavingRowId] = useState<string | null>(null);
  const [trendDrawerItem, setTrendDrawerItem] = useState<{
    product: ProductMonthlySale;
    trend: ProductTrendSummary | undefined;
  } | null>(null);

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
    if (!activePeriod) return [];
    const set = new Set<string>();
    for (const p of activePeriod.products) {
      if (p.category) set.add(p.category);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [activePeriod]);

  const filteredProducts = useMemo(() => {
    if (!activePeriod) return [];
    const q = search.trim().toLowerCase();
    return activePeriod.products
      .filter((p) => {
        if (categoryFilter !== 'ALL' && p.category !== categoryFilter) return false;
        if (statusFilter === 'matched' && p.matchedStatus !== 'exact' && p.matchedStatus !== 'normalized') {
          return false;
        }
        if (statusFilter === 'fuzzy' && p.matchedStatus !== 'fuzzy') return false;
        if (statusFilter === 'unmatched' && p.matchedStatus !== 'unmatched' && p.hppUnit > 0) {
          return false;
        }
        if (!q) return true;
        return (
          p.productName.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.parentSku.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const diff = (a[sortKey] as number) - (b[sortKey] as number);
        return sortDir === 'asc' ? diff : -diff;
      });
  }, [activePeriod, search, categoryFilter, statusFilter, sortKey, sortDir]);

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

  const handleExportCsv = () => {
    if (!activePeriod) return;
    const headers = [
      'SKU',
      'SKU Induk',
      'Nama Produk',
      'Kategori',
      'Unit Terjual',
      'GMV (Rp)',
      'HPP Satuan (Rp)',
      'Total HPP (Rp)',
      'Estimasi Laba Bersih (Rp)',
      'Margin (%)',
      'Status HPP',
    ];
    const escapeCell = (val: unknown) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const rows = filteredProducts.map((p) =>
      [
        p.sku,
        p.parentSku,
        p.productName,
        p.category,
        p.unitsSold,
        p.gmv,
        p.hppUnit,
        p.totalHpp,
        p.netMarginEstimate,
        p.marginPercent.toFixed(2),
        p.matchedStatus,
      ]
        .map(escapeCell)
        .join(',')
    );
    const csv = '\uFEFF' + [headers.map(escapeCell).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    triggerFileDownload(blob, `shopee-profitabilitas-produk-${activePeriod.periodId}.csv`);
  };

  const startEditHpp = (prod: ProductMonthlySale) => {
    setEditingRowId(prod.id);
    setEditingHppValue(String(prod.hppUnit || 0));
  };

  const commitEditHpp = async (prod: ProductMonthlySale) => {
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

  return (
    <div className="space-y-6">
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
                <h3 className="text-sm font-bold text-slate-900">Statistik Toko & Funnel Konversi</h3>
                <p className="text-xs text-slate-500">Periode {activePeriod.label}</p>
              </div>
            </div>
            <span className="text-xs font-mono tabular-nums font-semibold text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-md">
              CR {formatPercent(s.conversionRate, 2)}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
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
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
                <Megaphone className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Performa Iklan Shopee</h3>
                <p className="text-xs text-slate-500">Efektivitas biaya & pengembalian iklan</p>
              </div>
            </div>
            <span className="text-xs font-mono tabular-nums font-semibold text-purple-700 bg-purple-50 px-2.5 py-1 rounded-md">
              ROAS {a.roas.toFixed(2).replace('.', ',')}x
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
              <p className="text-[11px] font-medium text-slate-500">Dilihat (Impresi)</p>
              <p className="text-base font-bold font-mono tabular-nums text-slate-900 mt-1">
                {formatNumber(a.impressions)}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
              <p className="text-[11px] font-medium text-slate-500">Jumlah Klik (CTR)</p>
              <p className="text-base font-bold font-mono tabular-nums text-slate-900 mt-1">
                {formatNumber(a.clicks)}{' '}
                <span className="text-xs font-normal text-slate-500">({formatPercent(a.ctr, 2)})</span>
              </p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
              <p className="text-[11px] font-medium text-slate-500">Biaya per Klik (CPC)</p>
              <p className="text-base font-bold font-mono tabular-nums text-slate-900 mt-1">
                {formatRupiah(a.cpc)}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
              <p className="text-[11px] font-medium text-slate-500">Total Biaya Iklan</p>
              <p className="text-base font-bold font-mono tabular-nums text-rose-600 mt-1">
                {formatRupiah(a.adSpend)}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
              <p className="text-[11px] font-medium text-slate-500">Omzet Penjualan Iklan</p>
              <p className="text-base font-bold font-mono tabular-nums text-teal-700 mt-1">
                {formatRupiah(a.adGmv)}
              </p>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
              <p className="text-[11px] font-medium text-slate-500">CIR / ACOS</p>
              <p className="text-base font-bold font-mono tabular-nums text-amber-700 mt-1">
                {formatPercent(a.cir, 2)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Product Profitability Table */}
      <div className="bg-white border border-slate-200/80 rounded-xl p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Tabel Profitabilitas Produk ({formatNumber(filteredProducts.length)} SKU)
            </h3>
            <p className="text-xs text-slate-500">
              Seluruh SKU hasil parsing disimpan utuh tanpa pemotongan. Klik tombol edit HPP untuk menyesuaikan modal per SKU.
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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari nama produk atau SKU..."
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
                    Total HPP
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
                    onClick={() => toggleSort('netMarginEstimate')}
                    className="inline-flex items-center gap-1 hover:text-slate-800 whitespace-nowrap"
                  >
                    Est. Laba
                    {sortKey === 'netMarginEstimate' ? (
                      sortDir === 'desc' ? <ArrowDown className="w-3 h-3" /> : <ArrowUp className="w-3 h-3" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-40" />
                    )}
                  </button>
                </th>
                <th className="py-2.5 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('marginPercent')}
                    className="inline-flex items-center gap-1 hover:text-slate-800 whitespace-nowrap"
                  >
                    Margin
                    {sortKey === 'marginPercent' ? (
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
                    ? 'text-teal-700 bg-teal-50'
                    : prod.matchedStatus === 'fuzzy'
                    ? 'text-amber-700 bg-amber-50'
                    : 'text-rose-700 bg-rose-50';

                return (
                  <tr key={prod.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 max-w-[280px]">
                      <button
                        type="button"
                        onClick={() => setTrendDrawerItem({ product: prod, trend: prodTrend })}
                        className="text-left group w-full"
                      >
                        <div className="font-semibold text-slate-900 group-hover:text-teal-700 truncate" title={prod.productName}>
                          {prod.productName}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 truncate">
                          {prod.sku} • {prod.category}
                        </div>
                      </button>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${statusColor}`}>
                        {statusLabel}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {formatNumber(prod.unitsSold)}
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
                      {formatRupiah(prod.totalHpp)}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                        prod.netMarginEstimate >= 0 ? 'text-teal-700' : 'text-rose-600'
                      }`}
                    >
                      {formatRupiah(prod.netMarginEstimate)}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                        prod.marginPercent >= 10
                          ? 'text-teal-700'
                          : prod.marginPercent >= 0
                          ? 'text-amber-700'
                          : 'text-rose-600'
                      }`}
                    >
                      {formatPercent(prod.marginPercent, 1)}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setTrendDrawerItem({ product: prod, trend: prodTrend })}
                        className="inline-flex items-center justify-end hover:opacity-80 transition-opacity"
                        title="Lihat grafik tren produk"
                      >
                        <ProductMiniSparkline trend={prodTrend} metric="netProfit" />
                      </button>
                    </td>
                  </tr>
                );
              })}

              {currentPageRows.length === 0 && (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-500">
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

      {/* Product Trend Slide-Over Drawer */}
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
