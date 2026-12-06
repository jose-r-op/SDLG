import { Injectable, inject, signal } from '@angular/core';
import { DEMO_CASH_MOVEMENTS, DEMO_CUSTOMERS, DEMO_SUPPLIERS } from '../data/demo-admin-data';
import { DEMO_PRODUCTS } from '../data/demo-products';
import {
  CashMovement,
  CashMovementPayload,
  CashMovementRow,
  Customer,
  CustomerPayload,
  CustomerRow,
  ProductPayload,
  mapCashMovementRow,
  mapCustomerRow
} from '../models/admin.model';
import { Product, ProductRow, mapProductRow, parseSizes } from '../models/product.model';
import { Supplier, SupplierPayload, SupplierRow, mapSupplierRow } from '../models/supplier-study.model';
import { AdminAuthService } from './admin-auth.service';
import { DEMO_PRODUCTS_STORAGE_KEY, SupabaseService } from './supabase.service';

const ADMIN_PRODUCT_COLUMNS =
  'id, name, description, price, cost_price, stock_quantity, category, sizes, image_url, available, featured, stock_type, delivery_time, badge, tagline, symbol, brand_name, quality_label, supplier_code, created_at';
const ADMIN_CUSTOMER_COLUMNS =
  'id, name, phone, instagram, neighborhood, address, segment, preferred_size, notes, total_spent, orders_count, last_order_at, created_at';
const ADMIN_CASH_COLUMNS =
  'id, type, category, description, amount, payment_method, customer_id, occurred_at, created_at';
const ADMIN_SUPPLIER_COLUMNS =
  'id, name, city, contact_phone, reliability_pct, quality_rating, supplied_categories, lead_time_days, shipping_cost, min_order_units, price_factor, specialty, notes, created_at';

const DEMO_PRODUCTS_KEY = DEMO_PRODUCTS_STORAGE_KEY;
const DEMO_CUSTOMERS_KEY = 'lagrassa_admin_customers_v1';
const DEMO_CASH_KEY = 'lagrassa_admin_cash_v1';
const DEMO_SUPPLIERS_KEY = 'lagrassa_admin_suppliers_v2';

@Injectable({ providedIn: 'root' })
export class AdminDataService {
  private readonly auth = inject(AdminAuthService);
  private readonly storefront = inject(SupabaseService);

  readonly products = signal<Product[]>([]);
  readonly customers = signal<Customer[]>([]);
  readonly movements = signal<CashMovement[]>([]);
  readonly suppliers = signal<Supplier[]>([]);

  readonly isLoading = signal(false);
  readonly error = signal<string | null>(null);
  readonly toast = signal<string | null>(null);

  private toastTimer: ReturnType<typeof setTimeout> | undefined;

