import React, { Component, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  APILoadingStatus,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  Compass,
  Crosshair,
  Layers,
  MapPin,
  Maximize2,
  Mountain,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { IotThresholdConfig, KumbungNode, Language } from '../types/platform';

interface KumbungGeoMapProps {
  lang: Language;
  kumbungs: KumbungNode[];
  selectedKumbungId: string;
  thresholds: IotThresholdConfig;
  onSelectKumbung: (kumbungId: string) => void;
}

interface GeoFallback {
  lat: number;
  lng: number;
  elevationM: number;
}

const FALLBACK_COORDS: Record<string, GeoFallback> = {
  'kmg-01': { lat: -6.6497, lng: 106.8235, elevationM: 420 },
  'kmg-02': { lat: -6.7745, lng: 107.0686, elevationM: 760 },
  'kmg-03': { lat: -6.8117, lng: 107.6177, elevationM: 1240 },
  'kmg-04': { lat: -6.9218, lng: 106.9267, elevationM: 580 },
};

const WEST_JAVA_CENTER = { lat: -6.78, lng: 107.12 };

const GOOGLE_MAPS_API_KEY_PATTERN = /^AIza[0-9A-Za-z_-]{35}$/;
const PLACEHOLDER_KEY_PATTERN =
  /dummy|sementara|placeholder|example|sample|your[_-]?|my[_-]?|test[_-]?key|replace|changeme|invalid|fake|xxxxxx/i;

function isValidGoogleMapsApiKey(rawKey: string): boolean {
  const trimmed = rawKey.trim();
  return GOOGLE_MAPS_API_KEY_PATTERN.test(trimmed) && !PLACEHOLDER_KEY_PATTERN.test(trimmed);
}

interface GoogleMapErrorBoundaryProps {
  onError: () => void;
  children: React.ReactNode;
}

interface GoogleMapErrorBoundaryState {
  hasError: boolean;
}

class GoogleMapErrorBoundary extends Component<
  GoogleMapErrorBoundaryProps,
  GoogleMapErrorBoundaryState
> {
  state: GoogleMapErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): GoogleMapErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(): void {
    this.props.onError();
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      return null;
    }
    return this.props.children;
  }
}

const MAP_COPY: Record<
  Language,
  {
    fitAll: string;
    focusSelected: string;
    googleLayer: string;
    topoLayer: string;
    optimalStatus: string;
    warningStatus: string;
    criticalStatus: string;
    elevation: string;
    coords: string;
    distanceHub: string;
    readiness: string;
    inspectBtn: string;
    mapsLoadError: string;
    invalidKeyNote: string;
    loadingMap: string;
    coordProjectionNote: string;
    noUnits: string;
    hubLabel: string;
  }
