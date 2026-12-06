import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';
import { BRAND_CONFIG } from '../config/brand.config';
import { CartItem, OrderCheckoutForm, Product } from '../models/product.model';
import { formatPrice } from '../utils/format-price';

/** Elimina saltos de línea o espacios repetidos para evitar inyección de líneas en WhatsApp. */
function clean(value: string | null | undefined): string {
  return (value ?? '').replace(/\s+/g, ' ').trim();
}

export function formatStockTag(product: Pick<Product, 'stockType' | 'deliveryTime'>): string {
  if (product.stockType === 'BAJO_PEDIDO') {
    const time = clean(product.deliveryTime) || BRAND_CONFIG.stockLabels.defaultOnOrderDelivery;
    return `${BRAND_CONFIG.stockLabels.whatsappOnOrderTagPrefix} - ${time}]`;
  }
  return BRAND_CONFIG.stockLabels.whatsappInStoreTag;
}

export function isInAppOrMobileBrowser(
  userAgent: string = typeof navigator !== 'undefined' ? navigator.userAgent : ''
): boolean {
  return /Instagram|FBAN|FBAV|FB_IAB|TikTok|BytedanceWebview|Line\/|Android|iPhone|iPad|iPod/i.test(userAgent);
}

@Injectable({ providedIn: 'root' })
export class WhatsappService {
  /** Número destino solo con dígitos (wa.me no admite +, espacios ni guiones). */
  get targetNumber(): string {
    return environment.whatsappNumber.replace(/\D/g, '');
  }

  buildDirectChatUrl(prefill?: string): string {
    const base = `https://wa.me/${this.targetNumber}`;
    return prefill ? `${base}?text=${encodeURIComponent(prefill)}` : base;
  }

  buildMessage(form: OrderCheckoutForm, items: CartItem[], total: number): string {
    const address = clean(form.address);
    const notes = clean(form.notes);
    const deliveryLabel =
      form.deliveryMode === 'DOMICILIO'
        ? BRAND_CONFIG.cart.deliveryLabel
        : BRAND_CONFIG.cart.pickupLabel;

    const lines = [
      `🔥 *NUEVO PEDIDO - ${BRAND_CONFIG.name}*`,
      '',
      `👤 *Cliente:* ${clean(form.customerName)}`,
      `📦 *Modalidad:* ${deliveryLabel}`
    ];

    if (form.deliveryMode === 'DOMICILIO' && address) {
      lines.push(`📍 *Dirección / Barrio:* ${address}`);
    }

    lines.push(
      '',
      '👕 *PRENDAS:*',
      ...items.map((item) => {
        const tag = formatStockTag(item.product);
        const subtotalCents = Math.round(item.product.price * 100) * item.quantity;
        const subtotal = formatPrice(subtotalCents / 100);
        return `• ${item.quantity}x ${item.product.name} (Talla: ${item.selectedSize}) ${tag} — ${subtotal}`;
      }),
      '',
      `💰 *TOTAL ESTIMADO: ${formatPrice(total)}*`
    );

    if (notes) {
      lines.push('', `📝 *Notas:* ${notes}`);
    }

    lines.push('', '_Sujeto a confirmación final de stock y precio en tienda._');

    return lines.join('\n');
  }

  buildWhatsAppUrl(form: OrderCheckoutForm, items: CartItem[], total: number): string {
    const base = `https://wa.me/${this.targetNumber}?text=`;
    const fullUrl = `${base}${encodeURIComponent(this.buildMessage(form, items, total))}`;
    if (fullUrl.length <= 3500) return fullUrl;

    const compact = [
      `🔥 *NUEVO PEDIDO - ${BRAND_CONFIG.name}*`,
      `👤 *Cliente:* ${clean(form.customerName)}`,
      `📦 *Modalidad:* ${form.deliveryMode === 'DOMICILIO' ? BRAND_CONFIG.cart.deliveryLabel : BRAND_CONFIG.cart.pickupLabel}`,
      ...(form.deliveryMode === 'DOMICILIO' && clean(form.address) ? [`📍 *Dirección:* ${clean(form.address)}`] : []),
      `👕 *Resumen:* ${items.reduce((a, i) => a + i.quantity, 0)} prendas (${items.length} refs.)`,
      `💰 *TOTAL ESTIMADO: ${formatPrice(total)}*`,
      '',
      '_Pedido extenso: te paso el detalle completo por aquí._'
    ].join('\n');
    return `${base}${encodeURIComponent(compact)}`;
  }

  /**
   * Navegación segura para Instagram In-App Browser y móviles:
   * - En In-App Browser / móvil usa navegación directa (`window.location.href`) para evitar bloqueos de popups.
   * - En escritorio intenta nueva pestaña con fallback a navegación directa.
   */
  openOrder(form: OrderCheckoutForm, items: CartItem[], total: number): string {
    const url = this.buildWhatsAppUrl(form, items, total);
    if (isInAppOrMobileBrowser()) {
      this.navigateDirect(url);
      return url;
    }
    const win = window.open(url, '_blank');
    if (win) {
      win.opener = null;
    } else {
      this.navigateDirect(url);
    }
    return url;
  }

  /** Respaldo infalible para copiar el pedido cuando el WebView restringe enlaces externos. */
  async copyOrderMessage(form: OrderCheckoutForm, items: CartItem[], total: number): Promise<boolean> {
    const text = this.buildMessage(form, items, total);
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // Fallback manual para WebViews restringidos.
    }

    if (typeof document === 'undefined') return false;
    try {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(area);
      return copied;
    } catch {
      return false;
    }
  }

  protected navigateDirect(url: string): void {
    window.location.href = url;
  }
}
