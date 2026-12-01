import { calculatePricing } from './admin.model';

export interface SupplierRow {
  id: number;
  name: string;
  city: string;
  contact_phone: string | null;
  reliability_pct: number;
  quality_rating?: number | string | null;
  supplied_categories?: string | null;
  lead_time_days: number;
  shipping_cost: number | string;
  min_order_units: number;
  price_factor: number | string;
  specialty: string | null;
  notes: string | null;
  created_at: string;
}

export interface Supplier {
  id: number;
  name: string;
  city: string;
  contactPhone?: string;
  /** Probabilidad estimada de cumplimiento en stock, calidad y tiempos (0-100%). */
  reliabilityPct: number;
  /** Calidad percibida del insumo/confección (1.0 a 5.0). */
  qualityRating: number;
  /** Categorías / insumos donde este proveedor es especialista (ej. ['ZAPATOS'], ['CAMISETAS', 'HOODIES']). */
  suppliedCategories: string[];
  leadTimeDays: number;
  shippingCost: number;
  minOrderUnits: number;
  /** Factor de precio relativo frente a la cotización base (ej. 0.95 = 5% más barato, 1.05 = 5% más caro). */
  priceFactor: number;
  specialty?: string;
  notes?: string;
  createdAt: string;
}

export interface SupplierPayload {
  name: string;
  city: string;
  contactPhone: string | null;
  reliabilityPct: number;
  qualityRating: number;
  suppliedCategories: string[];
  leadTimeDays: number;
  shippingCost: number;
  minOrderUnits: number;
  priceFactor: number;
  specialty: string | null;
  notes: string | null;
}

export interface PurchasePlanLine {
  name: string;
  category: string;
  quantity: number;
  unitCost: number;
  sizes: string;
}

export interface RestockStudyOptions {
  packagingPerUnit: number;
  paymentFeePct: number;
  targetMarginPct: number;
  roundingStep: number;
}

export interface EvaluatedPurchaseLine extends PurchasePlanLine {
  adjustedUnitCost: number;
  landedUnitCost: number;
  lineInvestment: number;
  suggestedPvp: number;
  unitNetProfit: number;
  realMarginPct: number;
  projectedLineRevenue: number;
  projectedLineProfit: number;
}

export type PortfolioRisk = 'SEGURO' | 'PRECAUCION' | 'RIESGO_ALTO';

export interface SupplierPortfolioStudy {
  supplier: Supplier;
  lines: EvaluatedPurchaseLine[];
  totalUnits: number;
  merchandiseCost: number;
  shippingCost: number;
  packagingTotal: number;
  totalInvestment: number;
  projectedRevenue: number;
  projectedNetProfit: number;
  projectedRoiPct: number;
  conservativeRevenue: number;
  conservativeNetProfit: number;
  breakEvenUnits: number;
  cashAvailable: number;
  cashRemainingAfterBuy: number;
  cashUtilizationPct: number;
  meetsMinOrder: boolean;
  portfolioRisk: PortfolioRisk;
  confidenceScore: number;
}

export function mapSupplierRow(row: SupplierRow): Supplier {
  const shipping = typeof row.shipping_cost === 'string' ? Number.parseFloat(row.shipping_cost) : row.shipping_cost;
  const factor = typeof row.price_factor === 'string' ? Number.parseFloat(row.price_factor) : row.price_factor;
  const quality =
    row.quality_rating == null
      ? 4.2
      : typeof row.quality_rating === 'string'
        ? Number.parseFloat(row.quality_rating)
        : row.quality_rating;
  const cats = (row.supplied_categories ?? '')
    .split(',')
    .map((c) => c.trim().toUpperCase())
    .filter((c) => c.length > 0);

  return {
    id: Number(row.id),
    name: row.name,
    city: row.city?.trim() || 'Medellín',
    contactPhone: row.contact_phone?.trim() || undefined,
    reliabilityPct: Math.min(100, Math.max(0, Number(row.reliability_pct) || 0)),
    qualityRating: Number.isFinite(quality) ? Math.min(5, Math.max(1, quality)) : 4.2,
    suppliedCategories: cats.length ? cats : ['GENERAL'],
    leadTimeDays: Math.max(0, Number(row.lead_time_days) || 0),
    shippingCost: Number.isFinite(shipping) ? Math.max(0, shipping) : 0,
    minOrderUnits: Math.max(1, Number(row.min_order_units) || 1),
    priceFactor: Number.isFinite(factor) && factor > 0 ? factor : 1,
    specialty: row.specialty?.trim() || undefined,
    notes: row.notes?.trim() || undefined,
    createdAt: row.created_at
  };
}

export interface CategorySupplierRecommendation {
  category: string;
  bestSupplier: Supplier;
  score: number;
  reason: string;
}

/**
 * Reconoce el proveedor más beneficioso para un insumo/categoría específica
 * ponderando: especialidad en el insumo, calidad (1-5), rapidez de entrega, confiabilidad y factor de precio.
 */
