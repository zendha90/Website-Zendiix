import React, { useEffect, useMemo, useState } from 'react';
import { BarChart2, CalendarRange, Package, Search, TrendingUp } from 'lucide-react';
import { AnalysisSettings, MonthlyFinancialKPIs } from '../../types/shopeeAnalytics';
import {
  buildProductTrends,
  DEFAULT_ANALYSIS_SETTINGS,
  ProductTrendMetric,
  ProductTrendSummary,
  TrendDirection,
} from '../../utils/shopeeIntelligence';
import {
  aggregateYtdPeriod,
  formatCompactRupiah,
  formatNumber,
  formatPercent,
  formatRupiah,
  INDONESIAN_MONTHS,
} from '../../utils/shopeeParsers';
import {
  formatMetricValue,
  getMetricValue,
  ProductMiniSparkline,
  ProductTrendChart,
} from './ProductTrendVisuals';

interface TrendsTabProps {
  periods: MonthlyFinancialKPIs[];
  selectedPeriodId: string;
  settings?: AnalysisSettings;
  onSelectPeriod: (periodId: string) => void;
}

type ChartMode = 'komposit' | 'multi_bar';
type ProductTrendSort = 'latest_desc' | 'delta_desc' | 'delta_asc' | 'units_desc';

export const TrendsTab: React.FC<TrendsTabProps> = ({
  periods,
  selectedPeriodId,
  settings = DEFAULT_ANALYSIS_SETTINGS,
  onSelectPeriod,
}) => {
  const [chartMode, setChartMode] = useState<ChartMode>('komposit');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  // Per-product trend controls
  const [prodMetric, setProdMetric] = useState<ProductTrendMetric>('netProfit');
  const [prodDirectionFilter, setProdDirectionFilter] = useState<'all' | TrendDirection>('all');
  const [prodCategoryFilter, setProdCategoryFilter] = useState<string>('ALL');
  const [prodSearch, setProdSearch] = useState<string>('');
  const [prodSort, setProdSort] = useState<ProductTrendSort>('latest_desc');
  const [selectedProductKey, setSelectedProductKey] = useState<string>('');

  const sortedPeriods = useMemo(
    () => [...periods].sort((a, b) => a.periodId.localeCompare(b.periodId)),
    [periods]
  );

  // Dynamic Year-to-Date summaries grouped by every available year in data
  const ytdByYear = useMemo(() => {
    const groups = new Map<number, MonthlyFinancialKPIs[]>();
    for (const p of sortedPeriods) {
      const list = groups.get(p.year) || [];
      list.push(p);
      groups.set(p.year, list);
    }
    const years = Array.from(groups.keys()).sort((a, b) => b - a);
    return years
      .map((yr) => ({
        year: yr,
        monthsCount: groups.get(yr)!.length,
        summary: aggregateYtdPeriod(groups.get(yr)!, String(yr)),
      }))
      .filter((entry) => entry.summary !== null) as {
      year: number;
      monthsCount: number;
      summary: MonthlyFinancialKPIs;
    }[];
  }, [sortedPeriods]);

  const allSameYear = useMemo(() => {
    if (sortedPeriods.length === 0) return true;
    const yr = sortedPeriods[0].year;
    return sortedPeriods.every((p) => p.year === yr);
  }, [sortedPeriods]);

  const getShortAxisLabel = (p: MonthlyFinancialKPIs) => {
    const shortM = (INDONESIAN_MONTHS[p.month - 1] || p.label).slice(0, 3);
    return allSameYear ? shortM : `${shortM} '${String(p.year).slice(-2)}`;
  };

  const productTrends = useMemo(
    () => buildProductTrends(sortedPeriods, settings),
    [sortedPeriods, settings]
  );

  const productCategories = useMemo(() => {
    const set = new Set<string>();
    for (const item of productTrends.list) {
      if (item.category) set.add(item.category);
    }
    return Array.from(set).sort();
  }, [productTrends.list]);

  const directionCounts = useMemo(() => {
    const counts = { all: productTrends.list.length, up: 0, down: 0, flat: 0, new: 0 };
    for (const item of productTrends.list) {
      counts[item.direction]++;
    }
    return counts;
  }, [productTrends.list]);

  const filteredProductTrends = useMemo(() => {
    const q = prodSearch.trim().toLowerCase();
    const list = productTrends.list.filter((item) => {
      if (prodDirectionFilter !== 'all' && item.direction !== prodDirectionFilter) return false;
      if (prodCategoryFilter !== 'ALL' && item.category !== prodCategoryFilter) return false;
      if (
        q &&
        !item.productName.toLowerCase().includes(q) &&
        !item.sku.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    list.sort((a, b) => {
      const aLatest = getMetricValue(a.latest, prodMetric);
      const bLatest = getMetricValue(b.latest, prodMetric);
      const aPrev = a.prev ? getMetricValue(a.prev, prodMetric) : 0;
      const bPrev = b.prev ? getMetricValue(b.prev, prodMetric) : 0;
      const aDelta = a.prev ? aLatest - aPrev : 0;
      const bDelta = b.prev ? bLatest - bPrev : 0;

      switch (prodSort) {
        case 'delta_desc':
          return bDelta - aDelta;
        case 'delta_asc':
          return aDelta - bDelta;
        case 'units_desc':
          return b.latest.unitsSold - a.latest.unitsSold;
        case 'latest_desc':
        default:
          return bLatest - aLatest;
      }
    });

    return list;
  }, [
    productTrends.list,
    prodDirectionFilter,
    prodCategoryFilter,
    prodSearch,
    prodSort,
    prodMetric,
  ]);

  useEffect(() => {
    if (
      filteredProductTrends.length > 0 &&
      !filteredProductTrends.some((t) => t.key === selectedProductKey)
    ) {
      setSelectedProductKey(filteredProductTrends[0].key);
    }
  }, [filteredProductTrends, selectedProductKey]);

  const activeProductTrend: ProductTrendSummary | null = useMemo(() => {
    return (
      filteredProductTrends.find((t) => t.key === selectedProductKey) ||
      filteredProductTrends[0] ||
      null
    );
  }, [filteredProductTrends, selectedProductKey]);

  if (sortedPeriods.length === 0) {
    return (
      <div className="bg-white border border-slate-200/80 rounded-xl p-10 text-center text-sm text-slate-500">
        Belum ada riwayat periode untuk menampilkan tren historis.
      </div>
    );
  }

  // SVG Chart dimensions
  const svgW = 860;
  const svgH = 300;
  const padL = 68;
  const padR = 52;
  const padT = 24;
  const padB = 42;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const maxMoneyValue = Math.max(
    1,
    ...sortedPeriods.map((p) => Math.max(p.totalGmv, p.netIncome, p.netProfit, p.totalCogs, p.adSpend))
  );
  const niceMaxY = Math.ceil(maxMoneyValue / 10_000_000) * 10_000_000 || maxMoneyValue * 1.15;

  const maxMargin = Math.max(
    25,
    ...sortedPeriods.map((p) => Math.ceil(Math.max(0, p.profitMargin) / 5) * 5)
  );

  const slotW = plotW / Math.max(1, sortedPeriods.length);
  const yTicks = [0, 0.25, 0.5, 0.75, 1];

  const marginPoints = sortedPeriods.map((p, idx) => {
    const cx = padL + slotW * idx + slotW / 2;
    const clamped = Math.max(0, Math.min(maxMargin, p.profitMargin));
    const cy = padT + plotH - (clamped / maxMargin) * plotH;
    return { cx, cy, period: p };
  });

  const marginPolyline = marginPoints.map((pt) => `${pt.cx},${pt.cy}`).join(' ');
  const hoveredPeriod = hoveredIdx !== null ? sortedPeriods[hoveredIdx] : null;

  return (
    <div className="space-y-6">
      {/* Dynamic Year-to-Date Summaries */}
      <div className="grid grid-cols-1 gap-4">
        {ytdByYear.map(({ year, monthsCount, summary }) => (
          <div
            key={year}
            className="bg-white border border-slate-200/80 rounded-xl p-5"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-teal-50 text-teal-600 flex items-center justify-center">
                  <CalendarRange className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Akumulasi Year-to-Date (YTD {year})
                  </h3>
                  <p className="text-xs text-slate-500">
                    Dihitung dinamis dari {monthsCount} bulan tersimpan pada tahun {year}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onSelectPeriod(`YTD-${year}`)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  selectedPeriodId === `YTD-${year}`
                    ? 'bg-teal-600 text-white'
                    : 'border border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {selectedPeriodId === `YTD-${year}` ? 'Sedang Aktif di Filter' : `Buka YTD ${year} di Ringkasan`}
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                <p className="text-[11px] text-slate-500">Total GMV YTD</p>
                <p className="text-sm font-bold font-mono tabular-nums text-slate-900 mt-1">
                  {formatCompactRupiah(summary.totalGmv)}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                <p className="text-[11px] text-slate-500">Net Income YTD</p>
                <p className="text-sm font-bold font-mono tabular-nums text-blue-700 mt-1">
                  {formatCompactRupiah(summary.netIncome)}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                <p className="text-[11px] text-slate-500">Total HPP YTD</p>
                <p className="text-sm font-bold font-mono tabular-nums text-slate-700 mt-1">
                  {formatCompactRupiah(summary.totalCogs)}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                <p className="text-[11px] text-slate-500">Biaya Iklan YTD</p>
                <p className="text-sm font-bold font-mono tabular-nums text-rose-600 mt-1">
                  {formatCompactRupiah(summary.adSpend)}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                <p className="text-[11px] text-slate-500">Laba Bersih YTD</p>
                <p
                  className={`text-sm font-bold font-mono tabular-nums mt-1 ${
                    summary.netProfit >= 0 ? 'text-teal-700' : 'text-rose-600'
                  }`}
                >
                  {formatCompactRupiah(summary.netProfit)}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                <p className="text-[11px] text-slate-500">Margin & ROAS</p>
                <p className="text-sm font-bold font-mono tabular-nums text-indigo-700 mt-1">
                  {formatPercent(summary.profitMargin, 1)} • {summary.roas.toFixed(1)}x
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Interactive SVG Historical Chart */}
      <div className="bg-white border border-slate-200/80 rounded-xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Grafik Tren Finansial Bulanan</h3>
              <p className="text-xs text-slate-500">
                Arahkan kursor ke batang grafik untuk detail angka atau klik untuk memilih periode.
              </p>
            </div>
          </div>

          <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setChartMode('komposit')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                chartMode === 'komposit'
                  ? 'bg-white text-teal-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Komposit
            </button>
            <button
              type="button"
              onClick={() => setChartMode('multi_bar')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                chartMode === 'multi_bar'
                  ? 'bg-white text-teal-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Multi Bar
            </button>
          </div>
        </div>

        {/* Legend + Hover Readout */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5 text-slate-600">
              <span className="w-2.5 h-2.5 rounded-xs bg-slate-300" /> GMV
            </span>
            {chartMode === 'multi_bar' && (
              <>
                <span className="inline-flex items-center gap-1.5 text-slate-600">
                  <span className="w-2.5 h-2.5 rounded-xs bg-blue-500" /> Net Income
                </span>
                <span className="inline-flex items-center gap-1.5 text-slate-600">
                  <span className="w-2.5 h-2.5 rounded-xs bg-amber-500" /> HPP
                </span>
              </>
            )}
            <span className="inline-flex items-center gap-1.5 text-slate-600">
              <span className="w-2.5 h-2.5 rounded-xs bg-teal-600" /> Laba Bersih
            </span>
            {chartMode === 'komposit' && (
              <span className="inline-flex items-center gap-1.5 text-slate-600">
                <span className="w-3 h-0.5 bg-indigo-600" /> Margin Laba (%)
              </span>
            )}
          </div>

          {hoveredPeriod && (
            <div className="font-mono tabular-nums text-[11px] bg-slate-900 text-white px-3 py-1 rounded-md">
              {hoveredPeriod.label}: GMV {formatCompactRupiah(hoveredPeriod.totalGmv)} • Laba{' '}
              {formatCompactRupiah(hoveredPeriod.netProfit)} ({formatPercent(hoveredPeriod.profitMargin, 1)})
            </div>
          )}
        </div>

        <div className="w-full overflow-x-auto">
          <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full min-w-[600px] h-auto">
            {/* Gridlines */}
            {yTicks.map((t) => {
              const y = padT + plotH - t * plotH;
              const val = niceMaxY * t;
              const pctVal = maxMargin * t;
              return (
                <g key={t}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={svgW - padR}
                    y2={y}
                    stroke="#e2e8f0"
                    strokeDasharray={t === 0 ? undefined : '3 3'}
                  />
                  <text
                    x={padL - 8}
                    y={y + 4}
                    textAnchor="end"
                    className="fill-slate-400 text-[10px] font-mono"
                  >
                    {val === 0 ? '0' : `${Math.round(val / 1_000_000)}jt`}
                  </text>
                  {chartMode === 'komposit' && (
                    <text
                      x={svgW - padR + 8}
                      y={y + 4}
                      textAnchor="start"
                      className="fill-indigo-500 text-[10px] font-mono"
                    >
                      {Math.round(pctVal)}%
                    </text>
                  )}
                </g>
              );
            })}

            {/* Bars */}
            {sortedPeriods.map((p, idx) => {
              const groupX = padL + slotW * idx;
              const isSelected = selectedPeriodId === p.periodId;
              const isHovered = hoveredIdx === idx;

              if (chartMode === 'komposit') {
                const barW = Math.min(26, slotW * 0.28);
                const centerX = groupX + slotW / 2;
                const gmvH = (p.totalGmv / niceMaxY) * plotH;
                const profitH = (Math.max(0, p.netProfit) / niceMaxY) * plotH;

                return (
                  <g
                    key={p.periodId}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    onClick={() => onSelectPeriod(p.periodId)}
                  >
                    {(isHovered || isSelected) && (
                      <rect
                        x={groupX + 4}
                        y={padT}
                        width={slotW - 8}
                        height={plotH}
                        rx={6}
                        fill={isSelected ? '#f0fdfa' : '#f8fafc'}
                      />
                    )}
                    <rect
                      x={centerX - barW - 2}
                      y={padT + plotH - gmvH}
                      width={barW}
                      height={gmvH}
                      rx={3}
                      fill="#cbd5e1"
                    />
                    <rect
                      x={centerX + 2}
                      y={padT + plotH - profitH}
                      width={barW}
                      height={profitH}
                      rx={3}
                      fill="#0d9488"
                    />
                    <text
                      x={centerX}
                      y={svgH - 14}
                      textAnchor="middle"
                      className={`text-[11px] font-semibold ${
                        isSelected ? 'fill-teal-700' : 'fill-slate-600'
                      }`}
                    >
                      {getShortAxisLabel(p)}
                    </text>
                  </g>
                );
              }

              // Multi Bar mode (4 series: GMV, Net Income, HPP, Net Profit)
              const series = [
                { val: p.totalGmv, fill: '#cbd5e1' },
                { val: p.netIncome, fill: '#3b82f6' },
                { val: p.totalCogs, fill: '#f59e0b' },
                { val: Math.max(0, p.netProfit), fill: '#0d9488' },
              ];
              const subW = Math.min(14, (slotW * 0.72) / series.length);
              const totalBarsW = subW * series.length + 3 * (series.length - 1);
              const startX = groupX + (slotW - totalBarsW) / 2;

              return (
                <g
                  key={p.periodId}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  onClick={() => onSelectPeriod(p.periodId)}
                >
                  {(isHovered || isSelected) && (
                    <rect
                      x={groupX + 4}
                      y={padT}
                      width={slotW - 8}
                      height={plotH}
                      rx={6}
                      fill={isSelected ? '#f0fdfa' : '#f8fafc'}
                    />
                  )}
                  {series.map((s, sIdx) => {
                    const h = (Math.max(0, s.val) / niceMaxY) * plotH;
                    return (
                      <rect
                        key={sIdx}
                        x={startX + sIdx * (subW + 3)}
                        y={padT + plotH - h}
                        width={subW}
                        height={h}
                        rx={2}
                        fill={s.fill}
                      />
                    );
                  })}
                  <text
                    x={groupX + slotW / 2}
                    y={svgH - 14}
                    textAnchor="middle"
                    className={`text-[11px] font-semibold ${
                      isSelected ? 'fill-teal-700' : 'fill-slate-600'
                    }`}
                  >
                    {getShortAxisLabel(p)}
                  </text>
                </g>
              );
            })}

            {/* Margin Polyline in Komposit mode */}
            {chartMode === 'komposit' && marginPoints.length > 1 && (
              <polyline
                fill="none"
                stroke="#4f46e5"
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
                points={marginPolyline}
              />
            )}
            {chartMode === 'komposit' &&
              marginPoints.map((pt, idx) => (
                <circle
                  key={pt.period.periodId}
                  cx={pt.cx}
                  cy={pt.cy}
                  r={hoveredIdx === idx ? 5.5 : 4}
                  fill="#ffffff"
                  stroke="#4f46e5"
                  strokeWidth="2.5"
                  className="pointer-events-none"
                />
              ))}
          </svg>
        </div>
      </div>

      {/* Monthly Comparison Matrix Table */}
      <div className="bg-white border border-slate-200/80 rounded-xl p-5">
        <div className="flex items-center gap-2.5 mb-4">
          <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center">
            <BarChart2 className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">Matriks Perbandingan Bulanan</h3>
            <p className="text-xs text-slate-500">Klik baris bulan untuk membuka detailnya di Ringkasan Finansial.</p>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200/80 rounded-lg">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 px-3">Periode</th>
                <th className="py-2.5 px-3 text-right">Pesanan</th>
                <th className="py-2.5 px-3 text-right">GMV</th>
                <th className="py-2.5 px-3 text-right">Net Income</th>
                <th className="py-2.5 px-3 text-right">Potongan</th>
                <th className="py-2.5 px-3 text-right">Total HPP</th>
                <th className="py-2.5 px-3 text-right">Iklan</th>
                <th className="py-2.5 px-3 text-right">Laba Bersih</th>
                <th className="py-2.5 px-3 text-right">Margin</th>
                <th className="py-2.5 px-3 text-right">ROAS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {sortedPeriods.map((p) => (
                <tr
                  key={p.periodId}
                  onClick={() => onSelectPeriod(p.periodId)}
                  className={`cursor-pointer transition-colors ${
                    selectedPeriodId === p.periodId
                      ? 'bg-teal-50/70'
                      : 'hover:bg-slate-50/80'
                  }`}
                >
                  <td className="py-2.5 px-3 font-semibold text-slate-900 whitespace-nowrap">
                    {p.label}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                    {formatNumber(p.shopStats.totalOrders)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium text-slate-900">
                    {formatRupiah(p.totalGmv)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-blue-700">
                    {formatRupiah(p.netIncome)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-amber-700">
                    {formatRupiah(p.totalDeductions)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                    {formatRupiah(p.totalCogs)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-rose-600">
                    {formatRupiah(p.adSpend)}
                  </td>
                  <td
                    className={`py-2.5 px-3 text-right font-mono tabular-nums font-bold ${
                      p.netProfit >= 0 ? 'text-teal-700' : 'text-rose-600'
                    }`}
                  >
                    {formatRupiah(p.netProfit)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-indigo-700">
                    {formatPercent(p.profitMargin, 1)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-purple-700">
                    {p.roas.toFixed(2).replace('.', ',')}x
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Per-Product Trend Explorer */}
      <div className="bg-white border border-slate-200/80 rounded-xl p-5 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-teal-50 text-teal-600 flex items-center justify-center shrink-0">
              <Package className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Tren Performa per Produk ({filteredProductTrends.length} SKU)
              </h3>
              <p className="text-xs text-slate-500">
                Pantau pergerakan penjualan, omzet, konversi, dan laba bersih tiap produk lintas bulan ({sortedPeriods.length} periode).
              </p>
            </div>
          </div>

          {/* Trend Direction Filter Tabs */}
          <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-lg self-start lg:self-auto">
            {(
              [
                { id: 'all', label: 'Semua', count: directionCounts.all },
                { id: 'up', label: 'Tren Naik', count: directionCounts.up },
                { id: 'down', label: 'Tren Turun', count: directionCounts.down },
                { id: 'flat', label: 'Stabil', count: directionCounts.flat },
                { id: 'new', label: 'Baru / 1 Bln', count: directionCounts.new },
              ] as { id: 'all' | TrendDirection; label: string; count: number }[]
            ).map((tab) => {
              const active = prodDirectionFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setProdDirectionFilter(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-white text-teal-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="font-mono tabular-nums text-[11px] opacity-70">
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Product Spotlight Chart */}
        {activeProductTrend && (
          <div className="rounded-xl border border-slate-200 p-4 bg-slate-50/40 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[11px] font-mono font-semibold text-teal-700">
                  {activeProductTrend.sku} · {activeProductTrend.category} · Aktif{' '}
                  {activeProductTrend.monthsActive}/{sortedPeriods.length} bulan
                </span>
                <h4 className="text-sm font-bold text-slate-900 truncate mt-0.5">
                  {activeProductTrend.productName}
                </h4>
              </div>
              <span
                className={`inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-semibold shrink-0 self-start sm:self-auto ${
                  activeProductTrend.direction === 'up'
                    ? 'bg-teal-50 text-teal-700'
                    : activeProductTrend.direction === 'down'
                    ? 'bg-rose-50 text-rose-700'
                    : activeProductTrend.direction === 'new'
                    ? 'bg-blue-50 text-blue-700'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {activeProductTrend.direction === 'up'
                  ? 'Tren Naik'
                  : activeProductTrend.direction === 'down'
                  ? 'Tren Turun'
                  : activeProductTrend.direction === 'new'
                  ? 'Produk Baru / 1 Bulan'
                  : 'Stabil'}
              </span>
            </div>

            <ProductTrendChart
              trend={activeProductTrend}
              metric={prodMetric}
              onMetricChange={setProdMetric}
              showMonthlyTable
            />
          </div>
        )}

        {/* Filter & Search Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <div className="sm:col-span-4 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={prodSearch}
              onChange={(e) => setProdSearch(e.target.value)}
              placeholder="Cari nama produk atau SKU..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 bg-white text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
            />
          </div>

          <div className="sm:col-span-3">
            <select
              value={prodCategoryFilter}
              onChange={(e) => setProdCategoryFilter(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
            >
              <option value="ALL">Semua Kategori ({productCategories.length})</option>
              {productCategories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <select
              value={prodMetric}
              onChange={(e) => setProdMetric(e.target.value as ProductTrendMetric)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
            >
              <option value="netProfit">Metrik: Laba Bersih</option>
              <option value="unitsSold">Metrik: Unit Terjual</option>
              <option value="gmv">Metrik: Omzet (GMV)</option>
              <option value="conversionPct">Metrik: Konversi (%)</option>
              <option value="marginPct">Metrik: Margin (%)</option>
              <option value="adSpend">Metrik: Biaya Iklan</option>
            </select>
          </div>

          <div className="sm:col-span-3">
            <select
              value={prodSort}
              onChange={(e) => setProdSort(e.target.value as ProductTrendSort)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-600"
            >
              <option value="latest_desc">Urutkan: Nilai Terbaru Tertinggi</option>
              <option value="delta_desc">Urutkan: Kenaikan MoM Terbesar</option>
              <option value="delta_asc">Urutkan: Penurunan MoM Terbesar</option>
              <option value="units_desc">Urutkan: Unit Terjual Terbanyak</option>
            </select>
          </div>
        </div>

        {/* Per-Product Trend Matrix Table */}
        <div className="overflow-x-auto border border-slate-200/80 rounded-lg">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 px-3">Produk &amp; SKU</th>
                <th className="py-2.5 px-3 text-center">Aktif</th>
                <th className="py-2.5 px-3 text-right">Bulan Lalu</th>
                <th className="py-2.5 px-3 text-right">Bulan Terbaru</th>
                <th className="py-2.5 px-3 text-right">Selisih MoM</th>
                <th className="py-2.5 px-3 text-right">Grafik Tren</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredProductTrends.slice(0, 60).map((item) => {
                const isSelected = activeProductTrend?.key === item.key;
                const latestVal = getMetricValue(item.latest, prodMetric);
                const prevVal = item.prev ? getMetricValue(item.prev, prodMetric) : null;
                const delta = prevVal !== null ? latestVal - prevVal : null;

                return (
                  <tr
                    key={item.key}
                    onClick={() => setSelectedProductKey(item.key)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-teal-50/70' : 'hover:bg-slate-50/80'
                    }`}
                  >
                    <td className="py-2.5 px-3 max-w-[260px]">
                      <div className="font-semibold text-slate-900 truncate">
                        {item.productName}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 truncate">
                        {item.sku} · {item.category}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {item.monthsActive}/{sortedPeriods.length} bln
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {item.prev && item.prev.present
                        ? formatMetricValue(prevVal ?? 0, prodMetric, true)
                        : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                      {item.latest.present
                        ? formatMetricValue(latestVal, prodMetric, true)
                        : '0'}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                        delta === null || !item.prev?.present
                          ? 'text-blue-600'
                          : delta > 0
                          ? prodMetric === 'adSpend'
                            ? 'text-amber-700'
                            : 'text-teal-700'
                          : delta < 0
                          ? prodMetric === 'adSpend'
                            ? 'text-teal-700'
                            : 'text-rose-600'
                          : 'text-slate-500'
                      }`}
                    >
                      {delta === null || !item.prev?.present
                        ? 'Baru'
                        : `${delta >= 0 ? '+' : ''}${formatMetricValue(delta, prodMetric, true)}`}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <ProductMiniSparkline trend={item} metric={prodMetric} />
                    </td>
                  </tr>
                );
              })}

              {filteredProductTrends.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    Tidak ada produk yang cocok dengan filter tren saat ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
