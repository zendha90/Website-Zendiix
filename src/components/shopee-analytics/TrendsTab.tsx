import React, { useMemo, useState } from 'react';
import { BarChart2, CalendarRange, TrendingUp } from 'lucide-react';
import { MonthlyFinancialKPIs } from '../../types/shopeeAnalytics';
import {
  aggregateYtdPeriod,
  formatCompactRupiah,
  formatNumber,
  formatPercent,
  formatRupiah,
  INDONESIAN_MONTHS,
} from '../../utils/shopeeParsers';

interface TrendsTabProps {
  periods: MonthlyFinancialKPIs[];
  selectedPeriodId: string;
  onSelectPeriod: (periodId: string) => void;
}

type ChartMode = 'komposit' | 'multi_bar';

export const TrendsTab: React.FC<TrendsTabProps> = ({
  periods,
  selectedPeriodId,
  onSelectPeriod,
}) => {
  const [chartMode, setChartMode] = useState<ChartMode>('komposit');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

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
    </div>
  );
};