> = {
  id: {
    fitAll: 'Semua Titik',
    focusSelected: 'Fokus Terpilih',
    googleLayer: 'Google Maps',
    topoLayer: 'Proyeksi Koordinat',
    optimalStatus: 'Optimal',
    warningStatus: 'Peringatan',
    criticalStatus: 'CO₂ Tinggi',
    elevation: 'Elevasi',
    coords: 'Koordinat',
    distanceHub: 'Jarak dari Hub Koperasi',
    readiness: 'Kesiapan Panen',
    inspectBtn: 'Periksa & Kendalikan',
    mapsLoadError:
      'Lapisan peta Google Maps tidak dapat dimuat. Menampilkan peta proyeksi koordinat Jawa Barat secara otomatis.',
    invalidKeyNote:
      'Kunci Google Maps yang tersimpan belum valid. Perbarui dengan kunci Maps JavaScript API aktif untuk menampilkan peta jalan/satelit.',
    loadingMap: 'Memuat peta Google Maps...',
    coordProjectionNote:
      'Proyeksi Koordinat Jawa Barat aktif · Aktifkan kunci Google Maps di Pengaturan untuk lapisan satelit/jalan.',
    noUnits: 'Tidak ada kumbung yang cocok dengan filter pencarian.',
    hubLabel: 'Hub Sentral Cianjur',
  },
  en: {
    fitAll: 'Fit All Sites',
    focusSelected: 'Focus Selected',
    googleLayer: 'Google Maps',
    topoLayer: 'Coordinate Grid',
    optimalStatus: 'Optimal',
    warningStatus: 'Warning',
    criticalStatus: 'High CO₂',
    elevation: 'Elevation',
    coords: 'Coordinates',
    distanceHub: 'Distance to Coop Hub',
    readiness: 'Harvest Readiness',
    inspectBtn: 'Inspect & Control',
    mapsLoadError:
      'Google Maps layer could not be loaded. Displaying interactive coordinate projection map.',
    invalidKeyNote:
      'The configured Google Maps API key is invalid or a placeholder. Replace it with an active Maps JavaScript API key to enable live map tiles.',
    loadingMap: 'Loading Google Maps...',
    coordProjectionNote:
      'West Java coordinate projection active · Configure Google Maps API key in Settings for road/satellite tiles.',
    noUnits: 'No chambers match the active search filter.',
    hubLabel: 'Central Coop Hub',
  },
  ar: {
    fitAll: 'عرض جميع المواقع',
    focusSelected: 'تركيز على المحدد',
    googleLayer: 'خرائط جوجل',
    topoLayer: 'إسقاط الإحداثيات',
    optimalStatus: 'مثالي',
    warningStatus: 'تحذير',
    criticalStatus: 'CO₂ مرتفع',
    elevation: 'الارتفاع',
    coords: 'الإحداثيات',
    distanceHub: 'المسافة إلى المركز',
    readiness: 'جاهزية الحصاد',
    inspectBtn: 'فحص وتحكم',
    mapsLoadError:
      'تعذر تحميل طبقة خرائط جوجل. يتم عرض خريطة إسقاط الإحداثيات التفاعلية.',
    invalidKeyNote:
      'مفتاح خرائط جوجل المُعد غير صالح أو مؤقت. استبدله بمفتاح Maps JavaScript API صالح لعرض الخريطة الحية.',
    loadingMap: 'جارٍ تحميل خرائط جوجل...',
    coordProjectionNote:
      'خريطة إسقاط الإحداثيات نشطة · قم بتفعيل مفتاح خرائط جوجل في الإعدادات لطبقة الطرق.',
    noUnits: 'لا توجد غرف تطابق البحث.',
    hubLabel: 'المركز التعاوني',
  },
};

function resolveCoords(node: KumbungNode): GeoFallback {
  if (typeof node.lat === 'number' && typeof node.lng === 'number' && !Number.isNaN(node.lat)) {
    return {
      lat: node.lat,
      lng: node.lng,
      elevationM: typeof node.elevationM === 'number' ? node.elevationM : 650,
    };
  }
  return FALLBACK_COORDS[node.id] ?? { lat: -6.78, lng: 107.12, elevationM: 600 };
}

function getBreachSeverity(
  node: KumbungNode,
  rules: IotThresholdConfig,
): 'optimal' | 'warning' | 'critical' {
  if (!rules.enabled) return 'optimal';
  if (node.co2Ppm > rules.co2MaxPpm) return 'critical';
  if (
    node.temperature < rules.tempMinC ||
    node.temperature > rules.tempMaxC ||
    node.humidity < rules.humidityMinPct ||
    node.humidity > rules.humidityMaxPct
  ) {
    return 'warning';
  }
  return 'optimal';
}

function haversineKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const r = 6371;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h =
    sinDLat * sinDLat +
    Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * sinDLng * sinDLng;
  return 2 * r * Math.asin(Math.sqrt(h));
}

