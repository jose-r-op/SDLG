import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  OnDestroy,
  computed,
  effect,
  inject,
  signal
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { BRAND_CONFIG } from '../../core/config/brand.config';
import { SIZE_GROUPS } from '../../core/config/catalog-options';
import { Customer, CustomerPayload, CustomerSegment } from '../../core/models/admin.model';
import { PricePipe } from '../../core/pipes/price.pipe';
import { AdminDataService } from '../../core/services/admin-data.service';
import { ConfirmModalComponent, ConfirmModalConfig } from '../../shared/components/confirm-modal.component';
import { MultiSelectDropdownComponent } from '../../shared/components/multi-select-dropdown.component';

type SegmentFilter = 'TODOS' | CustomerSegment;

const SEGMENTS: readonly CustomerSegment[] = ['NUEVO', 'RECURRENTE', 'VIP', 'MAYORISTA'];

type PendingCrmAction =
  | { kind: 'SAVE' }
  | { kind: 'CANCEL_FORM' }
  | { kind: 'DELETE'; customer: Customer };

function splitSizes(value: string | undefined | null): string[] {
  if (!value) return [];
  return Array.from(
    new Set(
      value
        .split(',')
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean)
    )
  );
}

@Component({
  selector: 'app-admin-crm',
  standalone: true,
  imports: [ReactiveFormsModule, PricePipe, MultiSelectDropdownComponent, ConfirmModalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col gap-5">
      <!-- Cabecera CRM -->
      <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p class="font-mono text-[10px] uppercase tracking-widest text-[var(--accent-secondary)]">// COMUNIDAD &amp; RECOMPRA</p>
          <h3 class="font-display text-3xl tracking-wider text-white">CRM DE CLIENTES</h3>
        </div>

        <button
          type="button"
          (click)="startCreate()"
          class="rounded-lg bg-[var(--accent-primary)] px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-white hover:opacity-90"
        >
          + NUEVO CLIENTE
        </button>
      </div>

      <!-- Barra de Filtros estilo Table Filters -->
      <section class="rounded-2xl border border-white/10 bg-[#12151e] p-3.5 sm:p-4" aria-label="Filtros de clientes">
        <div class="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          <!-- Buscador -->
          <div class="relative sm:col-span-2">
            <input
              type="search"
              [value]="search()"
              (input)="search.set($any($event.target).value)"
              placeholder="Buscar nombre, teléfono, barrio o &#64;IG..."
              class="w-full rounded-lg border border-white/15 bg-[#0d1017] py-2 pl-8 pr-3 font-mono text-xs text-white placeholder-zinc-500 focus:border-[var(--accent-primary)] focus:outline-none"
            />
            <svg
              class="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <path stroke-linecap="round" d="m20 20-3.5-3.5" />
            </svg>
          </div>

          <!-- Filtro Segmento -->
          <select
            [value]="segmentFilter()"
            (change)="segmentFilter.set($any($event.target).value)"
            aria-label="Filtrar por segmento"
            class="rounded-lg border border-white/15 bg-[#0d1017] px-3 py-2 font-mono text-xs font-bold uppercase text-zinc-200 focus:border-[var(--accent-primary)] focus:outline-none"
          >
            <option value="TODOS">Segmento: Todos</option>
            @for (seg of segments; track seg) {
              <option [value]="seg">{{ seg }}</option>
            }
          </select>

          <!-- Filtro Barrio -->
          <select
            [value]="neighborhoodFilter()"
            (change)="neighborhoodFilter.set($any($event.target).value)"
            aria-label="Filtrar por barrio"
            class="rounded-lg border border-white/15 bg-[#0d1017] px-3 py-2 font-mono text-xs font-bold uppercase text-zinc-200 focus:border-[var(--accent-primary)] focus:outline-none"
          >
            <option value="TODOS">Barrio: Todos</option>
            @for (barrio of neighborhoods(); track barrio) {
              <option [value]="barrio">{{ barrio }}</option>
            }
          </select>

          <!-- Filtro Talla Preferida (Multiselect) -->
          <app-multi-select-dropdown
            [compact]="true"
            label="Talla pref."
            placeholder="Talla pref."
            [groups]="sizeGroups"
            [selected]="sizeFilter()"
            (selectedChange)="sizeFilter.set($event)"
          />
        </div>

        <div class="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/5 pt-3 font-mono text-[11px]">
          <div class="flex flex-wrap gap-1.5">
            @for (tab of segmentTabs; track tab) {
              <button
                type="button"
                (click)="segmentFilter.set(tab)"
                class="rounded-md border px-2.5 py-1 text-[10px] font-bold uppercase transition-colors"
                [class]="segmentFilter() === tab
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                  : 'border-white/10 bg-[#0d1017] text-zinc-400 hover:text-white'"
              >
                {{ tab }}
              </button>
            }
          </div>

          <div class="flex items-center gap-3">
            <span class="text-zinc-400">
              Mostrando <strong class="text-white">{{ filteredCustomers().length }}</strong> de {{ data.customers().length }}
            </span>
            @if (activeFiltersCount() > 0) {
              <button
                type="button"
                (click)="resetFilters()"
                class="rounded-md border border-red-500/30 bg-red-500/10 px-2.5 py-1 text-[10px] font-bold uppercase text-red-300 hover:bg-red-500/20"
              >
                Limpiar filtros ({{ activeFiltersCount() }})
              </button>
            }
          </div>
        </div>
      </section>

      <!-- Tarjetas CRM -->
      <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
        @for (c of filteredCustomers(); track c.id) {
          <article class="flex flex-col justify-between gap-3 rounded-2xl border border-white/10 bg-[#12151e] p-4">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-2">
                  <h4 class="truncate text-sm font-bold uppercase text-white">{{ c.name }}</h4>
                  <span
                    class="rounded px-2 py-0.5 font-mono text-[10px] font-bold uppercase"
                    [class]="segmentBadgeClass(c.segment)"
                  >
                    {{ c.segment }}
                  </span>
                </div>
                <p class="mt-1 font-mono text-[11px] text-zinc-400">
                  {{ c.phone }}
                  @if (c.instagram) {
                    · <span class="text-[var(--accent-secondary)]">{{ c.instagram }}</span>
                  }
                </p>
                @if (c.neighborhood || c.preferredSize) {
                  <p class="mt-1 font-mono text-[11px] text-zinc-400">
                    @if (c.neighborhood) { 📍 {{ c.neighborhood }} }
                    @if (c.preferredSize) { · Tallas: <strong class="text-white">{{ c.preferredSize }}</strong> }
                  </p>
                }
              </div>

              <div class="text-right font-mono">
                <p class="text-sm font-bold text-[#34d399]">{{ c.totalSpent | price }}</p>
                <p class="text-[10px] text-zinc-400">{{ c.ordersCount }} pedidos</p>
              </div>
            </div>

            @if (c.notes) {
              <p class="rounded-lg border border-white/5 bg-[#0d1017] px-3 py-2 font-mono text-[11px] text-zinc-300">
                {{ c.notes }}
              </p>
            }

            <div class="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 font-mono text-[11px]">
              <a
                [href]="whatsappLink(c)"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex items-center gap-1.5 rounded-lg bg-[#25D366] px-3 py-1.5 font-bold uppercase text-black hover:bg-[#20ba59]"
              >
                WHATSAPP
              </a>

              <div class="flex gap-1.5">
                <button
                  type="button"
                  (click)="startEdit(c)"
                  class="rounded-lg border border-[var(--accent-primary)]/40 bg-[#0d1017] px-3 py-1.5 font-bold uppercase text-[var(--accent-secondary)] hover:bg-[var(--accent-primary)] hover:text-white"
                >
                  EDITAR
                </button>
                <button
                  type="button"
                  (click)="requestDelete(c)"
                  class="rounded-lg border border-red-500/35 bg-red-500/10 px-3 py-1.5 font-bold uppercase text-red-300 hover:bg-red-500/20"
                >
                  BORRAR
                </button>
              </div>
            </div>
          </article>
        } @empty {
          <div class="col-span-full rounded-xl border border-dashed border-white/15 bg-[#12151e] py-12 text-center font-mono text-xs text-zinc-500">
            No hay clientes que coincidan con los filtros seleccionados.
          </div>
        }
      </div>
    </div>

    <!-- Modal Bloqueante Crear / Editar Cliente -->
    @if (formOpen()) {
      <div
        class="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-6"
        role="dialog"
        aria-modal="true"
        [attr.aria-label]="editingId() ? 'Editar cliente' : 'Registrar nuevo cliente'"
        (click)="onFormBackdropClick($event)"
      >
        <form
          [formGroup]="form"
          (ngSubmit)="requestSave()"
          (click)="$event.stopPropagation()"
          class="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[var(--accent-primary)]/50 bg-[#12151e] shadow-2xl"
          novalidate
        >
          <!-- Cabecera fija -->
          <div class="flex items-center justify-between border-b border-white/10 bg-[#0d1017] px-5 py-4">
            <div>
              <p class="font-mono text-[10px] uppercase tracking-widest text-zinc-400">
                // CRM CLIENTES LA GRA$$A COL
              </p>
              <h4 class="font-display text-2xl leading-none tracking-wider text-[var(--accent-secondary)] sm:text-3xl">
                {{ editingId() ? 'EDITAR CLIENTE #' + editingId() : 'REGISTRAR NUEVO CLIENTE' }}
              </h4>
            </div>
            <button
              type="button"
              (click)="requestCancelForm()"
              aria-label="Cancelar y cerrar modal"
              class="rounded-lg border border-white/15 px-3 py-1.5 font-mono text-xs text-zinc-300 hover:border-white/30 hover:text-white"
            >
              ✕
            </button>
          </div>

          <!-- Cuerpo desplazable -->
          <div class="flex-1 overflow-y-auto p-5">
            @if (submitted() && form.invalid) {
              <p class="mb-4 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 font-mono text-[11px] text-red-300" role="alert">
                Revisa los campos obligatorios marcados con * (Nombre y WhatsApp).
              </p>
            }

            <div class="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
                Nombre *
                <input
                  formControlName="name"
                  placeholder="EJ. MATEO GÓMEZ"
                  class="rounded-lg border bg-[#0d1017] px-3 py-2 text-xs text-white focus:outline-none focus:ring-1"
                  [class]="invalid('name') ? 'border-red-500 focus:ring-red-500' : 'border-white/15 focus:border-[var(--accent-primary)] focus:ring-[var(--accent-primary)]'"
                />
              </label>

              <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
                WhatsApp *
                <input
                  formControlName="phone"
                  placeholder="573001234567"
                  class="rounded-lg border bg-[#0d1017] px-3 py-2 text-xs text-white focus:outline-none focus:ring-1"
                  [class]="invalid('phone') ? 'border-red-500 focus:ring-red-500' : 'border-white/15 focus:border-[var(--accent-primary)] focus:ring-[var(--accent-primary)]'"
                />
              </label>

              <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
                Instagram
                <input
                  formControlName="instagram"
                  placeholder="&#64;usuario"
                  class="rounded-lg border border-white/15 bg-[#0d1017] px-3 py-2 text-xs text-white focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </label>

              <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
                Barrio / Zona
                <input
                  formControlName="neighborhood"
                  placeholder="Barrio Antioquia, Laureles..."
                  class="rounded-lg border border-white/15 bg-[#0d1017] px-3 py-2 text-xs text-white focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </label>

              <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
                Dirección habitual
                <input
                  formControlName="address"
                  placeholder="Cra 65 # 25-10"
                  class="rounded-lg border border-white/15 bg-[#0d1017] px-3 py-2 text-xs text-white focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </label>

              <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
                Segmento
                <select
                  formControlName="segment"
                  class="rounded-lg border border-white/15 bg-[#0d1017] px-3 py-2 text-xs font-bold uppercase text-white focus:border-[var(--accent-primary)] focus:outline-none"
                >
                  @for (seg of segments; track seg) {
                    <option [value]="seg">{{ seg }}</option>
                  }
                </select>
              </label>

              <!-- Talla preferida con Multiselect Dropdown -->
              <div class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
                <span>Talla preferida</span>
                <app-multi-select-dropdown
                  placeholder="Seleccionar tallas..."
                  [groups]="sizeGroups"
                  [selected]="selectedPreferredSizes()"
                  (selectedChange)="onPreferredSizesChange($event)"
                />
              </div>

              <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
                Total gastado (COP)
                <input
                  type="number"
                  min="0"
                  step="1000"
                  formControlName="totalSpent"
                  class="rounded-lg border border-white/15 bg-[#0d1017] px-3 py-2 text-xs text-white focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </label>

              <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
                # Pedidos
                <input
                  type="number"
                  min="0"
                  formControlName="ordersCount"
                  class="rounded-lg border border-white/15 bg-[#0d1017] px-3 py-2 text-xs text-white focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </label>

              <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300 md:col-span-2 lg:col-span-3">
                Notas de preferencia
                <input
                  formControlName="notes"
                  placeholder="Ej. Paga Nequi, le gustan los hoodies pesados y tenis 41..."
                  class="rounded-lg border border-white/15 bg-[#0d1017] px-3 py-2 text-xs text-white focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </label>
            </div>
          </div>

          <!-- Pie fijo -->
          <div class="flex flex-wrap items-center justify-end gap-2 border-t border-white/10 bg-[#0d1017] px-5 py-3.5 font-mono text-xs">
            <button
              type="button"
              (click)="requestCancelForm()"
              class="rounded-lg border border-white/15 bg-[#12151e] px-4 py-2.5 font-bold uppercase text-zinc-300 hover:border-white/35 hover:text-white"
            >
              CANCELAR
            </button>
            <button
              type="submit"
              [disabled]="saving()"
              class="rounded-lg bg-[#10b981] px-6 py-2.5 font-bold uppercase tracking-wider text-black hover:bg-[#22c55e] disabled:opacity-50"
            >
              {{ saving() ? 'GUARDANDO...' : editingId() ? 'GUARDAR CAMBIOS' : 'CREAR CLIENTE' }}
            </button>
          </div>
        </form>
      </div>
    }

    <!-- Modal de Confirmación / Doble Confirmación -->
    <app-confirm-modal
      [config]="confirmConfig()"
      (confirmed)="executeConfirmedAction()"
      (cancelled)="dismissConfirm()"
    />
  `
})
export class AdminCrmComponent implements OnDestroy {
  readonly data = inject(AdminDataService);
  private readonly fb = inject(FormBuilder);

  readonly segments = SEGMENTS;
  readonly segmentTabs: readonly SegmentFilter[] = ['TODOS', ...SEGMENTS];
  readonly sizeGroups = SIZE_GROUPS;

  // Filtros
  readonly segmentFilter = signal<SegmentFilter>('TODOS');
  readonly neighborhoodFilter = signal<string>('TODOS');
  readonly sizeFilter = signal<string[]>([]);
  readonly search = signal('');

  // Modal y confirmaciones
  readonly formOpen = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly selectedPreferredSizes = signal<string[]>([]);
  readonly saving = signal(false);
  readonly submitted = signal(false);

  readonly confirmConfig = signal<ConfirmModalConfig | null>(null);
  private pendingAction: PendingCrmAction | null = null;

  readonly neighborhoods = computed(() => {
    const list = this.data
      .customers()
      .map((c) => c.neighborhood?.trim())
      .filter((n): n is string => Boolean(n));
    return Array.from(new Set(list)).sort((a, b) => a.localeCompare(b, 'es'));
  });

  readonly activeFiltersCount = computed(() => {
    let count = 0;
    if (this.search().trim()) count++;
    if (this.segmentFilter() !== 'TODOS') count++;
    if (this.neighborhoodFilter() !== 'TODOS') count++;
    if (this.sizeFilter().length) count++;
    return count;
  });

  readonly filteredCustomers = computed(() => {
    const seg = this.segmentFilter();
    const barrio = this.neighborhoodFilter();
    const sizes = this.sizeFilter();
    const q = this.search().trim().toLowerCase();

    return this.data.customers().filter((c) => {
      if (seg !== 'TODOS' && c.segment !== seg) return false;
      if (barrio !== 'TODOS' && (c.neighborhood?.trim() ?? '') !== barrio) return false;
      if (sizes.length) {
        const customerSizes = splitSizes(c.preferredSize);
        if (!customerSizes.some((s) => sizes.includes(s))) return false;
      }
      if (q) {
        const hay = [c.name, c.phone, c.instagram ?? '', c.neighborhood ?? '', c.preferredSize ?? '']
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  });

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    phone: ['', [Validators.required, Validators.minLength(7)]],
    instagram: [''],
    neighborhood: [''],
    address: [''],
    segment: ['NUEVO' as CustomerSegment],
    preferredSize: [''],
    totalSpent: [0, [Validators.min(0)]],
    ordersCount: [0, [Validators.min(0)]],
    notes: ['']
  });

  constructor() {
    effect(() => {
      const locked = this.formOpen() || this.confirmConfig() !== null;
      if (typeof document !== 'undefined') {
        document.body.style.overflow = locked ? 'hidden' : '';
      }
    });
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.confirmConfig()) return;
    if (this.formOpen()) this.requestCancelForm();
  }

  ngOnDestroy(): void {
    if (typeof document !== 'undefined') {
      document.body.style.overflow = '';
    }
  }

  resetFilters(): void {
    this.search.set('');
    this.segmentFilter.set('TODOS');
    this.neighborhoodFilter.set('TODOS');
    this.sizeFilter.set([]);
  }

  segmentBadgeClass(seg: CustomerSegment): string {
    switch (seg) {
      case 'VIP':
        return 'bg-[var(--accent-primary)]/20 text-[var(--accent-secondary)] border border-[var(--accent-primary)]/40';
      case 'MAYORISTA':
        return 'bg-purple-500/20 text-purple-300 border border-purple-500/40';
      case 'RECURRENTE':
        return 'bg-[#10b981]/20 text-[#34d399] border border-[#10b981]/40';
      default:
        return 'bg-white/10 text-zinc-300 border border-white/15';
    }
  }

  whatsappLink(c: Customer): string {
    const digits = c.phone.replace(/\D/g, '');
    const text = `Qué más ${c.name}! Te escribimos de ${BRAND_CONFIG.name} 🔥 Llegó drop nuevo al barrio, ¿te paso lo que hay en talla ${c.preferredSize || 'tu talla'}?`;
    return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
  }

  invalid(field: 'name' | 'phone'): boolean {
    const ctrl = this.form.controls[field];
    return ctrl.invalid && (ctrl.touched || this.submitted());
  }

  onPreferredSizesChange(sizes: string[]): void {
    this.selectedPreferredSizes.set(sizes);
    this.form.controls.preferredSize.setValue(sizes.join(', '));
  }

  startCreate(): void {
    this.editingId.set(null);
    this.submitted.set(false);
    this.selectedPreferredSizes.set([]);
    this.form.reset({
      name: '',
      phone: '57',
      instagram: '',
      neighborhood: '',
      address: '',
      segment: 'NUEVO',
      preferredSize: '',
      totalSpent: 0,
      ordersCount: 0,
      notes: ''
    });
    this.formOpen.set(true);
  }

  startEdit(c: Customer): void {
    this.editingId.set(c.id);
    this.submitted.set(false);
    const parsed = splitSizes(c.preferredSize);
    this.selectedPreferredSizes.set(parsed);
    this.form.reset({
      name: c.name,
      phone: c.phone,
      instagram: c.instagram ?? '',
      neighborhood: c.neighborhood ?? '',
      address: c.address ?? '',
      segment: c.segment,
      preferredSize: parsed.join(', '),
      totalSpent: c.totalSpent,
      ordersCount: c.ordersCount,
      notes: c.notes ?? ''
    });
    this.formOpen.set(true);
  }

  onFormBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.requestCancelForm();
    }
  }

  requestCancelForm(): void {
    this.pendingAction = { kind: 'CANCEL_FORM' };
    this.confirmConfig.set({
      title: 'CONFIRMAR CANCELACIÓN',
      message: this.editingId()
        ? '¿Deseas cancelar la edición de este cliente? Los cambios no guardados se descartarán.'
        : '¿Deseas cancelar el registro de este nuevo cliente? Se perderán los datos ingresados.',
      detail: this.form.controls.name.value.trim() || undefined,
      confirmLabel: 'SÍ, CANCELAR Y CERRAR',
      cancelLabel: 'SEGUIR EDITANDO',
      variant: 'warning'
    });
  }

  requestSave(): void {
    this.submitted.set(true);
    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving()) return;

    const raw = this.form.getRawValue();
    const isEdit = Boolean(this.editingId());
    this.pendingAction = { kind: 'SAVE' };
    this.confirmConfig.set({
      title: isEdit ? 'CONFIRMAR EDICIÓN DE CLIENTE' : 'CONFIRMAR REGISTRO DE CLIENTE',
      message: isEdit
        ? '¿Deseas guardar los cambios realizados en la ficha de este cliente?'
        : '¿Deseas registrar este nuevo cliente en el CRM?',
      detail: `${raw.name.trim().toUpperCase()} · ${raw.phone.trim()} · ${raw.segment}${this.selectedPreferredSizes().length ? ' · Tallas: ' + this.selectedPreferredSizes().join(', ') : ''}`,
      confirmLabel: isEdit ? 'SÍ, GUARDAR CAMBIOS' : 'SÍ, CREAR CLIENTE',
      cancelLabel: 'REVISAR',
      variant: 'primary'
    });
  }

  requestDelete(customer: Customer): void {
    this.pendingAction = { kind: 'DELETE', customer };
    this.confirmConfig.set({
      title: 'ELIMINAR CLIENTE DEL CRM',
      message: 'Estás a punto de eliminar permanentemente a este cliente y su ficha de contacto del CRM.',
      detail: `${customer.name} · ${customer.phone} (${customer.segment})`,
      confirmLabel: 'ELIMINAR DEFINITIVAMENTE',
      cancelLabel: 'CANCELAR',
      variant: 'danger',
      doubleConfirm: true,
      doubleConfirmLabel: `Confirmo que deseo eliminar permanentemente al cliente "${customer.name}".`
    });
  }

  dismissConfirm(): void {
    this.pendingAction = null;
    this.confirmConfig.set(null);
  }

  async executeConfirmedAction(): Promise<void> {
    const action = this.pendingAction;
    this.pendingAction = null;
    this.confirmConfig.set(null);
    if (!action) return;

    switch (action.kind) {
      case 'CANCEL_FORM':
        this.closeForm();
        break;
      case 'SAVE':
        await this.performSave();
        break;
      case 'DELETE':
        await this.data.deleteCustomer(action.customer.id);
        break;
    }
  }

  closeForm(): void {
    this.formOpen.set(false);
    this.editingId.set(null);
  }

  private async performSave(): Promise<void> {
    if (this.form.invalid || this.saving()) return;
    this.saving.set(true);
    const raw = this.form.getRawValue();
    const joinedSizes = this.selectedPreferredSizes().join(', ');
    const payload: CustomerPayload = {
      name: raw.name,
      phone: raw.phone,
      instagram: raw.instagram || null,
      neighborhood: raw.neighborhood || null,
      address: raw.address || null,
      segment: raw.segment,
      preferredSize: joinedSizes || null,
      totalSpent: Number(raw.totalSpent) || 0,
      ordersCount: Number(raw.ordersCount) || 0,
      notes: raw.notes || null
    };

    const id = this.editingId();
    const res = id ? await this.data.updateCustomer(id, payload) : await this.data.createCustomer(payload);
    this.saving.set(false);
    if (res) this.closeForm();
  }
}