  async loadAll(): Promise<void> {
    this.isLoading.set(true);
    this.error.set(null);
    try {
      if (this.auth.isDemoMode()) {
        this.products.set(this.readDemo(DEMO_PRODUCTS_KEY, DEMO_PRODUCTS));
        this.customers.set(this.readDemo(DEMO_CUSTOMERS_KEY, DEMO_CUSTOMERS));
        this.movements.set(this.readDemo(DEMO_CASH_KEY, DEMO_CASH_MOVEMENTS));
        this.suppliers.set(this.readDemo(DEMO_SUPPLIERS_KEY, DEMO_SUPPLIERS));
        this.syncStorefrontDemo();
        return;
      }

      const client = await this.auth.getAuthenticatedClient();
      const [prodRes, custRes, cashRes, supRes] = await Promise.all([
        client
          .from('products')
          .select(ADMIN_PRODUCT_COLUMNS)
          .order('featured', { ascending: false })
          .order('created_at', { ascending: false })
          .limit(500),
        client
          .from('customers')
          .select(ADMIN_CUSTOMER_COLUMNS)
          .order('total_spent', { ascending: false })
          .limit(500),
        client
          .from('cash_movements')
          .select(ADMIN_CASH_COLUMNS)
          .order('occurred_at', { ascending: false })
          .limit(500),
        client
          .from('suppliers')
          .select(ADMIN_SUPPLIER_COLUMNS)
          .order('reliability_pct', { ascending: false })
          .limit(200)
      ]);

      if (prodRes.error) throw prodRes.error;
      if (custRes.error) throw custRes.error;
      if (cashRes.error) throw cashRes.error;
      if (supRes.error) throw supRes.error;

      this.products.set(((prodRes.data ?? []) as ProductRow[]).map(mapProductRow));
      this.customers.set(((custRes.data ?? []) as CustomerRow[]).map(mapCustomerRow));
      this.movements.set(((cashRes.data ?? []) as CashMovementRow[]).map(mapCashMovementRow));
      this.suppliers.set(((supRes.data ?? []) as SupplierRow[]).map(mapSupplierRow));
    } catch (err) {
      console.error('[AdminDataService] Error cargando datos admin', err);
      this.error.set('Error cargando datos de administración. Verifica el esquema SQL y tu sesión.');
    } finally {
      this.isLoading.set(false);
    }
  }

  // ==================== INVENTARIO (PRODUCTOS) ====================

  async createProduct(payload: ProductPayload): Promise<Product | null> {
    this.error.set(null);
    try {
      if (this.auth.isDemoMode()) {
        const nextId = this.nextId(this.products());
        const created: Product = {
          id: nextId,
          name: payload.name.trim(),
          description: payload.description?.trim() || null,
          price: payload.price,
          costPrice: payload.costPrice,
          stockQuantity: Math.max(0, Math.floor(payload.stockQuantity)),
          category: payload.category.trim().toUpperCase() || 'GENERAL',
          sizes: parseSizes(payload.sizes),
          imageUrl: payload.imageUrl.trim() || '/assets/products/drop-1.svg',
          available: payload.available,
          featured: payload.featured,
          stockType: payload.stockType,
          deliveryTime: payload.deliveryTime.trim(),
          badge: payload.badge?.trim() || undefined,
          tagline: payload.tagline?.trim() || undefined,
          symbol: payload.symbol?.trim() || '$$',
          brandName: payload.brandName?.trim() || undefined,
          qualityLabel: payload.qualityLabel?.trim() || undefined,
          supplierCode: payload.supplierCode?.trim() || undefined,
          createdAt: new Date().toISOString()
        };
        this.products.update((list) => [created, ...list]);
        this.saveDemo(DEMO_PRODUCTS_KEY, this.products());
        this.syncStorefrontDemo();
        this.notify(`Prenda "${created.name}" creada.`);
        return created;
      }

      const client = await this.auth.getAuthenticatedClient();
      const { data, error } = await client
        .from('products')
        .insert(this.toProductDbRow(payload))
        .select(ADMIN_PRODUCT_COLUMNS)
        .single();
      if (error) throw error;
      const created = mapProductRow(data as ProductRow);
      this.products.update((list) => [created, ...list]);
      this.notify(`Prenda "${created.name}" publicada en catálogo.`);
      return created;
    } catch (err) {
      console.error('[AdminDataService] Error creando prenda', err);
      this.error.set('No se pudo crear la prenda. Revisa los campos e intenta de nuevo.');
      return null;
    }
  }

