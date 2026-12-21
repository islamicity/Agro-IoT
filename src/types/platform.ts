export type Language = 'id' | 'en' | 'ar';

export type UserRole = 'admin' | 'farmer' | 'cashier' | 'buyer';

export type NavSection =
  | 'overview'
  | 'iot'
  | 'pos_inventory'
  | 'blockchain'
  | 'finance'
  | 'security_api';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  cooperativeMemberId?: string;
  twoFactorEnabled: boolean;
  preferredLang: Language;
  createdAt: string;
  updatedAt: string;
}

export interface KumbungNode {
  id: string;
  name: string;
  location: string;
  lat: number;
  lng: number;
  elevationM: number;
  species: string;
  temperature: number;
  humidity: number;
  co2Ppm: number;
  lux: number;
  substrateMoisture: number;
  mistingActive: boolean;
  exhaustActive: boolean;
  uvSterilizerActive: boolean;
  autoMode: boolean;
  harvestReadinessPct: number;
  estimatedYieldKg: number;
  waterSavedLiters: number;
  energyKwhPerKg: number;
  targetTemp: number;
  targetHumidity: number;
  ownerId: string;
  updatedAt: string;
}

export interface TelemetryPoint {
  time: string;
  temperature: number;
  humidity: number;
  co2Ppm: number;
  yieldKg: number;
}

export interface IotThresholdConfig {
  enabled: boolean;
  tempMinC: number;
  tempMaxC: number;
  humidityMinPct: number;
  humidityMaxPct: number;
  co2MaxPpm: number;
}

export type PrayerName = 'subuh' | 'dzuhur' | 'ashar' | 'maghrib' | 'isya';

export type PrayerCalculationMethod = 'kemenag' | 'mwl' | 'umm_alqura';

export type MistingScheduleMode = 'prayer' | 'interval';

export interface PrayerMistingSlot {
  prayer: PrayerName;
  enabled: boolean;
  offsetMinutes: number;
  durationSeconds: number;
}

export interface MistingScheduleConfig {
  enabled: boolean;
  mode: MistingScheduleMode;
  targetKumbungIds: string[];
  method: PrayerCalculationMethod;
  timezoneOffsetHours: number;
  prayerSlots: PrayerMistingSlot[];
  intervalHours: number;
  intervalStartTime: string;
  intervalEndTime: string;
  intervalDurationSeconds: number;
  skipIfHumidityAbovePct: number;
}

export interface MistingScheduleRunLog {
  id: string;
  slotLabel: string;
  mode: MistingScheduleMode | 'manual_test';
  triggeredAt: string;
  durationSeconds: number;
  status: 'executed' | 'completed' | 'skipped_humidity';
  affectedChambers: string[];
  detail: string;
}

export type AssistantThinkingDepth = 'low' | 'medium' | 'high';

export interface AssistantToolCallTrace {
  name: string;
  summary: string;
  status: 'ok' | 'error';
}

export interface AssistantSourceCitation {
  title?: string;
  url: string;
}

export type AssistantUiAction =
  | { type: 'kumbung_updated'; node: KumbungNode }
  | { type: 'navigate'; section: NavSection };

export interface AssistantChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: string;
  imagePreviewUrl?: string;
  toolCalls?: AssistantToolCallTrace[];
  citations?: AssistantSourceCitation[];
  navTarget?: NavSection;
  thinkingDepth?: AssistantThinkingDepth;
  error?: boolean;
}


export interface WarehouseItem {
  id: string;
  sku: string;
  name: string;
  category: 'Fresh Mushroom' | 'Dried Organic' | 'Spawn & Baglog' | 'Processed';
  warehouseId: string;
  warehouseName: string;
  stockKg: number;
  minThresholdKg: number;
  unitPriceIdr: number;
  batchCode: string;
  imageUrl?: string;
  ownerId: string;
  updatedAt: string;
}

