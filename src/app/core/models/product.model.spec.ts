import { BRAND_CONFIG } from '../config/brand.config';
import {
  DEFAULT_SIZE,
  ProductRow,
  formatOfficialPostTemplate,
  mapProductRow,
  parseOfficialPostTemplate,
  parseSizes,
  parseStockType
} from './product.model';
import { getContrastText, isLightColor } from '../services/theme-config.service';

describe('product.model', () => {
  it('parseSizes splits, trims, deduplicates and falls back to DEFAULT_SIZE', () => {
    expect(parseSizes('S, M , L,,XL, M')).toEqual(['S', 'M', 'L', 'XL']);
    expect(parseSizes('')).toEqual([DEFAULT_SIZE]);
    expect(parseSizes(null)).toEqual([DEFAULT_SIZE]);
  });

  it('parseStockType normalizes EN_SITIO and BAJO_PEDIDO safely', () => {
    expect(parseStockType('BAJO_PEDIDO')).toBe('BAJO_PEDIDO');
    expect(parseStockType(' bajo_pedido ')).toBe('BAJO_PEDIDO');
    expect(parseStockType('EN_SITIO')).toBe('EN_SITIO');
    expect(parseStockType(null)).toBe('EN_SITIO');
    expect(parseStockType('OTRO')).toBe('EN_SITIO');
  });

  it('mapProductRow maps all Supabase columns including stockType, deliveryTime, badge, tagline, symbol', () => {
    const row: ProductRow = {
      id: 10,
      name: 'HOODIE BARRIO 777',
      description: 'Perchado pesado',
      price: '210000.00',
      category: 'HOODIES',
      sizes: 'M, L, XL',
      image_url: '/assets/products/drop-2.svg',
      available: true,
      featured: true,
      stock_type: 'BAJO_PEDIDO',
      delivery_time: '3 a 5 días hábiles',
      badge: 'EXCLUSIVO',
      tagline: '450GSM · Fit ancho',
      symbol: '777',
      created_at: '2026-11-27T10:00:00Z'
    };

    const mapped = mapProductRow(row);
    expect(mapped.price).toBe(210000);
    expect(mapped.sizes).toEqual(['M', 'L', 'XL']);
    expect(mapped.stockType).toBe('BAJO_PEDIDO');
    expect(mapped.deliveryTime).toBe('3 a 5 días hábiles');
    expect(mapped.badge).toBe('EXCLUSIVO');
    expect(mapped.tagline).toBe('450GSM · Fit ancho');
    expect(mapped.symbol).toBe('777');
  });

  it('mapProductRow applies default deliveryTime based on stockType when empty', () => {
    const base: ProductRow = {
      id: 1,
      name: 'TEE',
      description: null,
      price: 90000,
      category: 'CAMISETAS',
      sizes: 'M',
      image_url: '/a.svg',
      available: true,
      featured: false,
      stock_type: 'EN_SITIO',
      delivery_time: null,
      created_at: '2026-11-27T10:00:00Z'
    };

    expect(mapProductRow(base).deliveryTime).toBe(BRAND_CONFIG.stockLabels.defaultInStoreDelivery);
    expect(mapProductRow({ ...base, stock_type: 'BAJO_PEDIDO' }).deliveryTime).toBe(
      BRAND_CONFIG.stockLabels.defaultOnOrderDelivery
    );
  });

  it('parseOfficialPostTemplate parses the exact store/supplier format and expands EUR size ranges', () => {
    const sample = `
      marca PUMA❤️✔️
      calidad FULL CALIDAD 📦
      Disponibilidad: Linea Bajo pedido
      Tallas: EUR 36 al 39
      Cod: Lacentral
      Precio de venta: $155.000
      📲 Escríbenos y con gusto te atenderemos
    `;
    const parsed = parseOfficialPostTemplate(sample);
    expect(parsed.brandName).toBe('PUMA');
    expect(parsed.qualityLabel).toBe('FULL CALIDAD');
    expect(parsed.stockType).toBe('BAJO_PEDIDO');
    expect(parsed.sizes).toBe('36, 37, 38, 39');
    expect(parsed.supplierCode).toBe('Lacentral');
    expect(parsed.price).toBe(155000);
    expect(parsed.category).toBe('ZAPATOS');

    const formatted = formatOfficialPostTemplate({
      id: 99,
      name: 'PUMA FULL CALIDAD',
      description: null,
      price: 155000,
      stockQuantity: 4,
      category: 'ZAPATOS',
      sizes: ['36', '37', '38', '39'],
      imageUrl: '',
      available: true,
      featured: false,
      stockType: 'BAJO_PEDIDO',
      deliveryTime: '3 a 5 días hábiles',
      brandName: 'PUMA',
      qualityLabel: 'FULL CALIDAD',
      supplierCode: 'Lacentral',
      createdAt: ''
    });
    expect(formatted).toContain('Marca: PUMA');
    expect(formatted).toContain('EUR 36 al 39');
    expect(formatted).toContain('Cod: Lacentral');
  });

  it('auto-contrast switches text to black on white/light colors and white on dark colors', () => {
    expect(isLightColor('#ffffff')).toBeTrue();
    expect(isLightColor('#f8fafc')).toBeTrue();
    expect(getContrastText('#ffffff')).toBe('#09090b');
    expect(isLightColor('#06070a')).toBeFalse();
    expect(getContrastText('#06070a')).toBe('#ffffff');
    expect(getContrastText('#2563eb')).toBe('#ffffff');
  });

  it('normalizes legacy local .jpg product URLs to .webp', () => {
    const row: ProductRow = {
      id: 55,
      name: 'LEGACY SNEAKER',
      description: null,
      price: 250000,
      category: 'ZAPATOS',
      sizes: '40',
      image_url: '/assets/products/sneaker-osiris.jpg',
      available: true,
      featured: false,
      stock_type: 'EN_SITIO',
      created_at: '2026-12-01T00:00:00Z'
    };
    expect(mapProductRow(row).imageUrl).toBe('/assets/products/sneaker-osiris.webp');
  });
});
