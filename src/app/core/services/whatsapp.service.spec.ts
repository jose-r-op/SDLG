import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { BRAND_CONFIG } from '../config/brand.config';
import { CartItem, OrderCheckoutForm, Product } from '../models/product.model';
import { formatPrice } from '../utils/format-price';
import { WhatsappService, isInAppOrMobileBrowser } from './whatsapp.service';

const makeProduct = (id: number, name: string, price: number, extra: Partial<Product> = {}): Product => ({
  id,
  name,
  description: null,
  price,
  stockQuantity: 10,
  category: 'CAMISETAS',
  sizes: ['S', 'M', 'L'],
  imageUrl: '',
  available: true,
  featured: false,
  stockType: 'EN_SITIO',
  deliveryTime: 'Entrega inmediata / Hoy mismo',
  createdAt: '',
  ...extra
});

describe('WhatsappService', () => {
  let service: WhatsappService;

  const items: CartItem[] = [
    {
      key: '1__M',
      product: makeProduct(1, 'TEE BARRIO JACKPOT', 95000, { stockType: 'EN_SITIO' }),
      selectedSize: 'M',
      quantity: 2
    },
    {
      key: '4__L',
      product: makeProduct(4, 'VARSITY KING ANTIOQUIA', 285000, {
        stockType: 'BAJO_PEDIDO',
        deliveryTime: '3 a 5 días hábiles'
      }),
      selectedSize: 'L',
      quantity: 1
    }
  ];

  const domicilioForm: OrderCheckoutForm = {
    customerName: 'Mateo Gómez',
    deliveryMode: 'DOMICILIO',
    address: 'Cra 65 # 25-10, Barrio Antioquia',
    notes: 'Pago Nequi'
  };

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(WhatsappService);
  });

  it('builds a wa.me URL targeting the configured client number', () => {
    const url = service.buildWhatsAppUrl(domicilioForm, items, 475000);
    expect(url.startsWith(`https://wa.me/${environment.whatsappNumber.replace(/\D/g, '')}?text=`)).toBeTrue();
    expect(decodeURIComponent(url.split('?text=')[1])).toBe(service.buildMessage(domicilioForm, items, 475000));
  });

  it('clearly indicates [EN TIENDA] and [BAJO PEDIDO - deliveryTime] per garment', () => {
    const msg = service.buildMessage(domicilioForm, items, 475000);
    expect(msg).toContain(`*NUEVO PEDIDO - ${BRAND_CONFIG.name}*`);
    expect(msg).toContain('👤 *Cliente:* Mateo Gómez');
    expect(msg).toContain('📍 *Dirección / Barrio:* Cra 65 # 25-10, Barrio Antioquia');
    expect(msg).toContain(`• 2x TEE BARRIO JACKPOT (Talla: M) [EN TIENDA] — ${formatPrice(190000)}`);
    expect(msg).toContain(
      `• 1x VARSITY KING ANTIOQUIA (Talla: L) [BAJO PEDIDO - 3 a 5 días hábiles] — ${formatPrice(285000)}`
    );
    expect(msg).toContain(`💰 *TOTAL ESTIMADO: ${formatPrice(475000)}*`);
    expect(msg).toContain('📝 *Notas:* Pago Nequi');
  });

  it('omits address line when deliveryMode is RECOGER_EN_TIENDA', () => {
    const pickupForm: OrderCheckoutForm = {
      customerName: 'Sofía',
      deliveryMode: 'RECOGER_EN_TIENDA',
      address: 'No debería salir',
      notes: ''
    };
    const msg = service.buildMessage(pickupForm, items, 475000);
    expect(msg).toContain('📦 *Modalidad:* Recoger en tienda');
    expect(msg).not.toContain('Dirección');
    expect(msg).not.toContain('Notas');
  });

  it('detects Instagram In-App Browser and mobile User-Agents', () => {
    expect(
      isInAppOrMobileBrowser(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Instagram 320.0.0'
      )
    ).toBeTrue();
    expect(
      isInAppOrMobileBrowser('Mozilla/5.0 (Linux; Android 13; Moto G) AppleWebKit/537.36 Chrome/120.0 Mobile')
    ).toBeTrue();
    expect(
      isInAppOrMobileBrowser('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/125.0.0.0')
    ).toBeFalse();
  });
});