const MapViewportSync: React.FC<{
  kumbungs: KumbungNode[];
  selectedKumbungId: string;
  fitNonce: number;
  focusNonce: number;
}> = ({ kumbungs, selectedKumbungId, fitNonce, focusNonce }) => {
  const map = useMap();
  const coreLib = useMapsLibrary('core');
  const kumbungsRef = useRef(kumbungs);
  kumbungsRef.current = kumbungs;

  const coordSignature = kumbungs
    .map((node) => {
      const coords = resolveCoords(node);
      return `${node.id}:${coords.lat.toFixed(5)},${coords.lng.toFixed(5)}`;
    })
    .join('|');

  useEffect(() => {
    if (!map || focusNonce <= 0) return;
    const target = kumbungsRef.current.find((k) => k.id === selectedKumbungId);
    if (!target) return;
    const coords = resolveCoords(target);
    map.panTo({ lat: coords.lat, lng: coords.lng });
    map.setZoom(11);
  }, [focusNonce, map, selectedKumbungId]);

  useEffect(() => {
    if (!map || !coreLib || !coordSignature) return;
    const current = kumbungsRef.current;
    if (current.length === 0) return;
    const bounds = new coreLib.LatLngBounds();
    for (const node of current) {
      const coords = resolveCoords(node);
      bounds.extend({ lat: coords.lat, lng: coords.lng });
    }
    map.fitBounds(bounds, { top: 44, right: 44, bottom: 44, left: 44 });
  }, [coordSignature, coreLib, fitNonce, map]);

  return null;
};

interface MarkerItemProps {
  node: KumbungNode;
  isSelected: boolean;
  severity: 'optimal' | 'warning' | 'critical';
  isInfoOpen: boolean;
  copy: (typeof MAP_COPY)['id'];
  onClickMarker: (nodeId: string) => void;
  onCloseInfo: () => void;
}

