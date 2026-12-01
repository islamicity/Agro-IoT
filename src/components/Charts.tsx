import React, { useState } from 'react';
import { DailyRevenuePoint, MonthlySalesPoint, TelemetryPoint } from '../types/platform';

export const TelemetryYieldChart: React.FC<{ data: TelemetryPoint[] }> = ({ data }) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  if (data.length === 0) return null;

  const width = 640;
  const height = 220;
  const padX = 38;
  const padY = 24;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;

  const temps = data.map((d) => d.temperature);
  const hums = data.map((d) => d.humidity);
  const yields = data.map((d) => d.yieldKg);

  const minTemp = Math.min(...temps) - 2;
  const maxTemp = Math.max(...temps) + 2;
  const minHum = 65;
  const maxHum = 98;
  const maxYield = Math.max(...yields, 100) * 1.15;

  const getX = (i: number) => padX + (i / Math.max(1, data.length - 1)) * plotW;
  const getTempY = (v: number) => padY + plotH - ((v - minTemp) / (maxTemp - minTemp || 1)) * plotH;
  const getHumY = (v: number) => padY + plotH - ((v - minHum) / (maxHum - minHum || 1)) * plotH;
  const getYieldY = (v: number) => padY + plotH - (v / maxYield) * plotH;

  const humPath = data
    .map((d, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getHumY(d.humidity).toFixed(1)}`)
    .join(' ');
  const tempPath = data
    .map((d, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getTempY(d.temperature).toFixed(1)}`)
    .join(' ');
  const yieldArea = [
    `M ${getX(0).toFixed(1)} ${(padY + plotH).toFixed(1)}`,
    ...data.map((d, i) => `L ${getX(i).toFixed(1)} ${getYieldY(d.yieldKg).toFixed(1)}`),
    `L ${getX(data.length - 1).toFixed(1)} ${(padY + plotH).toFixed(1)}`,
    'Z',
  ].join(' ');

  const activePoint = hoverIdx !== null ? data[hoverIdx] : data[data.length - 1];

  return (
    <div className="w-full">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-3 text-xs text-slate-600 dark:text-slate-400">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-0.5 bg-emerald-500 inline-block" />
            Kelembapan ({activePoint.humidity.toFixed(1)}%)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-0.5 bg-amber-500 inline-block" />
            Suhu ({activePoint.temperature.toFixed(1)}°C)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2 bg-emerald-500/20 border border-emerald-500/40 inline-block" />
            Proyeksi Panen ({activePoint.yieldKg.toFixed(1)} kg)
          </span>
        </div>
        <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
          {activePoint.time} · {activePoint.co2Ppm} ppm CO2
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-56 overflow-visible select-none"
        role="img"
        aria-label="Microclimate telemetry and yield forecast chart"
      >
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const y = padY + t * plotH;
          return (
            <line
              key={t}
              x1={padX}
              x2={width - padX}
              y1={y}
              y2={y}
              className="stroke-slate-200 dark:stroke-slate-800"
              strokeWidth="1"
            />
          );
        })}

        <path d={yieldArea} className="fill-emerald-500/12" />
        <path d={humPath} fill="none" className="stroke-emerald-500" strokeWidth="2" />
        <path d={tempPath} fill="none" className="stroke-amber-500" strokeWidth="2" />

        {data.map((d, i) => {
          const x = getX(i);
          return (
            <g
              key={d.time + i}
              onMouseEnter={() => setHoverIdx(i)}
              onMouseLeave={() => setHoverIdx(null)}
              className="cursor-pointer"
            >
              <rect
                x={x - plotW / Math.max(1, data.length) / 2}
                y={padY}
                width={plotW / Math.max(1, data.length)}
                height={plotH}
                fill="transparent"
              />
              {hoverIdx === i && (
                <line
                  x1={x}
                  x2={x}
                  y1={padY}
                  y2={padY + plotH}
                  className="stroke-slate-400 dark:stroke-slate-600"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
              )}
              <circle
                cx={x}
                cy={getHumY(d.humidity)}
                r={hoverIdx === i ? 4.5 : 2.5}
                className="fill-emerald-500"
              />
              <circle
                cx={x}
                cy={getTempY(d.temperature)}
                r={hoverIdx === i ? 4.5 : 2.5}
                className="fill-amber-500"
              />
              {(i % 2 === 0 || i === data.length - 1) && (
                <text
                  x={x}
                  y={height - 4}
                  textAnchor="middle"
                  className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono"
                >
                  {d.time}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
};

export const DailyRevenueBarChart: React.FC<{ data: DailyRevenuePoint[] }> = ({ data }) => {
  const maxVal = Math.max(...data.map((d) => d.revenueIdr), 1);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-7 gap-2 items-end h-44 pt-4">
        {data.map((item) => {
          const pct = Math.max(8, Math.round((item.revenueIdr / maxVal) * 100));
          return (
            <div key={item.date} className="flex flex-col items-center h-full justify-end group">
              <span className="text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400 mb-1 opacity-0 group-hover:opacity-100 transition-opacity">
                {(item.revenueIdr / 1_000_000).toFixed(1)}M
              </span>
              <div className="w-full max-w-9 bg-slate-100 dark:bg-slate-800/70 rounded-t-md h-32 flex items-end overflow-hidden">
                <div
                  className="w-full bg-emerald-500 dark:bg-emerald-500/90 rounded-t-md transition-all duration-300 group-hover:bg-emerald-400"
                  style={{ height: `${pct}%` }}
                />
              </div>
              <span className="mt-2 text-[11px] font-mono text-slate-600 dark:text-slate-400">
                {item.date}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const MonthlyPerformanceChart: React.FC<{ data: MonthlySalesPoint[] }> = ({ data }) => {
  const maxVal = Math.max(...data.map((d) => d.revenueIdr), 1);

  return (
    <div className="space-y-3">
      {data.map((row) => {
        const revPct = Math.round((row.revenueIdr / maxVal) * 100);
        const coopPct = Math.round((row.coopShareIdr / maxVal) * 100);
        return (
          <div key={row.month} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-200">{row.month} 2026</span>
              <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
                Rp {(row.revenueIdr / 1_000_000).toFixed(1)} Jt · Margin {row.marginPct}%
              </span>
            </div>
            <div className="h-2.5 w-full rounded bg-slate-100 dark:bg-slate-800 overflow-hidden relative">
              <div
                className="h-full bg-slate-400/50 dark:bg-slate-600 rounded"
                style={{ width: `${revPct}%` }}
              />
              <div
                className="h-full bg-emerald-500 rounded absolute top-0 left-0"
                style={{ width: `${coopPct}%` }}
              />
            </div>
          </div>
        );
      })}
      <div className="flex items-center gap-4 pt-1 text-[11px] text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" />
          Bagi Hasil Petani (80%)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm bg-slate-400/50 dark:bg-slate-600 inline-block" />
          Total Penjualan Bruto
        </span>
      </div>
    </div>
  );
};
