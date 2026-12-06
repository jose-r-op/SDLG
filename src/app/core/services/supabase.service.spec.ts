import { TestBed } from '@angular/core/testing';
import { DEMO_PRODUCTS } from '../data/demo-products';
import { ProductRow } from '../models/product.model';
import {
  DEMO_PRODUCTS_STORAGE_KEY,
  PRODUCT_COLUMNS,
  SupabaseService,
  isSupabaseConfigured
} from './supabase.service';

describe('SupabaseService', () => {
  let service: SupabaseService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    service = TestBed.inject(SupabaseService);
    service.demoDelayMs = 0;
  });

  afterEach(() => localStorage.clear());

  it('includes all required product columns including stock_quantity, stock_type, delivery_time, badge, tagline, symbol', () => {
    for (const col of ['stock_quantity', 'stock_type', 'delivery_time', 'badge', 'tagline', 'symbol', 'sizes', 'available']) {
      expect(PRODUCT_COLUMNS).toContain(col);
    }
  });

  it('reflects admin demo edits (available=false and stockQuantity) from localStorage on storefront load', async () => {
    const edited = DEMO_PRODUCTS.map((p) =>
      p.id === 1 ? { ...p, available: false } : p.id === 8 ? { ...p, stockQuantity: 15 } : p
    );
    localStorage.setItem(DEMO_PRODUCTS_STORAGE_KEY, JSON.stringify(edited));

    await service.loadProducts();
    expect(service.products().some((p) => p.id === 1)).toBeFalse();
    expect(service.products().find((p) => p.id === 8)?.stockQuantity).toBe(15);
  });

  it('treats placeholder environment values as unconfigured (demo mode)', () => {
    expect(isSupabaseConfigured('https://TU-PROYECTO-LAGRASSA.supabase.co', 'TU_KEY')).toBeFalse();
    expect(isSupabaseConfigured('https://real-project.supabase.co', 'sb_publishable_123')).toBeTrue();
  });

  it('keeps public storefront free of Realtime WebSockets for high-concurrency traffic', async () => {
    await service.startRealtimeSync();
    expect(service.realtimeState()).toBe('demo');
  });

  it('supports paginated loadMoreProducts() in slices without duplicates', async () => {
    const oversized = Array.from({ length: 28 }, (_, i) => ({
      ...DEMO_PRODUCTS[0],
      id: 100 + i,
      name: `ITEM ${i}`
    }));
    localStorage.setItem(DEMO_PRODUCTS_STORAGE_KEY, JSON.stringify(oversized));

    await service.loadProducts();
    expect(service.products().length).toBe(24);
    expect(service.hasMore()).toBeTrue();

    await service.loadMoreProducts();
    expect(service.products().length).toBe(28);
    expect(service.hasMore()).toBeFalse();
  });

  it('applies Realtime INSERT, UPDATE and DELETE payloads cleanly', () => {
    const row1: ProductRow = {
      id: 101,
      name: 'TEE REALTIME',
      description: null,
      price: 95000,
      category: 'CAMISETAS',
      sizes: 'M, L',
      image_url: '/assets/products/drop-1.svg',
      available: true,
      featured: true,
      stock_type: 'EN_SITIO',
      delivery_time: 'Entrega inmediata / Hoy mismo',
      badge: 'NUEVO',
      tagline: '280GSM',
      symbol: '$$',
      created_at: '2026-11-27T12:00:00Z'
    };

    service.applyRealtimePayload({ eventType: 'INSERT', new: row1 });
    expect(service.products().length).toBe(1);
    expect(service.products()[0].stockType).toBe('EN_SITIO');

    // UPDATE changes stock_type to BAJO_PEDIDO and price
    service.applyRealtimePayload({
      eventType: 'UPDATE',
      new: { ...row1, price: 99000, stock_type: 'BAJO_PEDIDO', delivery_time: '4 días hábiles' }
    });
    expect(service.products()[0].price).toBe(99000);
    expect(service.products()[0].stockType).toBe('BAJO_PEDIDO');
    expect(service.products()[0].deliveryTime).toBe('4 días hábiles');

    // UPDATE setting available = false removes it immediately
    service.applyRealtimePayload({ eventType: 'UPDATE', new: { ...row1, available: false } });
    expect(service.products().length).toBe(0);

    // Re-insert then DELETE removes it by old.id
    service.applyRealtimePayload({ eventType: 'INSERT', new: row1 });
    expect(service.products().length).toBe(1);
    service.applyRealtimePayload({ eventType: 'DELETE', old: { id: 101 } });
    expect(service.products().length).toBe(0);
  });
});
