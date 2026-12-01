import {
  Supplier,
  buildExcelTemplateCsv,
  evaluateRestockPortfolio,
  parseCopAmount,
  parsePurchaseSheet,
  recommendBestSupplierForCategory
} from './supplier-study.model';

describe('supplier-study.model', () => {
  const supplier: Supplier = {
    id: 1,
    name: 'TALLER ITAGÜÍ',
    city: 'Medellín',
    reliabilityPct: 92,
    qualityRating: 4.8,
    suppliedCategories: ['CAMISETAS', 'HOODIES'],
    leadTimeDays: 1,
    shippingCost: 20000,
    minOrderUnits: 10,
    priceFactor: 1.0,
    createdAt: '2026-11-28T00:00:00Z'
  };

  it('parseCopAmount parses formatted COP values cleanly', () => {
    expect(parseCopAmount('$ 45.000')).toBe(45000);
    expect(parseCopAmount('88,000')).toBe(88000);
    expect(parseCopAmount('120000.00')).toBe(120000);
  });

  it('parsePurchaseSheet parses Excel semicolon CSV, comma CSV and tab-pasted rows', () => {
    const templateLines = parsePurchaseSheet(buildExcelTemplateCsv());
    expect(templateLines.length).toBe(4);
    expect(templateLines[0].quantity).toBe(12);
    expect(templateLines[0].unitCost).toBe(38000);

    const tsv = 'Hoodie 777\t5\t$85.000\tHoodies\tM, L\nGorra B\t10\t22000\tGorras\tÚnica';
    const parsedTsv = parsePurchaseSheet(tsv);
    expect(parsedTsv.length).toBe(2);
    expect(parsedTsv[0].name).toBe('HOODIE 777');
    expect(parsedTsv[0].unitCost).toBe(85000);
  });

  it('evaluateRestockPortfolio computes cash risk, suggested PVP, break-even and confidence score', () => {
    const lines = [
      { name: 'TEE BOXY', category: 'CAMISETAS', quantity: 10, unitCost: 40000, sizes: 'S, M, L' }
    ];

    const safeStudy = evaluateRestockPortfolio(supplier, lines, 2000000, {
      packagingPerUnit: 3000,
      paymentFeePct: 3,
      targetMarginPct: 45,
      roundingStep: 5000
    });

    // merchandise 400k + shipping 20k + packaging 30k = 450k
    expect(safeStudy.totalInvestment).toBe(450000);
    expect(safeStudy.portfolioRisk).toBe('SEGURO');
    expect(safeStudy.cashRemainingAfterBuy).toBe(1550000);
    expect(safeStudy.lines[0].suggestedPvp).toBeGreaterThanOrEqual(85000);
    expect(safeStudy.breakEvenUnits).toBeGreaterThan(0);
    expect(safeStudy.breakEvenUnits).toBeLessThan(10);
    expect(safeStudy.confidenceScore).toBeGreaterThan(70);

    const riskyStudy = evaluateRestockPortfolio(supplier, lines, 300000, {
      packagingPerUnit: 3000,
      paymentFeePct: 3,
      targetMarginPct: 45,
      roundingStep: 5000
    });
    expect(riskyStudy.portfolioRisk).toBe('RIESGO_ALTO');
    expect(riskyStudy.cashRemainingAfterBuy).toBe(-150000);
  });

  it('recommendBestSupplierForCategory prioritizes specialist quality, speed and price', () => {
    const shoeSupplier: Supplier = {
      ...supplier,
      id: 2,
      name: 'IMPORTADOR SNEAKERS MEDALLO',
      qualityRating: 4.9,
      suppliedCategories: ['ZAPATOS']
    };
    const rec = recommendBestSupplierForCategory([supplier, shoeSupplier], 'ZAPATOS');
    expect(rec?.bestSupplier.id).toBe(2);
    expect(rec?.reason).toContain('Especialista');
  });
});
