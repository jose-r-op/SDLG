import { StockType } from './product.model';

export type AdminTab = 'INVENTARIO' | 'PRECIOS' | 'CAJA' | 'CRM' | 'PROVEEDORES' | 'APARIENCIA';

export type CustomerSegment = 'NUEVO' | 'RECURRENTE' | 'VIP' | 'MAYORISTA';

export type CashMovementType = 'INGRESO' | 'EGRESO';

export type PaymentMethod = 'EFECTIVO' | 'NEQUI' | 'BANCOLOMBIA' | 'DAVIPLATA' | 'WOMPI' | 'OTRO';

export interface ProductPayload {
  name: string;
  description: string | null;
  price: number;
  costPrice: number;
  stockQuantity: number;
  category: string;
  sizes: string;
  imageUrl: string;
  available: boolean;
  featured: boolean;
  stockType: StockType;
  deliveryTime: string;
  badge: string | null;
  tagline: string | null;
  symbol: string | null;
  brandName?: string | null;
  qualityLabel?: string | null;
  supplierCode?: string | null;
}

export interface CustomerRow {
  id: number;
  name: string;
  phone: string;
  instagram: string | null;
  neighborhood: string | null;
  address: string | null;
  segment: CustomerSegment | string;
  preferred_size: string | null;
  notes: string | null;
  total_spent: number | string;
  orders_count: number;
  last_order_at: string | null;
  created_at: string;
}

export interface Customer {
  id: number;
  name: string;
  phone: string;
  instagram?: string;
  neighborhood?: string;
  address?: string;
  segment: CustomerSegment;
  preferredSize?: string;
  notes?: string;
  totalSpent: number;
  ordersCount: number;
  lastOrderAt?: string;
  createdAt: string;
}

export interface CustomerPayload {
  name: string;
  phone: string;
  instagram: string | null;
  neighborhood: string | null;
  address: string | null;
  segment: CustomerSegment;
  preferredSize: string | null;
  notes: string | null;
  totalSpent: number;
  ordersCount: number;
}

export interface CashMovementRow {
  id: number;
  type: CashMovementType | string;
  category: string;
  description: string;
  amount: number | string;
  payment_method: PaymentMethod | string;
  customer_id: number | null;
  occurred_at: string;
  created_at: string;
}

export interface CashMovement {
  id: number;
  type: CashMovementType;
  category: string;
  description: string;
  amount: number;
  paymentMethod: PaymentMethod;
  customerId: number | null;
  occurredAt: string;
  createdAt: string;
}

export interface CashMovementPayload {
  type: CashMovementType;
  category: string;
  description: string;
  amount: number;
  paymentMethod: PaymentMethod;
  customerId: number | null;
  occurredAt: string;
}

export interface PricingInput {
  baseCost: number;
  packagingCost: number;
  shippingSubsidy: number;
  paymentFeePct: number;
  targetMarginPct: number;
  promoDiscountPct: number;
  roundingStep: number;
}

export interface PricingResult {
  totalDirectCost: number;
  rawSuggestedPrice: number;
  suggestedPrice: number;
  paymentFeeAmount: number;
  netProfit: number;
  realMarginPct: number;
  promoPrice: number;
  promoNetProfit: number;
  promoMarginPct: number;
  isHealthyMargin: boolean;
  isPromoHealthy: boolean;
}

const VALID_SEGMENTS: readonly CustomerSegment[] = ['NUEVO', 'RECURRENTE', 'VIP', 'MAYORISTA'];
const VALID_PAYMENTS: readonly PaymentMethod[] = ['EFECTIVO', 'NEQUI', 'BANCOLOMBIA', 'DAVIPLATA', 'WOMPI', 'OTRO'];

