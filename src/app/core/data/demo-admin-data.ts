import { CashMovement, Customer } from '../models/admin.model';
import { PurchasePlanLine, Supplier } from '../models/supplier-study.model';

const now = Date.now();
const dayMs = 86_400_000;

export const DEMO_CUSTOMERS: Customer[] = [
  {
    id: 1,
    name: 'Mateo Gómez',
    phone: '573004128899',
    instagram: '@mateog_med',
    neighborhood: 'Barrio Antioquia',
    address: 'Cra 65 # 25-10',
    segment: 'VIP',
    preferredSize: 'L',
    notes: 'Siempre pregunta por hoodies 450GSM y gorras nuevas.',
    totalSpent: 690000,
    ordersCount: 4,
    lastOrderAt: new Date(now - 1 * dayMs).toISOString(),
    createdAt: new Date(now - 35 * dayMs).toISOString()
  },
  {
    id: 2,
    name: 'Sofía Restrepo',
    phone: '573128845510',
    instagram: '@sofirestrepo_',
    neighborhood: 'Laureles',
    address: 'Circular 4 # 70-22',
    segment: 'RECURRENTE',
    preferredSize: 'M',
    notes: 'Paga por Nequi, prefiere domicilio en la tarde.',
    totalSpent: 305000,
    ordersCount: 2,
    lastOrderAt: new Date(now - 3 * dayMs).toISOString(),
    createdAt: new Date(now - 20 * dayMs).toISOString()
  },
  {
    id: 3,
    name: 'Juan Pablo Arias',
    phone: '573197732104',
    instagram: '@jp.street88',
    neighborhood: 'Envigado',
    address: 'Calle 38 Sur # 43-15',
    segment: 'MAYORISTA',
    preferredSize: 'XL',
    notes: 'Compra lotes de 6+ camisetas oversize cada drop.',
    totalSpent: 1240000,
    ordersCount: 3,
    lastOrderAt: new Date(now - 5 * dayMs).toISOString(),
    createdAt: new Date(now - 50 * dayMs).toISOString()
  },
  {
    id: 4,
    name: 'Valentina Montoya',
    phone: '573216609944',
    instagram: '@valemontoya.co',
    neighborhood: 'Belén',
    address: 'Cra 76 # 30-45',
    segment: 'NUEVO',
    preferredSize: 'S',
    notes: 'Llegó por reel de Instagram.',
    totalSpent: 95000,
    ordersCount: 1,
    lastOrderAt: new Date(now - 0.5 * dayMs).toISOString(),
    createdAt: new Date(now - 1 * dayMs).toISOString()
  }
];

export const DEMO_CASH_MOVEMENTS: CashMovement[] = [
  {
    id: 1,
    type: 'INGRESO',
    category: 'VENTA',
    description: 'Venta Hoodie Heavy 777 + Gorra Dados (Mateo Gómez)',
    amount: 278000,
    paymentMethod: 'NEQUI',
    customerId: 1,
    occurredAt: new Date(now - 0.3 * dayMs).toISOString(),
    createdAt: new Date(now - 0.3 * dayMs).toISOString()
  },
  {
    id: 2,
    type: 'INGRESO',
    category: 'VENTA',
    description: 'Venta Tee Oversize Barrio Jackpot (Valentina Montoya)',
    amount: 95000,
    paymentMethod: 'EFECTIVO',
    customerId: 4,
    occurredAt: new Date(now - 0.5 * dayMs).toISOString(),
    createdAt: new Date(now - 0.5 * dayMs).toISOString()
  },
  {
    id: 3,
    type: 'EGRESO',
    category: 'PROVEEDOR',
    description: 'Reposición 10 camisetas 280GSM taller Medellín',
    amount: 420000,
    paymentMethod: 'BANCOLOMBIA',
    customerId: null,
    occurredAt: new Date(now - 2 * dayMs).toISOString(),
    createdAt: new Date(now - 2 * dayMs).toISOString()
  },
  {
    id: 4,
    type: 'INGRESO',
    category: 'VENTA',
    description: 'Pedido mayorista 6 tees drop actual (Juan Pablo Arias)',
    amount: 450000,
    paymentMethod: 'BANCOLOMBIA',
    customerId: 3,
    occurredAt: new Date(now - 4 * dayMs).toISOString(),
    createdAt: new Date(now - 4 * dayMs).toISOString()
  },
  {
    id: 5,
    type: 'EGRESO',
    category: 'PAUTA',
    description: 'Pauta Reels Instagram @lagrassacol (campaña drop)',
    amount: 85000,
    paymentMethod: 'WOMPI',
    customerId: null,
    occurredAt: new Date(now - 3 * dayMs).toISOString(),
    createdAt: new Date(now - 3 * dayMs).toISOString()
  },
  {
    id: 6,
    type: 'EGRESO',
    category: 'EMPAQUE',
    description: 'Bolsas ziplock personalizadas + stickers barrio',
    amount: 64000,
    paymentMethod: 'NEQUI',
    customerId: null,
    occurredAt: new Date(now - 6 * dayMs).toISOString(),
    createdAt: new Date(now - 6 * dayMs).toISOString()
  }
];