export function recommendBestSupplierForCategory(
  suppliers: readonly Supplier[],
  category: string
): CategorySupplierRecommendation | null {
  if (!suppliers.length) return null;
  const targetCat = category.trim().toUpperCase();

  let best: { supplier: Supplier; score: number; specialist: boolean } | null = null;
  for (const s of suppliers) {
    const specialist = s.suppliedCategories.some((c) => c.toUpperCase() === targetCat);
    const specialistBonus = specialist ? 35 : 0;
    const qualityPts = (s.qualityRating / 5) * 25;
    const reliabilityPts = (s.reliabilityPct / 100) * 20;
    const speedPts = Math.max(0, 12 - s.leadTimeDays * 2);
    const pricePts = Math.max(0, Math.min(12, (1.15 - s.priceFactor) * 40));
    const score = Math.round(specialistBonus + qualityPts + reliabilityPts + speedPts + pricePts);

    if (!best || score > best.score) {
      best = { supplier: s, score, specialist };
    }
  }

  if (!best) return null;
  const s = best.supplier;
  const speedText = s.leadTimeDays <= 1 ? 'entrega hoy/24h' : `${s.leadTimeDays} días`;
  const priceText =
    s.priceFactor < 1
      ? `${Math.round((1 - s.priceFactor) * 100)}% más económico`
      : s.priceFactor === 1
        ? 'precio estándar'
        : 'acabado premium';

  return {
    category: targetCat,
    bestSupplier: s,
    score: Math.min(100, best.score),
    reason: `${best.specialist ? 'Especialista' : 'Alternativa'} · Calidad ${s.qualityRating.toFixed(1)}/5 · ${speedText} · ${priceText}`
  };
}

/** Convierte textos de moneda colombiana ("$ 45.000", "45,000", "45000") a número. */
export function parseCopAmount(raw: string | undefined): number {
  if (!raw) return 0;
  const cleaned = raw.replace(/[^\d.,]/g, '').trim();
  if (!cleaned) return 0;
  // Si termina en ,00 o .00 con 2 decimales, quitar decimales; de lo contrario quitar separadores de miles
  const withoutDecimals = cleaned.replace(/[.,]\d{2}$/, '');
  const digits = withoutDecimals.replace(/[.,]/g, '');
  const num = Number.parseInt(digits, 10);
  return Number.isFinite(num) ? Math.max(0, num) : 0;
}

/**
 * Parsea un archivo CSV/TSV exportado desde Excel o celdas copiadas directo de Excel.
 * Soporta delimitadores `;`, `,` y tabulación (`\t`), con o sin fila de encabezados.
 */
export function parsePurchaseSheet(rawText: string): PurchasePlanLine[] {
  const text = rawText.replace(/^\uFEFF/, '').trim();
  if (!text) return [];

  const rows = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  if (!rows.length) return [];

  // Detectar delimitador dominante en la primera fila
  const sample = rows[0];
  const delimiter = sample.includes('\t') ? '\t' : sample.includes(';') ? ';' : ',';
  const splitRow = (line: string) =>
    line.split(delimiter).map((cell) => cell.replace(/^"(.*)"$/, '$1').trim());

  const firstCells = splitRow(rows[0]).map((c) => c.toLowerCase());
  const hasHeader = firstCells.some((c) =>
    /prenda|producto|nombre|item|cantidad|qty|costo|precio/.test(c)
  );

  let nameIdx = 0;
  let qtyIdx = 1;
  let costIdx = 2;
  let catIdx = 3;
  let sizesIdx = 4;

  if (hasHeader) {
    const findCol = (pattern: RegExp, fallback: number) => {
      const idx = firstCells.findIndex((c) => pattern.test(c));
      return idx >= 0 ? idx : fallback;
    };
    nameIdx = findCol(/prenda|producto|nombre|item|referencia/, 0);
    qtyIdx = findCol(/cantidad|cant|qty|unidades/, 1);
    costIdx = findCol(/costo|precio|valor|unitario/, 2);
    catIdx = findCol(/categoria|categoría|linea|tipo/, 3);
    sizesIdx = findCol(/talla|sizes/, 4);
  }

  const dataRows = hasHeader ? rows.slice(1) : rows;
  const result: PurchasePlanLine[] = [];

  for (const row of dataRows) {
    const cells = splitRow(row);
    const name = (cells[nameIdx] ?? '').trim();
    const quantity = Math.max(0, Number.parseInt((cells[qtyIdx] ?? '').replace(/\D/g, ''), 10) || 0);
    const unitCost = parseCopAmount(cells[costIdx]);
    if (!name || quantity <= 0 || unitCost <= 0) continue;

    result.push({
      name: name.toUpperCase(),
      quantity,
      unitCost,
      category: (cells[catIdx] || 'GENERAL').toUpperCase(),
      sizes: cells[sizesIdx] || 'S, M, L, XL'
    });
  }

  return result;
}

