import { BRAND_CONFIG } from '../config/brand.config';

export type StockType = 'EN_SITIO' | 'BAJO_PEDIDO';

export type DeliveryMode = 'RECOGER_EN_TIENDA' | 'DOMICILIO';

/** Fila tal como existe en la tabla `public.products` de Supabase. */
export interface ProductRow {
  id: number;
  name: string;
  description: string | null;
  price: number | string;
  cost_price?: number | string | null;
  stock_quantity?: number | string | null;
  category: string | null;
  sizes: string | null;
  image_url: string;
  available: boolean;
  featured: boolean;
  stock_type: StockType | string | null;
  delivery_time?: string | null;
  badge?: string | null;
  tagline?: string | null;
  symbol?: string | null;
  brand_name?: string | null;
  quality_label?: string | null;
  supplier_code?: string | null;
  created_at: string;
}

/** Producto normalizado para la interfaz. */
export interface Product {
  id: number;
  name: string;
  description: string | null;
  price: number;
  costPrice?: number;
  stockQuantity: number;
  category: string;
  sizes: string[];
  imageUrl: string;
  available: boolean;
  featured: boolean;
  stockType: StockType;
  deliveryTime: string;
  badge?: string;
  tagline?: string;
  symbol?: string;
  brandName?: string;
  qualityLabel?: string;
  supplierCode?: string;
  createdAt: string;
}

export interface CartItem {
  /** `${productId}__${size}` — identifica una prenda + talla. */
  key: string;
  product: Product;
  selectedSize: string;
  quantity: number;
}

export interface OrderCheckoutForm {
  customerName: string;
  deliveryMode: DeliveryMode;
  address?: string;
  notes?: string;
}

export const DEFAULT_SIZE = 'ÚNICA';

