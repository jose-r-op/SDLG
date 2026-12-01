import { Injectable, OnDestroy, signal } from '@angular/core';
import type { RealtimeChannel, RealtimePostgresChangesPayload, SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../../../environments/environment';
import { DEMO_PRODUCTS } from '../data/demo-products';
import { Product, ProductRow, mapProductRow } from '../models/product.model';

/** Columnas públicas de `public.products` (excluye `cost_price` y `supplier_code` privados del admin). */
export const PRODUCT_COLUMNS =
  'id, name, description, price, stock_quantity, category, sizes, image_url, available, featured, stock_type, delivery_time, badge, tagline, symbol, brand_name, quality_label, created_at';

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
  readonly error = signal<string | null>(null);
  readonly usingDemoData = signal(!isSupabaseConfigured());
  readonly realtimeState = signal<RealtimeSyncState>(isSupabaseConfigured() ? 'idle' : 'demo');

  /** Retardo corto en modo demo para mostrar skeletons de carga. */
  demoDelayMs = 350;

  private clientPromise: Promise<SupabaseClient> | null = null;
  private realtimeChannel: RealtimeChannel | null = null;
  private loadSeq = 0;
  private visibilityAttached = false;
  private demoStorageAttached = false;

  private readonly onVisibilityChange = (): void => {
    if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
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

  /** Carga inicial del catálogo (destacados primero, luego más recientes). */
  async loadProducts(): Promise<void> {
    const seq = ++this.loadSeq;
    this.isLoading.set(true);
    this.error.set(null);
    try {
      const list = await this.fetchCatalogList(true);
      if (seq === this.loadSeq) this.products.set(list);
    } catch (err) {
      console.error('[SupabaseService] Error cargando productos', err);
      if (seq === this.loadSeq) {
        this.error.set('No pudimos cargar el catálogo. Revisa tu conexión e intenta de nuevo.');
      }
    } finally {
      if (seq === this.loadSeq) this.isLoading.set(false);
    }
  }

  /** Revalidación silenciosa al recuperar foco de pestaña (sin parpadear skeletons). */
  async revalidateProducts(): Promise<void> {
    if (this.usingDemoData()) {
      this.products.set(sortProducts(readDemoCatalog().filter((p) => p.available)));
      return;
    }
    const seq = ++this.loadSeq;
    try {
      const list = await this.fetchCatalogList(false);
      if (seq === this.loadSeq) {
        this.products.set(list);
        this.error.set(null);
      }
    } catch (err) {
      console.warn('[SupabaseService] Error revalidando catálogo en segundo plano', err);
    }
  }

  /** Inicia suscripción Realtime (`INSERT`, `UPDATE`, `DELETE`) y revalidación en `visibilitychange`. */
  async startRealtimeSync(): Promise<void> {
    this.attachVisibilityListener();
    if (this.usingDemoData()) {
      this.attachDemoStorageListener();
      this.realtimeState.set('demo');
      return;
    }
    if (this.realtimeChannel) return;

    try {
      const client = await this.getClient();
      const channel = client
        .channel('lagrassa-products-realtime')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'products' },
          (payload: RealtimePostgresChangesPayload<ProductRow>) => {
            this.applyRealtimePayload(payload);
          }
        )
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') {
            this.realtimeState.set('live');
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
            this.realtimeState.set('reconnecting');
          }
        });

      this.realtimeChannel = channel;
    } catch (err) {
      console.error('[SupabaseService] Error iniciando Realtime', err);
      this.realtimeState.set('reconnecting');
    }
  }

  /** Aplica cambios incrementales de `postgres_changes` al signal del catálogo. */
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
        .eq('available', true);
      if (error) throw error;
      return ((data ?? []) as ProductRow[]).map(mapProductRow);
    } catch (err) {
      console.error('[SupabaseService] Error verificando disponibilidad', err);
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

  private async fetchCatalogList(withDemoDelay: boolean): Promise<Product[]> {
    if (this.usingDemoData()) {
      if (withDemoDelay) await this.delay(this.demoDelayMs);
      return sortProducts(readDemoCatalog().filter((p) => p.available));
    }
    const client = await this.getClient();
    const { data, error } = await client
      .from('products')
      .select(PRODUCT_COLUMNS)
      .eq('available', true)
      .order('featured', { ascending: false })
      .order('created_at', { ascending: false });
    if (error) throw error;
    return sortProducts(((data ?? []) as ProductRow[]).map(mapProductRow));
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
