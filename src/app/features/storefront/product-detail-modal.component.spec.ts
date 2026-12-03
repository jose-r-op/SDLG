import { TestBed } from '@angular/core/testing';
import { DEMO_PRODUCTS } from '../../core/data/demo-products';
import { CartService } from '../../core/services/cart.service';
import { ProductDetailModalComponent } from './product-detail-modal.component';

describe('ProductDetailModalComponent', () => {
  let cart: CartService;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [ProductDetailModalComponent]
    }).compileComponents();
    cart = TestBed.inject(CartService);
    cart.clearCart();
  });

  afterEach(() => {
    localStorage.clear();
    document.body.style.overflow = '';
  });

  it('requires selecting a size before adding to cart, supports zoom, and adds selected quantity', () => {
    const fixture = TestBed.createComponent(ProductDetailModalComponent);
    const component = fixture.componentInstance;
    const sample = DEMO_PRODUCTS[0];

    fixture.componentRef.setInput('product', sample);
    fixture.detectChanges();

    expect(component.zoomed()).toBeFalse();
    component.toggleZoom();
    expect(component.zoomed()).toBeTrue();

    // Sin talla seleccionada (producto con múltiples tallas)
    component.addToCart();
    expect(component.showSizeHint()).toBeTrue();
    expect(cart.totalItems()).toBe(0);

    // Con talla y cantidad 2
    component.selectSize(sample.sizes[0]);
    component.changeQty(1);
    component.addToCart();

    expect(component.showSizeHint()).toBeFalse();
    expect(component.justAdded()).toBeTrue();
    expect(cart.totalItems()).toBe(2);
  });
});
