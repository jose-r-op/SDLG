import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DEMO_PRODUCTS } from '../../core/data/demo-products';
import { CartService } from '../../core/services/cart.service';
import { SupabaseService } from '../../core/services/supabase.service';
import { CasinoSlotCarouselComponent } from './casino-slot-carousel.component';

describe('CasinoSlotCarouselComponent', () => {
  let fixture: ComponentFixture<CasinoSlotCarouselComponent>;
  let component: CasinoSlotCarouselComponent;
  let cart: CartService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [CasinoSlotCarouselComponent],
      providers: [{ provide: SupabaseService, useValue: { fetchAvailableByIds: async () => DEMO_PRODUCTS } }]
    });
    cart = TestBed.inject(CartService);
    fixture = TestBed.createComponent(CasinoSlotCarouselComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('products', DEMO_PRODUCTS);
    fixture.detectChanges();
  });

  afterEach(() => localStorage.clear());

  const el = () => fixture.nativeElement as HTMLElement;

  it('renders 4 interactive reels with up/down arrows and central SPIN DROP button', () => {
    expect(component.reels().length).toBe(4);
    expect(el().querySelectorAll('button[aria-label*="hacia arriba"]').length).toBe(4);
    expect(el().querySelectorAll('button[aria-label*="hacia abajo"]').length).toBe(4);
    expect(el().textContent).toContain('TIRAR // SPIN DROP');
  });

  it('steps a single reel up and down when prefers-reduced-motion is active', () => {
    spyOn(window, 'matchMedia').and.returnValue({ matches: true } as MediaQueryList);
    const initialId = component.activeProduct(component.reels()[0]).id;

    component.stepReel(0, 1);
    const nextId = component.activeProduct(component.reels()[0]).id;
    expect(nextId).not.toBe(initialId);

    component.stepReel(0, -1);
    expect(component.activeProduct(component.reels()[0]).id).toBe(initialId);
  });

  it('focuses a reel and allows quick-adding the garment to cart and emitting inspectProduct', () => {
    const emitted: number[] = [];
    component.inspectProduct.subscribe((p) => emitted.push(p.id));

    component.focusReel(0);
    fixture.detectChanges();
    const picked = component.focusedProduct();
    expect(picked).not.toBeNull();

    component.quickAdd(picked!);
    expect(cart.totalItems()).toBe(1);

    component.inspectProduct.emit(picked!);
    expect(emitted).toEqual([picked!.id]);
  });

  it('spins all 4 reels with progressive durations when motion is enabled', (done) => {
    spyOn(window, 'matchMedia').and.returnValue({ matches: false } as MediaQueryList);
    spyOn(window, 'requestAnimationFrame').and.callFake((cb: FrameRequestCallback) => {
      cb(0);
      return 1;
    });

    component.spinAll();
    const durations = component.reels().map((r) => r.durationMs);
    expect(component.isSpinning()).toBeTrue();
    expect(durations[0]).toBeLessThan(durations[1]);
    expect(durations[1]).toBeLessThan(durations[2]);
    expect(durations[2]).toBeLessThan(durations[3]);
    done();
  });
});