/** Genera una plantilla CSV con BOM UTF-8 lista para abrir y editar en Microsoft Excel. */
export function buildExcelTemplateCsv(): string {
  const lines = [
    'Prenda;Cantidad;CostoUnitario;Categoria;Tallas',
    'TEE OVERSIZE 280GSM BARRIO;12;38000;CAMISETAS;S, M, L, XL',
    'HOODIE HEAVY 450GSM 777;6;88000;HOODIES;M, L, XL',
    'GORRA TRUCKER BORDADO 3D;10;24000;GORRAS;ÚNICA',
    'JEAN BAGGY DENIM 14OZ;5;78000;PANTALONES;28, 30, 32, 34'
  ];
  return '\uFEFF' + lines.join('\r\n');
}

/**
 * Ejecuta el estudio financiero y de cartera de un lote de surtido para un proveedor específico,
 * cruzando costos, Motor de Precios y saldo actual de caja.
 */
export function evaluateRestockPortfolio(
  supplier: Supplier,
  lines: readonly PurchasePlanLine[],
  cashAvailable: number,
  options: RestockStudyOptions
): SupplierPortfolioStudy {
  const totalUnits = lines.reduce((acc, l) => acc + l.quantity, 0);
  const shippingPerUnit = totalUnits > 0 ? supplier.shippingCost / totalUnits : 0;

  const evaluated: EvaluatedPurchaseLine[] = lines.map((line) => {
    const adjustedUnitCost = Math.round(line.unitCost * supplier.priceFactor);
    const landedUnitCost = Math.round(adjustedUnitCost + shippingPerUnit);
    const pricing = calculatePricing({
      baseCost: landedUnitCost,
      packagingCost: options.packagingPerUnit,
      shippingSubsidy: 0,
      paymentFeePct: options.paymentFeePct,
      targetMarginPct: options.targetMarginPct,
      promoDiscountPct: 0,
      roundingStep: options.roundingStep
    });

    const lineInvestment = (landedUnitCost + options.packagingPerUnit) * line.quantity;
    const projectedLineRevenue = pricing.suggestedPrice * line.quantity;
    const projectedLineProfit = pricing.netProfit * line.quantity;

    return {
      ...line,
      adjustedUnitCost,
      landedUnitCost,
      lineInvestment,
      suggestedPvp: pricing.suggestedPrice,
      unitNetProfit: pricing.netProfit,
      realMarginPct: pricing.realMarginPct,
      projectedLineRevenue,
      projectedLineProfit
    };
  });

  const merchandiseCost = evaluated.reduce((acc, l) => acc + l.adjustedUnitCost * l.quantity, 0);
  const shippingCost = totalUnits > 0 ? supplier.shippingCost : 0;
  const packagingTotal = totalUnits * options.packagingPerUnit;
  const totalInvestment = merchandiseCost + shippingCost + packagingTotal;

  const projectedRevenue = evaluated.reduce((acc, l) => acc + l.projectedLineRevenue, 0);
  const projectedNetProfit = evaluated.reduce((acc, l) => acc + l.projectedLineProfit, 0);
  const projectedRoiPct = totalInvestment > 0 ? (projectedNetProfit / totalInvestment) * 100 : 0;

  const conservativeRevenue = Math.round(projectedRevenue * 0.7);
  const conservativeNetProfit = Math.round(conservativeRevenue - totalInvestment);

  const avgPvp = totalUnits > 0 ? projectedRevenue / totalUnits : 0;
  const breakEvenUnits = avgPvp > 0 ? Math.ceil(totalInvestment / avgPvp) : 0;

  const cashRemainingAfterBuy = cashAvailable - totalInvestment;
  const cashUtilizationPct =
    cashAvailable > 0 ? Math.round((totalInvestment / cashAvailable) * 100) : totalInvestment > 0 ? 999 : 0;

  const meetsMinOrder = totalUnits >= supplier.minOrderUnits;

  let portfolioRisk: PortfolioRisk = 'SEGURO';
  if (totalInvestment > cashAvailable || cashAvailable <= 0) {
    portfolioRisk = 'RIESGO_ALTO';
  } else if (cashUtilizationPct > 65 || !meetsMinOrder) {
    portfolioRisk = 'PRECAUCION';
  }

  // Score ponderado (0-100): 50% confiabilidad del proveedor + 25% ROI + 15% rapidez + 10% salud de caja
  const reliabilityScore = supplier.reliabilityPct * 0.5;
  const roiScore = Math.min(25, Math.max(0, (projectedRoiPct / 90) * 25));
  const speedScore = Math.max(0, 15 - supplier.leadTimeDays * 2);
  const cashScore = portfolioRisk === 'SEGURO' ? 10 : portfolioRisk === 'PRECAUCION' ? 5 : 0;
  const confidenceScore = Math.round(Math.min(100, reliabilityScore + roiScore + speedScore + cashScore));

  return {
    supplier,
    lines: evaluated,
    totalUnits,
    merchandiseCost,
    shippingCost,
    packagingTotal,
    totalInvestment,
    projectedRevenue,
    projectedNetProfit,
    projectedRoiPct,
    conservativeRevenue,
    conservativeNetProfit,
    breakEvenUnits,
    cashAvailable,
    cashRemainingAfterBuy,
    cashUtilizationPct,
    meetsMinOrder,
    portfolioRisk,
    confidenceScore
  };
}