export function mapCustomerRow(row: CustomerRow): Customer {
  const spent = typeof row.total_spent === 'string' ? Number.parseFloat(row.total_spent) : row.total_spent;
  const seg = (row.segment?.toUpperCase() ?? 'NUEVO') as CustomerSegment;
  return {
    id: Number(row.id),
    name: row.name,
    phone: row.phone,
    instagram: row.instagram?.trim() || undefined,
    neighborhood: row.neighborhood?.trim() || undefined,
    address: row.address?.trim() || undefined,
    segment: VALID_SEGMENTS.includes(seg) ? seg : 'NUEVO',
    preferredSize: row.preferred_size?.trim() || undefined,
    notes: row.notes?.trim() || undefined,
    totalSpent: Number.isFinite(spent) ? spent : 0,
    ordersCount: Number(row.orders_count) || 0,
    lastOrderAt: row.last_order_at ?? undefined,
    createdAt: row.created_at
  };
}

export function mapCashMovementRow(row: CashMovementRow): CashMovement {
  const amount = typeof row.amount === 'string' ? Number.parseFloat(row.amount) : row.amount;
  const method = (row.payment_method?.toUpperCase() ?? 'NEQUI') as PaymentMethod;
  return {
    id: Number(row.id),
    type: row.type === 'EGRESO' ? 'EGRESO' : 'INGRESO',
    category: row.category?.trim() || 'OTRO',
    description: row.description,
    amount: Number.isFinite(amount) ? amount : 0,
    paymentMethod: VALID_PAYMENTS.includes(method) ? method : 'OTRO',
    customerId: row.customer_id == null ? null : Number(row.customer_id),
    occurredAt: row.occurred_at,
    createdAt: row.created_at
  };
}

/**
 * Motor de Precios puro (COP): calcula PVP sugerido, utilidad neta, margen real y simulación de promo.
 * Fórmula: PVP = CostoDirecto / (1 - margenObjetivo - comisiónPasarela), redondeado hacia arriba al múltiplo elegido.
 */
export function calculatePricing(input: PricingInput): PricingResult {
  const baseCost = Math.max(0, Number(input.baseCost) || 0);
  const packagingCost = Math.max(0, Number(input.packagingCost) || 0);
  const shippingSubsidy = Math.max(0, Number(input.shippingSubsidy) || 0);
  const paymentFeePct = Math.min(40, Math.max(0, Number(input.paymentFeePct) || 0));
  const targetMarginPct = Math.min(85, Math.max(0, Number(input.targetMarginPct) || 0));
  const promoDiscountPct = Math.min(70, Math.max(0, Number(input.promoDiscountPct) || 0));
  const roundingStep = Math.max(100, Number(input.roundingStep) || 1000);

  const totalDirectCost = baseCost + packagingCost + shippingSubsidy;
  const denominator = Math.max(0.05, 1 - (targetMarginPct + paymentFeePct) / 100);
  const rawSuggestedPrice = totalDirectCost > 0 ? totalDirectCost / denominator : 0;
  const suggestedPrice =
    rawSuggestedPrice > 0 ? Math.ceil(rawSuggestedPrice / roundingStep) * roundingStep : 0;

  const paymentFeeAmount = Math.round(suggestedPrice * (paymentFeePct / 100));
  const netProfit = suggestedPrice - totalDirectCost - paymentFeeAmount;
  const realMarginPct = suggestedPrice > 0 ? (netProfit / suggestedPrice) * 100 : 0;

  const rawPromo = suggestedPrice * (1 - promoDiscountPct / 100);
  const promoPrice = rawPromo > 0 ? Math.round(rawPromo / 1000) * 1000 : 0;
  const promoFee = Math.round(promoPrice * (paymentFeePct / 100));
  const promoNetProfit = promoPrice - totalDirectCost - promoFee;
  const promoMarginPct = promoPrice > 0 ? (promoNetProfit / promoPrice) * 100 : 0;

  return {
    totalDirectCost,
    rawSuggestedPrice,
    suggestedPrice,
    paymentFeeAmount,
    netProfit,
    realMarginPct,
    promoPrice,
    promoNetProfit,
    promoMarginPct,
    isHealthyMargin: realMarginPct >= 25,
    isPromoHealthy: promoMarginPct >= 15
  };
}
