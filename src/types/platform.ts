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
}

export interface MonthlySalesPoint {
  month: string;
  revenueIdr: number;
  coopShareIdr: number;
  marginPct: number;
}

export interface OfflineMutation {
  id: string;
  type: 'iot_actuate' | 'pos_checkout' | 'stock_adjust' | 'order_status';
  endpoint: string;
  method: 'POST' | 'PATCH';
  payload: Record<string, unknown>;
  createdAt: string;
}
