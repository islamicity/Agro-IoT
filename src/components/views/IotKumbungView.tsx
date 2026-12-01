import React from 'react';
import { Droplets, Fan, ShieldAlert, Sun, Thermometer } from 'lucide-react';
import { KumbungNode, Language, TelemetryPoint } from '../../types/platform';
import { TRANSLATIONS } from '../../lib/i18n';
import { TelemetryYieldChart } from '../Charts';
import { ExportToolbar } from '../ExportToolbar';

interface IotKumbungViewProps {
  lang: Language;
  kumbungs: KumbungNode[];
  telemetryHistory: TelemetryPoint[];
  searchQuery: string;
  onActuate: (
    kumbungId: string,
    patch: Partial<
      Pick<
        KumbungNode,
        'mistingActive' | 'exhaustActive' | 'uvSterilizerActive' | 'autoMode' | 'targetHumidity'
      >
    >,
  ) => void;
}

export const IotKumbungView: React.FC<IotKumbungViewProps> = ({
  lang,
  kumbungs,
  telemetryHistory,
  searchQuery,
  onActuate,
}) => {
  const t = TRANSLATIONS[lang];
  const filtered = kumbungs.filter(
    (k) =>
      k.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      k.species.toLowerCase().includes(searchQuery.toLowerCase()) ||
      k.location.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const exportRows = filtered.map((k) => ({
    kode: k.id,
    nama: k.name,
    lokasi: k.location,
    spesies: k.species,
    suhu_c: k.temperature,
    kelembapan_pct: k.humidity,
    co2_ppm: k.co2Ppm,
    kesiapan_panen_pct: k.harvestReadinessPct,
    estimasi_panen_kg: k.estimatedYieldKg,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {t.iot.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{t.iot.lead}</p>
        </div>
        <ExportToolbar
          lang={lang}
          filename="kaffah_telemetri_iot"
          title="Laporan Telemetri IoT & Prediksi Panen Kumbung"
          subtitle="Real-time Sensor & Keberlanjutan"
          columns={[
            { header: 'ID', key: 'kode' },
            { header: 'Nama Kumbung', key: 'nama' },
            { header: 'Lokasi', key: 'lokasi' },
            { header: 'Spesies Jamur', key: 'spesies' },
            { header: 'Suhu (°C)', key: 'suhu_c' },
            { header: 'Kelembapan (%)', key: 'kelembapan_pct' },
            { header: 'CO2 (ppm)', key: 'co2_ppm' },
            { header: 'Kesiapan (%)', key: 'kesiapan_panen_pct' },
            { header: 'Estimasi Panen (kg)', key: 'estimasi_panen_kg' },
          ]}
          rows={exportRows}
        />
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] p-5">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-3">
          {t.overview.iotChartTitle}
        </h2>
        <TelemetryYieldChart data={telemetryHistory} />
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] p-8 text-center text-sm text-slate-500">
          Tidak ada unit kumbung yang sesuai dengan pencarian "{searchQuery}".
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {filtered.map((node) => (
            <div
              key={node.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#111921] p-5 space-y-5"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    {node.name}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {node.species} · {node.location}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onActuate(node.id, { autoMode: !node.autoMode })}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    node.autoMode
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {t.iot.autoMode}: {node.autoMode ? 'ON' : 'MANUAL'}
                </button>
              </div>

              {/* Sensor Telemetry Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-3 border-y border-slate-200 dark:border-slate-800/80">
                <div>
                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                    <Thermometer className="w-3.5 h-3.5 text-amber-500" />
                    Suhu
                  </span>
                  <p className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {node.temperature.toFixed(1)}°C
                  </p>
                </div>
                <div>
                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                    <Droplets className="w-3.5 h-3.5 text-emerald-500" />
                    Kelembapan
                  </span>
                  <p className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {node.humidity.toFixed(1)}%
                  </p>
                </div>
                <div>
                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                    <Fan className="w-3.5 h-3.5 text-sky-500" />
                    CO2
                  </span>
                  <p className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {node.co2Ppm} ppm
                  </p>
                </div>
                <div>
                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                    <Sun className="w-3.5 h-3.5 text-yellow-500" />
                    Substrat / Lux
                  </span>
                  <p className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {node.substrateMoisture.toFixed(0)}%
                  </p>
                </div>
              </div>

              {/* Precision Harvest & Sustainability Analytics */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-600 dark:text-slate-400">
                    {t.iot.readiness} ({t.iot.projectedYield}:{' '}
                    <strong className="font-mono text-slate-900 dark:text-slate-100">
                      {node.estimatedYieldKg} kg
                    </strong>
                    )
                  </span>
                  <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                    {node.harvestReadinessPct}%
                  </span>
                </div>
                <div className="h-2 w-full rounded bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 rounded transition-all"
                    style={{ width: `${node.harvestReadinessPct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                  <span>
                    {t.iot.waterSaved}:{' '}
                    <span className="font-mono">{node.waterSavedLiters} L</span>
                  </span>
                  <span>
                    {t.iot.energyIntensity}:{' '}
                    <span className="font-mono">{node.energyKwhPerKg} kWh/kg</span>
                  </span>
                </div>
              </div>

              {/* Target Humidity Slider + Relay Actuators */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between gap-4 text-xs">
                  <label htmlFor={`hum-${node.id}`} className="text-slate-600 dark:text-slate-400">
                    Target Kelembapan Otomatis:{' '}
                    <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {node.targetHumidity}%
                    </span>
                  </label>
                  <input
                    id={`hum-${node.id}`}
                    type="range"
                    min={72}
                    max={95}
                    value={node.targetHumidity}
                    onChange={(e) =>
                      onActuate(node.id, { targetHumidity: Number(e.target.value) })
                    }
                    className="w-36 accent-emerald-500"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onActuate(node.id, { mistingActive: !node.mistingActive, autoMode: false })
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                      node.mistingActive
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <Droplets className="w-3.5 h-3.5" />
                    <span>
                      {t.iot.misting}: {node.mistingActive ? 'ON' : 'OFF'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onActuate(node.id, { exhaustActive: !node.exhaustActive, autoMode: false })
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                      node.exhaustActive
                        ? 'bg-sky-600 border-sky-600 text-white'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <Fan className="w-3.5 h-3.5" />
                    <span>
                      {t.iot.exhaust}: {node.exhaustActive ? 'ON' : 'OFF'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onActuate(node.id, { uvSterilizerActive: !node.uvSterilizerActive })
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                      node.uvSterilizerActive
                        ? 'bg-amber-600 border-amber-600 text-white'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <ShieldAlert className="w-3.5 h-3.5" />
                    <span>
                      {t.iot.uvSterilizer}: {node.uvSterilizerActive ? 'ON' : 'OFF'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
