import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { calculatePricing } from '../../core/models/admin.model';
import { PricePipe } from '../../core/pipes/price.pipe';
import { AdminDataService } from '../../core/services/admin-data.service';

@Component({
  selector: 'app-admin-pricing-engine',
  standalone: true,
  imports: [PricePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <!-- Panel de variables de costeo -->
      <section class="rounded-2xl border border-white/10 bg-[#12151e] p-5 lg:col-span-7">
        <div class="mb-4 border-b border-white/10 pb-3">
          <p class="font-mono text-[10px] uppercase tracking-widest text-[var(--accent-secondary)]">// RENTABILIDAD EN COP</p>
          <h3 class="font-display text-3xl tracking-wider text-white">MOTOR DE PRECIOS</h3>
        </div>

        <!-- Selector opcional de prenda del inventario -->
        <label class="mb-4 flex flex-col gap-1.5 font-mono text-[11px] uppercase text-zinc-300">
          Cargar prenda del catálogo (opcional)
          <select
            [value]="selectedProductId() ?? ''"
            (change)="selectProduct($any($event.target).value)"
            class="rounded-lg border border-white/15 bg-[#0d1017] px-3 py-2.5 text-xs text-white focus:border-[var(--accent-primary)] focus:outline-none"
          >
            <option value="">— Simulación libre (sin vincular prenda) —</option>
            @for (p of data.products(); track p.id) {
              <option [value]="p.id">{{ p.name }} (Actual: {{ p.price | price }})</option>
            }
          </select>
        </label>

        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
            Costo base prenda (COP)
            <input
              type="number"
              min="0"
              step="1000"
              [value]="baseCost()"
              (input)="baseCost.set(toNum($event))"
              class="rounded-lg border border-white/10 bg-[#0d1017] px-3 py-2.5 text-xs text-white focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </label>

          <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
            Empaque / Stickers / Etiqueta (COP)
            <input
              type="number"
              min="0"
              step="500"
              [value]="packagingCost()"
              (input)="packagingCost.set(toNum($event))"
              class="rounded-lg border border-white/10 bg-[#0d1017] px-3 py-2.5 text-xs text-white focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </label>

          <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
            Subsidio envío / Domicilio (COP)
            <input
              type="number"
              min="0"
              step="1000"
              [value]="shippingSubsidy()"
              (input)="shippingSubsidy.set(toNum($event))"
              class="rounded-lg border border-white/10 bg-[#0d1017] px-3 py-2.5 text-xs text-white focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </label>

          <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
            Comisión pasarela / banco (%)
            <input
              type="number"
              min="0"
              max="30"
              step="0.5"
              [value]="paymentFeePct()"
              (input)="paymentFeePct.set(toNum($event))"
              class="rounded-lg border border-white/10 bg-[#0d1017] px-3 py-2.5 text-xs text-white focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </label>

          <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
            Margen neto objetivo: <strong class="text-[var(--accent-secondary)]">{{ targetMarginPct() }}%</strong>
            <input
              type="range"
              min="15"
              max="75"
              step="1"
              [value]="targetMarginPct()"
              (input)="targetMarginPct.set(toNum($event))"
              class="mt-1.5 accent-[var(--accent-primary)]"
            />
          </label>

          <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
            Redondeo psicológico COP
            <select
              [value]="roundingStep()"
              (change)="roundingStep.set(toNum($event))"
              class="rounded-lg border border-white/10 bg-[#0d1017] px-3 py-2.5 text-xs text-white focus:border-[var(--accent-primary)] focus:outline-none"
            >
              <option [value]="1000">Múltiplos de $1.000</option>
              <option [value]="5000">Múltiplos de $5.000 (Recomendado)</option>
              <option [value]="10000">Múltiplos de $10.000</option>
            </select>
          </label>
        </div>

        <!-- Simulador de Promoción -->
        <div class="mt-5 rounded-xl border border-white/10 bg-[#0d1017] p-4">
          <div class="flex items-center justify-between font-mono text-xs">
            <span class="uppercase text-zinc-300">Simulador Descuento / Promo de Barrio</span>
            <strong class="text-[var(--accent-secondary)]">-{{ promoDiscountPct() }}%</strong>
          </div>
          <input
            type="range"
            min="0"
            max="40"
            step="5"
            [value]="promoDiscountPct()"
            (input)="promoDiscountPct.set(toNum($event))"
            class="mt-2 w-full accent-[#10b981]"
          />
          <div class="mt-2 flex flex-wrap gap-2">
            @for (pct of [0, 10, 15, 20, 30]; track pct) {
              <button
                type="button"
                (click)="promoDiscountPct.set(pct)"
                class="rounded border px-2.5 py-1 font-mono text-[10px] font-bold"
                [class]="promoDiscountPct() === pct
                  ? 'border-[#10b981] bg-[#10b981] text-black'
                  : 'border-white/15 text-zinc-400 hover:text-white'"
              >
                {{ pct === 0 ? 'SIN PROMO' : '-' + pct + '%' }}
              </button>
            }
          </div>
        </div>
      </section>

      <!-- Resultado en vivo + Aplicar al catálogo -->
      <section class="flex flex-col justify-between gap-4 rounded-2xl border border-[var(--accent-primary)]/40 bg-[#0d1017] p-5 lg:col-span-5">
        <div>
          <p class="font-mono text-[10px] uppercase tracking-widest text-[#10b981]">// PVP RECOMENDADO</p>
          <p class="mt-1 font-display text-5xl tracking-wider text-[var(--accent-secondary)] sm:text-6xl">
            {{ result().suggestedPrice | price }}
          </p>

          <div class="mt-4 space-y-2.5 border-y border-white/10 py-4 font-mono text-xs">
            <div class="flex justify-between">
              <span class="text-zinc-400">Costo directo total</span>
              <span class="text-white">{{ result().totalDirectCost | price }}</span>
            </div>
            <div class="flex justify-between">
              <span class="text-zinc-400">Comisión pasarela ({{ paymentFeePct() }}%)</span>
              <span class="text-zinc-300">{{ result().paymentFeeAmount | price }}</span>
            </div>
            <div class="flex justify-between">
              <span class="text-zinc-400">Utilidad neta / unidad</span>
              <span class="font-bold text-[#34d399]">{{ result().netProfit | price }}</span>
            </div>
            <div class="flex justify-between">
              <span class="text-zinc-400">Margen neto real</span>
              <span
                class="rounded px-2 py-0.5 font-bold"
                [class]="result().isHealthyMargin ? 'bg-[#10b981]/20 text-[#34d399]' : 'bg-red-500/20 text-red-300'"
              >
                {{ result().realMarginPct.toFixed(1) }}%
              </span>
            </div>
          </div>

          @if (promoDiscountPct() > 0) {
            <div class="mt-4 rounded-xl border border-white/10 bg-[#12151e] p-3.5 font-mono text-xs">
              <p class="text-[10px] uppercase tracking-wider text-[var(--accent-secondary)]">
                CON PROMO -{{ promoDiscountPct() }}%
              </p>
              <div class="mt-2 flex items-baseline justify-between">
                <span class="text-lg font-bold text-white">{{ result().promoPrice | price }}</span>
                <span
                  class="text-xs font-bold"
                  [class]="result().isPromoHealthy ? 'text-[#34d399]' : 'text-red-400'"
                >
                  Ganancia: {{ result().promoNetProfit | price }} ({{ result().promoMarginPct.toFixed(1) }}%)
                </span>
              </div>
              @if (!result().isPromoHealthy) {
                <p class="mt-1.5 text-[10px] text-red-400">
                  ⚠ Alerta: este descuento baja tu margen por debajo del 15%.
                </p>
              }
            </div>
          }
        </div>

        <div class="flex flex-col gap-2 pt-2">
          <button
            type="button"
            (click)="applyToProduct()"
            [disabled]="!selectedProductId() || applying() || result().suggestedPrice <= 0"
            class="w-full rounded-xl bg-[var(--accent-primary)] px-4 py-3 font-mono text-xs font-bold uppercase tracking-wider text-white transition-colors hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {{ applying() ? 'ACTUALIZANDO...' : 'APLICAR PRECIO Y COSTO A LA PRENDA' }}
          </button>
          @if (!selectedProductId()) {
            <p class="text-center font-mono text-[10px] text-zinc-500">
              Selecciona una prenda arriba para aplicar el nuevo precio al catálogo.
            </p>
          }
        </div>
      </section>
    </div>
  `
})
export class AdminPricingEngineComponent {
  readonly data = inject(AdminDataService);

  readonly selectedProductId = signal<number | null>(null);
  readonly baseCost = signal(45000);
  readonly packagingCost = signal(4000);
  readonly shippingSubsidy = signal(0);
  readonly paymentFeePct = signal(3);
  readonly targetMarginPct = signal(45);
  readonly promoDiscountPct = signal(10);
  readonly roundingStep = signal(5000);
  readonly applying = signal(false);

  readonly result = computed(() =>
    calculatePricing({
      baseCost: this.baseCost(),
      packagingCost: this.packagingCost(),
      shippingSubsidy: this.shippingSubsidy(),
      paymentFeePct: this.paymentFeePct(),
      targetMarginPct: this.targetMarginPct(),
      promoDiscountPct: this.promoDiscountPct(),
      roundingStep: this.roundingStep()
    })
  );

  toNum(event: Event): number {
    const v = Number((event.target as HTMLInputElement).value);
    return Number.isFinite(v) ? v : 0;
  }

  selectProduct(rawId: string): void {
    const id = Number(rawId);
    if (!id) {
      this.selectedProductId.set(null);
      return;
    }
    this.selectedProductId.set(id);
    const found = this.data.products().find((p) => p.id === id);
    if (found) {
      this.baseCost.set(found.costPrice ?? Math.round(found.price * 0.45));
    }
  }

  async applyToProduct(): Promise<void> {
    const id = this.selectedProductId();
    if (!id || this.applying()) return;
    this.applying.set(true);
    await this.data.updateProductPricing(id, this.result().suggestedPrice, this.baseCost());
    this.applying.set(false);
  }
}
