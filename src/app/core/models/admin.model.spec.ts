import { calculatePricing, mapCashMovementRow, mapCustomerRow } from './admin.model';

describe('admin.model', () => {
  it('calculatePricing computes rounded COP PVP, net profit, real margin and promo simulation', () => {
    const res = calculatePricing({
      baseCost: 45000,
      packagingCost: 5000,
      shippingSubsidy: 0,
      paymentFeePct: 3,
      targetMarginPct: 47,
      promoDiscountPct: 10,
      roundingStep: 5000
    });

    // totalDirectCost = 50,000; denom = 1 - 0.50 = 0.50 -> raw = 100,000 -> rounded = 100,000
    expect(res.totalDirectCost).toBe(50000);
    expect(res.suggestedPrice).toBe(100000);
    expect(res.paymentFeeAmount).toBe(3000);
    expect(res.netProfit).toBe(47000);
    expect(res.realMarginPct).toBeCloseTo(47, 1);
    expect(res.isHealthyMargin).toBeTrue();

    // 10% promo -> 90,000; fee = 2,700; net = 37,300
    expect(res.promoPrice).toBe(90000);
    expect(res.promoNetProfit).toBe(37300);
    expect(res.isPromoHealthy).toBeTrue();
  });

  it('calculatePricing flags unhealthy promo margins below 15%', () => {
    const res = calculatePricing({
      baseCost: 70000,
      packagingCost: 0,
      shippingSubsidy: 0,
      paymentFeePct: 3,
      targetMarginPct: 25,
      promoDiscountPct: 25,
      roundingStep: 1000
    });
    expect(res.isPromoHealthy).toBeFalse();
  });

  it('mapCustomerRow and mapCashMovementRow normalize Supabase rows safely', () => {
    const c = mapCustomerRow({
      id: 7,
      name: 'Carlos',
      phone: '573001112233',
      instagram: '@carlos',
      neighborhood: 'Belén',
      address: 'Cll 30',
      segment: 'vip',
      preferred_size: 'L',
      notes: 'Cliente fiel',
      total_spent: '350000.00',
      orders_count: 3,
      last_order_at: null,
      created_at: '2026-11-28T00:00:00Z'
    });
    expect(c.segment).toBe('VIP');
    expect(c.totalSpent).toBe(350000);

    const m = mapCashMovementRow({
      id: 9,
      type: 'EGRESO',
      category: 'PAUTA',
      description: 'Instagram Ads',
      amount: '50000',
      payment_method: 'nequi',
      customer_id: null,
      occurred_at: '2026-11-28T00:00:00Z',
      created_at: '2026-11-28T00:00:00Z'
    });
    expect(m.type).toBe('EGRESO');
    expect(m.amount).toBe(50000);
    expect(m.paymentMethod).toBe('NEQUI');
  });
});
