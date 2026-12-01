import React, { useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import {
  ProductHistoryPoint,
  ProductTrendMetric,
  ProductTrendSummary,
} from '../../utils/shopeeIntelligence';
import {
  formatCompactRupiah,
  formatNumber,
  formatPercent,
  formatRupiah,
} from '../../utils/shopeeParsers';

export function getMetricValue(
  pt: ProductHistoryPoint,
  metric: ProductTrendMetric
): number {
  switch (metric) {
    case 'unitsSold':
      return pt.unitsSold;
    case 'gmv':
      return pt.gmv;
    case 'conversionPct':
      return pt.conversionPct;
    case 'marginPct':
      return pt.marginPct;
    case 'adSpend':
      return pt.adSpend;
    case 'netProfit':
    default:
      return pt.netProfit;
  }
}

export function formatMetricValue(
  val: number,
  metric: ProductTrendMetric,
  compact = false
): string {
  switch (metric) {
    case 'unitsSold':
      return `${formatNumber(val)} pcs`;
    case 'conversionPct':
    case 'marginPct':
      return formatPercent(val, 1);
    case 'gmv':
    case 'adSpend':
    case 'netProfit':
    default:
      return compact ? formatCompactRupiah(val) : formatRupiah(val);
  }
}

interface ProductMiniSparklineProps {
  trend: ProductTrendSummary | undefined;
  metric?: ProductTrendMetric;
  showDeltaLabel?: boolean;
}

export const ProductMiniSparkline = ({
  trend,
  metric = 'netProfit',
  showDeltaLabel = true,
}: ProductMiniSparklineProps) => {
  if (!trend || trend.points.length === 0) {
    return <span className="text-[11px] font-mono text-slate-400">—</span>;
  }

  const pts = trend.points;
  const values = pts.map((p) => getMetricValue(p, metric));
  const w = 72;
  const h = 24;
  const padX = 4;
  const padY = 4;
  const innerW = w - padX * 2;
  const innerH = h - padY * 2;

  const minV = Math.min(...values);
  const maxV = Math.max(...values);
  const range = maxV - minV;

  const coords = values.map((v, i) => {
    const x =
      pts.length === 1
        ? w / 2
        : padX + (i / (pts.length - 1)) * innerW;
    const y =
      range === 0
        ? padY + innerH / 2
        : padY + innerH - ((v - minV) / range) * innerH;
    return { x, y, v, present: pts[i].present };
  });

  const last = coords[coords.length - 1];
  const prev = coords.length >= 2 ? coords[coords.length - 2] : null;
  const delta = prev ? last.v - prev.v : 0;
  const pct =
    prev && prev.present && prev.v !== 0
      ? ((last.v - prev.v) / Math.abs(prev.v)) * 100
      : null;

  const isAdMetric = metric === 'adSpend';
  const strokeColor =
    trend.direction === 'new' && pts.length <= 1
      ? '#3b82f6'
      : delta > 0
      ? isAdMetric
        ? '#d97706'
        : '#0d9488'
      : delta < 0
      ? isAdMetric
        ? '#0d9488'
        : '#e11d48'
      : '#64748b';

  const polyline = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const areaPath =
    coords.length > 1
      ? `M ${coords[0].x.toFixed(1)},${h - 2} ` +
        coords.map((c) => `L ${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ') +
        ` L ${coords[coords.length - 1].x.toFixed(1)},${h - 2} Z`
      : '';

  const textColor =
    trend.direction === 'new' && (!prev || !prev.present)
      ? 'text-blue-600'
      : delta > 0
      ? isAdMetric
        ? 'text-amber-700'
        : 'text-teal-700'
      : delta < 0
      ? isAdMetric
        ? 'text-teal-700'
        : 'text-rose-600'
      : 'text-slate-500';

  return (
    <div className="inline-flex items-center justify-end gap-2">
      <svg
        width={w}
        height={h}
        viewBox={`0 0 ${w} ${h}`}
        className="shrink-0 overflow-visible"
        aria-label={`Sparkline tren ${trend.productName}`}
      >
        {pts.length > 1 && areaPath && (
          <path d={areaPath} fill={strokeColor} fillOpacity={0.1} />
        )}
        {pts.length > 1 ? (
          <polyline
            fill="none"
            stroke={strokeColor}
            strokeWidth={1.75}
            strokeLinecap="round"
            strokeLinejoin="round"
            points={polyline}
          />
        ) : (
          <line
            x1={padX}
            y1={h / 2}
            x2={w - padX}
            y2={h / 2}
            stroke="#cbd5e1"
            strokeDasharray="2 2"
            strokeWidth={1.25}
          />
        )}
        <circle
          cx={last.x}
          cy={last.y}
          r={2.5}
          fill={strokeColor}
          stroke="#ffffff"
          strokeWidth={1}
        />
      </svg>

      {showDeltaLabel && (
        <span
          className={`inline-flex items-center gap-0.5 text-[11px] font-mono tabular-nums font-semibold min-w-[54px] justify-end ${textColor}`}
        >
          {!prev || !prev.present ? (
            <span>Baru</span>
          ) : delta > 0 ? (
            <>
              <ArrowUpRight className="w-3 h-3 shrink-0" />
              <span>
                {pct !== null
                  ? `+${Math.min(999, Math.abs(pct)).toFixed(0)}%`
                  : `+${formatMetricValue(delta, metric, true)}`}
              </span>
            </>
          ) : delta < 0 ? (
            <>
              <ArrowDownRight className="w-3 h-3 shrink-0" />
              <span>
                {pct !== null
                  ? `-${Math.min(999, Math.abs(pct)).toFixed(0)}%`
                  : formatMetricValue(delta, metric, true)}
              </span>
            </>
          ) : (
            <>
              <Minus className="w-3 h-3 shrink-0" />
              <span>0%</span>
            </>
          )}
        </span>
      )}
    </div>
  );
};

interface ProductTrendChartProps {
  trend: ProductTrendSummary;
  metric?: ProductTrendMetric;
  onMetricChange?: (metric: ProductTrendMetric) => void;
  compact?: boolean;
  showMonthlyTable?: boolean;
}

const METRIC_OPTIONS: { id: ProductTrendMetric; label: string }[] = [
  { id: 'netProfit', label: 'Laba Bersih' },
  { id: 'unitsSold', label: 'Terjual' },
  { id: 'gmv', label: 'GMV' },
  { id: 'conversionPct', label: 'Konversi' },
  { id: 'marginPct', label: 'Margin %' },
  { id: 'adSpend', label: 'Iklan' },
];

export const ProductTrendChart: React.FC<ProductTrendChartProps> = ({
  trend,
  metric: controlledMetric,
  onMetricChange,
  compact = false,
  showMonthlyTable = true,
}) => {
  const [internalMetric, setInternalMetric] = useState<ProductTrendMetric>('netProfit');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const metric = controlledMetric ?? internalMetric;
  const handleSelectMetric = (m: ProductTrendMetric) => {
    if (onMetricChange) onMetricChange(m);
    else setInternalMetric(m);
  };

  const chart = useMemo(() => {
    const pts = trend.points;
    const svgW = compact ? 440 : 680;
    const svgH = compact ? 165 : 210;
    const padL = compact ? 48 : 58;
    const padR = 18;
    const padT = 18;
    const padB = 30;
    const plotW = svgW - padL - padR;
    const plotH = svgH - padT - padB;

    const vals = pts.map((p) => getMetricValue(p, metric));
    const rawMin = Math.min(0, ...vals);
    const rawMax = Math.max(0, ...vals);
    let minVal = rawMin;
    let maxVal = rawMax;
    if (maxVal === minVal) {
      maxVal = minVal + 10;
    } else {
      const pad = (maxVal - minVal) * 0.12;
      maxVal += pad;
      if (minVal < 0) minVal -= pad;
    }
    const span = Math.max(1e-6, maxVal - minVal);
    const yOf = (v: number) => padT + plotH - ((v - minVal) / span) * plotH;
    const slotW = plotW / Math.max(1, pts.length);

    const coords = pts.map((p, i) => {
      const v = vals[i];
      const cx =
        pts.length === 1 ? padL + plotW / 2 : padL + slotW * i + slotW / 2;
      const cy = yOf(v);
      return { cx, cy, v, pt: p };
    });

    return {
      svgW,
      svgH,
      padL,
      padR,
      padT,
      padB,
      plotW,
      plotH,
      minVal,
      maxVal,
      yOf,
      zeroY: yOf(0),
      slotW,
      coords,
    };
  }, [trend, metric, compact]);

  const firstActive = trend.points.find((p) => p.present) || trend.points[0];
  const latest = trend.latest;
  const firstVal = getMetricValue(firstActive, metric);
  const latestVal = getMetricValue(latest, metric);
  const overallDelta = latestVal - firstVal;
  const lineColor =
    metric === 'adSpend'
      ? '#e11d48'
      : latestVal >= firstVal
      ? '#0d9488'
      : '#e11d48';

  const hoveredCoord =
    hoveredIdx !== null ? chart.coords[hoveredIdx] : chart.coords[chart.coords.length - 1];

  return (
    <div className="space-y-3">
      {/* Metric Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-lg">
          {METRIC_OPTIONS.map((opt) => {
            const active = metric === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleSelectMetric(opt.id)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white text-teal-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {trend.points.length >= 2 && (
          <div className="text-[11px] font-mono tabular-nums text-slate-600">
            {firstActive.shortLabel} → {latest.shortLabel}:{' '}
            <span
              className={`font-bold ${
                overallDelta >= 0 ? 'text-teal-700' : 'text-rose-600'
              }`}
            >
              {overallDelta >= 0 ? '+' : ''}
              {formatMetricValue(overallDelta, metric, true)}
            </span>
          </div>
        )}
      </div>

      {/* Interactive SVG Line & Area Chart */}
      <div className="rounded-lg border border-slate-200/80 bg-slate-50/40 p-2.5">
        <svg
          viewBox={`0 0 ${chart.svgW} ${chart.svgH}`}
          className="w-full h-auto overflow-visible"
        >
          {/* Horizontal grid ticks */}
          {[0, 0.5, 1].map((t) => {
            const tickVal = chart.minVal + (chart.maxVal - chart.minVal) * t;
            const y = chart.yOf(tickVal);
            return (
              <g key={t}>
                <line
                  x1={chart.padL}
                  x2={chart.svgW - chart.padR}
                  y1={y}
                  y2={y}
                  stroke="#e2e8f0"
                  strokeDasharray="3 3"
                />
                <text
                  x={chart.padL - 6}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-slate-400 text-[9px] font-mono"
                >
                  {formatMetricValue(Math.round(tickVal * 10) / 10, metric, true)}
                </text>
              </g>
            );
          })}

          {/* Zero baseline if negative values exist */}
          {chart.minVal < 0 && chart.maxVal > 0 && (
            <line
              x1={chart.padL}
              x2={chart.svgW - chart.padR}
              y1={chart.zeroY}
              y2={chart.zeroY}
              stroke="#94a3b8"
              strokeWidth="1"
            />
          )}

          {/* Area fill */}
          {chart.coords.length > 1 && (
            <path
              d={
                `M ${chart.coords[0].cx},${chart.zeroY} ` +
                chart.coords.map((c) => `L ${c.cx},${c.cy}`).join(' ') +
                ` L ${chart.coords[chart.coords.length - 1].cx},${chart.zeroY} Z`
              }
              fill={lineColor}
              fillOpacity={0.1}
            />
          )}

          {/* Connecting line */}
          {chart.coords.length > 1 && (
            <polyline
              fill="none"
              stroke={lineColor}
              strokeWidth={2.25}
              strokeLinecap="round"
              strokeLinejoin="round"
              points={chart.coords.map((c) => `${c.cx},${c.cy}`).join(' ')}
            />
          )}

          {/* Interactive hit columns, points & axis labels */}
          {chart.coords.map((c, idx) => {
            const isHovered = hoveredIdx === idx;
            return (
              <g
                key={c.pt.periodId}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
              >
                <rect
                  x={chart.padL + chart.slotW * idx}
                  y={chart.padT}
                  width={chart.slotW}
                  height={chart.plotH + chart.padB}
                  fill="transparent"
                />
                {isHovered && (
                  <line
                    x1={c.cx}
                    x2={c.cx}
                    y1={chart.padT}
                    y2={chart.padT + chart.plotH}
                    stroke="#cbd5e1"
                    strokeDasharray="2 2"
                  />
                )}
                <circle
                  cx={c.cx}
                  cy={c.cy}
                  r={isHovered ? 5.5 : 4}
                  fill={c.pt.present ? '#ffffff' : '#f1f5f9'}
                  stroke={c.pt.present ? lineColor : '#94a3b8'}
                  strokeWidth={isHovered ? 2.5 : 2}
                />
                <text
                  x={c.cx}
                  y={chart.svgH - 8}
                  textAnchor="middle"
                  className={`text-[10px] font-medium ${
                    isHovered ? 'fill-slate-900 font-bold' : 'fill-slate-500'
                  }`}
                >
                  {c.pt.shortLabel}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Active / Hovered Point Readout */}
        {hoveredCoord && (
          <div className="mt-2 pt-2 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
            <span className="font-sans font-semibold text-slate-700">
              {hoveredCoord.pt.label}
              {!hoveredCoord.pt.present && (
                <span className="ml-1.5 text-[10px] font-normal text-slate-400">
                  (Tidak ada penjualan)
                </span>
              )}
            </span>
            <span className="text-slate-700">
              Terjual {formatNumber(hoveredCoord.pt.unitsSold)} pcs · GMV{' '}
              {formatCompactRupiah(hoveredCoord.pt.gmv)} · Laba{' '}
              <strong
                className={
                  hoveredCoord.pt.netProfit >= 0 ? 'text-teal-700' : 'text-rose-600'
                }
              >
                {formatCompactRupiah(hoveredCoord.pt.netProfit)}
              </strong>{' '}
              ({formatPercent(hoveredCoord.pt.marginPct, 1)})
            </span>
          </div>
        )}
      </div>

      {/* Compact Monthly Table */}
      {showMonthlyTable && (
        <div className="overflow-x-auto border border-slate-200/80 rounded-lg">
          <table className="w-full text-left border-collapse text-[11px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-500">
                <th className="py-1.5 px-2.5">Bulan</th>
                <th className="py-1.5 px-2 text-right">Unit</th>
                <th className="py-1.5 px-2 text-right">GMV</th>
                <th className="py-1.5 px-2 text-right">Konv.</th>
                <th className="py-1.5 px-2.5 text-right">Net Profit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
              {trend.points.map((pt) => (
                <tr
                  key={pt.periodId}
                  className={pt.present ? 'bg-white' : 'bg-slate-50/60 text-slate-400'}
                >
                  <td className="py-1.5 px-2.5 font-sans font-medium text-slate-700">
                    {pt.shortLabel}
                  </td>
                  <td className="py-1.5 px-2 text-right">
                    {pt.present ? formatNumber(pt.unitsSold) : '—'}
                  </td>
                  <td className="py-1.5 px-2 text-right">
                    {pt.present ? formatCompactRupiah(pt.gmv) : '—'}
                  </td>
                  <td className="py-1.5 px-2 text-right">
                    {pt.present ? formatPercent(pt.conversionPct, 1) : '—'}
                  </td>
                  <td
                    className={`py-1.5 px-2.5 text-right font-semibold ${
                      !pt.present
                        ? 'text-slate-400'
                        : pt.netProfit >= 0
                        ? 'text-teal-700'
                        : 'text-rose-600'
                    }`}
                  >
                    {pt.present ? formatCompactRupiah(pt.netProfit) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
