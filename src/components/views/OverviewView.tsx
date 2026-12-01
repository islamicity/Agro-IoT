import React, { useState } from 'react';
import { ArrowUpRight, CheckCircle2, AlertTriangle } from 'lucide-react';
import {
  DailyRevenuePoint,
  KumbungNode,
  Language,
  MonthlySalesPoint,
  NavSection,
  PosOrder,
  TelemetryPoint,
  WarehouseItem,
} from '../../types/platform';
import { TRANSLATIONS } from '../../lib/i18n';
import {
  DailyRevenueBarChart,
  MonthlyPerformanceChart,
  TelemetryYieldChart,
} from '../Charts';
import { ExportToolbar } from '../ExportToolbar';

interface OverviewViewProps {
  lang: Language;
  kumbungs: KumbungNode[];
  telemetryHistory: TelemetryPoint[];
  dailyRevenue: DailyRevenuePoint[];
  monthlySales: MonthlySalesPoint[];
  inventory: WarehouseItem[];
  orders: PosOrder[];
  cloudDigest: string;
  onNavigate: (section: NavSection) => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  lang,
  kumbungs,
  telemetryHistory,
  dailyRevenue,
  monthlySales,
  inventory,
  orders,
  cloudDigest,
  onNavigate,
}) => {
  const t = TRANSLATIONS[lang];
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const totalYieldKg = kumbungs.reduce((sum, k) => sum + k.estimatedYieldKg, 0);
  const todayRevenue = dailyRevenue[dailyRevenue.length - 1]?.revenueIdr || 0;
  const currentMonthSales = monthlySales[monthlySales.length - 1]?.revenueIdr || 0;
  const lowStockItems = inventory.filter((i) => i.stockKg <= i.minThresholdKg);

  const exportRows = dailyRevenue.map((d) => ({
    tanggal: d.date,
    pendapatan_idr: d.revenueIdr,
    jumlah_pesanan: d.ordersCount,
    panen_kg: d.harvestKg,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="text-2xl lg:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
            {t.overview.title}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">{t.overview.lead}</p>
        </div>
        <ExportToolbar
          lang={lang}
          filename="kaffah_laporan_harian"
          title="Laporan Pendapatan & Panen Harian 4B Kaffah"
          subtitle="Islamicity 4B Kaffah Agro-IoT"
          columns={[
            { header: 'Tanggal', key: 'tanggal' },
            { header: 'Pendapatan (IDR)', key: 'pendapatan_idr' },
            { header: 'Total Pesanan', key: 'jumlah_pesanan' },
            { header: 'Panen Jamur (Kg)', key: 'panen_kg' },
          ]}
          rows={exportRows}
        />
      </div>

      {/* Hero Facility Visual & Cloud Integrity Strip */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-5 relative min-h-[210px] bg-slate-900">
          {!heroImgFailed ? (
            <img
              src="/src/assets/images/hero_mushroom_kumbung_1796115332936.jpg"
              alt="Kumbung Otomatisasi IoT Islamicity 4B Kaffah"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="w-full h-full object-cover lg:absolute lg:inset-0"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-slate-900 to-emerald-950 p-6 text-emerald-400 text-sm font-medium">
              Kumbung Otomatisasi IoT 4B Kaffah
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent flex items-end p-5">
            <div className="text-white">
              <p className="text-xs text-emerald-300 font-medium">
                {kumbungs.length} Kumbung Aktif · Sinkronisasi Otomatis
              </p>
              <p className="text-sm font-semibold mt-0.5">
                Mikroklimat Terkendali · Zero-Waste Organik
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 p-6 flex flex-col justify-between gap-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t.overview.kpiYield}</p>
              <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {totalYieldKg.toFixed(1)} kg
              </p>
              <p className="mt-0.5 text-[11px] text-emerald-600 dark:text-emerald-400">
                4 Zona Budidaya
              </p>
            </div>

            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t.overview.kpiRevenueToday}
              </p>
              <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                Rp {(todayRevenue / 1_000_000).toFixed(2)} Jt
              </p>
              <p className="mt-0.5 text-[11px] text-emerald-600 dark:text-emerald-400">
                API Perbankan Aktif
              </p>
            </div>

            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t.overview.kpiMonthlySales}
              </p>
              <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                Rp {(currentMonthSales / 1_000_000).toFixed(1)} Jt
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                80% Bagi Hasil Petani
              </p>
            </div>

            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t.overview.kpiLowStock}
              </p>
              <p className="mt-1 text-xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
                {lowStockItems.length} SKU
              </p>
              <button
                type="button"
                onClick={() => onNavigate('pos_inventory')}
                className="mt-0.5 text-[11px] text-emerald-600 dark:text-emerald-400 hover:underline inline-flex items-center gap-0.5"
              >
                <span>Tinjau Gudang</span>
                <ArrowUpRight className="w-3 h-3" />
              </button>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {t.status.cloudVerified}
            </span>
            <span className="font-mono truncate max-w-md">
              SHA-256 Digest: {cloudDigest.slice(0, 24)}...
            </span>
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] p-5">
          <div className="flex items-center justify-between gap-4 mb-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {t.overview.iotChartTitle}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('iot')}
              className="text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline whitespace-nowrap"
            >
              Buka Kontrol IoT
            </button>
          </div>
          <TelemetryYieldChart data={telemetryHistory} />
        </div>

        <div className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] p-5">
          <div className="flex items-center justify-between gap-4 mb-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {t.overview.revenueChartTitle}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('finance')}
              className="text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline whitespace-nowrap"
            >
              Laporan Koperasi
            </button>
          </div>
          <DailyRevenueBarChart data={dailyRevenue} />
        </div>
      </div>

      {/* Monthly Performance + Low Stock & Recent Orders */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] p-5">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-4">
            {t.overview.monthlyChartTitle}
          </h2>
          <MonthlyPerformanceChart data={monthlySales} />
        </div>

        <div className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] p-5">
          <div className="flex items-center justify-between gap-4 mb-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {t.overview.recentOrders}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('blockchain')}
              className="text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline whitespace-nowrap"
            >
              Lacak Kiriman
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-3 font-medium">Order</th>
                  <th className="py-2 px-3 font-medium">Pembeli</th>
                  <th className="py-2 px-3 font-medium">Status</th>
                  <th className="py-2 pl-3 text-right font-medium">Nilai (IDR)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70 text-xs">
                {orders.slice(0, 5).map((order) => (
                  <tr key={order.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/30">
                    <td className="py-2.5 pr-3 font-mono font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {order.orderNumber}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                      {order.customerAlias}
                      <span className="block text-[11px] text-slate-400">
                        {order.warehouseName} · WA {order.whatsappNotified ? 'Terkirim' : 'Antre'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span
                        className={`font-medium ${
                          order.fulfillmentStatus === 'delivered'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {order.fulfillmentStatus === 'delivered'
                          ? 'Diterima'
                          : order.fulfillmentStatus === 'in_transit'
                            ? 'Dalam Kiriman'
                            : 'Dikemas'}
                      </span>
                    </td>
                    <td className="py-2.5 pl-3 text-right font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                      Rp {order.totalIdr.toLocaleString('id-ID')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {lowStockItems.length > 0 && (
            <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800/80 flex items-start gap-2.5 text-xs text-amber-700 dark:text-amber-400">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold">Pengingat Stok Menipis: </span>
                {lowStockItems
                  .map((i) => `${i.name} (${i.warehouseName}: ${i.stockKg} kg)`)
                  .join(' · ')}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
