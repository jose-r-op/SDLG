import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { BRAND_CONFIG } from '../../core/config/brand.config';
import { Product, StockType } from '../../core/models/product.model';
import { CartService } from '../../core/services/cart.service';
import { SupabaseService } from '../../core/services/supabase.service';
import { ThemeConfigService } from '../../core/services/theme-config.service';
import { WhatsappService } from '../../core/services/whatsapp.service';
import { ProductCardSkeletonComponent } from '../../shared/components/skeletons/product-card-skeleton.component';
import { CasinoSlotCarouselComponent } from './casino-slot-carousel.component';
import { ProductCardComponent } from './product-card.component';
import { ProductDetailModalComponent } from './product-detail-modal.component';

const ALL = BRAND_CONFIG.stockLabels.all;
type StockFilter = 'TODOS' | StockType;

function normalize(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

@Component({
  selector: 'app-storefront',
  standalone: true,
  imports: [CasinoSlotCarouselComponent, ProductCardComponent, ProductCardSkeletonComponent, ProductDetailModalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <!-- Laterales animados con colores propios independientes del tema principal -->
    @if (theme.config().showLaterals) {
      <aside
        class="lateral-strip-isolated pointer-events-none fixed inset-y-0 left-0 z-10 hidden w-24 overflow-hidden border-r border-white/10 2xl:block"
        [style.background-color]="theme.config().lateralBgColor"
        aria-hidden="true"
      >
        <img
          [src]="theme.config().lateralImageUrl"
          alt=""
          loading="lazy"
          width="160"
          height="900"
          class="h-full w-full object-cover opacity-30"
        />
        <div
          class="absolute inset-0"
          [style.background]="'linear-gradient(180deg, ' + theme.config().lateralBgColor + ' 0%, transparent 45%, ' + theme.config().lateralBgColor + ' 100%)'"
        ></div>
        <div
          class="lateral-ticker absolute inset-x-0 top-0 flex flex-col items-center gap-12 py-6 font-display text-sm tracking-[0.28em]"
          [style.color]="theme.config().lateralTextColor"
        >
          <span class="[writing-mode:vertical-rl]">LA GRA$$A COL · PIQUES DT · MEDALLO</span>
          <span class="[writing-mode:vertical-rl]">SNEAKERS · GORRAS · STUNT DAY</span>
          <span class="[writing-mode:vertical-rl]">LA GRA$$A COL · PIQUES DT · MEDALLO</span>
          <span class="[writing-mode:vertical-rl]">SNEAKERS · GORRAS · STUNT DAY</span>
        </div>
      </aside>

      <aside
        class="lateral-strip-isolated pointer-events-none fixed inset-y-0 right-0 z-10 hidden w-24 overflow-hidden border-l border-white/10 2xl:block"
        [style.background-color]="theme.config().lateralBgColor"
        aria-hidden="true"
      >
        <img
          [src]="theme.config().lateralImageUrl"
          alt=""
          loading="lazy"
          width="160"
          height="900"
          class="h-full w-full -scale-x-100 object-cover opacity-30"
        />
        <div
          class="absolute inset-0"
          [style.background]="'linear-gradient(180deg, ' + theme.config().lateralBgColor + ' 0%, transparent 45%, ' + theme.config().lateralBgColor + ' 100%)'"
        ></div>
        <div
          class="lateral-ticker absolute inset-x-0 top-0 flex flex-col items-center gap-12 py-6 font-display text-sm tracking-[0.28em]"
          [style.color]="theme.config().lateralTextColor"
        >
          <span class="[writing-mode:vertical-rl]">&#64;LAGRASSACOL · BARRIO ANTIOQUIA</span>
          <span class="[writing-mode:vertical-rl]">EN TIENDA &amp; BAJO PEDIDO · WPP</span>
          <span class="[writing-mode:vertical-rl]">&#64;LAGRASSACOL · BARRIO ANTIOQUIA</span>
          <span class="[writing-mode:vertical-rl]">EN TIENDA &amp; BAJO PEDIDO · WPP</span>
        </div>
      </aside>
    }

    <!-- Navbar liviano -->
    <header class="sticky top-0 z-30 border-b border-white/10 bg-[#06070a]/95">
      <div class="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        <!-- Marca -->
        <a href="#" class="flex items-center gap-2 text-white transition-opacity hover:opacity-90">
          <span
            class="inline-flex h-7 w-7 items-center justify-center rounded-md border bg-[#12151e] font-display text-sm"
            [style.border-color]="theme.config().primary"
            [style.color]="theme.config().secondary"
          >
            $$
          </span>
          <span class="font-display text-2xl leading-none tracking-wider sm:text-3xl">
            {{ brand.name }}
          </span>
        </a>

        <!-- Navegación desktop -->
        <nav class="hidden items-center gap-6 font-mono text-[11px] uppercase tracking-widest text-zinc-400 md:flex" aria-label="Navegación principal">
          <a href="#ruleta" class="transition-colors hover:text-white">// RULETA</a>
          <a href="#catalogo" class="transition-colors hover:text-white">// CATÁLOGO</a>
          <a href="#manifiesto" class="transition-colors hover:text-white">// MEDALLO</a>
          <a
            [href]="brand.socials.instagram.url"
            target="_blank"
            rel="noopener noreferrer"
            class="font-bold transition-colors hover:text-white"
            [style.color]="theme.config().secondary"
          >
            {{ brand.socials.instagram.handle }}
          </a>
        </nav>

        <!-- Carrito -->
        <div class="flex items-center gap-2">
          <button
            type="button"
            (click)="cart.open()"
            class="relative inline-flex items-center gap-2 rounded-full border bg-[#12151e] px-3.5 py-2 font-mono text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#191d28] active:scale-95"
            [style.border-color]="theme.config().primary"
            [attr.aria-label]="'Abrir carrito, ' + cart.totalItems() + ' prendas'"
          >
            <svg class="h-4 w-4" [style.color]="theme.config().secondary" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M15.75 10.5V6a3.75 3.75 0 1 0-7.5 0v4.5m11.356-1.993 1.263 12A1.125 1.125 0 0 1 19.747 21.75H4.253a1.125 1.125 0 0 1-1.12-1.243l1.264-12A1.125 1.125 0 0 1 5.513 7.5h12.974c.576 0 1.059.435 1.119 1.007Z" />
            </svg>
            <span class="hidden sm:inline">CARRITO</span>
            @if (cart.totalItems() > 0) {
              @for (pulse of [cart.addPulse()]; track pulse) {
                <span
                  class="flex h-5 min-w-5 animate-bump items-center justify-center rounded-full px-1.5 text-[10px] font-bold text-white"
                  [style.background-color]="theme.config().primary"
                >
                  {{ cart.totalItems() }}
                </span>
              }
            }
          </button>
        </div>
      </div>
    </header>

    <main class="bg-[var(--bg-deep)] text-zinc-100">
      <!-- Hero Banner Motos / Stunt Medallo + Ruleta del Drop -->
      <section id="ruleta" class="hero-street-bg border-b border-white/10 px-4 pb-10 pt-6 sm:px-6 sm:pb-14 sm:pt-8">
        <div class="mx-auto flex max-w-7xl flex-col items-center text-center">
          <!-- Banner cinematográfico calle Medallo (soporta foto, GIF o video MP4/WebM desde /admin) -->
          <div class="relative mb-6 w-full max-w-5xl overflow-hidden rounded-2xl border border-white/15 bg-[#0a0d14]">
            <div class="relative h-44 w-full sm:h-56 md:h-64">
              @if (isVideoBanner()) {
                <video
                  [src]="theme.config().heroBannerUrl"
                  autoplay
                  loop
                  muted
                  playsinline
                  class="h-full w-full object-cover opacity-55"
                ></video>
              } @else {
                <img
                  [src]="theme.config().heroBannerUrl"
                  alt="LA GRA$$A COL — Stunt y calle Medellín"
                  loading="eager"
                  fetchpriority="high"
                  width="1280"
                  height="420"
                  class="moto-banner-motion h-full w-full object-cover opacity-50"
                />
              }
              <div class="absolute inset-0 bg-gradient-to-t from-[#06070a] via-[#06070a]/75 to-black/25"></div>
              <div class="keep-dark-text-white absolute inset-0 flex flex-col items-center justify-end px-4 pb-5 text-center sm:pb-7">
                <div
                  class="mb-2 inline-flex items-center gap-2 rounded-full border bg-[#06070a]/85 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-zinc-100"
                  [style.border-color]="theme.config().primary"
                >
                  <span class="h-1.5 w-1.5 rounded-full" [style.background-color]="theme.config().secondary"></span>
                  {{ theme.config().bannerHeadline }}
                </div>
                <h1 class="font-display text-5xl leading-none tracking-wider text-white sm:text-7xl lg:text-8xl">
                  {{ brand.name }}
                </h1>
                <p class="mt-2 max-w-2xl text-xs text-zinc-200 sm:text-sm">
                  {{ brand.tagline }}
                </p>
              </div>
            </div>
          </div>

          <!-- Componente Estrella: Casino Slot Carousel (4 Reels) -->
          <div class="w-full">
            <app-casino-slot-carousel
              [products]="store.products()"
              [loading]="store.isLoading()"
              (inspectProduct)="jumpToProduct($event)"
            />
          </div>

          <!-- Accesos rápidos -->
          <div class="mt-6 flex flex-wrap justify-center gap-3">
            <a
              href="#catalogo"
              class="rounded-lg bg-white px-6 py-3 font-mono text-xs font-bold uppercase tracking-widest text-black transition-opacity hover:opacity-90"
            >
              {{ brand.heroCtaCatalog }}
            </a>
            <a
              [href]="directWhatsappUrl"
              class="inline-flex items-center gap-2 rounded-lg border px-5 py-3 font-mono text-xs font-bold uppercase tracking-wider transition-opacity hover:opacity-90"
              [style.border-color]="theme.config().primary"
              [style.background-color]="theme.config().primary"
              style="color: var(--text-on-primary)"
            >
              {{ brand.heroCtaWhatsapp }}
            </a>
          </div>

          <!-- Pilares de barrio -->
          <div class="keep-dark-text-white mt-8 grid w-full max-w-4xl grid-cols-2 gap-3 border-t border-white/10 pt-6 font-mono text-[10px] uppercase tracking-widest text-zinc-300 sm:grid-cols-4 sm:text-[11px]">
            @for (pillar of brand.pillars; track pillar.label) {
              <div class="flex items-center justify-center gap-1.5">
                <span class="font-bold" [style.color]="theme.config().secondary">{{ pillar.symbol }}</span>
                <span>{{ pillar.label }}</span>
              </div>
            }
          </div>
        </div>
      </section>

      <!-- Catálogo en tiempo real -->
      <section id="catalogo" class="mx-auto max-w-7xl scroll-mt-20 px-4 py-10 sm:px-6 sm:py-14">
        <div class="mb-6 flex flex-col gap-4 border-b border-white/10 pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span class="font-mono text-[11px] uppercase tracking-widest text-[var(--accent-secondary)]">
              {{ brand.catalog.eyebrow }}
            </span>
            <h2 class="mt-1 font-display text-4xl tracking-wider text-white sm:text-5xl">
              {{ brand.catalog.title }}
            </h2>
            @if (!store.isLoading() && !store.error()) {
              <p class="mt-1 font-mono text-xs text-zinc-400">
                {{ filtered().length }} {{ filtered().length === 1 ? 'PRENDA' : 'PRENDAS' }}
                · {{ inStoreCount() }} EN TIENDA · {{ onOrderCount() }} BAJO PEDIDO
              </p>
            }
          </div>

          <!-- Buscador -->
          <label class="relative w-full sm:w-72">
            <span class="sr-only">Buscar prendas</span>
            <input
              type="search"
              [value]="search()"
              (input)="search.set($any($event.target).value)"
              [placeholder]="brand.catalog.searchPlaceholder"
              class="w-full rounded-lg border border-white/15 bg-[#12151e] px-3.5 py-2.5 pl-9 font-mono text-xs tracking-wider text-white placeholder-zinc-400 focus:border-[var(--accent-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-primary)]"
            />
            <svg class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" stroke-linecap="round" />
            </svg>
          </label>
        </div>

        <!-- Filtro rápido de Disponibilidad: TODOS / EN TIENDA / BAJO PEDIDO -->
        <div class="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Filtrar por tipo de stock">
          <button
            type="button"
            role="tab"
            [attr.aria-selected]="selectedStock() === 'TODOS'"
            (click)="selectStock('TODOS')"
            class="rounded-lg border px-3.5 py-2 font-mono text-xs font-bold uppercase tracking-wider transition-colors active:scale-95"
            [class]="selectedStock() === 'TODOS'
              ? 'border-white bg-white text-black'
              : 'border-white/15 bg-[#12151e] text-zinc-300 hover:border-white/40'"
          >
            {{ brand.stockLabels.all }} ({{ store.products().length }})
          </button>

          <button
            type="button"
            role="tab"
            [attr.aria-selected]="selectedStock() === 'EN_SITIO'"
            (click)="selectStock('EN_SITIO')"
            class="rounded-lg border px-3.5 py-2 font-mono text-xs font-bold uppercase tracking-wider transition-colors active:scale-95"
            [class]="selectedStock() === 'EN_SITIO'
              ? 'border-sky-400 bg-sky-400 text-black'
              : 'border-sky-400/30 bg-sky-500/10 text-sky-300 hover:border-sky-400'"
          >
            ● {{ brand.stockLabels.inStoreFilter }} ({{ inStoreCount() }})
          </button>

          <button
            type="button"
            role="tab"
            [attr.aria-selected]="selectedStock() === 'BAJO_PEDIDO'"
            (click)="selectStock('BAJO_PEDIDO')"
            class="rounded-lg border px-3.5 py-2 font-mono text-xs font-bold uppercase tracking-wider transition-colors active:scale-95"
            [class]="selectedStock() === 'BAJO_PEDIDO'
              ? 'border-zinc-200 bg-zinc-200 text-black'
              : 'border-white/20 bg-white/5 text-zinc-300 hover:border-white/50'"
          >
            ● {{ brand.stockLabels.onOrderFilter }} ({{ onOrderCount() }})
          </button>
        </div>

        <!-- Filtro de Categorías -->
        <div class="-mx-4 mb-8 flex gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:px-0" role="tablist" aria-label="Filtrar por categoría">
          @if (store.isLoading()) {
            @for (i of [1, 2, 3, 4]; track i) {
              <div class="skeleton-dark h-8 w-24 shrink-0 rounded-lg" aria-hidden="true"></div>
            }
          } @else {
            @for (cat of categories(); track cat) {
              <button
                type="button"
                role="tab"
                [attr.aria-selected]="selectedCategory() === cat"
                (click)="selectCategory(cat)"
                class="shrink-0 rounded-lg border px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-wider transition-colors active:scale-95"
                [class]="selectedCategory() === cat
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/20 font-bold text-[var(--accent-secondary)]'
                  : 'border-white/10 bg-[#12151e] text-zinc-400 hover:border-white/30 hover:text-white'"
              >
                {{ cat }}
              </button>
            }
          }
        </div>

        @if (store.usingDemoData()) {
          <div class="mb-6 rounded-lg border border-[var(--accent-primary)]/25 bg-[#12151e] px-4 py-3 font-mono text-[11px] text-zinc-300">
            // {{ brand.catalog.demoNotice }}
          </div>
        }

        <!-- Grilla de productos -->
        @if (store.isLoading()) {
          <div class="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4" aria-busy="true" aria-label="Cargando prendas">
            @for (i of skeletonSlots; track i) {
              <app-product-card-skeleton />
            }
          </div>
        } @else if (store.error()) {
          <div class="flex flex-col items-center gap-4 rounded-xl border border-dashed border-white/20 bg-[#12151e] px-6 py-14 text-center">
            <p class="font-mono text-sm text-zinc-300">{{ store.error() }}</p>
            <button
              type="button"
              (click)="store.loadProducts()"
              class="rounded-lg bg-[var(--accent-primary)] px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-black"
            >
              REINTENTAR
            </button>
          </div>
        } @else if (filtered().length === 0) {
          <div class="rounded-xl border border-dashed border-white/20 bg-[#12151e] px-6 py-14 text-center font-mono text-xs text-zinc-400">
            @if (store.products().length === 0) {
              // {{ brand.catalog.emptyCatalog }}
            } @else {
              // {{ brand.catalog.emptyFiltered }}
              <button type="button" (click)="resetFilters()" class="ml-2 font-bold text-[var(--accent-secondary)] underline">
                {{ brand.catalog.resetFiltersLabel }}
              </button>
            }
          </div>
        } @else {
          <div class="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
            @for (product of filtered(); track product.id; let idx = $index) {
              <app-product-card
                [product]="product"
                [priority]="idx < 2"
                [highlighted]="highlightedProductId() === product.id"
                (inspectDetail)="inspectedProduct.set($event)"
              />
            }
          </div>

          @if (store.hasMore()) {
            <div class="mt-8 flex justify-center">
              <button
                type="button"
                (click)="store.loadMoreProducts()"
                [disabled]="store.isLoadingMore()"
                class="rounded-xl border border-white/20 bg-[#12151e] px-6 py-3 font-mono text-xs font-bold uppercase tracking-widest text-white transition-colors hover:border-[var(--accent-primary)] hover:bg-[var(--accent-primary)] disabled:opacity-50"
              >
                {{ store.isLoadingMore() ? 'CARGANDO MÁS PRENDAS...' : 'VER MÁS PRENDAS DEL DROP' }}
              </button>
            </div>
          }
        }
      </section>

      <!-- Manifiesto -->
      <section id="manifiesto" class="border-y border-white/10 bg-[#0a0d14] px-4 py-14 sm:px-6 sm:py-18">
        <div class="mx-auto max-w-3xl text-center">
          <span class="font-mono text-xs uppercase tracking-widest text-[var(--accent-secondary)]">
            {{ brand.manifesto.eyebrow }}
          </span>
          <h2 class="mt-2 font-display text-4xl tracking-wider text-white sm:text-6xl">
            {{ brand.manifesto.title }}
          </h2>
          <p class="mt-4 text-sm leading-relaxed text-zinc-300 sm:text-base">
            {{ brand.manifesto.body }}
          </p>
          <div class="mt-6 inline-block rounded border border-[var(--accent-primary)]/35 bg-[#12151e] px-5 py-2 font-mono text-[11px] uppercase tracking-widest text-[var(--accent-secondary)]">
            {{ brand.manifesto.stamp }}
          </div>
        </div>
      </section>
    </main>

    <!-- Footer -->
    <footer class="border-t border-white/10 bg-[var(--bg-deep)] text-zinc-400">
      <div class="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div class="grid grid-cols-1 gap-8 md:grid-cols-4">
          <div class="md:col-span-2">
            <h3 class="font-display text-3xl tracking-wider text-white">
              {{ brand.name }}
            </h3>
            <p class="mt-2 max-w-md text-xs text-zinc-400">
              {{ brand.footer.description }}
            </p>
          </div>

          <div>
            <h4 class="font-mono text-xs font-bold uppercase tracking-widest text-white">// SECCIONES</h4>
            <ul class="mt-3 space-y-2 font-mono text-xs">
              <li><a href="#ruleta" class="transition-colors hover:text-[var(--accent-secondary)]">RULETA DEL DROP</a></li>
              <li><a href="#catalogo" class="transition-colors hover:text-white">CATÁLOGO</a></li>
              <li><a href="#manifiesto" class="transition-colors hover:text-white">MANIFIESTO</a></li>
            </ul>
          </div>

          <div>
            <h4 class="font-mono text-xs font-bold uppercase tracking-widest text-white">// CONTACTO</h4>
            <ul class="mt-3 space-y-2 font-mono text-xs">
              <li>
                <a
                  [href]="brand.socials.instagram.url"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="text-[var(--accent-secondary)] transition-colors hover:text-white"
                >
                  {{ brand.socials.instagram.label }} · {{ brand.socials.instagram.handle }}
                </a>
              </li>
              <li>
                <a [href]="directWhatsappUrl" class="text-[#34d399] transition-colors hover:text-white">
                  {{ brand.heroCtaWhatsapp }}
                </a>
              </li>
              <li class="text-zinc-400">{{ brand.footer.shippingNote }}</li>
            </ul>
          </div>
        </div>

        <div class="mt-10 flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-6 font-mono text-[11px] sm:flex-row">
          <p>© {{ year }} {{ brand.name }} · {{ brand.city }}.</p>
          <p class="text-zinc-400">{{ brand.footer.closingTag }}</p>
        </div>
      </div>
    </footer>

    <!-- Modal de vista ampliada y detalle completo de prenda -->
    <app-product-detail-modal
      [product]="inspectedProduct()"
      (closed)="inspectedProduct.set(null)"
      (openCart)="cart.open()"
    />
  `
})
export class StorefrontComponent implements OnInit, OnDestroy {
  readonly store = inject(SupabaseService);
  readonly cart = inject(CartService);
  readonly theme = inject(ThemeConfigService);
  private readonly whatsapp = inject(WhatsappService);

  readonly isVideoBanner = computed(() => /\.(mp4|webm)(\?.*)?$/i.test(this.theme.config().heroBannerUrl));

  readonly brand = BRAND_CONFIG;
  readonly directWhatsappUrl = this.whatsapp.buildDirectChatUrl(
    `Hola ${BRAND_CONFIG.name}, vengo del catálogo web y quiero consultar una prenda.`
  );
  readonly year = new Date().getFullYear();
  readonly skeletonSlots = [1, 2, 3, 4, 5, 6, 7, 8];

  readonly search = signal('');
  readonly selectedCategory = signal<string>(ALL);
  readonly selectedStock = signal<StockFilter>('TODOS');
  readonly highlightedProductId = signal<number | null>(null);
  readonly inspectedProduct = signal<Product | null>(null);

  private highlightTimer: ReturnType<typeof setTimeout> | undefined;

  readonly inStoreCount = computed(
    () => this.store.products().filter((p) => p.stockType === 'EN_SITIO').length
  );

  readonly onOrderCount = computed(
    () => this.store.products().filter((p) => p.stockType === 'BAJO_PEDIDO').length
  );

  readonly categories = computed(() => {
    const set = new Set(this.store.products().map((p) => p.category));
    return [ALL, ...Array.from(set).sort((a, b) => a.localeCompare(b, 'es'))];
  });

  readonly filtered = computed(() => {
    const cat = this.selectedCategory();
    const stock = this.selectedStock();
    const q = normalize(this.search());

    return this.store.products().filter(
      (p) =>
        (stock === 'TODOS' || p.stockType === stock) &&
        (cat === ALL || p.category === cat) &&
        (!q ||
          normalize(p.name).includes(q) ||
          normalize(p.category).includes(q) ||
          normalize(p.tagline ?? '').includes(q) ||
          normalize(p.description ?? '').includes(q))
    );
  });

  ngOnInit(): void {
    void this.store.loadProducts();
    void this.store.startRealtimeSync();
  }

  ngOnDestroy(): void {
    clearTimeout(this.highlightTimer);
  }

  selectCategory(cat: string): void {
    this.selectedCategory.set(cat);
  }

  selectStock(stock: StockFilter): void {
    this.selectedStock.set(stock);
  }

  resetFilters(): void {
    this.search.set('');
    this.selectedCategory.set(ALL);
    this.selectedStock.set('TODOS');
  }

  /** Salta desde el Casino Slot Carousel directo a la prenda en el catálogo. */
  jumpToProduct(product: Product): void {
    this.resetFilters();
    this.highlightedProductId.set(product.id);
    clearTimeout(this.highlightTimer);
    this.highlightTimer = setTimeout(() => this.highlightedProductId.set(null), 2400);

    if (typeof document !== 'undefined') {
      setTimeout(() => {
        const node = document.getElementById(`product-${product.id}`);
        node?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 30);
    }
  }
}
