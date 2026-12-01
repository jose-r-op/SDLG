import { TestBed } from '@angular/core/testing';
import { CartItem, Product } from '../models/product.model';
import { CART_STORAGE_KEY, CartService, MAX_QTY_PER_ITEM } from './cart.service';
import { SupabaseService } from './supabase.service';

const makeProduct = (id: number, price: number, extra: Partial<Product> = {}): Product => ({
  id,
  name: `Prenda ${id}`,
  description: null,
  price,
  stockQuantity: 100,
  category: 'CAMISETAS',
  sizes: ['S', 'M', 'L'],
  imageUrl: `/assets/products/drop-${id}.svg`,
  available: true,
  featured: false,
  stockType: 'EN_SITIO',
  deliveryTime: 'Entrega inmediata / Hoy mismo',
  createdAt: '2026-11-27T00:00:00Z',
  ...extra
});

describe('CartService', () => {
  let fetchResult: Product[] | null;
  let supabaseStub: Pick<SupabaseService, 'fetchAvailableByIds'>;

  function create(): CartService {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: SupabaseService, useValue: supabaseStub }] });
    return TestBed.inject(CartService);
  }

  beforeEach(() => {
    localStorage.clear();
    fetchResult = [];
    supabaseStub = { fetchAvailableByIds: jasmine.createSpy('fetch').and.callFake(async () => fetchResult) };
  });

  afterEach(() => localStorage.clear());

  it('uses isolated lagrassa_cart_v1 storage key', () => {
    expect(CART_STORAGE_KEY).toBe('lagrassa_cart_v1');
  });

  it('adds valid items and rejects sizes not in product.sizes or unavailable items', () => {
    const cart = create();
    const p = makeProduct(1, 95000, { sizes: ['M', 'L'] });
    cart.addItem(p, 'M', 2);
    cart.addItem(p, 'XXL', 1); // talla no existente -> ignorar
    cart.addItem(makeProduct(2, 95000, { available: false }), 'M', 1);

    expect(cart.items().length).toBe(1);
    expect(cart.items()[0].selectedSize).toBe('M');
    expect(cart.totalItems()).toBe(2);
    expect(cart.total()).toBe(190000);
  });

  it('caps quantity per item at MAX_QTY_PER_ITEM', () => {
    const cart = create();
    cart.addItem(makeProduct(1, 10000), 'M', 95);
    cart.addItem(makeProduct(1, 10000), 'M', 10);
    expect(cart.items()[0].quantity).toBe(MAX_QTY_PER_ITEM);
  });

  it('refreshFromServer removes both sold-out products AND sold-out sizes with clear notice', async () => {
    const cart = create();
    cart.addItem(makeProduct(1, 95000, { sizes: ['S', 'M', 'L'] }), 'M', 1);
    cart.addItem(makeProduct(1, 95000, { sizes: ['S', 'M', 'L'] }), 'L', 1);
    cart.addItem(makeProduct(2, 210000, { sizes: ['M', 'L'] }), 'M', 1);

    // Prenda 1 sigue disponible pero se agotó talla M (solo queda L) y cambió precio; Prenda 2 agotada
    fetchResult = [makeProduct(1, 99000, { sizes: ['L'] })];

    await cart.refreshFromServer();

    expect(cart.items().length).toBe(1);
    expect(cart.items()[0].selectedSize).toBe('L');
    expect(cart.items()[0].product.price).toBe(99000);
    expect(cart.removedNotice()).toEqual([
      'Prenda 1 (talla M agotada)',
      'Prenda 2 (M — agotada)'
    ]);
  });

  it('persists and restores cleanly from localStorage', () => {
    const cart = create();
    cart.addItem(makeProduct(1, 95000), 'M', 2);
    const reloaded = create();
    expect(reloaded.totalItems()).toBe(2);
    expect(reloaded.total()).toBe(190000);
  });

  it('survives corrupted localStorage entries', () => {
    localStorage.setItem(CART_STORAGE_KEY, '{bad-json');
    expect(create().items()).toEqual([]);

    const good: CartItem = { key: '1__M', product: makeProduct(1, 50000), selectedSize: 'M', quantity: 1 };
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify([good, null, { ...good, quantity: -5 }]));
    expect(create().items().length).toBe(1);
  });
});