/** Convierte "S, M , L,,XL" en ["S","M","L","XL"] (sin duplicados). Vacío => ["ÚNICA"]. */
export function parseSizes(raw: string | null | undefined): string[] {
  const sizes = (raw ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  const unique = Array.from(new Set(sizes));
  return unique.length ? unique : [DEFAULT_SIZE];
}

/** Normaliza stock_type a los dos estados válidos del inventario. */
export function parseStockType(raw: string | null | undefined): StockType {
  return raw?.trim().toUpperCase() === 'BAJO_PEDIDO' ? 'BAJO_PEDIDO' : 'EN_SITIO';
}

export function normalizeAssetUrl(raw: string): string {
  const trimmed = (raw ?? '').trim();
  if (trimmed.startsWith('/assets/products/') && trimmed.endsWith('.jpg')) {
    return `${trimmed.slice(0, -4)}.webp`;
  }
  return trimmed;
}

export function mapProductRow(row: ProductRow): Product {
  const price = typeof row.price === 'string' ? Number.parseFloat(row.price) : row.price;
  const rawCost =
    row.cost_price == null
      ? undefined
      : typeof row.cost_price === 'string'
        ? Number.parseFloat(row.cost_price)
        : row.cost_price;
  const rawQty =
    row.stock_quantity == null
      ? 1
      : typeof row.stock_quantity === 'string'
        ? Number.parseInt(row.stock_quantity, 10)
        : row.stock_quantity;
  const stockQuantity = Number.isFinite(rawQty) ? Math.max(0, Math.floor(rawQty)) : 1;
  const stockType = parseStockType(row.stock_type);
  const cleanDelivery = row.delivery_time?.trim();
  const deliveryTime =
    cleanDelivery ||
    (stockType === 'EN_SITIO'
      ? BRAND_CONFIG.stockLabels.defaultInStoreDelivery
      : BRAND_CONFIG.stockLabels.defaultOnOrderDelivery);

  return {
    id: Number(row.id),
    name: row.name,
    description: row.description,
    price: Number.isFinite(price) ? price : 0,
    costPrice: rawCost !== undefined && Number.isFinite(rawCost) ? rawCost : undefined,
    stockQuantity,
    category: row.category?.trim() || 'GENERAL',
    sizes: parseSizes(row.sizes),
    imageUrl: normalizeAssetUrl(row.image_url),
    available: row.available !== false,
    featured: !!row.featured,
    stockType,
    deliveryTime,
    badge: row.badge?.trim() || undefined,
    tagline: row.tagline?.trim() || undefined,
    symbol: row.symbol?.trim() || '$$',
    brandName: row.brand_name?.trim() || undefined,
    qualityLabel: row.quality_label?.trim() || undefined,
    supplierCode: row.supplier_code?.trim() || undefined,
    createdAt: row.created_at
  };
}

export function cartItemKey(productId: number, size: string): string {
  return `${productId}__${size}`;
}

export interface ParsedPostProduct {
  brandName: string;
  name: string;
  qualityLabel: string;
  stockType: StockType;
  deliveryTime: string;
  sizes: string;
  supplierCode: string;
  price: number;
  category: string;
}

/**
 * Parsea la estructura oficial de publicación de LA GRA$$A COL:
 * marca PUMA / calidad FULL CALIDAD / Disponibilidad: Linea Bajo pedido / Tallas: EUR 36 al 39 / Cod: Lacentral / Precio de venta: $155.000
 */
export function parseOfficialPostTemplate(rawText: string): ParsedPostProduct {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const findVal = (regex: RegExp): string => {
    for (const line of lines) {
      const m = line.match(regex);
      if (m?.[1]) return m[1].trim();
    }
    return '';
  };

  const stripEmojis = (s: string) =>
    s.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F]/gu, '').replace(/\s+/g, ' ').trim();

  const brandName = stripEmojis(findVal(/^marca[:\s]+(.+)$/i)).toUpperCase();
  const qualityLabel = stripEmojis(findVal(/^calidad[:\s]+(.+)$/i)).toUpperCase() || 'FULL CALIDAD';
  const availabilityRaw = stripEmojis(findVal(/^disponibilidad[:\s]+(.+)$/i)).toLowerCase();
  const sizesRaw = stripEmojis(findVal(/^tallas?[:\s]+(.+)$/i));
  const supplierCode = stripEmojis(findVal(/^cod(?:igo)?[:\s]+(.+)$/i));
  const priceRaw = findVal(/^precio(?:\s+de\s+venta)?[:\s]+(.+)$/i);

  const isOnOrder = /bajo\s*pedido|encargo|linea/i.test(availabilityRaw);
  const stockType: StockType = isOnOrder ? 'BAJO_PEDIDO' : 'EN_SITIO';
  const deliveryTime = isOnOrder
    ? BRAND_CONFIG.stockLabels.defaultOnOrderDelivery
    : BRAND_CONFIG.stockLabels.defaultInStoreDelivery;

  // Expande rangos "EUR 36 al 39" o "38 a 43" en "36, 37, 38, 39"
  let sizes = 'S, M, L, XL';
  let category = 'GENERAL';
  const rangeMatch = sizesRaw.match(/(\d{2})\s*(?:al|a|-)\s*(\d{2})/i);
  if (rangeMatch) {
    const start = Number.parseInt(rangeMatch[1], 10);
    const end = Number.parseInt(rangeMatch[2], 10);
    if (start <= end && end - start <= 15) {
      const list: number[] = [];
      for (let n = start; n <= end; n++) list.push(n);
      sizes = list.join(', ');
      if (start >= 34 && end <= 47) category = 'ZAPATOS';
    }
  } else if (sizesRaw) {
    sizes = sizesRaw;
  }

  const priceDigits = priceRaw.replace(/[^\d]/g, '');
  const price = Number.parseInt(priceDigits, 10) || 0;

  return {
    brandName,
    name: brandName ? `${brandName} ${qualityLabel}`.trim() : '',
    qualityLabel,
    stockType,
    deliveryTime,
    sizes,
    supplierCode,
    price,
    category
  };
}

/** Genera la ficha oficial lista para copiar y pegar en Instagram / WhatsApp. */
export function formatOfficialPostTemplate(product: Product): string {
  const brand = product.brandName || product.name;
  const quality = product.qualityLabel || 'FULL CALIDAD';
  const availability =
    product.stockType === 'BAJO_PEDIDO' ? 'Línea Bajo pedido' : 'En tienda (Entrega inmediata)';
  const numericSizes = product.sizes.every((s) => /^\d{2}$/.test(s));
  const sizesLine =
    numericSizes && product.sizes.length >= 2
      ? `EUR ${product.sizes[0]} al ${product.sizes[product.sizes.length - 1]}`
      : product.sizes.join(', ');
  const cod = product.supplierCode || 'LaGrassaCol';
  const formattedPrice = new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0
  })
    .format(product.price)
    .replace(/\u00a0|\u202f/g, ' ');

  return [
    `Marca: ${brand} ✔️`,
    `Calidad: ${quality} 📦`,
    `Disponibilidad: ${availability}`,
    `Tallas: ${sizesLine}`,
    `Cod: ${cod}`,
    `Precio de venta: ${formattedPrice}`,
    '',
    '📲 Escríbenos y con gusto te atenderemos'
  ].join('\n');
}