  async updateProduct(id: number, payload: ProductPayload): Promise<Product | null> {
    this.error.set(null);
    try {
      if (this.auth.isDemoMode()) {
        let updatedItem: Product | null = null;
        this.products.update((list) =>
          list.map((p) => {
            if (p.id !== id) return p;
            updatedItem = {
              ...p,
              name: payload.name.trim(),
              description: payload.description?.trim() || null,
              price: payload.price,
              costPrice: payload.costPrice,
              stockQuantity: Math.max(0, Math.floor(payload.stockQuantity)),
              category: payload.category.trim().toUpperCase() || 'GENERAL',
              sizes: parseSizes(payload.sizes),
              imageUrl: payload.imageUrl.trim() || p.imageUrl,
              available: payload.available,
              featured: payload.featured,
              stockType: payload.stockType,
              deliveryTime: payload.deliveryTime.trim(),
              badge: payload.badge?.trim() || undefined,
              tagline: payload.tagline?.trim() || undefined,
              symbol: payload.symbol?.trim() || '$$',
              brandName: payload.brandName?.trim() || undefined,
              qualityLabel: payload.qualityLabel?.trim() || undefined,
              supplierCode: payload.supplierCode?.trim() || undefined
            };
            return updatedItem;
          })
        );
        this.saveDemo(DEMO_PRODUCTS_KEY, this.products());
        this.syncStorefrontDemo();
        if (updatedItem) this.notify(`Prenda "${(updatedItem as Product).name}" actualizada.`);
        return updatedItem;
      }

      const client = await this.auth.getAuthenticatedClient();
      const { data, error } = await client
        .from('products')
        .update(this.toProductDbRow(payload))
        .eq('id', id)
        .select(ADMIN_PRODUCT_COLUMNS)
        .single();
      if (error) throw error;
      const updated = mapProductRow(data as ProductRow);
      this.products.update((list) => list.map((p) => (p.id === id ? updated : p)));
      this.notify(`Prenda "${updated.name}" actualizada en tiempo real.`);
      return updated;
    } catch (err) {
      console.error('[AdminDataService] Error actualizando prenda', err);
      this.error.set('No se pudo actualizar la prenda.');
      return null;
    }
  }

  async updateProductPricing(id: number, price: number, costPrice: number): Promise<boolean> {
    const target = this.products().find((p) => p.id === id);
    if (!target) return false;
    const res = await this.updateProduct(id, {
      name: target.name,
      description: target.description,
      price,
      costPrice,
      stockQuantity: target.stockQuantity,
      category: target.category,
      sizes: target.sizes.join(', '),
      imageUrl: target.imageUrl,
      available: target.available,
      featured: target.featured,
      stockType: target.stockType,
      deliveryTime: target.deliveryTime,
      badge: target.badge ?? null,
      tagline: target.tagline ?? null,
      symbol: target.symbol ?? '$$'
    });
    return res !== null;
  }

  async adjustStockQuantity(product: Product, delta: number): Promise<void> {
    const nextQty = Math.max(0, (product.stockQuantity ?? 0) + delta);
    await this.updateProduct(product.id, {
      name: product.name,
      description: product.description,
      price: product.price,
      costPrice: product.costPrice ?? 0,
      stockQuantity: nextQty,
      category: product.category,
      sizes: product.sizes.join(', '),
      imageUrl: product.imageUrl,
      available: product.available,
      featured: product.featured,
      stockType: product.stockType,
      deliveryTime: product.deliveryTime,
      badge: product.badge ?? null,
      tagline: product.tagline ?? null,
      symbol: product.symbol ?? '$$'
    });
  }

  async toggleAvailable(product: Product): Promise<void> {
    await this.updateProduct(product.id, {
      name: product.name,
      description: product.description,
      price: product.price,
      costPrice: product.costPrice ?? 0,
      stockQuantity: product.stockQuantity,
      category: product.category,
      sizes: product.sizes.join(', '),
      imageUrl: product.imageUrl,
      available: !product.available,
      featured: product.featured,
      stockType: product.stockType,
      deliveryTime: product.deliveryTime,
      badge: product.badge ?? null,
      tagline: product.tagline ?? null,
      symbol: product.symbol ?? '$$'
    });
  }

