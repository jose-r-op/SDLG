import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { SAMPLE_PURCHASE_PLAN } from '../../core/data/demo-admin-data';
import {
  CategorySupplierRecommendation,
  PurchasePlanLine,
  SupplierPortfolioStudy,
  buildExcelTemplateCsv,
  evaluateRestockPortfolio,
  parsePurchaseSheet,
  recommendBestSupplierForCategory
} from '../../core/models/supplier-study.model';
import { PricePipe } from '../../core/pipes/price.pipe';
import { AdminDataService } from '../../core/services/admin-data.service';

@Component({
  selector: 'app-admin-suppliers-study',
  standalone: true,
  imports: [ReactiveFormsModule, PricePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col gap-6">
      <!-- Cabecera + Saldo disponible en Caja -->
      <div class="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p class="font-mono text-[10px] uppercase tracking-widest text-[var(--accent-secondary)]">
            // ESTUDIO DE CARTERA ANTES DE SURTIR
          </p>
          <h3 class="font-display text-3xl tracking-wider text-white sm:text-4xl">
            PROVEEDORES &amp; SIMULADOR EXCEL
          </h3>
          <p class="mt-1 font-mono text-xs text-zinc-400">
            Sube o pega tu archivo de Excel de posibles compras, compara proveedores por probabilidad y verifica si tu caja aguanta el surtido.
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            (click)="downloadTemplate()"
            class="rounded-lg border border-white/15 bg-[#12151e] px-3 py-2 font-mono text-[11px] font-bold uppercase text-zinc-200 hover:border-[var(--accent-primary)] hover:text-[var(--accent-secondary)]"
          >
            ⬇ PLANTILLA EXCEL (.CSV)
          </button>

          <label class="cursor-pointer rounded-lg bg-[var(--accent-primary)] px-3.5 py-2 font-mono text-[11px] font-bold uppercase text-white hover:opacity-90">
            ⬆ SUBIR EXCEL / CSV
            <input type="file" accept=".csv,.tsv,.txt" class="hidden" (change)="onSheetFileSelected($event)" />
          </label>

          <button
            type="button"
            (click)="pasteOpen.set(!pasteOpen())"
            class="rounded-lg border border-[#10b981]/40 bg-[#10b981]/10 px-3 py-2 font-mono text-[11px] font-bold uppercase text-[#34d399] hover:bg-[#10b981] hover:text-black"
          >
            {{ pasteOpen() ? 'CERRAR PEGADO' : '📋 PEGAR DE EXCEL' }}
          </button>
        </div>
      </div>

      <!-- Pegar directo desde Excel -->
      @if (pasteOpen()) {
        <div class="rounded-2xl border border-[#10b981]/40 bg-[#12151e] p-4">
          <p class="mb-2 font-mono text-xs text-zinc-300">
            Copia las filas en Excel (columnas: <strong class="text-[var(--accent-secondary)]">Prenda | Cantidad | CostoUnitario | Categoría | Tallas</strong>) y pégalas aquí:
          </p>
          <textarea
            rows="4"
            [value]="pasteText()"
            (input)="pasteText.set($any($event.target).value)"
            placeholder="TEE OVERSIZE 280GSM&#9;12&#9;38000&#9;CAMISETAS&#9;S, M, L, XL"
            class="w-full rounded-lg border border-white/10 bg-[#0d1017] p-3 font-mono text-xs text-white placeholder-zinc-600 focus:border-[#10b981] focus:outline-none"
          ></textarea>
          <div class="mt-2.5 flex flex-wrap items-center justify-between gap-2">
            <span class="font-mono text-[11px] text-zinc-400">
              {{ importFeedback() || 'Soporta separadores de tabulación, punto y coma (;) o coma (,).' }}
            </span>
            <button
              type="button"
              (click)="importFromPaste()"
              class="rounded-lg bg-[#10b981] px-4 py-2 font-mono text-xs font-bold uppercase text-black hover:bg-[#22c55e]"
            >
              CARGAR FILAS AL ESTUDIO
            </button>
          </div>
        </div>
      }

      <!-- Parámetros del Estudio de Cartera y Precios -->
      <div class="grid grid-cols-2 gap-3 rounded-2xl border border-white/10 bg-[#12151e] p-4 lg:grid-cols-5">
        <label class="flex flex-col gap-1 font-mono text-[10px] uppercase text-zinc-400">
          Caja disponible (Estudio Caja: {{ cashFromLedger() | price }})
          <input
            type="number"
            min="0"
            step="50000"
            [value]="effectiveCash()"
            (input)="customCashBudget.set(toNum($event))"
            class="rounded-lg border border-white/15 bg-[#0d1017] px-2.5 py-2 text-xs font-bold text-[#34d399] focus:border-[var(--accent-primary)] focus:outline-none"
          />
        </label>

        <label class="flex flex-col gap-1 font-mono text-[10px] uppercase text-zinc-400">
          Margen objetivo (%)
          <input
            type="number"
            min="15"
            max="75"
            [value]="targetMarginPct()"
            (input)="targetMarginPct.set(toNum($event))"
            class="rounded-lg border border-white/15 bg-[#0d1017] px-2.5 py-2 text-xs font-bold text-[var(--accent-secondary)] focus:border-[var(--accent-primary)] focus:outline-none"
          />
        </label>

        <label class="flex flex-col gap-1 font-mono text-[10px] uppercase text-zinc-400">
          Empaque / prenda (COP)
          <input
            type="number"
            min="0"
            step="500"
            [value]="packagingPerUnit()"
            (input)="packagingPerUnit.set(toNum($event))"
            class="rounded-lg border border-white/15 bg-[#0d1017] px-2.5 py-2 text-xs text-white focus:border-[var(--accent-primary)] focus:outline-none"
          />
        </label>

        <label class="flex flex-col gap-1 font-mono text-[10px] uppercase text-zinc-400">
          Comisión pago (%)
          <input
            type="number"
            min="0"
            max="20"
            step="0.5"
            [value]="paymentFeePct()"
            (input)="paymentFeePct.set(toNum($event))"
            class="rounded-lg border border-white/15 bg-[#0d1017] px-2.5 py-2 text-xs text-white focus:border-[var(--accent-primary)] focus:outline-none"
          />
        </label>

        <label class="col-span-2 flex flex-col gap-1 font-mono text-[10px] uppercase text-zinc-400 lg:col-span-1">
          Redondeo PVP
          <select
            [value]="roundingStep()"
            (change)="roundingStep.set(toNum($event))"
            class="rounded-lg border border-white/15 bg-[#0d1017] px-2.5 py-2 text-xs text-white focus:border-[var(--accent-primary)] focus:outline-none"
          >
            <option [value]="1000">$1.000</option>
            <option [value]="5000">$5.000</option>
            <option [value]="10000">$10.000</option>
          </select>
        </label>
      </div>

      <!-- KPIs de Cartera del Proveedor Seleccionado -->
      @if (activeStudy(); as st) {
        <div class="rounded-2xl border p-4 sm:p-5" [class]="riskFrameClass(st)">
          <div class="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
            <div>
              <p class="font-mono text-[10px] uppercase tracking-widest text-zinc-400">
                PROVEEDOR EN ESTUDIO · {{ st.supplier.city }} · CONFIABILIDAD {{ st.supplier.reliabilityPct }}%
              </p>
              <h4 class="font-display text-2xl tracking-wider text-white sm:text-3xl">
                {{ st.supplier.name }}
              </h4>
            </div>

            <div class="flex flex-wrap items-center gap-2 font-mono text-xs">
              <span class="rounded-lg border border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/15 px-3 py-1 font-bold text-[var(--accent-secondary)]">
                SCORE: {{ st.confidenceScore }}/100
              </span>
              <span class="rounded-lg px-3 py-1 font-bold uppercase" [class]="riskBadgeClass(st)">
                {{ riskLabel(st) }}
              </span>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-3 font-mono lg:grid-cols-5">
            <div class="rounded-xl bg-[#0d1017] p-3">
              <p class="text-[10px] uppercase text-zinc-400">Inversión Total ({{ st.totalUnits }} uds)</p>
              <p class="mt-1 text-base font-bold text-white">{{ st.totalInvestment | price }}</p>
              <p class="text-[10px] text-zinc-500">Flete: {{ st.shippingCost | price }}</p>
            </div>

            <div class="rounded-xl bg-[#0d1017] p-3">
              <p class="text-[10px] uppercase text-zinc-400">Caja Libre Tras Compra</p>
              <p
                class="mt-1 text-base font-bold"
                [class]="st.cashRemainingAfterBuy >= 0 ? 'text-[#34d399]' : 'text-red-400'"
              >
                {{ st.cashRemainingAfterBuy | price }}
              </p>
              <p class="text-[10px] text-zinc-500">Usa {{ st.cashUtilizationPct }}% de caja</p>
            </div>

            <div class="rounded-xl bg-[#0d1017] p-3">
              <p class="text-[10px] uppercase text-zinc-400">Venta Proyectada (100%)</p>
              <p class="mt-1 text-base font-bold text-[var(--accent-secondary)]">{{ st.projectedRevenue | price }}</p>
              <p class="text-[10px] text-zinc-500">ROI: +{{ st.projectedRoiPct.toFixed(0) }}%</p>
            </div>

            <div class="rounded-xl bg-[#0d1017] p-3">
              <p class="text-[10px] uppercase text-zinc-400">Utilidad Neta Proyectada</p>
              <p class="mt-1 text-base font-bold text-[#34d399]">{{ st.projectedNetProfit | price }}</p>
              <p class="text-[10px] text-zinc-500">Al 70%: {{ st.conservativeNetProfit | price }}</p>
            </div>

            <div class="col-span-2 rounded-xl bg-[#0d1017] p-3 lg:col-span-1">
              <p class="text-[10px] uppercase text-zinc-400">Punto de Equilibrio</p>
              <p class="mt-1 text-base font-bold text-white">{{ st.breakEvenUnits }} prendas</p>
              <p class="text-[10px] text-zinc-500">
                {{ st.meetsMinOrder ? 'Cumple mínimo (' + st.supplier.minOrderUnits + ')' : 'Faltan uds p/ mínimo (' + st.supplier.minOrderUnits + ')' }}
              </p>
            </div>
          </div>
        </div>
      }

      <!-- Recomendador Inteligente por Insumo / Categoría -->
      @if (categoryRecommendations().length) {
        <section class="rounded-2xl border border-sky-400/30 bg-[#0d121d] p-4 sm:p-5">
          <p class="font-mono text-[10px] uppercase tracking-widest text-sky-400">
            // RECOMENDADOR INTELIGENTE POR INSUMO (CALIDAD + RAPIDEZ + PRECIO)
          </p>
          <div class="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
            @for (rec of categoryRecommendations(); track rec.category) {
              <button
                type="button"
                (click)="selectedSupplierId.set(rec.bestSupplier.id)"
                class="rounded-xl border border-white/10 bg-[#12151e] p-3 text-left transition-colors hover:border-sky-400"
              >
                <div class="flex items-center justify-between gap-2">
                  <span class="rounded bg-sky-500/20 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-sky-300">
                    {{ rec.category }}
                  </span>
                  <span class="font-mono text-[10px] font-bold text-white">★ {{ rec.bestSupplier.qualityRating.toFixed(1) }}/5</span>
                </div>
                <p class="mt-2 truncate font-mono text-xs font-bold text-white">{{ rec.bestSupplier.name }}</p>
                <p class="mt-1 font-mono text-[10px] text-zinc-400">{{ rec.reason }}</p>
              </button>
            }
          </div>
        </section>
      }

      <!-- Comparador Multi-Proveedor (Ranking de probabilidad y rentabilidad) -->
      <section class="rounded-2xl border border-white/10 bg-[#12151e] p-4 sm:p-5">
        <div class="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 class="font-mono text-xs font-bold uppercase tracking-widest text-[var(--accent-secondary)]">
              // COMPARADOR DE PROVEEDORES (MISMO SURTIDO)
            </h4>
            <p class="font-mono text-[11px] text-zinc-400">
              Toca un proveedor para ver su proyección prenda por prenda y precios de venta sugeridos.
            </p>
          </div>
          <button
            type="button"
            (click)="supplierFormOpen.set(!supplierFormOpen())"
            class="rounded-lg border border-white/15 bg-[#0d1017] px-3 py-1.5 font-mono text-[11px] font-bold uppercase text-[var(--accent-secondary)] hover:border-[var(--accent-primary)]"
          >
            {{ supplierFormOpen() ? 'CERRAR' : '+ NUEVO PROVEEDOR' }}
          </button>
        </div>

        @if (supplierFormOpen()) {
          <form
            [formGroup]="supplierForm"
            (ngSubmit)="addSupplier()"
            class="mb-4 grid grid-cols-1 gap-3 rounded-xl border border-[var(--accent-primary)]/30 bg-[#0d1017] p-4 sm:grid-cols-2 lg:grid-cols-4"
            novalidate
          >
            <label class="flex flex-col gap-1 font-mono text-[10px] uppercase text-zinc-300">
              Nombre proveedor *
              <input formControlName="name" placeholder="TALLER MEDELLÍN..." class="rounded border border-white/15 bg-[#12151e] px-2.5 py-2 text-xs text-white" />
            </label>
            <label class="flex flex-col gap-1 font-mono text-[10px] uppercase text-zinc-300">
              Ciudad
              <input formControlName="city" placeholder="Medellín" class="rounded border border-white/15 bg-[#12151e] px-2.5 py-2 text-xs text-white" />
            </label>
            <label class="flex flex-col gap-1 font-mono text-[10px] uppercase text-zinc-300">
              Probabilidad / Confiabilidad (%)
              <input type="number" min="0" max="100" formControlName="reliabilityPct" class="rounded border border-white/15 bg-[#12151e] px-2.5 py-2 text-xs text-white" />
            </label>
            <label class="flex flex-col gap-1 font-mono text-[10px] uppercase text-zinc-300">
              Entrega (días)
              <input type="number" min="0" formControlName="leadTimeDays" class="rounded border border-white/15 bg-[#12151e] px-2.5 py-2 text-xs text-white" />
            </label>
            <label class="flex flex-col gap-1 font-mono text-[10px] uppercase text-zinc-300">
              Flete / Envío (COP)
              <input type="number" min="0" step="1000" formControlName="shippingCost" class="rounded border border-white/15 bg-[#12151e] px-2.5 py-2 text-xs text-white" />
            </label>
            <label class="flex flex-col gap-1 font-mono text-[10px] uppercase text-zinc-300">
              Pedido mínimo (uds)
              <input type="number" min="1" formControlName="minOrderUnits" class="rounded border border-white/15 bg-[#12151e] px-2.5 py-2 text-xs text-white" />
            </label>
            <label class="flex flex-col gap-1 font-mono text-[10px] uppercase text-zinc-300">
              Factor precio (ej. 0.95 = -5%)
              <input type="number" min="0.5" max="2" step="0.01" formControlName="priceFactor" class="rounded border border-white/15 bg-[#12151e] px-2.5 py-2 text-xs text-white" />
            </label>
            <label class="flex flex-col gap-1 font-mono text-[10px] uppercase text-zinc-300">
              Insumos / Categorías (coma)
              <input formControlName="suppliedCategories" placeholder="ZAPATOS, GORRAS..." class="rounded border border-white/15 bg-[#12151e] px-2.5 py-2 text-xs text-white" />
            </label>
            <label class="flex flex-col gap-1 font-mono text-[10px] uppercase text-zinc-300">
              Calidad (1.0 a 5.0)
              <input type="number" min="1" max="5" step="0.1" formControlName="qualityRating" class="rounded border border-white/15 bg-[#12151e] px-2.5 py-2 text-xs text-white" />
            </label>
            <div class="flex items-end">
              <button
                type="submit"
                class="w-full rounded-lg bg-[#10b981] px-3 py-2 font-mono text-xs font-bold uppercase text-black hover:bg-[#22c55e]"
              >
                GUARDAR PROVEEDOR
              </button>
            </div>
          </form>
        }

        <div class="overflow-x-auto">
          <table class="w-full min-w-[720px] text-left font-mono text-xs">
            <thead class="border-b border-white/10 text-[10px] uppercase text-zinc-400">
              <tr>
                <th class="py-2 pr-3">Proveedor</th>
                <th class="px-2 py-2">Probabilidad</th>
                <th class="px-2 py-2">Entrega</th>
                <th class="px-2 py-2 text-right">Inversión</th>
                <th class="px-2 py-2 text-right">Utilidad Est.</th>
                <th class="px-2 py-2 text-center">Score</th>
                <th class="py-2 pl-2 text-right">Acción</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-white/5">
              @for (st of rankedStudies(); track st.supplier.id) {
                <tr
                  (click)="selectedSupplierId.set(st.supplier.id)"
                  class="cursor-pointer transition-colors"
                  [class]="activeStudy()?.supplier?.id === st.supplier.id ? 'bg-[var(--accent-primary)]/10' : 'hover:bg-white/[0.03]'"
                >
                  <td class="py-2.5 pr-3">
                    <p class="font-bold text-white">{{ st.supplier.name }}</p>
                    <p class="text-[10px] text-zinc-400">
                      {{ st.supplier.city }} · ★{{ st.supplier.qualityRating.toFixed(1) }} · {{ st.supplier.suppliedCategories.join(', ') }}
                    </p>
                  </td>
                  <td class="px-2 py-2.5">
                    <span
                      class="rounded px-2 py-0.5 text-[10px] font-bold"
                      [class]="st.supplier.reliabilityPct >= 85 ? 'bg-[#10b981]/20 text-[#34d399]' : 'bg-[var(--accent-primary)]/20 text-[var(--accent-secondary)]'"
                    >
                      {{ st.supplier.reliabilityPct }}%
                    </span>
                  </td>
                  <td class="px-2 py-2.5 text-zinc-300">{{ st.supplier.leadTimeDays }}d</td>
                  <td class="px-2 py-2.5 text-right text-white">{{ st.totalInvestment | price }}</td>
                  <td class="px-2 py-2.5 text-right font-bold text-[#34d399]">{{ st.projectedNetProfit | price }}</td>
                  <td class="px-2 py-2.5 text-center font-bold text-[var(--accent-secondary)]">{{ st.confidenceScore }}</td>
                  <td class="py-2.5 pl-2 text-right">
                    <button
                      type="button"
                      (click)="$event.stopPropagation(); data.deleteSupplier(st.supplier.id)"
                      class="rounded border border-red-500/30 px-2 py-0.5 text-[10px] text-red-300 hover:bg-red-500/15"
                    >
                      ✕
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>

      <!-- Detalle Prenda por Prenda del Excel cargado -->
      @if (activeStudy(); as st) {
        <section class="rounded-2xl border border-white/10 bg-[#12151e] p-4 sm:p-5">
          <div class="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h4 class="font-mono text-xs font-bold uppercase tracking-widest text-[#34d399]">
              // PROYECCIÓN DE COMPRA Y PRECIO DE VENTA POR PRENDA ({{ st.lines.length }} REFERENCIAS)
            </h4>
            <button
              type="button"
              (click)="addQuickLine()"
              class="rounded-lg border border-white/15 bg-[#0d1017] px-3 py-1.5 font-mono text-[10px] font-bold uppercase text-zinc-200 hover:border-[var(--accent-primary)]"
            >
              + AGREGAR FILA MANUAL
            </button>
          </div>

          <div class="overflow-x-auto">
            <table class="w-full min-w-[780px] text-left font-mono text-xs">
              <thead class="border-b border-white/10 text-[10px] uppercase text-zinc-400">
                <tr>
                  <th class="py-2 pr-3">Prenda</th>
                  <th class="px-2 py-2 text-center">Cant.</th>
                  <th class="px-2 py-2 text-right">Costo Prov.</th>
                  <th class="px-2 py-2 text-right">Puesto Tienda</th>
                  <th class="px-2 py-2 text-right text-[var(--accent-secondary)]">PVP Sugerido</th>
                  <th class="px-2 py-2 text-right text-[#34d399]">Ganancia / Ud</th>
                  <th class="px-2 py-2 text-right">Utilidad Lote</th>
                  <th class="py-2 pl-2 text-right">Quitar</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-white/5">
                @for (line of st.lines; track $index; let idx = $index) {
                  <tr class="hover:bg-white/[0.02]">
                    <td class="py-2.5 pr-3">
                      <p class="font-bold text-white">{{ line.name }}</p>
                      <p class="text-[10px] text-zinc-400">{{ line.category }} · {{ line.sizes }}</p>
                    </td>
                    <td class="px-2 py-2.5 text-center font-bold text-white">{{ line.quantity }}</td>
                    <td class="px-2 py-2.5 text-right text-zinc-300">{{ line.adjustedUnitCost | price }}</td>
                    <td class="px-2 py-2.5 text-right text-zinc-300">{{ line.landedUnitCost | price }}</td>
                    <td class="px-2 py-2.5 text-right font-bold text-[var(--accent-secondary)]">{{ line.suggestedPvp | price }}</td>
                    <td class="px-2 py-2.5 text-right text-[#34d399]">
                      {{ line.unitNetProfit | price }} ({{ line.realMarginPct.toFixed(0) }}%)
                    </td>
                    <td class="px-2 py-2.5 text-right font-bold text-[#34d399]">{{ line.projectedLineProfit | price }}</td>
                    <td class="py-2.5 pl-2 text-right">
                      <button
                        type="button"
                        (click)="removeLine(idx)"
                        class="text-zinc-500 hover:text-red-400"
                        aria-label="Quitar fila"
                      >
                        ✕
                      </button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>
      }
    </div>
  `
})
export class AdminSuppliersStudyComponent {
  readonly data = inject(AdminDataService);
  private readonly fb = inject(FormBuilder);

  readonly purchaseLines = signal<PurchasePlanLine[]>([...SAMPLE_PURCHASE_PLAN]);
  readonly selectedSupplierId = signal<number | null>(null);
  readonly customCashBudget = signal<number | null>(null);
  readonly targetMarginPct = signal(45);
  readonly packagingPerUnit = signal(3500);
  readonly paymentFeePct = signal(3);
  readonly roundingStep = signal(5000);

  readonly pasteOpen = signal(false);
  readonly pasteText = signal('');
  readonly importFeedback = signal('');
  readonly supplierFormOpen = signal(false);

  /** Saldo real actual proveniente del módulo Estudio de Caja. */
  readonly cashFromLedger = computed(() => {
    const movs = this.data.movements();
    const income = movs.filter((m) => m.type === 'INGRESO').reduce((a, m) => a + m.amount, 0);
    const expense = movs.filter((m) => m.type === 'EGRESO').reduce((a, m) => a + m.amount, 0);
    return Math.max(0, income - expense);
  });

  readonly effectiveCash = computed(() => {
    const custom = this.customCashBudget();
    if (custom !== null) return custom;
    const ledger = this.cashFromLedger();
    return ledger > 0 ? ledger : 1500000;
  });

  readonly rankedStudies = computed<SupplierPortfolioStudy[]>(() => {
    const suppliers = this.data.suppliers();
    const lines = this.purchaseLines();
    const cash = this.effectiveCash();
    const opts = {
      packagingPerUnit: this.packagingPerUnit(),
      paymentFeePct: this.paymentFeePct(),
      targetMarginPct: this.targetMarginPct(),
      roundingStep: this.roundingStep()
    };
    return suppliers
      .map((s) => evaluateRestockPortfolio(s, lines, cash, opts))
      .sort((a, b) => b.confidenceScore - a.confidenceScore);
  });

  readonly activeStudy = computed<SupplierPortfolioStudy | null>(() => {
    const list = this.rankedStudies();
    if (!list.length) return null;
    const chosenId = this.selectedSupplierId();
    return list.find((st) => st.supplier.id === chosenId) ?? list[0];
  });

  readonly categoryRecommendations = computed<CategorySupplierRecommendation[]>(() => {
    const suppliers = this.data.suppliers();
    const cats = Array.from(new Set(this.purchaseLines().map((l) => l.category.toUpperCase())));
    return cats
      .map((cat) => recommendBestSupplierForCategory(suppliers, cat))
      .filter((r): r is CategorySupplierRecommendation => r !== null);
  });

  readonly supplierForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    city: ['Medellín'],
    reliabilityPct: [85],
    qualityRating: [4.5],
    suppliedCategories: ['ZAPATOS, GORRAS'],
    leadTimeDays: [2],
    shippingCost: [15000],
    minOrderUnits: [6],
    priceFactor: [1.0]
  });

  toNum(event: Event): number {
    const v = Number((event.target as HTMLInputElement).value);
    return Number.isFinite(v) ? v : 0;
  }

  riskFrameClass(st: SupplierPortfolioStudy): string {
    if (st.portfolioRisk === 'SEGURO') return 'border-[#10b981]/50 bg-[#0d1814]';
    if (st.portfolioRisk === 'PRECAUCION') return 'border-[var(--accent-primary)]/50 bg-[#19150b]';
    return 'border-red-500/50 bg-[#1b0d10]';
  }

  riskBadgeClass(st: SupplierPortfolioStudy): string {
    if (st.portfolioRisk === 'SEGURO') return 'bg-[#10b981] text-black';
    if (st.portfolioRisk === 'PRECAUCION') return 'bg-[var(--accent-primary)] text-white';
    return 'bg-red-500 text-white';
  }

  riskLabel(st: SupplierPortfolioStudy): string {
    if (st.portfolioRisk === 'SEGURO') return 'COMPRA SEGURA PARA CAJA';
    if (st.portfolioRisk === 'PRECAUCION') return 'PRECAUCIÓN // REVISAR CARTERA';
    return 'EXCEDE SALDO ACTUAL EN CAJA';
  }

  async onSheetFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parsePurchaseSheet(text);
    if (parsed.length) {
      this.purchaseLines.set(parsed);
      this.importFeedback.set(`✓ ${parsed.length} referencias cargadas desde "${file.name}".`);
    } else {
      this.importFeedback.set('No se encontraron filas válidas (usa columnas: Prenda, Cantidad, CostoUnitario).');
    }
    input.value = '';
  }

  importFromPaste(): void {
    const parsed = parsePurchaseSheet(this.pasteText());
    if (parsed.length) {
      this.purchaseLines.set(parsed);
      this.importFeedback.set(`✓ ${parsed.length} referencias importadas desde Excel.`);
      this.pasteOpen.set(false);
    } else {
      this.importFeedback.set('No se reconocieron filas válidas. Verifica Prenda, Cantidad y Costo.');
    }
  }

  downloadTemplate(): void {
    const csv = buildExcelTemplateCsv();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'plantilla-surtido-lagrassa.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  addQuickLine(): void {
    this.purchaseLines.update((list) => [
      ...list,
      { name: 'NUEVA REFERENCIA DROP', category: 'CAMISETAS', quantity: 6, unitCost: 40000, sizes: 'S, M, L, XL' }
    ]);
  }

  removeLine(index: number): void {
    this.purchaseLines.update((list) => list.filter((_, i) => i !== index));
  }

  async addSupplier(): Promise<void> {
    if (this.supplierForm.invalid) return;
    const raw = this.supplierForm.getRawValue();
    const cats = raw.suppliedCategories
      .split(',')
      .map((c) => c.trim().toUpperCase())
      .filter((c) => c.length > 0);
    const created = await this.data.createSupplier({
      name: raw.name,
      city: raw.city,
      contactPhone: null,
      reliabilityPct: Number(raw.reliabilityPct) || 80,
      qualityRating: Number(raw.qualityRating) || 4.2,
      suppliedCategories: cats.length ? cats : ['GENERAL'],
      leadTimeDays: Number(raw.leadTimeDays) || 2,
      shippingCost: Number(raw.shippingCost) || 0,
      minOrderUnits: Number(raw.minOrderUnits) || 6,
      priceFactor: Number(raw.priceFactor) || 1,
      specialty: null,
      notes: null
    });
    if (created) {
      this.selectedSupplierId.set(created.id);
      this.supplierFormOpen.set(false);
      this.supplierForm.reset({
        name: '',
        city: 'Medellín',
        reliabilityPct: 85,
        qualityRating: 4.5,
        suppliedCategories: 'ZAPATOS, GORRAS',
        leadTimeDays: 2,
        shippingCost: 15000,
        minOrderUnits: 6,
        priceFactor: 1.0
      });
    }
  }
}
