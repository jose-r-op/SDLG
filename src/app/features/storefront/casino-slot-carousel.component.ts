import {
  ChangeDetectionStrategy,
  Component,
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

interface ReelViewState {
  readonly id: number;
  readonly strip: readonly Product[];
  readonly offsetIndex: number;
  readonly durationMs: number;
  readonly productIndex: number;
}

const REEL_COUNT = 4;
const STEP_DURATION_MS = 260;
const BASE_SPIN_MS = 720;
const SPIN_STAGGER_MS = 300;
const FALLBACK_SYMBOLS = ['$$', '777', '🎲', '♛'] as const;

@Component({
  selector: 'app-casino-slot-carousel',
  standalone: true,
  imports: [PricePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      .slot-strip {
        will-change: transform;
        transition-property: transform, opacity;
        transition-timing-function: cubic-bezier(0.12, 0.88, 0.18, 1);
      }

      .slot-reel-card {
        transition: opacity 180ms ease-out, border-color 180ms ease-out;
      }

      @media (prefers-reduced-motion: reduce) {
        .slot-strip {
          transition-duration: 0ms !important;
        }
      }
    `
  ],
  template: `
    <section
      class="keep-dark-surface mx-auto w-full max-w-5xl rounded-2xl border border-white/15 bg-[#0d1017] p-3.5 sm:p-5"
      aria-label="Ruleta de prendas destacadas"
    >
      <!-- Cabecera tipo máquina callejera Medallo -->
      <div class="mb-3.5 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
        <div class="flex items-center gap-2.5">
          <span class="inline-flex h-6 w-6 items-center justify-center rounded bg-[var(--accent-primary)] font-display text-sm tracking-wider text-white">
            777
          </span>
          <div class="text-left">
            <p class="font-mono text-[10px] uppercase tracking-[0.2em] text-[var(--accent-secondary)]">
              {{ brand.slotMachine.eyebrow }}
            </p>
            <h2 class="font-display text-2xl leading-none tracking-wider text-white sm:text-3xl">
              {{ brand.slotMachine.title }}
            </h2>
          </div>
        </div>

        <div class="flex items-center gap-2">
          @if (hasSymbolMatch()) {
            <span class="rounded border border-[var(--accent-secondary)]/50 bg-[var(--accent-primary)]/20 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-white">
              {{ brand.slotMachine.jackpotBadge }}
            </span>
          } @else {
            <span class="hidden rounded border border-white/10 bg-[#12151e] px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-zinc-400 sm:inline-flex">
              4 RODILLOS · TOCA PARA ELEGIR
            </span>
          }
        </div>
      </div>

      @if (loading()) {
        <div class="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3" aria-busy="true" aria-label="Cargando rodillos">
          @for (slot of [0, 1, 2, 3]; track slot) {
            <div class="flex flex-col gap-1.5">
              <div class="skeleton-dark h-8 w-full rounded-lg"></div>
              <div class="skeleton-dark aspect-[3/4] w-full rounded-xl"></div>
              <div class="skeleton-dark h-8 w-full rounded-lg"></div>
            </div>
          }
        </div>
      } @else if (pool().length > 0) {
        <!-- 4 Casillas / Reels con controles ▲ y ▼ individuales -->
        <div class="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
          @for (reel of reels(); track reel.id; let idx = $index) {
            @let activeItem = activeProduct(reel);
            <div class="flex flex-col gap-1.5">
              <!-- Botón Flecha Arriba (▲) -->
              <button
                type="button"
                (click)="stepReel(idx, -1)"
                [disabled]="isSpinning() || pool().length < 2"
                [attr.aria-label]="'Girar rodillo ' + (idx + 1) + ' hacia arriba'"
                class="flex h-8 w-full items-center justify-center gap-1 rounded-lg border border-white/15 bg-[#12151e] font-mono text-xs font-bold text-[var(--accent-secondary)] transition-colors hover:border-[var(--accent-primary)] hover:bg-[#191d28] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <span aria-hidden="true">▲</span>
                <span class="text-[9px] tracking-widest text-zinc-400">{{ brand.slotMachine.reelPrefix }} {{ idx + 1 }}</span>
              </button>

              <!-- Ventana del Rodillo (animada SOLO por transform: translateY y opacity) -->
              <button
                type="button"
                (click)="focusReel(idx)"
                [attr.aria-pressed]="focusedReel() === idx"
                [attr.aria-label]="'Seleccionar ' + activeItem.name"
                class="slot-reel-card group relative aspect-[3/4] w-full overflow-hidden rounded-xl border bg-[#06070a] text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-secondary)]"
                [class]="focusedReel() === idx ? 'border-[var(--accent-secondary)]' : 'border-white/15 hover:border-[var(--accent-primary)]'"
              >
                <div
                  class="slot-strip h-full w-full"
                  [style.transform]="'translateY(-' + reel.offsetIndex * 100 + '%)'"
                  [style.transition-duration.ms]="reel.durationMs"
                  [style.opacity]="isSpinning() ? '0.94' : '1'"
                >
                  @for (item of reel.strip; track $index) {
                    <div class="relative h-full w-full shrink-0">
                      <img
                        [src]="item.imageUrl"
                        [alt]="item.name"
                        [attr.loading]="idx < 2 ? 'eager' : 'lazy'"
                        [attr.fetchpriority]="idx === 0 ? 'high' : 'auto'"
                        decoding="async"
                        width="320"
                        height="426"
                        class="h-full w-full object-cover"
                      />

                      <!-- Símbolo callejero -->
                      <span class="absolute left-2 top-2 rounded border border-white/20 bg-black/80 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[var(--accent-secondary)]">
                        {{ item.symbol || fallbackSymbol(idx) }}
                      </span>

                      <!-- Indicador rápido de stock -->
                      <span
                        class="absolute right-2 top-2 rounded px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase"
                        [class]="item.stockType === 'EN_SITIO'
                          ? 'bg-[var(--accent-primary)] text-white'
                          : 'bg-zinc-200 text-black'"
                      >
                        {{ item.stockType === 'EN_SITIO' ? 'TIENDA' : 'PEDIDO' }}
                      </span>

                      <!-- Pie de prenda dentro de la casilla -->
                      <div class="keep-dark-text-white absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/85 to-transparent px-2 pb-2 pt-7">
                        <p class="truncate text-[11px] font-bold uppercase tracking-wide text-white">
                          {{ item.name }}
                        </p>
                        <p class="font-mono text-xs font-bold text-[var(--accent-secondary)]">
                          {{ item.price | price }}
                        </p>
                      </div>
                    </div>
                  }
                </div>
              </button>

              <!-- Botón Flecha Abajo (▼) -->
              <button
                type="button"
                (click)="stepReel(idx, 1)"
                [disabled]="isSpinning() || pool().length < 2"
                [attr.aria-label]="'Girar rodillo ' + (idx + 1) + ' hacia abajo'"
                class="flex h-8 w-full items-center justify-center rounded-lg border border-white/15 bg-[#12151e] font-mono text-xs font-bold text-[var(--accent-secondary)] transition-colors hover:border-[var(--accent-primary)] hover:bg-[#191d28] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <span aria-hidden="true">▼</span>
              </button>
            </div>
          }
        </div>

        <!-- Acción principal: Palanca / Botón central TIRAR // SPIN DROP -->
        <div class="mt-4 flex flex-col items-center gap-3">
          <button
            type="button"
            (click)="spinAll()"
            [disabled]="isSpinning() || pool().length < 2"
            class="inline-flex w-full items-center justify-center gap-2.5 rounded-xl border border-white/25 bg-[var(--accent-primary)] px-6 py-3.5 font-display text-xl tracking-[0.14em] text-white transition-opacity hover:opacity-90 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto sm:min-w-[290px]"
          >
            <span aria-hidden="true">⚡</span>
            <span>{{ isSpinning() ? brand.slotMachine.spinningLabel : brand.slotMachine.spinButtonLabel }}</span>
          </button>

          <!-- Panel rápido de la casilla tocada (ver talla / agregar / ir al catálogo) -->
          @if (focusedProduct(); as picked) {
            <div class="w-full rounded-xl border border-white/10 bg-[#12151e] p-3 text-left">
              <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div class="min-w-0">
                  <div class="flex flex-wrap items-center gap-2">
                    <span
                      class="rounded px-2 py-0.5 font-mono text-[10px] font-bold uppercase"
                      [class]="picked.stockType === 'EN_SITIO'
                        ? 'bg-[#10b981]/20 text-[#34d399] border border-[#10b981]/40'
                        : 'bg-[var(--accent-primary)]/15 text-[var(--accent-secondary)] border border-[var(--accent-primary)]/40'"
                    >
                      @if (picked.stockType === 'EN_SITIO') {
                        {{ brand.stockLabels.inStorePill }}
                      } @else {
                        {{ brand.stockLabels.onOrderPillPrefix }} {{ picked.deliveryTime }}
                      }
                    </span>
                    <span class="font-mono text-xs font-bold text-[var(--accent-secondary)]">{{ picked.price | price }}</span>
                  </div>
                  <p class="mt-1 truncate text-sm font-bold uppercase text-white">{{ picked.name }}</p>
                </div>

                <!-- Tallas + Acciones rápidas -->
                <div class="flex flex-wrap items-center gap-2">
                  <div class="flex flex-wrap gap-1" role="radiogroup" [attr.aria-label]="'Talla rápida de ' + picked.name">
                    @for (size of picked.sizes; track size) {
                      <button
                        type="button"
                        role="radio"
                        [attr.aria-checked]="quickSize() === size"
                        (click)="quickSize.set(size)"
                        class="min-w-7 rounded border px-2 py-1 font-mono text-[11px] font-bold transition-colors"
                        [class]="quickSize() === size
                          ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                          : 'border-white/15 bg-[#0d0d12] text-zinc-300 hover:border-white/40'"
                      >
                        {{ size }}
                      </button>
                    }
                  </div>

                  <button
                    type="button"
                    (click)="quickAdd(picked)"
                    class="rounded-lg px-3.5 py-2 font-mono text-[11px] font-bold uppercase tracking-wider transition-colors active:scale-95"
                    [class]="quickAdded()
                      ? 'bg-[#10b981] text-black'
                      : 'bg-white text-black hover:bg-[var(--accent-primary)]'"
                  >
                    {{ quickAdded() ? '✓ AGREGADO' : brand.slotMachine.quickAddLabel }}
                  </button>

                  <button
                    type="button"
                    (click)="inspectProduct.emit(picked)"
                    class="rounded-lg border border-white/15 bg-[#0d0d12] px-3 py-2 font-mono text-[11px] uppercase tracking-wider text-zinc-200 transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--accent-secondary)]"
                  >
                    {{ brand.slotMachine.viewInCatalogLabel }}
                  </button>
                </div>
              </div>
            </div>
          }
        </div>
      }
    </section>
  `
})
export class CasinoSlotCarouselComponent implements OnDestroy {
  private readonly cart = inject(CartService);

  readonly brand = BRAND_CONFIG;
  readonly products = input<readonly Product[]>([]);
  readonly loading = input(false);
  readonly inspectProduct = output<Product>();

  readonly pool = computed(() => {
    const all = this.products();
    if (!all.length) return [];
    const featured = all.filter((p) => p.featured);
    return featured.length >= REEL_COUNT ? featured : all;
  });

  readonly reels = signal<readonly ReelViewState[]>([]);
  readonly isSpinning = signal(false);
  readonly focusedReel = signal<number | null>(null);
  readonly quickSize = signal<string | null>(null);
  readonly quickAdded = signal(false);

  readonly focusedProduct = computed(() => {
    const idx = this.focusedReel();
    const list = this.reels();
    if (idx === null || !list[idx]) return null;
    return this.activeProduct(list[idx]);
  });

  readonly hasSymbolMatch = computed(() => {
    const list = this.reels();
    if (list.length < REEL_COUNT || this.isSpinning()) return false;
    const symbols = list.map((r) => this.activeProduct(r).symbol ?? '');
    const counts = new Map<string, number>();
    for (const s of symbols) {
      if (!s) continue;
      const next = (counts.get(s) ?? 0) + 1;
      if (next >= 3) return true;
      counts.set(s, next);
    }
    return false;
  });

  private readonly pendingTimers = new Set<ReturnType<typeof setTimeout>>();
  private pendingFrame: number | null = null;
  private pendingFrame2: number | null = null;

  constructor() {
    effect(() => {
      const items = this.pool();
      this.clearAsync();
      this.isSpinning.set(false);
      if (!items.length) {
        this.reels.set([]);
        this.focusedReel.set(null);
        return;
      }
      const initial: ReelViewState[] = Array.from({ length: REEL_COUNT }, (_, i) => {
        const productIndex = i % items.length;
        return {
          id: i,
          strip: [items[productIndex]],
          offsetIndex: 0,
          durationMs: 0,
          productIndex
        };
      });
      this.reels.set(initial);
    });
  }

  activeProduct(reel: ReelViewState): Product {
    return reel.strip[reel.offsetIndex] ?? reel.strip[0];
  }

  fallbackSymbol(reelIdx: number): string {
    return FALLBACK_SYMBOLS[reelIdx % FALLBACK_SYMBOLS.length];
  }

  focusReel(reelIdx: number): void {
    const reel = this.reels()[reelIdx];
    if (!reel) return;
    this.focusedReel.set(reelIdx);
    const product = this.activeProduct(reel);
    this.quickSize.set(product.sizes[0] ?? null);
    this.quickAdded.set(false);
  }

  quickAdd(product: Product): void {
    const size = this.quickSize() ?? product.sizes[0];
    if (!size) return;
    this.cart.addItem(product, size, 1);
    this.quickAdded.set(true);
    this.scheduleTimer(() => this.quickAdded.set(false), 1100);
  }

  /**
   * Gira un rodillo individual de forma natural sin setInterval:
   * - direction = -1 (botón ▲): las prendas suben visualmente (offset 0 -> 1).
   * - direction = +1 (botón ▼): las prendas bajan visualmente (offset 1 -> 0).
   */
  stepReel(reelIdx: number, direction: -1 | 1): void {
    const items = this.pool();
    const currentReels = this.reels();
    const targetReel = currentReels[reelIdx];
    if (this.isSpinning() || items.length < 2 || !targetReel) return;

    const currentItem = this.activeProduct(targetReel);
    const nextIndex = (targetReel.productIndex + direction + items.length) % items.length;
    const nextItem = items[nextIndex];

    if (this.prefersReducedMotion()) {
      this.commitSingleReel(reelIdx, nextItem, nextIndex);
      return;
    }

    const visualUp = direction === -1;
    const strip = visualUp ? [currentItem, nextItem] : [nextItem, currentItem];
    const startOffset = visualUp ? 0 : 1;
    const endOffset = visualUp ? 1 : 0;

    this.reels.update((list) =>
      list.map((r, i) =>
        i === reelIdx ? { ...r, strip, offsetIndex: startOffset, durationMs: 0, productIndex: nextIndex } : r
      )
    );

    this.scheduleFrame(() => {
      this.reels.update((list) =>
        list.map((r, i) => (i === reelIdx ? { ...r, offsetIndex: endOffset, durationMs: STEP_DURATION_MS } : r))
      );
      this.scheduleTimer(() => this.commitSingleReel(reelIdx, nextItem, nextIndex), STEP_DURATION_MS + 30);
    });
  }

  /** Gira los 4 rodillos con desaceleración progresiva (reel 1 -> 2 -> 3 -> 4) solo con CSS transform. */
  spinAll(): void {
    const items = this.pool();
    const currentReels = this.reels();
    if (this.isSpinning() || items.length < 2 || currentReels.length < REEL_COUNT) return;

    const targetIndices = this.pickSpinTargets(items.length, currentReels);

    if (this.prefersReducedMotion()) {
      this.reels.set(
        currentReels.map((r, i) => {
          const nextIdx = targetIndices[i];
          return {
            ...r,
            strip: [items[nextIdx]],
            offsetIndex: 0,
            durationMs: 0,
            productIndex: nextIdx
          };
        })
      );
      this.syncFocusedQuickSize();
      return;
    }

    this.isSpinning.set(true);

    const prepared: ReelViewState[] = currentReels.map((reel, i) => {
      const startItem = this.activeProduct(reel);
      const targetIdx = targetIndices[i];
      const hops = 4 + i * 2;
      const strip: Product[] = [startItem];
      for (let h = 1; h < hops; h++) {
        strip.push(items[(reel.productIndex + h + i) % items.length]);
      }
      strip.push(items[targetIdx]);
      return {
        ...reel,
        strip,
        offsetIndex: 0,
        durationMs: 0,
        productIndex: targetIdx
      };
    });

    this.reels.set(prepared);

    const maxDuration = BASE_SPIN_MS + (REEL_COUNT - 1) * SPIN_STAGGER_MS;
    this.scheduleFrame(() => {
      this.reels.update((list) =>
        list.map((reel, i) => ({
          ...reel,
          offsetIndex: reel.strip.length - 1,
          durationMs: BASE_SPIN_MS + i * SPIN_STAGGER_MS
        }))
      );

      this.scheduleTimer(() => {
        this.reels.update((list) =>
          list.map((reel) => ({
            ...reel,
            strip: [items[reel.productIndex]],
            offsetIndex: 0,
            durationMs: 0
          }))
        );
        this.isSpinning.set(false);
        this.syncFocusedQuickSize();
      }, maxDuration + 50);
    });
  }

  ngOnDestroy(): void {
    this.clearAsync();
  }

  private commitSingleReel(reelIdx: number, product: Product, productIndex: number): void {
    this.reels.update((list) =>
      list.map((r, i) =>
        i === reelIdx ? { ...r, strip: [product], offsetIndex: 0, durationMs: 0, productIndex } : r
      )
    );
    if (this.focusedReel() === reelIdx) {
      this.quickSize.set(product.sizes[0] ?? null);
    }
  }

  private syncFocusedQuickSize(): void {
    const picked = this.focusedProduct();
    if (picked) this.quickSize.set(picked.sizes[0] ?? null);
  }

  private pickSpinTargets(poolSize: number, current: readonly ReelViewState[]): number[] {
    const used = new Set<number>();
    return current.map((reel, i) => {
      let candidate = Math.floor(Math.random() * poolSize);
      if (candidate === reel.productIndex) {
        candidate = (candidate + 1 + i) % poolSize;
      }
      if (poolSize >= REEL_COUNT) {
        let attempts = 0;
        while (used.has(candidate) && attempts < poolSize) {
          candidate = (candidate + 1) % poolSize;
          attempts++;
        }
        used.add(candidate);
      }
      return candidate;
    });
  }

  private prefersReducedMotion(): boolean {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  /**
   * Doble requestAnimationFrame: garantiza que el navegador pinte el estado inicial
   * (ej. offsetIndex = 1 en durationMs = 0 al presionar ▼) antes de disparar la transición CSS.
   */
  private scheduleFrame(fn: () => void): void {
    if (typeof requestAnimationFrame === 'undefined') {
      fn();
      return;
    }
    this.pendingFrame = requestAnimationFrame(() => {
      this.pendingFrame = null;
      this.pendingFrame2 = requestAnimationFrame(() => {
        this.pendingFrame2 = null;
        fn();
      });
    });
  }

  private scheduleTimer(fn: () => void, ms: number): void {
    const timer = setTimeout(() => {
      this.pendingTimers.delete(timer);
      fn();
    }, ms);
    this.pendingTimers.add(timer);
  }

  private clearAsync(): void {
    if (typeof cancelAnimationFrame !== 'undefined') {
      if (this.pendingFrame !== null) {
        cancelAnimationFrame(this.pendingFrame);
        this.pendingFrame = null;
      }
      if (this.pendingFrame2 !== null) {
        cancelAnimationFrame(this.pendingFrame2);
        this.pendingFrame2 = null;
      }
    }
    for (const t of this.pendingTimers) clearTimeout(t);
    this.pendingTimers.clear();
  }
}