  async toggleStockType(product: Product): Promise<void> {
    const nextType = product.stockType === 'EN_SITIO' ? 'BAJO_PEDIDO' : 'EN_SITIO';
    const nextDelivery =
      nextType === 'EN_SITIO' ? 'Entrega inmediata / Hoy mismo' : '3 a 5 días hábiles';
    await this.updateProduct(product.id, {
      name: product.name,
      description: product.description,
      price: product.price,
      costPrice: product.costPrice ?? 0,
      stockQuantity: product.stockQuantity,
      category: product.category,
      sizes: product.sizes.join(', '),
      imageUrl: product.imageUrl,
      available: product.available,
      featured: product.featured,
      stockType: nextType,
      deliveryTime: nextDelivery,
      badge: product.badge ?? null,
      tagline: product.tagline ?? null,
      symbol: product.symbol ?? '$$'
    });
  }

  async deleteProduct(id: number): Promise<boolean> {
    this.error.set(null);
    try {
      if (this.auth.isDemoMode()) {
        this.products.update((list) => list.filter((p) => p.id !== id));
        this.saveDemo(DEMO_PRODUCTS_KEY, this.products());
        this.syncStorefrontDemo();
        this.notify('Prenda eliminada del inventario.');
        return true;
      }

      const client = await this.auth.getAuthenticatedClient();
      const { error } = await client.from('products').delete().eq('id', id);
      if (error) throw error;
      this.products.update((list) => list.filter((p) => p.id !== id));
      this.notify('Prenda eliminada.');
      return true;
    } catch (err) {
      console.error('[AdminDataService] Error eliminando prenda', err);
      this.error.set('No se pudo eliminar la prenda.');
      return false;
    }
  }

