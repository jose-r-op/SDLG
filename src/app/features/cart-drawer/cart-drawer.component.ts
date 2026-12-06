import { ChangeDetectionStrategy, Component, HostListener, OnDestroy, effect, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { BRAND_CONFIG } from '../../core/config/brand.config';
import { DeliveryMode, OrderCheckoutForm } from '../../core/models/product.model';
import { PricePipe } from '../../core/pipes/price.pipe';
import { CartService } from '../../core/services/cart.service';
import { WhatsappService } from '../../core/services/whatsapp.service';
import {
  CartItemSkeletonComponent,
  CartSummarySkeletonComponent
} from '../../shared/components/skeletons/cart-item-skeleton.component';

export const CHECKOUT_DRAFT_KEY = BRAND_CONFIG.storageKeys.checkout;

@Component({
  selector: 'app-cart-drawer',
  standalone: true,
  imports: [ReactiveFormsModule, PricePipe, CartItemSkeletonComponent, CartSummarySkeletonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <!-- Overlay oscuro liviano -->
    <div
      class="fixed inset-0 z-40 bg-black/80 transition-opacity duration-200"
      [class]="cart.isOpen() ? 'opacity-100' : 'pointer-events-none opacity-0'"
      (click)="cart.close()"
      aria-hidden="true"
    ></div>

    <!-- Drawer del carrito -->
    <aside
      class="fixed inset-y-0 right-0 z-50 flex w-full flex-col border-l border-white/10 bg-[#0d1017] text-white transition-transform duration-200 ease-out sm:max-w-md"
      [class]="cart.isOpen() ? 'translate-x-0' : 'invisible translate-x-full'"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cart-title"
    >
      <!-- Cabecera -->
      <div class="flex h-16 shrink-0 items-center justify-between border-b border-white/10 bg-[var(--bg-deep)] px-4 sm:px-6">
        <div class="flex items-center gap-2">
          <h2 id="cart-title" class="font-display text-2xl tracking-wider">{{ brand.cart.title }}</h2>
          @if (cart.totalItems() > 0) {
            <span class="rounded bg-[var(--accent-primary)] px-2 py-0.5 font-mono text-[10px] font-bold text-white">
              {{ cart.totalItems() }} {{ cart.totalItems() === 1 ? 'PRENDA' : 'PRENDAS' }}
            </span>
          }
        </div>
        <button
          type="button"
          (click)="cart.close()"
          class="rounded-lg p-2 text-zinc-400 transition-colors hover:bg-white/10 hover:text-white"
          aria-label="Cerrar carrito"
        >
          <svg class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
            <path stroke-linecap="round" d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </div>

      <!-- Cuerpo scrolleable -->
      <div class="flex-1 overflow-y-auto px-4 sm:px-6">
        @if (cart.removedNotice().length) {
          <div
            class="mt-4 rounded-lg border border-red-500/40 bg-red-500/10 p-3 font-mono text-xs text-red-300"
            role="status"
          >
            // RETIRADAS POR STOCK: {{ cart.removedNotice().join(', ') }}.
          </div>
        }

        @if (orderSent()) {
          <div class="flex flex-col items-center gap-4 py-12 text-center">
            <div class="flex h-14 w-14 items-center justify-center rounded-full border border-[#10b981]/50 bg-[#10b981]/15 text-2xl text-[#34d399]">
              ✓
            </div>
            <p class="font-display text-2xl tracking-wider text-white">{{ brand.cart.orderOpenedTitle }}</p>
            <p class="max-w-xs font-mono text-xs text-zinc-400">
              {{ brand.cart.orderOpenedBody }}
            </p>
            <div class="flex w-full flex-col gap-2 pt-2">
              <button
                type="button"
                (click)="copyOrder()"
                class="w-full rounded-lg border border-[var(--accent-primary)]/50 bg-[#12151e] px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-[var(--accent-secondary)] transition-colors hover:bg-[var(--accent-primary)] hover:text-white"
              >
                {{ copied() ? brand.cart.copiedOrderCta : brand.cart.copyOrderCta }}
              </button>
              <div class="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  (click)="orderSent.set(false)"
                  class="rounded-lg border border-white/15 px-3 py-2 font-mono text-[11px] uppercase tracking-wider text-zinc-300 hover:text-white"
                >
                  VOLVER
                </button>
                <button
                  type="button"
                  (click)="finish()"
                  class="rounded-lg bg-[#10b981] px-3 py-2 font-mono text-[11px] font-bold uppercase tracking-wider text-black hover:bg-[#22c55e]"
                >
                  LISTO, VACIAR
                </button>
              </div>
            </div>
          </div>
        } @else if (cart.isCartLoading()) {
          <div class="divide-y divide-white/5" aria-busy="true" aria-label="Verificando inventario">
            @for (i of skeletonRows(); track $index) {
              <app-cart-item-skeleton />
            }
            <app-cart-summary-skeleton />
          </div>
        } @else if (cart.isEmpty()) {
          <div class="flex flex-col items-center gap-4 py-24 text-center">
            <span class="font-display text-5xl text-[var(--accent-secondary)] select-none">$$</span>
            <p class="font-mono text-xs uppercase tracking-widest text-zinc-400">// {{ brand.cart.emptyMessage }}</p>
            <button
              type="button"
              (click)="cart.close()"
              class="mt-2 rounded-lg bg-white px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-black transition-colors hover:bg-[var(--accent-primary)] hover:text-white"
            >
              {{ brand.cart.emptyCta }}
            </button>
          </div>
        } @else {
          <!-- Lista de prendas -->
          <ul class="divide-y divide-white/10">
            @for (item of cart.items(); track item.key) {
              <li class="flex gap-3 py-4">
                <div class="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-white/10 bg-[#12151e]">
                  @if (!loadedThumbs().has(item.key)) {
                    <div class="skeleton-dark absolute inset-0" aria-hidden="true"></div>
                  }
                  <img
                    [src]="item.product.imageUrl"
                    [alt]="item.product.name"
                    width="64"
                    height="64"
                    class="h-full w-full object-cover"
                    (load)="markThumb(item.key)"
                    (error)="markThumb(item.key)"
                  />
                </div>

                <div class="flex min-w-0 flex-1 flex-col gap-1">
                  <div class="flex items-start justify-between gap-2">
                    <p class="truncate text-xs font-bold uppercase tracking-wide text-white">{{ item.product.name }}</p>
                    <button
                      type="button"
                      (click)="cart.removeItem(item.key)"
                      class="font-mono text-xs text-zinc-500 transition-colors hover:text-red-400"
                      [attr.aria-label]="'Eliminar ' + item.product.name"
                    >
                      ✕
                    </button>
                  </div>

                  <div class="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                    <span class="text-zinc-300">TALLA: <strong class="text-white">{{ item.selectedSize }}</strong></span>
                    <span
                      class="rounded px-1.5 py-0.5 font-bold uppercase"
                      [class]="item.product.stockType === 'EN_SITIO'
                        ? 'bg-[#10b981]/20 text-[#34d399]'
                        : 'bg-[var(--accent-primary)]/20 text-[var(--accent-secondary)]'"
                    >
                      {{ item.product.stockType === 'EN_SITIO' ? 'EN TIENDA' : 'BAJO PEDIDO' }}
                    </span>
                  </div>

                  <div class="mt-1 flex items-center justify-between">
                    <div class="inline-flex items-center rounded border border-white/15 bg-[#12151e]">
                      <button
                        type="button"
                        (click)="cart.updateQuantity(item.key, -1)"
                        class="h-7 w-7 font-mono text-sm text-zinc-300 hover:bg-white/10 hover:text-white"
                        aria-label="Quitar una"
                      >
                        −
                      </button>
                      <span class="w-7 text-center font-mono text-xs font-bold" aria-live="polite">{{ item.quantity }}</span>
                      <button
                        type="button"
                        (click)="cart.updateQuantity(item.key, 1)"
                        class="h-7 w-7 font-mono text-sm text-zinc-300 hover:bg-white/10 hover:text-white"
                        aria-label="Agregar una"
                      >
                        +
                      </button>
                    </div>
                    <p class="font-mono text-xs font-bold text-[var(--accent-secondary)]">{{ cart.subtotal(item) | price }}</p>
                  </div>
                </div>
              </li>
            }
          </ul>

          <!-- Checkout de baja fricción (solo lo esencial) -->
          <form [formGroup]="form" (ngSubmit)="submit()" class="flex flex-col gap-3.5 border-t border-white/10 py-5" novalidate>
            <h3 class="font-mono text-xs font-bold uppercase tracking-widest text-[var(--accent-secondary)]">
              {{ brand.cart.checkoutTitle }}
            </h3>

            <!-- Nombre -->
            <label class="flex flex-col gap-1 font-mono text-[11px] uppercase tracking-wider text-zinc-300">
              {{ brand.cart.nameLabel }}
              <input
                formControlName="customerName"
                autocomplete="name"
                [placeholder]="brand.cart.namePlaceholder"
                class="rounded-lg border bg-[#12151e] px-3 py-2.5 font-mono text-xs text-white placeholder-zinc-500 focus:outline-none focus:ring-1"
                [class]="invalid('customerName')
                  ? 'border-red-500 focus:border-red-500 focus:ring-red-500'
                  : 'border-white/10 focus:border-[var(--accent-primary)] focus:ring-[var(--accent-primary)]'"
              />
              @if (invalid('customerName')) {
                <span class="text-[10px] text-red-400">Escribe tu nombre para identificar el pedido.</span>
              }
            </label>

            <!-- Modalidad: Recoger en tienda vs Domicilio -->
            <div class="flex flex-col gap-1.5">
              <span class="font-mono text-[11px] uppercase tracking-wider text-zinc-300">
                {{ brand.cart.modeLabel }}
              </span>
              <div class="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Modalidad de entrega">
                <button
                  type="button"
                  role="radio"
                  [attr.aria-checked]="deliveryMode() === 'RECOGER_EN_TIENDA'"
                  (click)="setDeliveryMode('RECOGER_EN_TIENDA')"
                  class="rounded-lg border px-3 py-2.5 font-mono text-[11px] font-bold uppercase tracking-wider transition-colors"
                  [class]="deliveryMode() === 'RECOGER_EN_TIENDA'
                    ? 'border-[#10b981] bg-[#10b981]/15 text-[#34d399]'
                    : 'border-white/10 bg-[#12151e] text-zinc-400 hover:border-white/30'"
                >
                  🏪 {{ brand.cart.pickupLabel }}
                </button>
                <button
                  type="button"
                  role="radio"
                  [attr.aria-checked]="deliveryMode() === 'DOMICILIO'"
                  (click)="setDeliveryMode('DOMICILIO')"
                  class="rounded-lg border px-3 py-2.5 font-mono text-[11px] font-bold uppercase tracking-wider transition-colors"
                  [class]="deliveryMode() === 'DOMICILIO'
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-secondary)]'
                    : 'border-white/10 bg-[#12151e] text-zinc-400 hover:border-white/30'"
                >
                  🛵 {{ brand.cart.deliveryLabel }}
                </button>
              </div>
            </div>

            <!-- Dirección condicional SOLO si elige Domicilio -->
            @if (deliveryMode() === 'DOMICILIO') {
              <label class="flex flex-col gap-1 font-mono text-[11px] uppercase tracking-wider text-zinc-300">
                {{ brand.cart.addressLabel }}
                <input
                  formControlName="address"
                  autocomplete="street-address"
                  [placeholder]="brand.cart.addressPlaceholder"
                  class="rounded-lg border bg-[#12151e] px-3 py-2.5 font-mono text-xs text-white placeholder-zinc-500 focus:outline-none focus:ring-1"
                  [class]="invalid('address')
                    ? 'border-red-500 focus:border-red-500 focus:ring-red-500'
                    : 'border-white/10 focus:border-[var(--accent-primary)] focus:ring-[var(--accent-primary)]'"
                />
                @if (invalid('address')) {
                  <span class="text-[10px] text-red-400">Indica dirección y barrio para el domicilio.</span>
                }
              </label>
            }

            <!-- Notas opcionales -->
            <label class="flex flex-col gap-1 font-mono text-[11px] uppercase tracking-wider text-zinc-300">
              {{ brand.cart.notesLabel }}
              <textarea
                formControlName="notes"
                rows="2"
                [placeholder]="brand.cart.notesPlaceholder"
                class="resize-none rounded-lg border border-white/10 bg-[#12151e] px-3 py-2 font-mono text-xs text-white placeholder-zinc-500 focus:border-[var(--accent-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-primary)]"
              ></textarea>
            </label>

            @if (submitted() && form.invalid) {
              <p class="font-mono text-[11px] text-red-400" role="alert">
                * Completa los campos obligatorios antes de enviar.
              </p>
            }
          </form>
        }
      </div>

      <!-- Barra inferior fija: Total + WhatsApp + Copiar Pedido -->
      @if (!cart.isEmpty() && !orderSent()) {
        <div class="shrink-0 border-t border-white/10 bg-[var(--bg-deep)] px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 sm:px-6">
          @if (cart.isCartLoading()) {
            <app-cart-summary-skeleton />
          } @else {
            <div class="mb-3 flex items-baseline justify-between font-mono">
              <span class="text-xs uppercase tracking-widest text-zinc-400">TOTAL</span>
              <span class="text-xl font-bold tracking-tight text-[var(--accent-secondary)]">{{ cart.total() | price }}</span>
            </div>
          }

          <div class="flex flex-col gap-2">
            <button
              type="button"
              (click)="submit()"
              [disabled]="cart.isCartLoading()"
              class="flex w-full items-center justify-center gap-2 rounded-lg bg-[#25D366] px-4 py-3 font-mono text-xs font-bold uppercase tracking-widest text-black transition-colors hover:bg-[#20ba59] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M17.47 14.38c-.3-.15-1.75-.86-2.02-.96-.27-.1-.47-.15-.66.15-.2.3-.76.96-.93 1.16-.17.2-.34.22-.64.07-.3-.15-1.25-.46-2.38-1.47-.88-.79-1.47-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.66-1.6-.91-2.19-.24-.57-.48-.5-.66-.5h-.57c-.2 0-.52.08-.79.37-.27.3-1.04 1.02-1.04 2.48s1.06 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.48.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.09 1.75-.72 2-1.41.25-.69.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35M12.05 21.5h-.01a9.4 9.4 0 0 1-4.8-1.32l-.34-.2-3.57.94.95-3.48-.22-.36a9.4 9.4 0 0 1-1.44-5.01c0-5.2 4.24-9.43 9.44-9.43 2.52 0 4.89.98 6.67 2.77a9.37 9.37 0 0 1 2.76 6.67c0 5.2-4.24 9.43-9.44 9.43M20.08 3.9A11.3 11.3 0 0 0 12.05.58C5.79.58.7 5.67.7 11.92c0 2 .52 3.95 1.52 5.67L.6 23.5l6.05-1.59a11.3 11.3 0 0 0 5.4 1.38h.01c6.25 0 11.34-5.09 11.34-11.34 0-3.03-1.18-5.88-3.32-8.02" />
              </svg>
              {{ brand.cart.whatsappCta }}
            </button>

            <button
              type="button"
              (click)="copyOrder()"
              [disabled]="cart.isCartLoading()"
              class="w-full rounded-lg border border-white/15 bg-[#12151e] px-4 py-2 font-mono text-[11px] font-bold uppercase tracking-wider text-zinc-200 transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--accent-secondary)] disabled:opacity-50"
            >
              {{ copied() ? brand.cart.copiedOrderCta : brand.cart.copyOrderCta }}
            </button>
          </div>
        </div>
      }
    </aside>
  `
})
export class CartDrawerComponent implements OnDestroy {
  readonly cart = inject(CartService);
  private readonly whatsapp = inject(WhatsappService);
  private readonly fb = inject(FormBuilder);

  readonly brand = BRAND_CONFIG;
  readonly submitted = signal(false);
  readonly orderSent = signal(false);
  readonly copied = signal(false);
  readonly deliveryMode = signal<DeliveryMode>('RECOGER_EN_TIENDA');
  readonly loadedThumbs = signal<ReadonlySet<string>>(new Set());

  readonly form = this.fb.nonNullable.group({
    customerName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(80)]],
    deliveryMode: ['RECOGER_EN_TIENDA' as DeliveryMode, [Validators.required]],
    address: ['', [Validators.maxLength(200)]],
    notes: ['', [Validators.maxLength(250)]]
  });

  private copyTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    this.restoreDraft();
    this.syncAddressValidators(this.form.controls.deliveryMode.value);
    this.form.valueChanges.subscribe(() => this.saveDraft());

    effect(() => {
      if (typeof document !== 'undefined') {
        document.body.style.overflow = this.cart.isOpen() ? 'hidden' : '';
      }
    });
  }

  ngOnDestroy(): void {
    clearTimeout(this.copyTimer);
    if (typeof document !== 'undefined') document.body.style.overflow = '';
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.cart.isOpen()) this.cart.close();
  }

  setDeliveryMode(mode: DeliveryMode): void {
    this.deliveryMode.set(mode);
    this.form.controls.deliveryMode.setValue(mode);
    this.syncAddressValidators(mode);
  }

  skeletonRows(): number[] {
    return Array.from({ length: Math.max(1, Math.min(this.cart.items().length, 4)) });
  }

  markThumb(key: string): void {
    if (this.loadedThumbs().has(key)) return;
    this.loadedThumbs.update((s) => new Set(s).add(key));
  }

  invalid(name: keyof OrderCheckoutForm): boolean {
    const c = this.form.controls[name];
    return c.invalid && (c.touched || this.submitted());
  }

  async submit(): Promise<void> {
    this.submitted.set(true);
    this.form.markAllAsTouched();
    if (this.form.invalid || this.cart.isEmpty() || this.cart.isCartLoading()) return;

    await this.cart.refreshFromServer();
    if (this.cart.isEmpty() || this.cart.removedNotice().length > 0) {
      return;
    }

    const order = this.buildOrderPayload();
    this.whatsapp.openOrder(order, this.cart.items(), this.cart.total());
    this.orderSent.set(true);
  }

  async copyOrder(): Promise<void> {
    if (this.cart.isEmpty() || this.cart.isCartLoading()) return;
    const raw = this.form.getRawValue();
    const order: OrderCheckoutForm = {
      customerName: raw.customerName.trim() || 'Cliente Web',
      deliveryMode: raw.deliveryMode,
      address: raw.deliveryMode === 'DOMICILIO' ? raw.address : '',
      notes: raw.notes
    };
    const ok = await this.whatsapp.copyOrderMessage(order, this.cart.items(), this.cart.total());
    if (ok) {
      this.copied.set(true);
      clearTimeout(this.copyTimer);
      this.copyTimer = setTimeout(() => this.copied.set(false), 1800);
    }
  }

  finish(): void {
    this.cart.clearCart();
    this.orderSent.set(false);
    this.submitted.set(false);
    this.form.controls.notes.reset('');
    this.cart.close();
  }

  private buildOrderPayload(): OrderCheckoutForm {
    const raw = this.form.getRawValue();
    return {
      customerName: raw.customerName,
      deliveryMode: raw.deliveryMode,
      address: raw.deliveryMode === 'DOMICILIO' ? raw.address : '',
      notes: raw.notes
    };
  }

  private syncAddressValidators(mode: DeliveryMode): void {
    const addr = this.form.controls.address;
    if (mode === 'DOMICILIO') {
      addr.setValidators([Validators.required, Validators.minLength(5), Validators.maxLength(200)]);
    } else {
      addr.setValidators([Validators.maxLength(200)]);
    }
    addr.updateValueAndValidity({ emitEvent: false });
  }

  private saveDraft(): void {
    try {
      const { notes: _notes, ...draft } = this.form.getRawValue();
      localStorage.setItem(CHECKOUT_DRAFT_KEY, JSON.stringify(draft));
    } catch {
      /* ignore */
    }
  }

  private restoreDraft(): void {
    try {
      const raw = localStorage.getItem(CHECKOUT_DRAFT_KEY);
      if (!raw) return;
      const draft = JSON.parse(raw) as Partial<OrderCheckoutForm>;
      const mode: DeliveryMode = draft.deliveryMode === 'DOMICILIO' ? 'DOMICILIO' : 'RECOGER_EN_TIENDA';
      this.deliveryMode.set(mode);
      this.form.patchValue(
        {
          customerName: typeof draft.customerName === 'string' ? draft.customerName : '',
          deliveryMode: mode,
          address: typeof draft.address === 'string' ? draft.address : ''
        },
        { emitEvent: false }
      );
    } catch {
      /* ignore */
    }
  }
}
