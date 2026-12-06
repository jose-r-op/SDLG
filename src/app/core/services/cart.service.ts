import { Injectable, computed, inject, signal } from '@angular/core';
import { BRAND_CONFIG } from '../config/brand.config';
import { CartItem, Product, cartItemKey } from '../models/product.model';
import { SupabaseService } from './supabase.service';

export const CART_STORAGE_KEY = BRAND_CONFIG.storageKeys.cart;
export const MAX_QTY_PER_ITEM = 99;

function isValidItem(value: unknown): value is CartItem {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<CartItem>;
  const p = v.product as Partial<Product> | undefined;
  return (
    typeof v.selectedSize === 'string' &&
    v.selectedSize.trim().length > 0 &&
    typeof v.quantity === 'number' &&
    Number.isInteger(v.quantity) &&
    v.quantity > 0 &&
    !!p &&
    typeof p.id === 'number' &&
    typeof p.name === 'string' &&
    typeof p.price === 'number' &&
    Number.isFinite(p.price) &&
    p.price >= 0 &&
    typeof p.imageUrl === 'string'
  );
}

@Injectable({ providedIn: 'root' })
export class CartService {
  private readonly supabase = inject(SupabaseService);

  private readonly _items = signal<CartItem[]>(this.restore());
  readonly items = this._items.asReadonly();

  /** Drawer del carrito abierto/cerrado. */
  readonly isOpen = signal(false);
  /** true mientras se verifica disponibilidad, tallas y precios con Supabase. */
  readonly isCartLoading = signal(false);
  /** Avisos de prendas o tallas retiradas por haberse agotado en servidor. */
  readonly removedNotice = signal<string[]>([]);
  /** Incrementa en cada adición para animar el contador del carrito. */
  readonly addPulse = signal(0);

  readonly totalItems = computed(() => this._items().reduce((acc, i) => acc + i.quantity, 0));
  readonly total = computed(() => {
    const totalCents = this._items().reduce(
      (acc, i) => acc + Math.round(i.product.price * 100) * i.quantity,
      0
    );
    return totalCents / 100;
  });
  readonly isEmpty = computed(() => this._items().length === 0);

  private refreshSeq = 0;

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', (e) => {
        if (e.key === CART_STORAGE_KEY) this._items.set(this.restore());
      });
    }
  }

  subtotal(item: CartItem): number {
    return (Math.round(item.product.price * 100) * item.quantity) / 100;
  }

  addItem(product: Product, size: string, qty = 1): void {
    const cleanSize = size.trim();
    const maxAllowed = Math.min(MAX_QTY_PER_ITEM, Math.max(0, product.stockQuantity));
    if (
      !product.available ||
      maxAllowed <= 0 ||
      !cleanSize ||
      !product.sizes.includes(cleanSize) ||
      !Number.isInteger(qty) ||
      qty <= 0
    ) {
      return;
    }
    const key = cartItemKey(product.id, cleanSize);
    const items = this._items();
    const existing = items.find((i) => i.key === key);
    const next = existing
      ? items.map((i) =>
          i.key === key ? { ...i, product, quantity: Math.min(maxAllowed, i.quantity + qty) } : i
        )
      : [...items, { key, product, selectedSize: cleanSize, quantity: Math.min(maxAllowed, qty) }];
    this.commit(next);
    this.addPulse.update((n) => n + 1);
  }

  updateQuantity(key: string, delta: number): void {
    const items = this._items();
    const item = items.find((i) => i.key === key);
    if (!item) return;
    const maxAllowed = Math.min(MAX_QTY_PER_ITEM, Math.max(1, item.product.stockQuantity));
    const quantity = Math.min(maxAllowed, item.quantity + delta);
    if (quantity <= 0) {
      this.removeItem(key);
      return;
    }
    this.commit(items.map((i) => (i.key === key ? { ...i, quantity } : i)));
  }

  removeItem(key: string): void {
    this.commit(this._items().filter((i) => i.key !== key));
  }

  clearCart(): void {
    this.commit([]);
    this.removedNotice.set([]);
  }

  open(): void {
    this.isOpen.set(true);
    void this.refreshFromServer();
  }

  close(): void {
    this.isOpen.set(false);
  }

  /**
   * Valida con Supabase tanto `product.available === true` COMO `product.sizes.includes(item.selectedSize)`.
   * Si una prenda o talla se agotó, se retira y se informa claramente al cliente.
   */
  async refreshFromServer(): Promise<boolean> {
    const ids = this._items().map((i) => i.product.id);
    if (!ids.length) return true;
    const seq = ++this.refreshSeq;
    this.isCartLoading.set(true);
    try {
      const fresh = await this.supabase.fetchAvailableByIds(ids);
      if (fresh === null) return false;
      if (seq !== this.refreshSeq) return true;
      const byId = new Map(fresh.map((p) => [p.id, p]));
      const removed: string[] = [];
      const next: CartItem[] = [];

      for (const item of this._items()) {
        const product = byId.get(item.product.id);
        if (!product || !product.available || product.stockQuantity <= 0) {
          if (ids.includes(item.product.id)) {
            removed.push(`${item.product.name} (${item.selectedSize} — agotada)`);
          } else {
            next.push(item);
          }
          continue;
        }

        if (!product.sizes.includes(item.selectedSize)) {
          removed.push(`${item.product.name} (talla ${item.selectedSize} agotada)`);
          continue;
        }

        const clampedQty = Math.min(item.quantity, product.stockQuantity);
        next.push({ ...item, product, quantity: clampedQty });
      }

      this.commit(next);
      this.removedNotice.set(removed);
      return true;
    } finally {
      if (seq === this.refreshSeq) this.isCartLoading.set(false);
    }
  }

  private commit(items: CartItem[]): void {
    this._items.set(items);
    this.persist(items);
  }

  private persist(items: CartItem[]): void {
    try {
      if (typeof localStorage === 'undefined') return;
      if (items.length) localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
      else localStorage.removeItem(CART_STORAGE_KEY);
    } catch {
      // Modo privado o cuota llena: mantener estado en memoria.
    }
  }

  private restore(): CartItem[] {
    try {
      if (typeof localStorage === 'undefined') return [];
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      if (!raw) return [];
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      const merged = new Map<string, CartItem>();
      for (const entry of parsed) {
        if (!isValidItem(entry)) continue;
        const normalizedProduct: Product = {
          ...entry.product,
          stockQuantity:
            typeof entry.product.stockQuantity === 'number' && Number.isFinite(entry.product.stockQuantity)
              ? Math.max(0, entry.product.stockQuantity)
              : 10,
          stockType: entry.product.stockType === 'BAJO_PEDIDO' ? 'BAJO_PEDIDO' : 'EN_SITIO',
          deliveryTime:
            entry.product.deliveryTime ||
            (entry.product.stockType === 'BAJO_PEDIDO'
              ? BRAND_CONFIG.stockLabels.defaultOnOrderDelivery
              : BRAND_CONFIG.stockLabels.defaultInStoreDelivery),
          sizes: Array.isArray(entry.product.sizes) && entry.product.sizes.length ? entry.product.sizes : [entry.selectedSize]
        };
        const key = cartItemKey(normalizedProduct.id, entry.selectedSize);
        const prev = merged.get(key);
        const quantity = Math.min(MAX_QTY_PER_ITEM, (prev?.quantity ?? 0) + entry.quantity);
        merged.set(key, { ...entry, product: normalizedProduct, key, quantity });
      }
      return Array.from(merged.values());
    } catch {
      return [];
    }
  }
}