export const DEMO_SUPPLIERS: Supplier[] = [
  {
    id: 1,
    name: 'TALLER ITAGÜÍ HEAVYWEIGHT',
    city: 'Itagüí, Antioquia',
    contactPhone: '573005551122',
    reliabilityPct: 94,
    qualityRating: 4.8,
    suppliedCategories: ['CAMISETAS', 'HOODIES', 'CHAQUETAS'],
    leadTimeDays: 1,
    shippingCost: 18000,
    minOrderUnits: 10,
    priceFactor: 1.0,
    specialty: 'Algodón 280-450GSM · Entrega en Medellín mismo día o 24h',
    notes: 'El más cumplidor en gramaje y tallaje boxy.',
    createdAt: new Date(now - 40 * dayMs).toISOString()
  },
  {
    id: 2,
    name: 'DISTRIBUIDORA EL HUECO GORRAS & ACC',
    city: 'Medellín Centro',
    contactPhone: '573114449900',
    reliabilityPct: 86,
    qualityRating: 4.4,
    suppliedCategories: ['GORRAS', 'ACCESORIOS', 'CAMISETAS'],
    leadTimeDays: 1,
    shippingCost: 10000,
    minOrderUnits: 6,
    priceFactor: 0.94,
    specialty: 'Gorras 3D, cadenas 316L y camisetas al por mayor',
    notes: 'Mejor precio base y entrega inmediata en el centro.',
    createdAt: new Date(now - 30 * dayMs).toISOString()
  },
  {
    id: 3,
    name: 'MAYORISTA SAN VICTORINO DENIM',
    city: 'Bogotá D.C.',
    contactPhone: '573158887766',
    reliabilityPct: 78,
    qualityRating: 4.3,
    suppliedCategories: ['PANTALONES', 'CHAQUETAS'],
    leadTimeDays: 4,
    shippingCost: 48000,
    minOrderUnits: 12,
    priceFactor: 0.9,
    specialty: 'Denim baggy 14oz, cargos parachute y varsity',
    notes: 'Barato por volumen pero suma flete intermunicipal y 3-4 días.',
    createdAt: new Date(now - 25 * dayMs).toISOString()
  },
  {
    id: 4,
    name: 'IMPORTADOR SNEAKERS MEDALLO',
    city: 'Medellín / Envigado',
    contactPhone: '573209993311',
    reliabilityPct: 92,
    qualityRating: 4.9,
    suppliedCategories: ['ZAPATOS'],
    leadTimeDays: 1,
    shippingCost: 15000,
    minOrderUnits: 4,
    priceFactor: 0.98,
    specialty: 'Osiris, Off-White, New Balance 740 calidad espejo AAA+',
    notes: 'Mejor calidad y rapidez para calzado urbano en Medellín.',
    createdAt: new Date(now - 15 * dayMs).toISOString()
  }
];

export const SAMPLE_PURCHASE_PLAN: PurchasePlanLine[] = [
  { name: 'OSIRIS CHUNKY SKATE BLACK', category: 'ZAPATOS', quantity: 4, unitCost: 148000, sizes: '39, 40, 41, 42' },
  { name: 'TEE OVERSIZE 280GSM BARRIO', category: 'CAMISETAS', quantity: 10, unitCost: 38000, sizes: 'S, M, L, XL' },
  { name: 'GORRA TRUCKER BORDADO 3D', category: 'GORRAS', quantity: 8, unitCost: 24000, sizes: 'ÚNICA' }
];