const KumbungAdvancedMarker: React.FC<MarkerItemProps> = ({
  node,
  isSelected,
  severity,
  isInfoOpen,
  copy,
  onClickMarker,
  onCloseInfo,
}) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const coords = resolveCoords(node);

  const pinPalette = useMemo(() => {
    if (severity === 'critical') {
      return { background: '#e11d48', borderColor: '#881337', glyphColor: '#ffffff' };
    }
    if (severity === 'warning') {
      return { background: '#f59e0b', borderColor: '#92400e', glyphColor: '#ffffff' };
    }
    if (isSelected) {
      return { background: '#10b981', borderColor: '#064e3b', glyphColor: '#ffffff' };
    }
    return { background: '#059669', borderColor: '#065f46', glyphColor: '#ecfdf5' };
  }, [isSelected, severity]);

  const zoneShort = node.location.split('·')[1]?.trim().replace('Zona ', '') || node.id.slice(-2);

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: coords.lat, lng: coords.lng }}
        zIndex={isSelected ? 1000 : severity !== 'optimal' ? 500 : 100}
        title={`${node.name} (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`}
        onClick={() => onClickMarker(node.id)}
      >
        <Pin
          background={pinPalette.background}
          borderColor={pinPalette.borderColor}
          glyphColor={pinPalette.glyphColor}
          scale={isSelected ? 1.25 : 1.05}
          glyphText={zoneShort}
        />
      </AdvancedMarker>

      {isInfoOpen && marker && (
        <InfoWindow anchor={marker} maxWidth={270} onCloseClick={onCloseInfo}>
          <div className="p-1 text-slate-900 space-y-1.5 font-sans">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-900">{node.name}</span>
              <span
                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                  severity === 'critical'
                    ? 'bg-rose-100 text-rose-800'
                    : severity === 'warning'
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                {severity === 'critical'
                  ? copy.criticalStatus
                  : severity === 'warning'
                    ? copy.warningStatus
                    : copy.optimalStatus}
              </span>
            </div>
            <p className="text-[11px] text-slate-600">{node.location}</p>
            <p className="text-[10px] font-mono text-slate-500">
              {coords.lat.toFixed(4)}°, {coords.lng.toFixed(4)}° · {coords.elevationM} mdpl
            </p>
            <div className="grid grid-cols-3 gap-1.5 pt-1 border-t border-slate-200 text-[11px] font-mono">
              <div>
                <span className="block font-sans text-[9px] text-slate-400">Temp</span>
                <span className="font-semibold">{node.temperature.toFixed(1)}°C</span>
              </div>
              <div>
                <span className="block font-sans text-[9px] text-slate-400">RH</span>
                <span className="font-semibold">{node.humidity.toFixed(1)}%</span>
              </div>
              <div>
                <span className="block font-sans text-[9px] text-slate-400">CO₂</span>
                <span className="font-semibold">{node.co2Ppm}</span>
              </div>
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

const GoogleMapMarkersLayer: React.FC<{
  kumbungs: KumbungNode[];
  selectedKumbungId: string;
  thresholds: IotThresholdConfig;
  infoOpenId: string | null;
  copy: (typeof MAP_COPY)['id'];
  onClickMarker: (id: string) => void;
  onCloseInfo: () => void;
}> = ({
  kumbungs,
  selectedKumbungId,
  thresholds,
  infoOpenId,
  copy,
  onClickMarker,
  onCloseInfo,
}) => {
  const map = useMap();
  const markerLib = useMapsLibrary('marker');

  if (!map || !markerLib?.AdvancedMarkerElement || !markerLib?.PinElement) {
    return null;
  }

  return (
    <>
      {kumbungs.map((node) => (
        <KumbungAdvancedMarker
          key={node.id}
          node={node}
          isSelected={node.id === selectedKumbungId}
          severity={getBreachSeverity(node, thresholds)}
          isInfoOpen={infoOpenId === node.id}
          copy={copy}
          onClickMarker={onClickMarker}
          onCloseInfo={onCloseInfo}
        />
      ))}
    </>
  );
};

type WindowWithGmAuthFailure = Window & {
  gm_authFailure?: () => void;
};

const GoogleMapInner: React.FC<{
  kumbungs: KumbungNode[];
  selectedKumbungId: string;
  thresholds: IotThresholdConfig;
  copy: (typeof MAP_COPY)['id'];
  fitNonce: number;
  focusNonce: number;
  onSelectKumbung: (id: string) => void;
  onFallbackToProjection: (reason: string) => void;
}> = ({
  kumbungs,
  selectedKumbungId,
  thresholds,
  copy,
  fitNonce,
  focusNonce,
  onSelectKumbung,
  onFallbackToProjection,
}) => {
  const status = useApiLoadingStatus();
  const [authFailed, setAuthFailed] = useState(false);
  const [infoOpenId, setInfoOpenId] = useState<string | null>(selectedKumbungId || null);
  const fallbackRef = useRef(onFallbackToProjection);
  fallbackRef.current = onFallbackToProjection;

  useEffect(() => {
    const win = window as WindowWithGmAuthFailure;
    const previousHandler = win.gm_authFailure;
    const handleAuthFailure = () => {
      setAuthFailed(true);
      fallbackRef.current(copy.mapsLoadError);
      previousHandler?.();
    };
    win.gm_authFailure = handleAuthFailure;
    return () => {
      if (win.gm_authFailure === handleAuthFailure) {
        win.gm_authFailure = previousHandler;
      }
    };
  }, [copy.mapsLoadError]);

  useEffect(() => {
    if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
      setAuthFailed(true);
      fallbackRef.current(copy.mapsLoadError);
    }
  }, [copy.mapsLoadError, status]);

  useEffect(() => {
    if (selectedKumbungId) {
      setInfoOpenId(selectedKumbungId);
    }
  }, [selectedKumbungId]);

  const handleClickMarker = useCallback(
    (id: string) => {
      onSelectKumbung(id);
      setInfoOpenId(id);
    },
    [onSelectKumbung],
  );

  const handleCloseInfo = useCallback(() => {
    setInfoOpenId(null);
  }, []);

  if (authFailed || status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
    return null;
  }

  if (status !== APILoadingStatus.LOADED) {
    return (
      <div className="h-[360px] rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1116] flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
        {copy.loadingMap}
      </div>
    );
  }

  return (
    <div className="relative w-full h-[360px] rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800">
      <GoogleMap
        mapId="DEMO_MAP_ID"
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        defaultCenter={WEST_JAVA_CENTER}
        defaultZoom={9}
        gestureHandling="cooperative"
        mapTypeControl={false}
        streetViewControl={false}
        fullscreenControl={false}
        style={{ width: '100%', height: '100%' }}
      >
        <MapViewportSync
          kumbungs={kumbungs}
          selectedKumbungId={selectedKumbungId}
          fitNonce={fitNonce}
          focusNonce={focusNonce}
        />

        <GoogleMapMarkersLayer
          kumbungs={kumbungs}
          selectedKumbungId={selectedKumbungId}
          thresholds={thresholds}
          infoOpenId={infoOpenId}
          copy={copy}
          onClickMarker={handleClickMarker}
          onCloseInfo={handleCloseInfo}
        />
      </GoogleMap>
    </div>
  );
};

// Coordinate bounds for West Java Agro Corridor (Bogor - Sukabumi - Cianjur - Lembang)
const BOUNDS = {
  minLat: -7.02,
  maxLat: -6.54,
  minLng: 106.68,
  maxLng: 107.76,
};

function projectToSvg(lat: number, lng: number, width: number, height: number) {
  const padX = 48;
  const padY = 34;
  const xRatio = (lng - BOUNDS.minLng) / (BOUNDS.maxLng - BOUNDS.minLng);
  const yRatio = (BOUNDS.maxLat - lat) / (BOUNDS.maxLat - BOUNDS.minLat);
  return {
    x: padX + xRatio * (width - padX * 2),
    y: padY + yRatio * (height - padY * 2),
  };
}

export const KumbungGeoMap: React.FC<KumbungGeoMapProps> = ({
  lang,
  kumbungs,
  selectedKumbungId,
  thresholds,
  onSelectKumbung,
}) => {
  const copy = MAP_COPY[lang];
  const rawMapsApiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
  const hasInvalidConfiguredKey = rawMapsApiKey.length > 0 && !isValidGoogleMapsApiKey(rawMapsApiKey);
  const mapsApiKey = isValidGoogleMapsApiKey(rawMapsApiKey) ? rawMapsApiKey : '';
  const [layerMode, setLayerMode] = useState<'google' | 'projection'>(() =>
    mapsApiKey ? 'google' : 'projection',
  );
  const [mapsErrorBanner, setMapsErrorBanner] = useState<string | null>(null);
  const [fitNonce, setFitNonce] = useState(0);
  const [focusNonce, setFocusNonce] = useState(0);
  const [zoomScale, setZoomScale] = useState(1);

  const handleFallbackToProjection = useCallback((reason: string) => {
    setMapsErrorBanner(reason);
    setLayerMode('projection');
  }, []);

  const selectedNode = useMemo(
    () => kumbungs.find((k) => k.id === selectedKumbungId) ?? kumbungs[0] ?? null,
    [kumbungs, selectedKumbungId],
  );

  const svgWidth = 720;
  const svgHeight = 360;

  // Regional cold-chain logistics hub in Cianjur corridor
  const hubPoint = projectToSvg(WEST_JAVA_CENTER.lat, WEST_JAVA_CENTER.lng, svgWidth, svgHeight);

  const latGrid = [-6.6, -6.7, -6.8, -6.9, -7.0];
  const lngGrid = [106.8, 107.0, 107.2, 107.4, 107.6];

  return (
    <div className="space-y-3">
      {/* Top Map Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px]">
          <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            {copy.optimalStatus}
          </span>
          <span className="text-slate-300 dark:text-slate-700">·</span>
          <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-medium">
            <span className="w-2 h-2 rounded-full bg-amber-500" />
            {copy.warningStatus}
          </span>
          <span className="text-slate-300 dark:text-slate-700">·</span>
          <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 font-medium">
            <span className="w-2 h-2 rounded-full bg-rose-500" />
            {copy.criticalStatus}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {mapsApiKey && !mapsErrorBanner && (
            <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700/80 p-0.5 bg-slate-50 dark:bg-[#0B1116]">
              <button
                type="button"
                onClick={() => setLayerMode('google')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                  layerMode === 'google'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Layers className="w-3 h-3" />
                {copy.googleLayer}
              </button>
              <button
                type="button"
                onClick={() => setLayerMode('projection')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                  layerMode === 'projection'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Compass className="w-3 h-3" />
                {copy.topoLayer}
              </button>
            </div>
          )}

          {layerMode === 'google' && mapsApiKey ? (
            <>
              <button
                type="button"
                onClick={() => setFocusNonce((n) => n + 1)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium border border-slate-200 dark:border-slate-700/80 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <Crosshair className="w-3 h-3 text-emerald-500" />
                {copy.focusSelected}
              </button>
              <button
                type="button"
                onClick={() => setFitNonce((n) => n + 1)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium border border-slate-200 dark:border-slate-700/80 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <Maximize2 className="w-3 h-3" />
                {copy.fitAll}
              </button>
            </>
          ) : (
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                aria-label="Zoom in"
                onClick={() => setZoomScale((z) => Math.min(1.6, Number((z + 0.2).toFixed(1))))}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700/80 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Zoom out"
                onClick={() => setZoomScale((z) => Math.max(1, Number((z - 0.2).toFixed(1))))}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700/80 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setZoomScale(1)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium border border-slate-200 dark:border-slate-700/80 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <Maximize2 className="w-3 h-3" />
                {copy.fitAll}
              </button>
            </div>
          )}
        </div>
      </div>

      {mapsErrorBanner && (
        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{mapsErrorBanner}</span>
        </div>
      )}

      {/* Map Viewport */}
      {kumbungs.length === 0 ? (
        <div className="h-[360px] rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1116] flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
          {copy.noUnits}
        </div>
      ) : layerMode === 'google' && mapsApiKey ? (
        <GoogleMapErrorBoundary onError={() => handleFallbackToProjection(copy.mapsLoadError)}>
          <APIProvider
            apiKey={mapsApiKey}
            libraries={['marker']}
            language={lang === 'en' ? 'en' : lang === 'ar' ? 'ar' : 'id'}
            region="ID"
            onError={() => handleFallbackToProjection(copy.mapsLoadError)}
          >
            <GoogleMapInner
              kumbungs={kumbungs}
              selectedKumbungId={selectedKumbungId}
              thresholds={thresholds}
              copy={copy}
              fitNonce={fitNonce}
              focusNonce={focusNonce}
              onSelectKumbung={onSelectKumbung}
              onFallbackToProjection={handleFallbackToProjection}
            />
          </APIProvider>
        </GoogleMapErrorBoundary>
      ) : (
        <div className="relative h-[360px] rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#0B1116] overflow-hidden">
          <svg
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            className="w-full h-full select-none transition-transform duration-300"
            style={{ transform: `scale(${zoomScale})`, transformOrigin: 'center center' }}
            role="img"
            aria-label="West Java Kumbung Coordinate Distribution Map"
          >
            <defs>
              <radialGradient id="highlandGlow" cx="55%" cy="45%" r="60%">
                <stop offset="0%" stopColor="rgba(16, 185, 129, 0.14)" />
                <stop offset="100%" stopColor="rgba(15, 23, 42, 0)" />
              </radialGradient>
            </defs>

            <rect width={svgWidth} height={svgHeight} fill="url(#highlandGlow)" />

            {/* West Java Highland Topographic Contour Curves */}
            <path
              d="M 35 120 Q 190 70, 340 135 T 670 165"
              fill="none"
              stroke="currentColor"
              className="text-emerald-500/20"
              strokeWidth="26"
              strokeLinecap="round"
            />
            <path
              d="M 85 245 Q 250 185, 430 205 T 665 180"
              fill="none"
              stroke="currentColor"
              className="text-sky-500/10"
              strokeWidth="18"
              strokeLinecap="round"
            />

            {/* Coordinate Graticule Grid (Latitude & Longitude) */}
            {latGrid.map((lat) => {
              const p = projectToSvg(lat, BOUNDS.minLng, svgWidth, svgHeight);
              return (
                <g key={lat}>
                  <line
                    x1={40}
                    y1={p.y}
                    x2={svgWidth - 18}
                    y2={p.y}
                    stroke="currentColor"
                    className="text-slate-300/70 dark:text-slate-800"
                    strokeDasharray="3 4"
                    strokeWidth="1"
                  />
                  <text
                    x={8}
                    y={p.y + 3}
                    fontSize="9"
                    fontFamily="ui-monospace, monospace"
                    className="fill-slate-400 dark:fill-slate-500"
                  >
                    {Math.abs(lat).toFixed(1)}°S
                  </text>
                </g>
              );
            })}

            {lngGrid.map((lng) => {
              const p = projectToSvg(BOUNDS.minLat, lng, svgWidth, svgHeight);
              return (
                <g key={lng}>
                  <line
                    x1={p.x}
                    y1={18}
                    x2={p.x}
                    y2={svgHeight - 24}
                    stroke="currentColor"
                    className="text-slate-300/70 dark:text-slate-800"
                    strokeDasharray="3 4"
                    strokeWidth="1"
                  />
                  <text
                    x={p.x - 16}
                    y={svgHeight - 8}
                    fontSize="9"
                    fontFamily="ui-monospace, monospace"
                    className="fill-slate-400 dark:fill-slate-500"
                  >
                    {lng.toFixed(1)}°E
                  </text>
                </g>
              );
            })}

            {/* Cold-chain Logistics Vectors from Hub to Each Kumbung */}
            {kumbungs.map((node) => {
              const coords = resolveCoords(node);
              const pt = projectToSvg(coords.lat, coords.lng, svgWidth, svgHeight);
              const isSelected = node.id === selectedKumbungId;
              return (
                <line
                  key={`route-${node.id}`}
                  x1={hubPoint.x}
                  y1={hubPoint.y}
                  x2={pt.x}
                  y2={pt.y}
                  stroke={isSelected ? '#10b981' : 'rgba(148, 163, 184, 0.35)'}
                  strokeWidth={isSelected ? 1.8 : 1}
                  strokeDasharray={isSelected ? '5 3' : '3 4'}
                />
              );
            })}

            {/* Central Cooperative Cold-Chain Hub Marker */}
            <g transform={`translate(${hubPoint.x}, ${hubPoint.y})`}>
              <rect
                x={-6}
                y={-6}
                width={12}
                height={12}
                rx={3}
                className="fill-slate-700 dark:fill-slate-200"
                opacity={0.85}
              />
              <text
                x={10}
                y={3}
                fontSize="9.5"
                fontWeight="600"
                className="fill-slate-600 dark:fill-slate-400"
              >
                {copy.hubLabel}
              </text>
            </g>

            {/* Kumbung Coordinate Markers */}
            {kumbungs.map((node, idx) => {
              const coords = resolveCoords(node);
              const pt = projectToSvg(coords.lat, coords.lng, svgWidth, svgHeight);
              const isSelected = node.id === selectedKumbungId;
              const severity = getBreachSeverity(node, thresholds);
              const fillHex =
                severity === 'critical'
                  ? '#e11d48'
                  : severity === 'warning'
                    ? '#f59e0b'
                    : '#10b981';
              const cityName = node.location.split('·')[0]?.trim() || node.name;
              const zoneCode = node.location.split('·')[1]?.trim() || `Z${idx + 1}`;
              // Offset label to avoid overlapping Cianjur hub
              const labelOnLeft = coords.lng > 107.4;

              return (
                <g
                  key={node.id}
                  transform={`translate(${pt.x}, ${pt.y})`}
                  onClick={() => onSelectKumbung(node.id)}
                  className="cursor-pointer"
                  role="button"
                  tabIndex={0}
                  aria-label={`${node.name} ${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectKumbung(node.id);
                    }
                  }}
                >
                  {isSelected && (
                    <circle
                      r={18}
                      fill={fillHex}
                      fillOpacity={0.18}
                      stroke={fillHex}
                      strokeWidth={1.5}
                    />
                  )}
                  <circle
                    r={isSelected ? 10 : 8}
                    fill={fillHex}
                    stroke="#ffffff"
                    strokeWidth={2}
                  />
                  <text
                    textAnchor="middle"
                    dy="3.5"
                    fontSize="9"
                    fontWeight="700"
                    fill="#ffffff"
                  >
                    {idx + 1}
                  </text>

                  <g transform={`translate(${labelOnLeft ? -118 : 14}, -16)`}>
                    <rect
                      width={106}
                      height={32}
                      rx={6}
                      className={
                        isSelected
                          ? 'fill-white dark:fill-[#111921] stroke-emerald-500'
                          : 'fill-white/95 dark:fill-[#111921]/95 stroke-slate-300 dark:stroke-slate-700'
                      }
                      strokeWidth={isSelected ? 1.5 : 1}
                    />
                    <text
                      x={7}
                      y={13}
                      fontSize="9.5"
                      fontWeight="700"
                      className="fill-slate-900 dark:fill-slate-100"
                    >
                      {cityName}
                    </text>
                    <text
                      x={7}
                      y={24}
                      fontSize="8.5"
                      fontFamily="ui-monospace, monospace"
                      className="fill-slate-500 dark:fill-slate-400"
                    >
                      {zoneCode} · {node.temperature.toFixed(1)}°C
                    </text>
                  </g>
                </g>
              );
            })}
          </svg>

          {/* Top-Left Region Scale Overlay */}
          <div className="absolute top-2.5 left-3 pointer-events-none rounded-md bg-white/90 dark:bg-[#111921]/90 border border-slate-200 dark:border-slate-700/80 px-2.5 py-1 text-[10px] font-mono tabular-nums text-slate-600 dark:text-slate-300">
            JAWA BARAT · 6.5°S–7.0°S / 106.7°E–107.7°E
          </div>

          {!mapsApiKey && (
            <div className="absolute bottom-2.5 left-3 right-3 pointer-events-none flex justify-end">
              <span className="rounded-md bg-white/90 dark:bg-[#111921]/90 border border-slate-200 dark:border-slate-700/80 px-2.5 py-1 text-[10px] text-slate-500 dark:text-slate-400">
                {hasInvalidConfiguredKey ? copy.invalidKeyNote : copy.coordProjectionNote}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Selected Site Geographic & Telemetry Quick Strip */}
      {selectedNode && (
        <div className="rounded-lg bg-slate-50 dark:bg-[#0B1116] border border-slate-200/80 dark:border-slate-800/80 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          {(() => {
            const coords = resolveCoords(selectedNode);
            const distKm = haversineKm(
              coords.lat,
              coords.lng,
              WEST_JAVA_CENTER.lat,
              WEST_JAVA_CENTER.lng,
            );
            return (
              <>
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
                    <MapPin className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    <span className="truncate">{selectedNode.name}</span>
                    <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
                      ({selectedNode.location})
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400">
                    <span>
                      {copy.coords}: {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Mountain className="w-3 h-3 text-slate-400" />
                      {coords.elevationM} mdpl
                    </span>
                    <span>
                      {copy.distanceHub}: {distKm.toFixed(1)} km
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-3 text-xs font-mono tabular-nums shrink-0">
                  <div className="text-right">
                    <span className="block font-sans text-[10px] text-slate-500 dark:text-slate-400">
                      {copy.readiness}
                    </span>
                    <span className="font-bold text-emerald-600 dark:text-emerald-400">
                      {selectedNode.harvestReadinessPct}% · {selectedNode.estimatedYieldKg} kg
                    </span>
                  </div>
                </div>
              </>
            );
          })()}
        </div>
      )}

      {/* Quick Coordinate Selector Strip across Filtered Sites */}
      {kumbungs.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {kumbungs.map((node, idx) => {
            const coords = resolveCoords(node);
            const isSelected = node.id === selectedKumbungId;
            const severity = getBreachSeverity(node, thresholds);
            const cityLabel = node.location.split('·')[0]?.trim() || node.name;
            return (
              <button
                key={`geo-chip-${node.id}`}
                type="button"
                onClick={() => onSelectKumbung(node.id)}
                className={`text-left rounded-lg px-2.5 py-2 border transition-colors ${
                  isSelected
                    ? 'border-emerald-500 bg-emerald-500/10'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D131A] hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-1 text-[11px]">
                  <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {idx + 1}. {cityLabel}
                  </span>
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      severity === 'critical'
                        ? 'bg-rose-500'
                        : severity === 'warning'
                          ? 'bg-amber-500'
                          : 'bg-emerald-500'
                    }`}
                  />
                </div>
                <p className="mt-0.5 text-[10px] font-mono tabular-nums text-slate-500 dark:text-slate-400 truncate">
                  {coords.lat.toFixed(3)}, {coords.lng.toFixed(3)}
                </p>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
