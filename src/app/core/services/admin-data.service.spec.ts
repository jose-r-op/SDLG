import { TestBed } from '@angular/core/testing';
import { AdminAuthService } from './admin-auth.service';
import { AdminDataService } from './admin-data.service';

describe('AdminDataService (Demo mode)', () => {
  let service: AdminDataService;
  let auth: AdminAuthService;

  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    TestBed.configureTestingModule({});
    auth = TestBed.inject(AdminAuthService);
    service = TestBed.inject(AdminDataService);
    auth.enterDemoMode();
    await service.loadAll();
  });

  afterEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('creates, updates, toggles stock/availability and deletes a product', async () => {
    const initialCount = service.products().length;
    const created = await service.createProduct({
      name: 'BUZO TEST BARRIO',
      description: 'Prueba',
      price: 180000,
      costPrice: 80000,
      stockQuantity: 8,
      category: 'HOODIES',
      sizes: 'M, L',
      imageUrl: '/assets/products/drop-1.svg',
      available: true,
      featured: true,
      stockType: 'EN_SITIO',
      deliveryTime: 'Entrega inmediata / Hoy mismo',
      badge: 'NUEVO',
      tagline: '450GSM',
      symbol: '777'
    });

    expect(created).not.toBeNull();
    expect(service.products().length).toBe(initialCount + 1);

    await service.adjustStockQuantity(created!, -3);
    expect(service.products().find((p) => p.id === created!.id)?.stockQuantity).toBe(5);

    await service.toggleStockType(created!);
    expect(service.products().find((p) => p.id === created!.id)?.stockType).toBe('BAJO_PEDIDO');

    await service.updateProductPricing(created!.id, 195000, 85000);
    const repriced = service.products().find((p) => p.id === created!.id)!;
    expect(repriced.price).toBe(195000);
    expect(repriced.costPrice).toBe(85000);

    await service.deleteProduct(created!.id);
    expect(service.products().length).toBe(initialCount);
  });

  it('records an INGRESO linked to a CRM customer and updates customer spend/order totals', async () => {
    const customer = service.customers()[0];
    const prevSpent = customer.totalSpent;
    const prevOrders = customer.ordersCount;

    const movement = await service.createMovement({
      type: 'INGRESO',
      category: 'VENTA',
      description: 'Venta camiseta prueba',
      amount: 95000,
      paymentMethod: 'NEQUI',
      customerId: customer.id,
      occurredAt: new Date().toISOString()
    });

    expect(movement).not.toBeNull();
    const updatedCustomer = service.customers().find((c) => c.id === customer.id)!;
    expect(updatedCustomer.totalSpent).toBe(prevSpent + 95000);
    expect(updatedCustomer.ordersCount).toBe(prevOrders + 1);
  });

  it('creates, updates and deletes a supplier in demo mode', async () => {
    const initialCount = service.suppliers().length;
    const created = await service.createSupplier({
      name: 'BODEGA MEDALLO TEST',
      city: 'Medellín',
      contactPhone: '573001112233',
      reliabilityPct: 92,
      qualityRating: 4.8,
      suppliedCategories: ['ZAPATOS', 'GORRAS'],
      leadTimeDays: 1,
      shippingCost: 12000,
      minOrderUnits: 6,
      priceFactor: 0.95,
      specialty: 'Sneakers 1.1',
      notes: null
    });

    expect(created).not.toBeNull();
    expect(service.suppliers().length).toBe(initialCount + 1);

    const updated = await service.updateSupplier(created!.id, {
      name: 'BODEGA MEDALLO PRO',
      city: 'Envigado',
      contactPhone: '573001112233',
      reliabilityPct: 96,
      qualityRating: 4.9,
      suppliedCategories: ['ZAPATOS', 'SUDADERAS', 'HOODIES'],
      leadTimeDays: 2,
      shippingCost: 10000,
      minOrderUnits: 4,
      priceFactor: 0.92,
      specialty: 'Full calidad',
      notes: null
    });

    expect(updated).not.toBeNull();
    expect(updated?.name).toBe('BODEGA MEDALLO PRO');
    expect(updated?.city).toBe('Envigado');
    expect(updated?.suppliedCategories).toEqual(['ZAPATOS', 'SUDADERAS', 'HOODIES']);

    const deleted = await service.deleteSupplier(created!.id);
    expect(deleted).toBeTrue();
    expect(service.suppliers().length).toBe(initialCount);
  });

  it('validates immutable app_metadata admin role check strictly', () => {
    expect(auth.hasAdminRole({ role: 'admin' })).toBeTrue();
    expect(auth.hasAdminRole({ role: 'customer' })).toBeFalse();
    expect(auth.hasAdminRole({})).toBeFalse();
    expect(auth.hasAdminRole(undefined)).toBeFalse();
  });
});
