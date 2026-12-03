import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  OnDestroy,
  computed,
  effect,
  inject,
  input,
  output,
  signal
} from '@angular/core';
import { BRAND_CONFIG } from '../../core/config/brand.config';
import { Product } from '../../core/models/product.model';
import { PricePipe } from '../../core/pipes/price.pipe';
import { CartService } from '../../core/services/cart.service';

@Component({
  selector: 'app-product-detail-modal',
  standalone: true,
  imports: [PricePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (product(); as p) {
      <div
        class="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-6"
        role="dialog"
        aria-modal="true"
        [attr.aria-label]="'Detalle de ' + p.name"
        (click)="onBackdropClick($event)"
      >
        <div
          class="relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#12151e] shadow-2xl md:grid md:grid-cols-12"
          (click)="$event.stopPropagation()"
        >
          <!-- Botón cerrar -->
          <button
            type="button"
            (click)="close()"
            aria-label="Cerrar detalle de prenda"
            class="keep-dark-surface absolute right-3 top-3 z-20 inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-black/75 font-mono text-sm font-bold text-white transition-colors hover:border-[var(--accent-primary)] hover:bg-[var(--accent-primary)]"
          >
            ✕
          </button>

          <!-- Columna de imagen grande + Zoom interactivo -->
          <div class="relative flex flex-col justify-center overflow-hidden bg-[#08090d] md:col-span-7">
            <div
              class="relative aspect-[4/4] w-full overflow-hidden sm:aspect-[4/4] md:h-full md:aspect-auto"
              [class]="zoomed() ? 'cursor-zoom-out overflow-auto' : 'cursor-zoom-in'"
              (click)="toggleZoom()"
            >
              <img
                [src]="p.imageUrl"
                [alt]="p.name"
                width="900"
                height="900"
                class="h-full w-full object-contain transition-transform duration-300 ease-out"
                [class.scale-150]="zoomed()"
                [class.object-cover]="!zoomed()"
              />
            </div>

            <!-- Badges sobre la foto -->
            <div class="pointer-events-none absolute left-3 top-3 flex flex-wrap items-center gap-1.5 pr-12">
              @if (p.stockType === 'EN_SITIO') {
                <span class="rounded-md bg-[var(--accent-primary)] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-white">
                  {{ brand.stockLabels.inStorePill }}
                </span>
              } @else {
                <span class="rounded-md bg-zinc-200 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-black">
                  {{ brand.stockLabels.onOrderPillPrefix }} {{ p.deliveryTime }}
                </span>
              }
              @if (p.badge) {
                <span class="rounded border border-white/15 bg-black/80 px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-zinc-100">
                  {{ p.badge }}
                </span>
              }
            </div>

            <!-- Indicador / Botón de zoom -->
            <button
              type="button"
              (click)="toggleZoom()"
              class="keep-dark-surface absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/80 px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-white transition-colors hover:border-[var(--accent-secondary)]"
            >
              <svg class="h-3.5 w-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path stroke-linecap="round" d="m20 20-3.5-3.5" />
                @if (zoomed()) {
                  <path stroke-linecap="round" d="M8 11h6" />
                } @else {
                  <path stroke-linecap="round" d="M11 8v6M8 11h6" />
                }
              </svg>
              {{ zoomed() ? 'ALEJAR FOTO' : 'ACERCAR DETALLE' }}
            </button>
          </div>

          <!-- Columna de información + Selector de talla + Compra -->
          <div class="flex flex-col gap-4 overflow-y-auto p-5 sm:p-6 md:col-span-5">
            <div class="pr-8">
              <div class="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-[var(--accent-secondary)]">
                <span>{{ p.category }}</span>
                @if (p.brandName) {
                  <span>·</span>
                  <span>{{ p.brandName }}</span>
                }
              </div>

              <h2 class="mt-1 font-display text-3xl leading-none tracking-wider text-white sm:text-4xl">
                {{ p.name }}
              </h2>

              <p class="mt-2 font-mono text-2xl font-bold tracking-tight text-white">
                {{ p.price | price }}
              </p>
            </div>

            <!-- Calidad, Stock y Tiempo de entrega -->
            <div class="flex flex-wrap items-center gap-1.5 font-mono text-[10px] font-bold uppercase">
              @if (p.qualityLabel) {
                <span class="rounded border border-white/15 bg-[#0a0d14] px-2.5 py-1 text-[var(--accent-secondary)]">
                  {{ p.qualityLabel }}
                </span>
              }
              @if (p.stockQuantity <= 0) {
                <span class="rounded border border-red-500/40 bg-red-500/15 px-2.5 py-1 text-red-300">
                  AGOTADO · 0 UDS
                </span>
              } @else if (p.stockQuantity <= 3) {
                <span class="rounded border border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/15 px-2.5 py-1 text-[var(--accent-secondary)]">
                  ¡ÚLTIMAS {{ p.stockQuantity }} {{ p.stockQuantity === 1 ? 'UD' : 'UDS' }}!
                </span>
              } @else {
                <span class="rounded border border-white/10 bg-[#0a0d14] px-2.5 py-1 text-zinc-300">
                  DISPONIBLES: <strong class="text-white">{{ p.stockQuantity }}</strong> UDS
                </span>
              }
            </div>

            @if (p.tagline || p.description) {
              <div class="rounded-xl border border-white/10 bg-[#0d1017] p-3.5 text-xs leading-relaxed text-zinc-300">
                @if (p.tagline) {
                  <p class="font-bold text-white">{{ p.tagline }}</p>
                }
                @if (p.description) {
                  <p [class.mt-1.5]="!!p.tagline">{{ p.description }}</p>
                }
              </div>
            }

            <p class="font-mono text-[11px] text-zinc-400">
              ⏱ Entrega estimada: <strong class="text-white">{{ p.deliveryTime }}</strong>
            </p>

            <!-- Selector de Talla -->
            <div class="border-t border-white/10 pt-3">
              <div class="mb-2 flex items-center justify-between font-mono text-[11px] uppercase">
                <span class="font-bold text-zinc-300">Elige tu talla *</span>
                @if (selectedSize()) {
                  <span class="font-bold text-[var(--accent-secondary)]">Talla {{ selectedSize() }}</span>
                }
              </div>
              <div class="flex flex-wrap gap-2" role="radiogroup" [attr.aria-label]="'Seleccionar talla de ' + p.name">
                @for (size of p.sizes; track size) {
                  <button
                    type="button"
                    role="radio"
                    [attr.aria-checked]="selectedSize() === size"
                    (click)="selectSize(size)"
                    class="min-w-10 rounded-lg border px-3 py-2 font-mono text-xs font-bold transition-colors active:scale-95"
                    [class]="selectedSize() === size
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                      : 'border-white/15 bg-[#0a0d14] text-zinc-300 hover:border-white/40 hover:text-white'"
                  >
                    {{ size }}
                  </button>
                }
              </div>
              @if (showSizeHint()) {
                <p class="mt-2 font-mono text-[11px] text-red-400" role="alert">
                  * Selecciona una talla para agregar esta prenda al carrito.
                </p>
              }
            </div>

            <!-- Selector de Cantidad -->
            @if (p.stockQuantity > 0) {
              <div class="flex items-center justify-between rounded-xl border border-white/10 bg-[#0d1017] px-3.5 py-2.5">
                <span class="font-mono text-[11px] font-bold uppercase text-zinc-300">Cantidad</span>
                <div class="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#12151e]">
                  <button
                    type="button"
                    (click)="changeQty(-1)"
                    [disabled]="quantity() <= 1"
                    aria-label="Disminuir cantidad"
                    class="h-8 w-8 font-mono text-sm font-bold text-zinc-200 hover:bg-white/10 disabled:opacity-35"
                  >
                    −
                  </button>
                  <span class="min-w-8 text-center font-mono text-xs font-bold text-white">{{ quantity() }}</span>
                  <button
                    type="button"
                    (click)="changeQty(1)"
                    [disabled]="quantity() >= maxQty()"
                    aria-label="Aumentar cantidad"
                    class="h-8 w-8 font-mono text-sm font-bold text-zinc-200 hover:bg-white/10 disabled:opacity-35"
                  >
                    +
                  </button>
                </div>
              </div>
            }

            <!-- Acciones de Compra -->
            <div class="mt-auto flex flex-col gap-2 pt-2">
              <button
                type="button"
                (click)="addToCart()"
                [disabled]="p.stockQuantity <= 0"
                class="w-full rounded-xl px-4 py-3 font-mono text-xs font-bold uppercase tracking-widest transition-colors active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
                [class]="p.stockQuantity <= 0
                  ? 'border border-red-500/30 bg-red-500/10 text-red-300'
                  : justAdded()
                    ? 'bg-[#10b981] text-black'
                    : 'bg-[var(--accent-primary)] text-white hover:opacity-90'"
              >
                @if (p.stockQuantity <= 0) {
                  PRENDA AGOTADA
                } @else if (justAdded()) {
                  ✓ AGREGADO AL CARRITO ({{ quantity() }})
                } @else {
                  AGREGAR AL CARRITO · {{ p.price * quantity() | price }}
                }
              </button>

              @if (justAdded()) {
                <button
                  type="button"
                  (click)="goToCart()"
                  class="w-full rounded-xl border border-white/20 bg-white px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-widest text-black transition-opacity hover:opacity-90"
                >
                  IR AL CARRITO Y PEDIR POR WHATSAPP →
                </button>
              }
            </div>
          </div>
        </div>
      </div>
    }
  `
})
export class ProductDetailModalComponent implements OnDestroy {
  private readonly cart = inject(CartService);

  readonly brand = BRAND_CONFIG;
  readonly product = input<Product | null>(null);
  readonly closed = output<void>();
  readonly openCart = output<void>();

  private readonly chosenSize = signal<string | null>(null);
  readonly quantity = signal(1);
  readonly zoomed = signal(false);
  readonly justAdded = signal(false);
  readonly showSizeHint = signal(false);

  private addedTimer: ReturnType<typeof setTimeout> | undefined;

  readonly selectedSize = computed(() => {
    const p = this.product();
    if (!p) return null;
    const picked = this.chosenSize();
    if (picked && p.sizes.includes(picked)) return picked;
    return p.sizes.length === 1 ? p.sizes[0] : null;
  });

  readonly maxQty = computed(() => Math.max(1, this.product()?.stockQuantity ?? 1));

  constructor() {
    effect(() => {
      const p = this.product();
      this.chosenSize.set(null);
      this.quantity.set(1);
      this.zoomed.set(false);
      this.justAdded.set(false);
      this.showSizeHint.set(false);
      this.toggleBodyLock(Boolean(p));
    });
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.product()) this.close();
  }

  onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.close();
    }
  }

  toggleZoom(): void {
    this.zoomed.set(!this.zoomed());
  }

  selectSize(size: string): void {
    this.chosenSize.set(size);
    this.showSizeHint.set(false);
  }

  changeQty(delta: number): void {
    const next = Math.min(this.maxQty(), Math.max(1, this.quantity() + delta));
    this.quantity.set(next);
  }

  addToCart(): void {
    const p = this.product();
    if (!p || p.stockQuantity <= 0) return;
    const size = this.selectedSize();
    if (!size) {
      this.showSizeHint.set(true);
      return;
    }
    this.cart.addItem(p, size, this.quantity());
    this.justAdded.set(true);
    clearTimeout(this.addedTimer);
    this.addedTimer = setTimeout(() => this.justAdded.set(false), 3200);
  }

  goToCart(): void {
    this.close();
    this.openCart.emit();
  }

  close(): void {
    this.toggleBodyLock(false);
    this.closed.emit();
  }

  ngOnDestroy(): void {
    clearTimeout(this.addedTimer);
    this.toggleBodyLock(false);
  }

  private toggleBodyLock(locked: boolean): void {
    if (typeof document !== 'undefined') {
      document.body.style.overflow = locked ? 'hidden' : '';
    }
  }
}
