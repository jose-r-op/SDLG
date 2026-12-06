import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { DEMO_PRODUCTS } from '../../core/data/demo-products';
import { CartService } from '../../core/services/cart.service';
import { SupabaseService } from '../../core/services/supabase.service';
import { WhatsappService } from '../../core/services/whatsapp.service';
import { CHECKOUT_DRAFT_KEY, CartDrawerComponent } from './cart-drawer.component';

describe('CartDrawerComponent', () => {
  let fixture: ComponentFixture<CartDrawerComponent>;
  let cart: CartService;
  let openOrder: jasmine.Spy;
  let copyOrderMessage: jasmine.Spy;
  let resolveFetch: (v: typeof DEMO_PRODUCTS | null) => void;

  beforeEach(() => {
    localStorage.clear();
    openOrder = jasmine.createSpy('openOrder');
    copyOrderMessage = jasmine.createSpy('copyOrderMessage').and.returnValue(Promise.resolve(true));

    TestBed.configureTestingModule({
      imports: [CartDrawerComponent],
      providers: [
        {
          provide: SupabaseService,
          useValue: { fetchAvailableByIds: () => new Promise((r) => (resolveFetch = r)) }
        },
        { provide: WhatsappService, useValue: { openOrder, copyOrderMessage } }
      ]
    });

    cart = TestBed.inject(CartService);
    fixture = TestBed.createComponent(CartDrawerComponent);
    fixture.detectChanges();
  });

  afterEach(() => {
    localStorage.clear();
    document.body.style.overflow = '';
  });

  const el = () => fixture.nativeElement as HTMLElement;

  it('uses isolated lagrassa_checkout_v1 storage key', () => {
    expect(CHECKOUT_DRAFT_KEY).toBe('lagrassa_checkout_v1');
  });

  it('allows low-friction pickup checkout with only Name (no address required)', fakeAsync(() => {
    cart.addItem(DEMO_PRODUCTS[0], 'M', 1);
    cart.open();
    resolveFetch([DEMO_PRODUCTS[0]]);
    tick();
    fixture.detectChanges();

    const c = fixture.componentInstance;
    c.form.controls.customerName.setValue('Carlos');
    void c.submit();
    resolveFetch([DEMO_PRODUCTS[0]]);
    tick();

    expect(openOrder).toHaveBeenCalledTimes(1);
    const [order] = openOrder.calls.mostRecent().args;
    expect(order.deliveryMode).toBe('RECOGER_EN_TIENDA');
    expect(c.orderSent()).toBeTrue();
  }));

  it('blocks WhatsApp checkout and shows notice when item sells out right before submit', fakeAsync(() => {
    cart.addItem(DEMO_PRODUCTS[0], 'M', 1);
    cart.open();
    resolveFetch([DEMO_PRODUCTS[0]]);
    tick();
    fixture.detectChanges();

    const c = fixture.componentInstance;
    c.form.controls.customerName.setValue('Carlos');
    void c.submit();
    // En la revalidación previa al envío ya no viene disponible
    resolveFetch([]);
    tick();
    fixture.detectChanges();

    expect(openOrder).not.toHaveBeenCalled();
    expect(c.orderSent()).toBeFalse();
    expect(cart.removedNotice().length).toBeGreaterThan(0);
  }));

  it('requires address only when DOMICILIO is selected and applies exclusive invalid border class', fakeAsync(() => {
    cart.addItem(DEMO_PRODUCTS[0], 'M', 1);
    cart.open();
    resolveFetch([DEMO_PRODUCTS[0]]);
    tick();
    fixture.detectChanges();

    const c = fixture.componentInstance;
    c.form.controls.customerName.setValue('Carlos');
    c.setDeliveryMode('DOMICILIO');
    c.submit();
    fixture.detectChanges();

    expect(openOrder).not.toHaveBeenCalled();
    const addrInput = el().querySelector('input[formControlName="address"]') as HTMLInputElement;
    expect(addrInput.className).toContain('border-red-500');
    expect(addrInput.className).not.toContain('border-white/10');
  }));

  it('copies the order text as an Instagram WebView fallback', fakeAsync(() => {
    cart.addItem(DEMO_PRODUCTS[0], 'M', 1);
    cart.open();
    resolveFetch([DEMO_PRODUCTS[0]]);
    tick();
    fixture.detectChanges();

    const c = fixture.componentInstance;
    c.form.controls.customerName.setValue('Valeria');
    void c.copyOrder();
    tick();
    fixture.detectChanges();

    expect(copyOrderMessage).toHaveBeenCalledTimes(1);
    expect(c.copied()).toBeTrue();
  }));
});
