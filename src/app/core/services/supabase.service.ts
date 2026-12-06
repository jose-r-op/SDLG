import { Injectable, OnDestroy, signal } from '@angular/core';
import type { RealtimeChannel, RealtimePostgresChangesPayload, SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../../../environments/environment';
import { DEMO_PRODUCTS } from '../data/demo-products';
import { Product, ProductRow, mapProductRow } from '../models/product.model';

/** Columnas públicas de `public.products` (excluye `cost_price` y `supplier_code` privados del admin). */
export const PRODUCT_COLUMNS =
  'id, name, description, price, stock_quantity, category, sizes, image_url, available, featured, stock_type, delivery_time, badge, tagline, symbol, brand_name, quality_label, created_at';

export const CATALOG_PAGE_SIZE = 24;
export const REVALIDATE_COOLDOWN_MS = 60_000;

/** Clave compartida en modo demo local para sincronizar `/admin` <-> tienda pública entre pestañas. */
export const DEMO_PRODUCTS_STORAGE_KEY = 'lagrassa_admin_products_v5';

export function readDemoCatalog(): Product[] {
  try {
    if (typeof localStorage === 'undefined') return [...DEMO_PRODUCTS];
    const raw = localStorage.getItem(DEMO_PRODUCTS_STORAGE_KEY);
    if (!raw) return [...DEMO_PRODUCTS];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [...DEMO_PRODUCTS];
    return (parsed as Product[]).map((p) => ({
      ...p,
      stockQuantity: typeof p.stockQuantity === 'number' && Number.isFinite(p.stockQuantity) ? Math.max(0, p.stockQuantity) : 1
    }));
  } catch {
    return [...DEMO_PRODUCTS];
  }
}

export type RealtimeSyncState = 'idle' | 'live' | 'demo' | 'reconnecting';

export function isSupabaseConfigured(
  url: string = environment.supabaseUrl,
  key: string = environment.supabaseAnonKey
): boolean {
  return (
    /^https:\/\/.+/.test(url) &&
    !url.includes('TU-PROYECTO') &&
    !!key &&
    !key.startsWith('TU_')
  );
}

function sortProducts(list: Product[]): Product[] {
  return [...list].sort((a, b) => {
    if (a.featured !== b.featured) return a.featured ? -1 : 1;
    return b.createdAt.localeCompare(a.createdAt);
  });
}

@Injectable({ providedIn: 'root' })
export class SupabaseService implements OnDestroy {
  readonly products = signal<Product[]>([]);
  readonly isLoading = signal(true);
  readonly isLoadingMore = signal(false);
  readonly hasMore = signal(false);
  readonly error = signal<string | null>(null);
  readonly usingDemoData = signal(!isSupabaseConfigured());
  readonly realtimeState = signal<RealtimeSyncState>(isSupabaseConfigured() ? 'idle' : 'demo');

  /** Retardo corto en modo demo para mostrar skeletons de carga. */
  demoDelayMs = 350;

  private clientPromise: Promise<SupabaseClient> | null = null;
  private realtimeChannel: RealtimeChannel | null = null;
  private loadSeq = 0;
  private currentPage = 0;
  private lastFetchAt = 0;
  private visibilityAttached = false;
  private demoStorageAttached = false;

  private readonly onVisibilityChange = (): void => {
    if (
      typeof document !== 'undefined' &&
      document.visibilityState === 'visible' &&
      Date.now() - this.lastFetchAt >= REVALIDATE_COOLDOWN_MS
    ) {
      void this.revalidateProducts();
    }
  };

  private readonly onDemoStorageChange = (e: StorageEvent): void => {
    if (e.key === DEMO_PRODUCTS_STORAGE_KEY && this.usingDemoData()) {
      this.products.set(sortProducts(readDemoCatalog().filter((p) => p.available)));
    }
  };

  /** Carga perezosa del SDK para mantener liviano el bundle inicial en 4G. */
  private getClient(): Promise<SupabaseClient> {
    if (!this.clientPromise) {
      const cleanUrl = environment.supabaseUrl.replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '');
      this.clientPromise = import('@supabase/supabase-js').then(({ createClient }) =>
        createClient(cleanUrl, environment.supabaseAnonKey, {
          auth: { persistSession: false, autoRefreshToken: false }
        })
      );
    }
    return this.clientPromise;
  }

  /** Carga inicial paginada del catálogo (destacados primero, luego más recientes). */
  async loadProducts(): Promise<void> {
    const seq = ++this.loadSeq;
    this.isLoading.set(true);
    this.error.set(null);
    this.currentPage = 0;
    try {
      const { items, hasMore } = await this.fetchCatalogRange(0, CATALOG_PAGE_SIZE - 1, true);
      if (seq === this.loadSeq) {
        this.products.set(items);
        this.hasMore.set(hasMore);
        this.lastFetchAt = Date.now();
      }
    } catch (err) {
      console.error('[SupabaseService] Error cargando productos', err);
      if (seq === this.loadSeq) {
        this.error.set('No pudimos cargar el catálogo. Revisa tu conexión e intenta de nuevo.');
      }
    } finally {
      if (seq === this.loadSeq) this.isLoading.set(false);
    }
  }

  /** Carga la siguiente página del catálogo (.range) sin duplicar productos. */
  async loadMoreProducts(): Promise<void> {
    if (this.isLoading() || this.isLoadingMore() || !this.hasMore()) return;
    const seq = this.loadSeq;
    const nextPage = this.currentPage + 1;
    const from = nextPage * CATALOG_PAGE_SIZE;
    const to = from + CATALOG_PAGE_SIZE - 1;
    this.isLoadingMore.set(true);
    try {
      const { items, hasMore } = await this.fetchCatalogRange(from, to, false);
      if (seq !== this.loadSeq) return;
      this.currentPage = nextPage;
      this.hasMore.set(hasMore);
      const existingIds = new Set(this.products().map((p) => p.id));
      const merged = [...this.products(), ...items.filter((p) => !existingIds.has(p.id))];
      this.products.set(sortProducts(merged));
      this.lastFetchAt = Date.now();
    } catch (err) {
      console.warn('[SupabaseService] Error cargando más prendas', err);
    } finally {
      this.isLoadingMore.set(false);
    }
  }

  /** Revalidación silenciosa con cooldown (máx. 1 cada 60s) al recuperar foco de pestaña. */
  async revalidateProducts(): Promise<void> {
    if (this.usingDemoData()) {
      const maxIndex = Math.max(CATALOG_PAGE_SIZE - 1, (this.currentPage + 1) * CATALOG_PAGE_SIZE - 1);
      const { items, hasMore } = await this.fetchCatalogRange(0, maxIndex, false);
      this.products.set(items);
      this.hasMore.set(hasMore);
      this.lastFetchAt = Date.now();
      return;
    }
    const seq = ++this.loadSeq;
    const maxIndex = Math.max(CATALOG_PAGE_SIZE - 1, (this.currentPage + 1) * CATALOG_PAGE_SIZE - 1);
    try {
      const { items, hasMore } = await this.fetchCatalogRange(0, maxIndex, false);
      if (seq === this.loadSeq) {
        this.products.set(items);
        this.hasMore.set(hasMore);
        this.error.set(null);
        this.lastFetchAt = Date.now();
      }
    } catch (err) {
      console.warn('[SupabaseService] Error revalidando catálogo en segundo plano', err);
    }
  }

  /**
   * Activa sincronización liviana apta para picos de 2.000+ usuarios concurrentes:
   * - No abre WebSockets Realtime por visitante anónimo (evita saturar el límite de conexiones de Supabase Free).
   * - Usa revalidación con cooldown de 60s al volver a la pestaña y validación puntual al abrir el carrito.
   */
  async startRealtimeSync(): Promise<void> {
    this.attachVisibilityListener();
    if (this.usingDemoData()) {
      this.attachDemoStorageListener();
      this.realtimeState.set('demo');
      return;
    }
    this.realtimeState.set('idle');
  }

  /** Aplica cambios incrementales si se usan actualizaciones manuales o eventos de tabla. */
  applyRealtimePayload(payload: {
    eventType: 'INSERT' | 'UPDATE' | 'DELETE' | string;
    new?: Partial<ProductRow> | Record<string, unknown>;
    old?: Partial<ProductRow> | Record<string, unknown>;
  }): void {
    const current = this.products();

    if (payload.eventType === 'DELETE') {
      const deletedId = Number((payload.old as Partial<ProductRow> | undefined)?.id);
      if (!Number.isFinite(deletedId)) return;
      this.products.set(current.filter((p) => p.id !== deletedId));
      return;
    }

    if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
      const raw = payload.new as ProductRow | undefined;
      if (!raw || raw.id == null) return;
      const mapped = mapProductRow(raw);

      if (!mapped.available) {
        this.products.set(current.filter((p) => p.id !== mapped.id));
        return;
      }

      const exists = current.some((p) => p.id === mapped.id);
      const next = exists
        ? current.map((p) => (p.id === mapped.id ? mapped : p))
        : [...current, mapped];
      this.products.set(sortProducts(next));
    }
  }

  /**
   * Devuelve las versiones actuales y DISPONIBLES de los productos solicitados.
   * Devuelve `null` si hubo error de red para no vaciar el carrito por accidente.
   */
  async fetchAvailableByIds(ids: number[]): Promise<Product[] | null> {
    const unique = Array.from(new Set(ids));
    if (!unique.length) return [];
    try {
      if (this.usingDemoData()) {
        await this.delay(Math.min(this.demoDelayMs, 250));
        return readDemoCatalog().filter((p) => p.available && unique.includes(p.id));
      }
      const client = await this.getClient();
      const { data, error } = await client
        .from('products')
        .select(PRODUCT_COLUMNS)
        .in('id', unique)
        .eq('available', true)
        .limit(unique.length);
      if (error) throw error;
      return ((data ?? []) as ProductRow[]).map(mapProductRow);
    } catch (err) {
      console.error('[SupabaseService] Error verificando disponibilidad', err);
      return null;
    }
  }

  /**
   * Reserva stock de forma atómica en PostgreSQL (`FOR UPDATE`) calculando precios reales en servidor.
   * Útil si se activa la confirmación de pedido con descuento automático de inventario.
   */
  async reserveOrderAtomic(payload: {
    customerName: string;
    deliveryMode: string;
    address: string;
    notes: string;
    items: ReadonlyArray<{ productId: number; size: string; quantity: number }>;
  }): Promise<{ orderCode: string; total: number } | null> {
    if (this.usingDemoData()) return null;
    try {
      const client = await this.getClient();
      const { data, error } = await client.rpc('create_whatsapp_order', {
        p_customer_name: payload.customerName,
        p_delivery_mode: payload.deliveryMode,
        p_address: payload.address,
        p_notes: payload.notes,
        p_items: payload.items.map((i) => ({
          product_id: i.productId,
          size: i.size,
          quantity: i.quantity
        }))
      });
      if (error || !data) throw error;
      const res = data as { order_code?: string; total?: number };
      if (!res.order_code) return null;
      return { orderCode: res.order_code, total: Number(res.total) || 0 };
    } catch (err) {
      console.warn('[SupabaseService] No se pudo registrar reserva atómica', err);
      return null;
    }
  }

  async stopRealtimeSync(): Promise<void> {
    this.detachVisibilityListener();
    this.detachDemoStorageListener();
    if (this.realtimeChannel && this.clientPromise) {
      const channel = this.realtimeChannel;
      this.realtimeChannel = null;
      try {
        const client = await this.clientPromise;
        await client.removeChannel(channel);
      } catch {
        // Ignorar errores al cerrar canal en destrucción.
      }
    }
  }

  ngOnDestroy(): void {
    void this.stopRealtimeSync();
  }

  private async fetchCatalogRange(
    from: number,
    to: number,
    withDemoDelay: boolean
  ): Promise<{ items: Product[]; hasMore: boolean }> {
    const requestedCount = to - from + 1;
    if (this.usingDemoData()) {
      if (withDemoDelay) await this.delay(this.demoDelayMs);
      const all = sortProducts(readDemoCatalog().filter((p) => p.available));
      const slice = all.slice(from, to + 1);
      return { items: slice, hasMore: to + 1 < all.length };
    }
    const client = await this.getClient();
    const { data, error } = await client
      .from('products')
      .select(PRODUCT_COLUMNS)
      .eq('available', true)
      .order('featured', { ascending: false })
      .order('created_at', { ascending: false })
      .range(from, to);
    if (error) throw error;
    const rows = ((data ?? []) as ProductRow[]).map(mapProductRow);
    return { items: sortProducts(rows), hasMore: rows.length === requestedCount };
  }

  private attachVisibilityListener(): void {
    if (this.visibilityAttached || typeof document === 'undefined') return;
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.visibilityAttached = true;
  }

  private detachVisibilityListener(): void {
    if (!this.visibilityAttached || typeof document === 'undefined') return;
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.visibilityAttached = false;
  }

  private attachDemoStorageListener(): void {
    if (this.demoStorageAttached || typeof window === 'undefined') return;
    window.addEventListener('storage', this.onDemoStorageChange);
    this.demoStorageAttached = true;
  }

  private detachDemoStorageListener(): void {
    if (!this.demoStorageAttached || typeof window === 'undefined') return;
    window.removeEventListener('storage', this.onDemoStorageChange);
    this.demoStorageAttached = false;
  }

  private delay(ms: number): Promise<void> {
    return ms > 0 ? new Promise((resolve) => setTimeout(resolve, ms)) : Promise.resolve();
  }
}
