import { ChangeDetectionStrategy, Component, OnDestroy, computed, inject, input, output, signal } from '@angular/core';
import { BRAND_CONFIG } from '../../core/config/brand.config';
import { Product } from '../../core/models/product.model';
import { PricePipe } from '../../core/pipes/price.pipe';
import { CartService } from '../../core/services/cart.service';

@Component({
  selector: 'app-product-card',
  standalone: true,
  imports: [PricePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    @let p = product();
    <article
      [id]="'product-' + p.id"
      class="group relative flex h-full flex-col overflow-hidden rounded-xl border bg-[#12151e] transition-colors duration-200"
      [class]="highlighted()
        ? 'border-[var(--accent-secondary)] ring-2 ring-[var(--accent-primary)]/50'
        : 'border-white/10 hover:border-[var(--accent-primary)]/70'"
    >
      <!-- Imagen clara de prenda (clic para ampliar y ver detalle completo) -->
      <button
        type="button"
        (click)="inspectDetail.emit(p)"
        [attr.aria-label]="'Ver imagen ampliada y detalles de ' + p.name"
        class="relative block aspect-[3/4] w-full cursor-zoom-in overflow-hidden bg-[#0a0a0d] text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
      >
        @if (!imageLoaded()) {
          <div class="skeleton-dark absolute inset-0" aria-hidden="true"></div>
        }
        @if (imageFailed()) {
          <div class="absolute inset-0 flex items-center justify-center font-mono text-xs text-zinc-500">
            // SIN FOTO
          </div>
        } @else {
          <img
            [src]="p.imageUrl"
            [alt]="p.name"
            [attr.loading]="priority() ? 'eager' : 'lazy'"
            [attr.fetchpriority]="priority() ? 'high' : 'auto'"
            decoding="async"
            width="600"
            height="800"
            class="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
            [class.opacity-0]="!imageLoaded()"
            (load)="imageLoaded.set(true)"
            (error)="onImageError()"
          />
        }

        <!-- Badge principal de stock: EN TIENDA vs BAJO PEDIDO -->
        <div class="absolute inset-x-2.5 top-2.5 flex items-start justify-between gap-1.5">
          @if (p.stockType === 'EN_SITIO') {
            <span class="rounded-md bg-[var(--accent-primary)] px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-white sm:text-[10px]">
              {{ brand.stockLabels.inStorePill }}
            </span>
          } @else {
            <span class="rounded-md bg-zinc-200 px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-black sm:text-[10px]">
              {{ brand.stockLabels.onOrderPillPrefix }} {{ p.deliveryTime }}
            </span>
          }

          @if (p.symbol) {
            <span class="shrink-0 rounded border border-white/15 bg-black/80 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[var(--accent-secondary)]">
              {{ p.symbol }}
            </span>
          }
        </div>

        @if (p.badge) {
          <span class="absolute bottom-2.5 left-2.5 rounded border border-white/15 bg-black/80 px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-zinc-100">
            {{ p.badge }}
          </span>
        }

        <span
          class="keep-dark-surface absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-full border border-white/20 bg-black/75 px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-white opacity-85 transition-opacity group-hover:opacity-100"
        >
          <svg class="h-3 w-3" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path stroke-linecap="round" d="m20 20-3.5-3.5M11 8v6M8 11h6" />
          </svg>
          <span class="hidden sm:inline">VER</span>
        </span>
      </button>

      <!-- Info directa de barrio -->
      <div class="flex flex-1 flex-col gap-2 p-3 sm:p-4">
        <div class="flex items-center justify-between gap-2">
          <p class="font-mono text-[10px] uppercase tracking-widest text-[var(--accent-secondary)]">
            {{ p.category }}
          </p>
          <p class="font-mono text-sm font-bold tracking-tight text-white sm:text-base">
            {{ p.price | price }}
          </p>
        </div>

        <h3 class="line-clamp-2 text-xs font-bold uppercase leading-snug tracking-wide text-white sm:text-sm">
          {{ p.name }}
        </h3>

        @if (p.tagline) {
          <p class="line-clamp-1 text-[11px] text-zinc-400">
            {{ p.tagline }}
          </p>
        }

        <!-- Calidad + Cantidad disponible -->
        <div class="flex flex-wrap items-center gap-1.5 font-mono text-[10px] font-bold uppercase">
          @if (p.qualityLabel) {
            <span class="rounded border border-white/15 bg-[#0a0d14] px-2 py-0.5 text-[var(--accent-secondary)]">
              {{ p.qualityLabel }}
            </span>
          }
          @if (p.stockQuantity <= 0) {
            <span class="rounded border border-red-500/40 bg-red-500/15 px-2 py-0.5 text-red-300">
              AGOTADO · 0 UDS
            </span>
          } @else if (p.stockQuantity <= 3) {
            <span class="rounded border border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/15 px-2 py-0.5 text-[var(--accent-secondary)]">
              ¡ÚLTIMAS {{ p.stockQuantity }} {{ p.stockQuantity === 1 ? 'UD' : 'UDS' }}!
            </span>
          } @else {
            <span class="rounded border border-white/10 bg-[#0a0d14] px-2 py-0.5 text-zinc-300">
              CANTIDAD: <strong class="text-white">{{ p.stockQuantity }}</strong> UDS
            </span>
          }
        </div>

        <!-- Selector rápido de talla -->
        <div class="flex flex-wrap gap-1.5 pt-1" role="radiogroup" [attr.aria-label]="'Talla de ' + p.name">
          @for (size of p.sizes; track size) {
            <button
              type="button"
              role="radio"
              [attr.aria-checked]="selectedSize() === size"
              (click)="selectSize(size)"
              class="min-w-8 rounded border px-2 py-1 font-mono text-[11px] font-bold transition-colors active:scale-95"
              [class]="selectedSize() === size
                ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                : 'border-white/15 bg-[#0a0d14] text-zinc-300 hover:border-white/40 hover:text-white'"
            >
              {{ size }}
            </button>
          }
        </div>

        <!-- Botón directo -->
        <button
          type="button"
          (click)="add()"
          [disabled]="p.stockQuantity <= 0"
          class="mt-auto w-full rounded-lg px-3 py-2.5 font-mono text-[11px] font-bold uppercase tracking-wider transition-colors active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
          [class]="p.stockQuantity <= 0
            ? 'border border-red-500/30 bg-red-500/10 text-red-300'
            : justAdded()
              ? 'bg-[var(--accent-secondary)] text-black'
              : needsSize()
                ? 'border border-white/20 bg-transparent text-zinc-300 hover:border-[var(--accent-primary)] hover:text-white'
                : 'bg-white text-black hover:bg-[var(--accent-primary)] hover:text-white'"
        >
          @if (p.stockQuantity <= 0) {
            AGOTADO
          } @else if (justAdded()) {
            ✓ AGREGADO AL CARRITO
          } @else if (needsSize()) {
            ELIGE TU TALLA
          } @else {
            AGREGAR AL CARRITO
          }
        </button>

        @if (showSizeHint()) {
          <p class="text-center font-mono text-[10px] text-[#ef4444]" role="alert">
            * Selecciona una talla para agregar.
          </p>
        }
      </div>
    </article>
  `
})
export class ProductCardComponent implements OnDestroy {
  private readonly cart = inject(CartService);

  readonly brand = BRAND_CONFIG;
  readonly product = input.required<Product>();
  /** true en las primeras 2 tarjetas arriba del doblez para priorizar LCP. */
  readonly priority = input(false);
  /** Resalta brevemente la tarjeta cuando el cliente salta desde la ruleta. */
  readonly highlighted = input(false);
  /** Abre el modal con imagen ampliada y detalle completo de la prenda. */
  readonly inspectDetail = output<Product>();

  private readonly chosenSize = signal<string | null>(null);

  readonly selectedSize = computed(() => {
    const sizes = this.product().sizes;
    const picked = this.chosenSize();
    if (picked && sizes.includes(picked)) return picked;
    return sizes.length === 1 ? sizes[0] : null;
  });

  readonly needsSize = computed(() => this.selectedSize() === null);

  readonly imageLoaded = signal(false);
  readonly imageFailed = signal(false);
  readonly justAdded = signal(false);
  readonly showSizeHint = signal(false);
  private addedTimer: ReturnType<typeof setTimeout> | undefined;

  selectSize(size: string): void {
    this.chosenSize.set(size);
    this.showSizeHint.set(false);
  }

  onImageError(): void {
    this.imageFailed.set(true);
    this.imageLoaded.set(true);
  }

  add(): void {
    const size = this.selectedSize();
    if (!size) {
      this.showSizeHint.set(true);
      return;
    }
    this.cart.addItem(this.product(), size, 1);
    this.justAdded.set(true);
    clearTimeout(this.addedTimer);
    this.addedTimer = setTimeout(() => this.justAdded.set(false), 1150);
  }

  ngOnDestroy(): void {
    clearTimeout(this.addedTimer);
  }
}
