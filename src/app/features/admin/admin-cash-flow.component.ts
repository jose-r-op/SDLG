import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { CashMovementType, PaymentMethod } from '../../core/models/admin.model';
import { PricePipe } from '../../core/pipes/price.pipe';
import { AdminDataService } from '../../core/services/admin-data.service';

type PeriodFilter = 'HOY' | '7D' | '30D' | 'TODO';

const PAYMENT_METHODS: readonly PaymentMethod[] = [
  'NEQUI',
  'EFECTIVO',
  'BANCOLOMBIA',
  'DAVIPLATA',
  'WOMPI',
  'OTRO'
];

const INCOME_CATEGORIES = ['VENTA', 'ANTICIPO', 'MAYORISTA', 'OTRO'] as const;
const EXPENSE_CATEGORIES = ['PROVEEDOR', 'PAUTA', 'EMPAQUE', 'DOMICILIO', 'ARRIENDO', 'OTRO'] as const;

@Component({
  selector: 'app-admin-cash-flow',
  standalone: true,
  imports: [ReactiveFormsModule, PricePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col gap-6">
      <!-- Filtro de periodo -->
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p class="font-mono text-[10px] uppercase tracking-widest text-[var(--accent-secondary)]">// FLUJO DE EFECTIVO</p>
          <h3 class="font-display text-3xl tracking-wider text-white">ESTUDIO DE CAJA</h3>
        </div>

        <div class="flex gap-1.5" role="tablist" aria-label="Filtrar por periodo">
          @for (p of periods; track p.id) {
            <button
              type="button"
              role="tab"
              [attr.aria-selected]="period() === p.id"
              (click)="period.set(p.id)"
              class="rounded-lg border px-3 py-1.5 font-mono text-[11px] font-bold uppercase transition-colors"
              [class]="period() === p.id
                ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                : 'border-white/10 bg-[#12151e] text-zinc-400 hover:text-white'"
            >
              {{ p.label }}
            </button>
          }
        </div>
      </div>

      <!-- KPIs de Caja -->
      <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div class="rounded-xl border border-[#10b981]/30 bg-[#12151e] p-4">
          <p class="font-mono text-[10px] uppercase tracking-wider text-[#34d399]">Ingresos</p>
          <p class="mt-1 font-display text-3xl tracking-wide text-white">{{ totalIncome() | price }}</p>
          <p class="mt-1 font-mono text-[10px] text-zinc-400">{{ incomeCount() }} movimientos</p>
        </div>

        <div class="rounded-xl border border-red-500/30 bg-[#12151e] p-4">
          <p class="font-mono text-[10px] uppercase tracking-wider text-red-400">Egresos</p>
          <p class="mt-1 font-display text-3xl tracking-wide text-white">{{ totalExpense() | price }}</p>
          <p class="mt-1 font-mono text-[10px] text-zinc-400">{{ expenseCount() }} gastos</p>
        </div>

        <div class="rounded-xl border border-[var(--accent-primary)]/40 bg-[#12151e] p-4">
          <p class="font-mono text-[10px] uppercase tracking-wider text-[var(--accent-secondary)]">Utilidad Neta / Caja</p>
          <p
            class="mt-1 font-display text-3xl tracking-wide"
            [class]="netBalance() >= 0 ? 'text-[#34d399]' : 'text-red-400'"
          >
            {{ netBalance() | price }}
          </p>
          <p class="mt-1 font-mono text-[10px] text-zinc-400">Margen caja: {{ cashMarginPct() }}%</p>
        </div>

        <div class="rounded-xl border border-white/10 bg-[#12151e] p-4">
          <p class="font-mono text-[10px] uppercase tracking-wider text-zinc-400">Ticket Promedio</p>
          <p class="mt-1 font-display text-3xl tracking-wide text-white">{{ averageTicket() | price }}</p>
          <p class="mt-1 font-mono text-[10px] text-zinc-400">Por venta registrada</p>
        </div>
      </div>

      <!-- Formulario de registro + Desglose por método de pago -->
      <div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          [formGroup]="form"
          (ngSubmit)="submit()"
          class="rounded-2xl border border-white/10 bg-[#12151e] p-5 lg:col-span-7"
          novalidate
        >
          <h4 class="mb-4 font-mono text-xs font-bold uppercase tracking-widest text-[var(--accent-secondary)]">
            // REGISTRAR MOVIMIENTO
          </h4>

          <div class="mb-4 grid grid-cols-2 gap-2">
            <button
              type="button"
              (click)="setType('INGRESO')"
              class="rounded-lg border py-2 font-mono text-xs font-bold uppercase transition-colors"
              [class]="movementType() === 'INGRESO'
                ? 'border-[#10b981] bg-[#10b981] text-black'
                : 'border-white/10 bg-[#0d1017] text-zinc-400'"
            >
              + INGRESO / VENTA
            </button>
            <button
              type="button"
              (click)="setType('EGRESO')"
              class="rounded-lg border py-2 font-mono text-xs font-bold uppercase transition-colors"
              [class]="movementType() === 'EGRESO'
                ? 'border-red-500 bg-red-500 text-white'
                : 'border-white/10 bg-[#0d1017] text-zinc-400'"
            >
              − EGRESO / GASTO
            </button>
          </div>

          <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
              Categoría
              <select
                formControlName="category"
                class="rounded-lg border border-white/10 bg-[#0d1017] px-3 py-2 text-xs text-white focus:border-[var(--accent-primary)] focus:outline-none"
              >
                @for (cat of activeCategories(); track cat) {
                  <option [value]="cat">{{ cat }}</option>
                }
              </select>
            </label>

            <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
              Monto (COP) *
              <input
                type="number"
                min="100"
                step="1000"
                formControlName="amount"
                placeholder="EJ. 180000"
                class="rounded-lg border bg-[#0d1017] px-3 py-2 text-xs text-white focus:outline-none focus:ring-1"
                [class]="invalid('amount') ? 'border-red-500 focus:ring-red-500' : 'border-white/10 focus:border-[var(--accent-primary)] focus:ring-[var(--accent-primary)]'"
              />
            </label>

            <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
              Método de pago
              <select
                formControlName="paymentMethod"
                class="rounded-lg border border-white/10 bg-[#0d1017] px-3 py-2 text-xs text-white focus:border-[var(--accent-primary)] focus:outline-none"
              >
                @for (m of paymentMethods; track m) {
                  <option [value]="m">{{ m }}</option>
                }
              </select>
            </label>

            @if (movementType() === 'INGRESO') {
              <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
                Cliente CRM (Opcional)
                <select
                  formControlName="customerId"
                  class="rounded-lg border border-white/10 bg-[#0d1017] px-3 py-2 text-xs text-white focus:border-[var(--accent-primary)] focus:outline-none"
                >
                  <option value="">Sin vincular</option>
                  @for (c of data.customers(); track c.id) {
                    <option [value]="c.id">{{ c.name }} ({{ c.segment }})</option>
                  }
                </select>
              </label>
            }

            <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300 sm:col-span-2">
              Concepto / Descripción *
              <input
                formControlName="description"
                placeholder="EJ. VENTA HOODIE 777 TALLA L O COMPRA BOLSAS..."
                class="rounded-lg border bg-[#0d1017] px-3 py-2 text-xs text-white focus:outline-none focus:ring-1"
                [class]="invalid('description') ? 'border-red-500 focus:ring-red-500' : 'border-white/10 focus:border-[var(--accent-primary)] focus:ring-[var(--accent-primary)]'"
              />
            </label>
          </div>

          <button
            type="submit"
            [disabled]="saving()"
            class="mt-4 w-full rounded-lg bg-[var(--accent-primary)] px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-white hover:opacity-90 disabled:opacity-50"
          >
            {{ saving() ? 'REGISTRANDO...' : 'GUARDAR EN CAJA' }}
          </button>
        </form>

        <!-- Desglose por medio de pago (Ingresos) -->
        <section class="rounded-2xl border border-white/10 bg-[#12151e] p-5 lg:col-span-5">
          <h4 class="mb-4 font-mono text-xs font-bold uppercase tracking-widest text-[#34d399]">
            // INGRESOS POR MEDIO DE PAGO
          </h4>
          <div class="space-y-3 font-mono text-xs">
            @for (row of paymentBreakdown(); track row.method) {
              <div>
                <div class="mb-1 flex justify-between">
                  <span class="text-zinc-300">{{ row.method }}</span>
                  <span class="font-bold text-white">{{ row.total | price }} ({{ row.pct }}%)</span>
                </div>
                <div class="h-2 w-full overflow-hidden rounded-full bg-[#0d1017]">
                  <div class="h-full rounded-full bg-[#10b981]" [style.width.%]="row.pct"></div>
                </div>
              </div>
            } @empty {
              <p class="py-8 text-center text-zinc-500">Sin ingresos en este periodo.</p>
            }
          </div>
        </section>
      </div>

      <!-- Historial de movimientos -->
      <div class="overflow-x-auto rounded-2xl border border-white/10 bg-[#12151e]">
        <table class="w-full min-w-[680px] text-left font-mono text-xs">
          <thead class="border-b border-white/10 bg-[#0d1017] text-[10px] uppercase tracking-wider text-zinc-400">
            <tr>
              <th class="px-4 py-3">Tipo</th>
              <th class="px-3 py-3">Concepto</th>
              <th class="px-3 py-3">Medio</th>
              <th class="px-3 py-3">Fecha</th>
              <th class="px-3 py-3 text-right">Monto</th>
              <th class="px-4 py-3 text-right">Acción</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-white/5">
            @for (m of filteredMovements(); track m.id) {
              <tr class="hover:bg-white/[0.02]">
                <td class="px-4 py-3">
                  <span
                    class="rounded px-2 py-0.5 text-[10px] font-bold uppercase"
                    [class]="m.type === 'INGRESO'
                      ? 'bg-[#10b981]/20 text-[#34d399]'
                      : 'bg-red-500/20 text-red-300'"
                  >
                    {{ m.category }}
                  </span>
                </td>
                <td class="px-3 py-3 text-white">{{ m.description }}</td>
                <td class="px-3 py-3 text-zinc-400">{{ m.paymentMethod }}</td>
                <td class="px-3 py-3 text-zinc-400">{{ formatDate(m.occurredAt) }}</td>
                <td
                  class="px-3 py-3 text-right font-bold"
                  [class]="m.type === 'INGRESO' ? 'text-[#34d399]' : 'text-red-400'"
                >
                  {{ m.type === 'INGRESO' ? '+' : '-' }}{{ m.amount | price }}
                </td>
                <td class="px-4 py-3 text-right">
                  <button
                    type="button"
                    (click)="data.deleteMovement(m.id)"
                    class="rounded border border-red-500/30 px-2 py-1 text-[10px] text-red-300 hover:bg-red-500/15"
                  >
                    BORRAR
                  </button>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="6" class="px-4 py-10 text-center text-zinc-500">
                  No hay movimientos registrados en este periodo.
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `
})
export class AdminCashFlowComponent {
  readonly data = inject(AdminDataService);
  private readonly fb = inject(FormBuilder);

  readonly paymentMethods = PAYMENT_METHODS;
  readonly periods: readonly { id: PeriodFilter; label: string }[] = [
    { id: 'HOY', label: 'HOY' },
    { id: '7D', label: '7 DÍAS' },
    { id: '30D', label: '30 DÍAS' },
    { id: 'TODO', label: 'TODO' }
  ];

  readonly period = signal<PeriodFilter>('30D');
  readonly movementType = signal<CashMovementType>('INGRESO');
  readonly saving = signal(false);
  readonly submitted = signal(false);

  readonly activeCategories = computed(() =>
    this.movementType() === 'INGRESO' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES
  );

  readonly filteredMovements = computed(() => {
    const p = this.period();
    const list = this.data.movements();
    if (p === 'TODO') return list;
    const now = Date.now();
    const cutoff =
      p === 'HOY'
        ? now - 86_400_000
        : p === '7D'
          ? now - 7 * 86_400_000
          : now - 30 * 86_400_000;
    return list.filter((m) => new Date(m.occurredAt).getTime() >= cutoff);
  });

  readonly totalIncome = computed(() =>
    this.filteredMovements()
      .filter((m) => m.type === 'INGRESO')
      .reduce((acc, m) => acc + m.amount, 0)
  );

  readonly totalExpense = computed(() =>
    this.filteredMovements()
      .filter((m) => m.type === 'EGRESO')
      .reduce((acc, m) => acc + m.amount, 0)
  );

  readonly incomeCount = computed(() => this.filteredMovements().filter((m) => m.type === 'INGRESO').length);
  readonly expenseCount = computed(() => this.filteredMovements().filter((m) => m.type === 'EGRESO').length);
  readonly netBalance = computed(() => this.totalIncome() - this.totalExpense());

  readonly cashMarginPct = computed(() => {
    const inc = this.totalIncome();
    return inc > 0 ? Math.round((this.netBalance() / inc) * 100) : 0;
  });

  readonly averageTicket = computed(() => {
    const count = this.incomeCount();
    return count > 0 ? Math.round(this.totalIncome() / count) : 0;
  });

  readonly paymentBreakdown = computed(() => {
    const total = this.totalIncome();
    if (total <= 0) return [];
    const map = new Map<PaymentMethod, number>();
    for (const m of this.filteredMovements()) {
      if (m.type !== 'INGRESO') continue;
      map.set(m.paymentMethod, (map.get(m.paymentMethod) ?? 0) + m.amount);
    }
    return Array.from(map.entries())
      .map(([method, sum]) => ({ method, total: sum, pct: Math.round((sum / total) * 100) }))
      .sort((a, b) => b.total - a.total);
  });

  readonly form = this.fb.nonNullable.group({
    category: ['VENTA', [Validators.required]],
    amount: [0, [Validators.required, Validators.min(100)]],
    paymentMethod: ['NEQUI' as PaymentMethod, [Validators.required]],
    customerId: [''],
    description: ['', [Validators.required, Validators.minLength(3)]]
  });

  setType(type: CashMovementType): void {
    this.movementType.set(type);
    this.form.controls.category.setValue(type === 'INGRESO' ? 'VENTA' : 'PROVEEDOR');
    if (type === 'EGRESO') this.form.controls.customerId.setValue('');
  }

  invalid(field: 'amount' | 'description'): boolean {
    const c = this.form.controls[field];
    return c.invalid && (c.touched || this.submitted());
  }

  formatDate(iso: string): string {
    try {
      return new Intl.DateTimeFormat('es-CO', { day: '2-digit', month: 'short' }).format(new Date(iso));
    } catch {
      return iso.slice(0, 10);
    }
  }

  async submit(): Promise<void> {
    this.submitted.set(true);
    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving()) return;
    this.saving.set(true);
    const raw = this.form.getRawValue();
    const res = await this.data.createMovement({
      type: this.movementType(),
      category: raw.category,
      description: raw.description,
      amount: Number(raw.amount),
      paymentMethod: raw.paymentMethod,
      customerId: raw.customerId ? Number(raw.customerId) : null,
      occurredAt: new Date().toISOString()
    });
    this.saving.set(false);
    if (res) {
      this.submitted.set(false);
      this.form.patchValue({ amount: 0, description: '', customerId: '' });
      this.form.markAsUntouched();
    }
  }
}