export interface PosOrder {
  id: string;
  orderNumber: string;
  warehouseId: string;
  warehouseName: string;
  customerId: string;
  customerAlias: string;
  items: Array<{
    itemId: string;
    sku: string;
    name: string;
    qtyKg: number;
    unitPriceIdr: number;
  }>;
  totalIdr: number;
  paymentMethod: 'qris' | 'bank_api' | 'coop_wallet';
  paymentStatus: 'pending' | 'settled' | 'failed';
  fulfillmentStatus: 'packed' | 'in_transit' | 'delivered';
  bankRef: string;
  blockchainHash: string;
  whatsappNotified: boolean;
  coldChainTempC: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface BlockchainEvent {
  id: string;
  blockIndex: number;
  batchCode: string;
  stage: string;
  location: string;
  actorUid: string;
  actorName: string;
  payloadHash: string;
  previousHash: string;
  verified: boolean;
  createdAt: string;
}

export interface CoopLedgerEntry {
  id: string;
  memberUid: string;
  memberName: string;
  type: 'harvest_payout' | 'sale_credit' | 'bank_settlement' | 'coop_fee';
  amountIdr: number;
  bankRef: string;
  status: 'pending' | 'settled';
  createdAt: string;
}

export interface EncryptedCustomerRecord {
  id: string;
  alias: string;
  segment: 'Retail' | 'Resto & Culinary' | 'Export Buyer' | 'Coop Member';
  maskedPhone: string;
  maskedEmail: string;
  city: string;
  encryptionAlgo: 'AES-256-GCM';
  integrityHash: string;
  createdAt: string;
}

export interface DecryptedCustomerPII {
  id: string;
  fullName: string;
  whatsapp: string;
  email: string;
  address: string;
  coopMemberCode: string;
}

export interface AlertNotification {
  id: string;
  channel: 'push' | 'whatsapp' | 'email' | 'system';
  severity: 'info' | 'warning' | 'critical';
  title: string;
  message: string;
  target?: string;
  read: boolean;
  createdAt: string;
}

export interface ApiIntegration {
  id: string;
  name: string;
  type: 'banking' | 'whatsapp' | 'erp' | 'iot_gateway' | 'webhook';
  endpointUrl: string;
  keyPrefix: string;
  active: boolean;
  lastSyncAt: string;
  lastStatusCode?: number;
}

export interface DailyRevenuePoint {
  date: string;
  revenueIdr: number;
  ordersCount: number;
  harvestKg: number;
  avgTempC?: number;
}

export type DailyHarvestSession = 'subuh' | 'pagi' | 'siang' | 'sore';

export interface DailyHarvestLogEntry {
  id: string;
  dateIso: string;
  dateLabel: string;
  session: DailyHarvestSession;
  kumbungId: string;
  kumbungName: string;
  species: string;
  inventoryItemId?: string;
  inventorySku?: string;
  grossKg: number;
  gradeAKg: number;
  gradeBKg: number;
  rejectKg: number;
  netSellableKg: number;
  unitPriceIdr: number;
  gradeBFactor: number;
  totalValueIdr: number;
  farmerShareIdr: number;
  coopMarginIdr: number;
  avgTempC: number;
  humidityPct: number;
  baglogCount?: number;
  biologicalEfficiencyPct?: number;
  qualityScore: number;
  operatorName: string;
  notes?: string;
  syncedInventory: boolean;
  syncedLedger: boolean;
  syncedBlockchain: boolean;
  blockchainHash?: string;
  ledgerRef?: string;
  createdAt: string;
}

export interface ParsedHarvestDraft {
  kumbungId?: string;
  dateIso?: string;
  session?: DailyHarvestSession;
  grossKg?: number;
  gradeAKg?: number;
  gradeBKg?: number;
  rejectKg?: number;
  unitPriceIdr?: number;
  avgTempC?: number;
  humidityPct?: number;
  baglogCount?: number;
  notes?: string;
  confidence?: number;
  source?: 'ai' | 'local';
}

export interface MonthlySalesPoint {
  month: string;
  revenueIdr: number;
  coopShareIdr: number;
  marginPct: number;
}

export interface OfflineMutation {
  id: string;
  type: 'iot_actuate' | 'pos_checkout' | 'stock_adjust' | 'order_status' | 'daily_harvest';
  endpoint: string;
  method: 'POST' | 'PATCH';
  payload: Record<string, unknown>;
  createdAt: string;
}

export interface HarvestChamberForecast {
  kumbungId: string;
  kumbungName: string;
  species: string;
  growthCyclePhase: string;
  predictedYieldKg: number;
  yieldDeltaPct: number;
  optimalHarvestDay: string;
  riskLevel: 'low' | 'moderate' | 'high';
  recommendation: string;
}

export interface HarvestPredictionAnalysis {
  model: string;
  generatedAt: string;
  totalProjectedKg: number;
  baselineKg: number;
  confidencePct: number;
  optimalWindowDays: string;
  executiveSummary: string;
  keyDrivers: string[];
  chambers: HarvestChamberForecast[];
}

export interface GrowthAdvisorActuatorPatch {
  mistingActive?: boolean;
  exhaustActive?: boolean;
  uvSterilizerActive?: boolean;
  autoMode?: boolean;
  targetTemp?: number;
  targetHumidity?: number;
}

export interface GrowthAdvisorSuggestion {
  id: string;
  kumbungId: string;
  kumbungName: string;
  category: 'misting_cycle' | 'harvest_timing' | 'ventilation_co2' | 'sterilization_uv';
  priority: 'high' | 'medium' | 'low';
  title: string;
  rationale: string;
  actionSummary: string;
  expectedYieldGainPct: number;
  actuatorPatch?: GrowthAdvisorActuatorPatch;
}

export interface GrowthAdvisorAnalysis {
  model: string;
  generatedAt: string;
  overallStatus: string;
  suggestions: GrowthAdvisorSuggestion[];
}

export interface HistoricalCycleRecord {
  kumbungId: string;
  cycleNumber: number;
  cycleLabel: string;
  plantedDate: string;
  harvestDate: string;
  yieldKg: number;
  biologicalEfficiencyPct: number;
  cycleDays: number;
}

export type PredictiveScheduleObjective =
  | 'balanced_efficiency'
  | 'max_yield'
  | 'continuous_supply';

export interface PredictiveKumbungSchedule {
  kumbungId: string;
  kumbungName: string;
  species: string;
  historicalTrend: 'improving' | 'stable' | 'declining';
  avgHistoricalYieldKg: number;
  biologicalEfficiencyPct: number;
  recommendedAction:
    | 'harvest_now'
    | 'prepare_harvest'
    | 'replant_baglog'
    | 'rest_sterilize';
  nextScheduleWindow: string;
  nextPlantingDate: string;
  nextHarvestDate: string;
  expectedYieldGainPct: number;
  efficiencyRationale: string;
}

export interface PredictiveAnalyticsResult {
  model: string;
  generatedAt: string;
  objective: PredictiveScheduleObjective;
  efficiencyGainPct: number;
  avgBiologicalEfficiencyPct: number;
  projectedNextCycleKg: number;
  patternSummary: string;
  schedules: PredictiveKumbungSchedule[];
}