  private async compressToWebp(file: File, maxWidth = 900, quality = 0.78): Promise<Blob> {
    if (typeof createImageBitmap !== 'function' || typeof document === 'undefined') {
      return file;
    }
    try {
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, maxWidth / bitmap.width);
      const width = Math.max(1, Math.round(bitmap.width * scale));
      const height = Math.max(1, Math.round(bitmap.height * scale));

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        bitmap.close();
        return file;
      }
      ctx.drawImage(bitmap, 0, 0, width, height);
      bitmap.close();

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/webp', quality)
      );
      return blob ?? file;
    } catch {
      return file;
    }
  }

  async uploadProductImage(file: File): Promise<string | null> {
    const optimized = await this.compressToWebp(file);

    if (this.auth.isDemoMode()) {
      return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(optimized);
      });
    }

    try {
      const client = await this.auth.getAuthenticatedClient();
      const isWebp = optimized.type === 'image/webp';
      const ext = isWebp ? 'webp' : file.name.split('.').pop()?.toLowerCase() || 'jpg';
      const path = `drop-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
      const { error } = await client.storage.from('products').upload(path, optimized, {
        contentType: isWebp ? 'image/webp' : file.type || 'image/jpeg',
        cacheControl: '31536000',
        upsert: false
      });
      if (error) throw error;
      const { data } = client.storage.from('products').getPublicUrl(path);
      return data.publicUrl;
    } catch (err) {
      console.error('[AdminDataService] Error subiendo imagen', err);
      this.error.set('No se pudo subir la imagen al bucket products.');
      return null;
    }
  }

  // ==================== CRM DE CLIENTES ====================

  async createCustomer(payload: CustomerPayload): Promise<Customer | null> {
    this.error.set(null);
    try {
      if (this.auth.isDemoMode()) {
        const created: Customer = {
          id: this.nextId(this.customers()),
          name: payload.name.trim(),
          phone: payload.phone.trim(),
          instagram: payload.instagram?.trim() || undefined,
          neighborhood: payload.neighborhood?.trim() || undefined,
          address: payload.address?.trim() || undefined,
          segment: payload.segment,
          preferredSize: payload.preferredSize?.trim() || undefined,
          notes: payload.notes?.trim() || undefined,
          totalSpent: payload.totalSpent,
          ordersCount: payload.ordersCount,
          lastOrderAt: payload.ordersCount > 0 ? new Date().toISOString() : undefined,
          createdAt: new Date().toISOString()
        };
        this.customers.update((list) => [created, ...list]);
        this.saveDemo(DEMO_CUSTOMERS_KEY, this.customers());
        this.notify(`Cliente "${created.name}" guardado en CRM.`);
        return created;
      }

      const client = await this.auth.getAuthenticatedClient();
      const { data, error } = await client
        .from('customers')
        .insert(this.toCustomerDbRow(payload))
        .select('*')
        .single();
      if (error) throw error;
      const created = mapCustomerRow(data as CustomerRow);
      this.customers.update((list) => [created, ...list]);
      this.notify(`Cliente "${created.name}" guardado en CRM.`);
      return created;
    } catch (err) {
      console.error('[AdminDataService] Error creando cliente', err);
      this.error.set('No se pudo guardar el cliente.');
      return null;
    }
  }

  async updateCustomer(id: number, payload: CustomerPayload): Promise<Customer | null> {
    this.error.set(null);
    try {
      if (this.auth.isDemoMode()) {
        let updated: Customer | null = null;
        this.customers.update((list) =>
          list.map((c) => {
            if (c.id !== id) return c;
            updated = {
              ...c,
              name: payload.name.trim(),
              phone: payload.phone.trim(),
              instagram: payload.instagram?.trim() || undefined,
              neighborhood: payload.neighborhood?.trim() || undefined,
              address: payload.address?.trim() || undefined,
              segment: payload.segment,
              preferredSize: payload.preferredSize?.trim() || undefined,
              notes: payload.notes?.trim() || undefined,
              totalSpent: payload.totalSpent,
              ordersCount: payload.ordersCount
            };
            return updated;
          })
        );
        this.saveDemo(DEMO_CUSTOMERS_KEY, this.customers());
        if (updated) this.notify(`Cliente "${(updated as Customer).name}" actualizado.`);
        return updated;
      }

      const client = await this.auth.getAuthenticatedClient();
      const { data, error } = await client
        .from('customers')
        .update(this.toCustomerDbRow(payload))
        .eq('id', id)
        .select('*')
        .single();
      if (error) throw error;
      const updated = mapCustomerRow(data as CustomerRow);
      this.customers.update((list) => list.map((c) => (c.id === id ? updated : c)));
      this.notify(`Cliente "${updated.name}" actualizado.`);
      return updated;
    } catch (err) {
      console.error('[AdminDataService] Error actualizando cliente', err);
      this.error.set('No se pudo actualizar el cliente.');
      return null;
    }
  }

  async deleteCustomer(id: number): Promise<boolean> {
    this.error.set(null);
    try {
      if (this.auth.isDemoMode()) {
        this.customers.update((list) => list.filter((c) => c.id !== id));
        this.saveDemo(DEMO_CUSTOMERS_KEY, this.customers());
        this.notify('Cliente eliminado del CRM.');
        return true;
      }

      const client = await this.auth.getAuthenticatedClient();
      const { error } = await client.from('customers').delete().eq('id', id);
      if (error) throw error;
      this.customers.update((list) => list.filter((c) => c.id !== id));
      this.notify('Cliente eliminado del CRM.');
      return true;
    } catch (err) {
      console.error('[AdminDataService] Error eliminando cliente', err);
      this.error.set('No se pudo eliminar el cliente.');
      return false;
    }
  }

  // ==================== ESTUDIO DE CAJA ====================

  async createMovement(payload: CashMovementPayload): Promise<CashMovement | null> {
    this.error.set(null);
    try {
      if (this.auth.isDemoMode()) {
        const created: CashMovement = {
          id: this.nextId(this.movements()),
          type: payload.type,
          category: payload.category.trim().toUpperCase(),
          description: payload.description.trim(),
          amount: payload.amount,
          paymentMethod: payload.paymentMethod,
          customerId: payload.customerId,
          occurredAt: payload.occurredAt,
          createdAt: new Date().toISOString()
        };
        this.movements.update((list) => [created, ...list]);
        this.saveDemo(DEMO_CASH_KEY, this.movements());

        // Si es venta asociada a cliente, actualizar su historial en CRM
        if (created.type === 'INGRESO' && created.customerId) {
          this.customers.update((list) =>
            list.map((c) =>
              c.id === created.customerId
                ? {
                    ...c,
                    totalSpent: c.totalSpent + created.amount,
                    ordersCount: c.ordersCount + 1,
                    lastOrderAt: created.occurredAt
                  }
                : c
            )
          );
          this.saveDemo(DEMO_CUSTOMERS_KEY, this.customers());
        }

        this.notify(`Movimiento de ${created.type === 'INGRESO' ? 'ingreso' : 'egreso'} registrado.`);
        return created;
      }

      const client = await this.auth.getAuthenticatedClient();
      const { data, error } = await client
        .from('cash_movements')
        .insert({
          type: payload.type,
          category: payload.category.trim().toUpperCase(),
          description: payload.description.trim(),
          amount: payload.amount,
          payment_method: payload.paymentMethod,
          customer_id: payload.customerId,
          occurred_at: payload.occurredAt
        })
        .select('*')
        .single();
      if (error) throw error;
      const created = mapCashMovementRow(data as CashMovementRow);
      this.movements.update((list) => [created, ...list]);

      if (created.type === 'INGRESO' && created.customerId) {
        const target = this.customers().find((c) => c.id === created.customerId);
        if (target) {
          await client
            .from('customers')
            .update({
              total_spent: target.totalSpent + created.amount,
              orders_count: target.ordersCount + 1,
              last_order_at: created.occurredAt
            })
            .eq('id', target.id);
          this.customers.update((list) =>
            list.map((c) =>
              c.id === target.id
                ? {
                    ...c,
                    totalSpent: c.totalSpent + created.amount,
                    ordersCount: c.ordersCount + 1,
                    lastOrderAt: created.occurredAt
                  }
                : c
            )
          );
        }
      }

      this.notify('Movimiento registrado en Estudio de Caja.');
      return created;
    } catch (err) {
      console.error('[AdminDataService] Error registrando movimiento', err);
      this.error.set('No se pudo registrar el movimiento de caja.');
      return null;
    }
  }

  async deleteMovement(id: number): Promise<boolean> {
    this.error.set(null);
    try {
      if (this.auth.isDemoMode()) {
        this.movements.update((list) => list.filter((m) => m.id !== id));
        this.saveDemo(DEMO_CASH_KEY, this.movements());
        this.notify('Movimiento eliminado.');
        return true;
      }

      const client = await this.auth.getAuthenticatedClient();
      const { error } = await client.from('cash_movements').delete().eq('id', id);
      if (error) throw error;
      this.movements.update((list) => list.filter((m) => m.id !== id));
      this.notify('Movimiento eliminado.');
      return true;
    } catch (err) {
      console.error('[AdminDataService] Error eliminando movimiento', err);
      this.error.set('No se pudo eliminar el movimiento.');
      return false;
    }
  }

  // ==================== PROVEEDORES ====================

  async createSupplier(payload: SupplierPayload): Promise<Supplier | null> {
    this.error.set(null);
    try {
      if (this.auth.isDemoMode()) {
        const created: Supplier = {
          id: this.nextId(this.suppliers()),
          name: payload.name.trim().toUpperCase(),
          city: payload.city.trim() || 'Medellín',
          contactPhone: payload.contactPhone?.trim() || undefined,
          reliabilityPct: Math.min(100, Math.max(0, payload.reliabilityPct)),
          qualityRating: Math.min(5, Math.max(1, payload.qualityRating || 4.2)),
          suppliedCategories: payload.suppliedCategories.length ? payload.suppliedCategories : ['GENERAL'],
          leadTimeDays: Math.max(0, payload.leadTimeDays),
          shippingCost: Math.max(0, payload.shippingCost),
          minOrderUnits: Math.max(1, payload.minOrderUnits),
          priceFactor: payload.priceFactor > 0 ? payload.priceFactor : 1,
          specialty: payload.specialty?.trim() || undefined,
          notes: payload.notes?.trim() || undefined,
          createdAt: new Date().toISOString()
        };
        this.suppliers.update((list) => [created, ...list]);
        this.saveDemo(DEMO_SUPPLIERS_KEY, this.suppliers());
        this.notify(`Proveedor "${created.name}" agregado.`);
        return created;
      }

      const client = await this.auth.getAuthenticatedClient();
      const { data, error } = await client
        .from('suppliers')
        .insert({
          name: payload.name.trim().toUpperCase(),
          city: payload.city.trim() || 'Medellín',
          contact_phone: payload.contactPhone?.trim() || null,
          reliability_pct: payload.reliabilityPct,
          quality_rating: payload.qualityRating,
          supplied_categories: payload.suppliedCategories.join(', '),
          lead_time_days: payload.leadTimeDays,
          shipping_cost: payload.shippingCost,
          min_order_units: payload.minOrderUnits,
          price_factor: payload.priceFactor,
          specialty: payload.specialty?.trim() || null,
          notes: payload.notes?.trim() || null
        })
        .select('*')
        .single();
      if (error) throw error;
      const created = mapSupplierRow(data as SupplierRow);
      this.suppliers.update((list) => [created, ...list]);
      this.notify(`Proveedor "${created.name}" guardado.`);
      return created;
    } catch (err) {
      console.error('[AdminDataService] Error creando proveedor', err);
      this.error.set('No se pudo guardar el proveedor.');
      return null;
    }
  }

  async updateSupplier(id: number, payload: SupplierPayload): Promise<Supplier | null> {
    this.error.set(null);
    try {
      const normalizedCategories = payload.suppliedCategories.length ? payload.suppliedCategories : ['GENERAL'];
      if (this.auth.isDemoMode()) {
        let updated: Supplier | null = null;
        this.suppliers.update((list) =>
          list.map((s) => {
            if (s.id !== id) return s;
            updated = {
              ...s,
              name: payload.name.trim().toUpperCase(),
              city: payload.city.trim() || 'Medellín',
              contactPhone: payload.contactPhone?.trim() || undefined,
              reliabilityPct: Math.min(100, Math.max(0, payload.reliabilityPct)),
              qualityRating: Math.min(5, Math.max(1, payload.qualityRating || 4.2)),
              suppliedCategories: normalizedCategories,
              leadTimeDays: Math.max(0, payload.leadTimeDays),
              shippingCost: Math.max(0, payload.shippingCost),
              minOrderUnits: Math.max(1, payload.minOrderUnits),
              priceFactor: payload.priceFactor > 0 ? payload.priceFactor : 1,
              specialty: payload.specialty?.trim() || undefined,
              notes: payload.notes?.trim() || undefined
            };
            return updated;
          })
        );
        this.saveDemo(DEMO_SUPPLIERS_KEY, this.suppliers());
        if (updated) this.notify(`Proveedor "${(updated as Supplier).name}" actualizado.`);
        return updated;
      }

      const client = await this.auth.getAuthenticatedClient();
      const { data, error } = await client
        .from('suppliers')
        .update({
          name: payload.name.trim().toUpperCase(),
          city: payload.city.trim() || 'Medellín',
          contact_phone: payload.contactPhone?.trim() || null,
          reliability_pct: payload.reliabilityPct,
          quality_rating: payload.qualityRating,
          supplied_categories: normalizedCategories.join(', '),
          lead_time_days: payload.leadTimeDays,
          shipping_cost: payload.shippingCost,
          min_order_units: payload.minOrderUnits,
          price_factor: payload.priceFactor,
          specialty: payload.specialty?.trim() || null,
          notes: payload.notes?.trim() || null
        })
        .eq('id', id)
        .select('*')
        .single();
      if (error) throw error;
      const updated = mapSupplierRow(data as SupplierRow);
      this.suppliers.update((list) => list.map((s) => (s.id === id ? updated : s)));
      this.notify(`Proveedor "${updated.name}" actualizado.`);
      return updated;
    } catch (err) {
      console.error('[AdminDataService] Error actualizando proveedor', err);
      this.error.set('No se pudo actualizar el proveedor.');
      return null;
    }
  }

  async deleteSupplier(id: number): Promise<boolean> {
    this.error.set(null);
    try {
      if (this.auth.isDemoMode()) {
        this.suppliers.update((list) => list.filter((s) => s.id !== id));
        this.saveDemo(DEMO_SUPPLIERS_KEY, this.suppliers());
        this.notify('Proveedor eliminado.');
        return true;
      }

      const client = await this.auth.getAuthenticatedClient();
      const { error } = await client.from('suppliers').delete().eq('id', id);
      if (error) throw error;
      this.suppliers.update((list) => list.filter((s) => s.id !== id));
      this.notify('Proveedor eliminado.');
      return true;
    } catch (err) {
      console.error('[AdminDataService] Error eliminando proveedor', err);
      this.error.set('No se pudo eliminar el proveedor.');
      return false;
    }
  }

  private notify(msg: string): void {
    this.toast.set(msg);
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toast.set(null), 2600);
  }

  private syncStorefrontDemo(): void {
    if (this.storefront.usingDemoData()) {
      this.storefront.products.set(this.products().filter((p) => p.available));
    }
  }

  private toProductDbRow(p: ProductPayload): Record<string, unknown> {
    return {
      name: p.name.trim(),
      description: p.description?.trim() || null,
      price: p.price,
      cost_price: p.costPrice,
      stock_quantity: Math.max(0, Math.floor(p.stockQuantity)),
      category: p.category.trim().toUpperCase() || 'GENERAL',
      sizes: parseSizes(p.sizes).join(', '),
      image_url: p.imageUrl.trim() || '/assets/products/drop-1.svg',
      available: p.available,
      featured: p.featured,
      stock_type: p.stockType,
      delivery_time: p.deliveryTime.trim() || null,
      badge: p.badge?.trim() || null,
      tagline: p.tagline?.trim() || null,
      symbol: p.symbol?.trim() || '$$',
      brand_name: p.brandName?.trim() || null,
      quality_label: p.qualityLabel?.trim() || null,
      supplier_code: p.supplierCode?.trim() || null
    };
  }

  private toCustomerDbRow(c: CustomerPayload): Record<string, unknown> {
    return {
      name: c.name.trim(),
      phone: c.phone.trim(),
      instagram: c.instagram?.trim() || null,
      neighborhood: c.neighborhood?.trim() || null,
      address: c.address?.trim() || null,
      segment: c.segment,
      preferred_size: c.preferredSize?.trim() || null,
      notes: c.notes?.trim() || null,
      total_spent: c.totalSpent,
      orders_count: c.ordersCount
    };
  }

  private nextId(list: readonly { id: number }[]): number {
    return list.reduce((max, item) => Math.max(max, item.id), 0) + 1;
  }

  private readDemo<T>(key: string, fallback: T[]): T[] {
    try {
      if (typeof localStorage === 'undefined') return [...fallback];
      const raw = localStorage.getItem(key);
      if (!raw) return [...fallback];
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as T[]) : [...fallback];
    } catch {
      return [...fallback];
    }
  }

  private saveDemo<T>(key: string, data: T[]): void {
    try {
      if (typeof localStorage !== 'undefined') localStorage.setItem(key, JSON.stringify(data));
    } catch {
      /* ignore */
    }
  }
}
