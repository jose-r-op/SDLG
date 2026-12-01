import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { BRAND_CONFIG } from '../../core/config/brand.config';
import { Customer, CustomerPayload, CustomerSegment } from '../../core/models/admin.model';
import { PricePipe } from '../../core/pipes/price.pipe';
import { AdminDataService } from '../../core/services/admin-data.service';

type SegmentFilter = 'TODOS' | CustomerSegment;

const SEGMENTS: readonly CustomerSegment[] = ['NUEVO', 'RECURRENTE', 'VIP', 'MAYORISTA'];

@Component({
  selector: 'app-admin-crm',
  standalone: true,
  imports: [ReactiveFormsModule, PricePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col gap-6">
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

      <!-- Formulario Crear / Editar Cliente -->
      @if (formOpen()) {
        <form
          [formGroup]="form"
          (ngSubmit)="save()"
          class="rounded-2xl border border-[var(--accent-primary)]/40 bg-[#12151e] p-5"
          novalidate
        >
          <div class="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
            <h4 class="font-display text-2xl tracking-wider text-[var(--accent-secondary)]">
              {{ editingId() ? 'EDITAR CLIENTE' : 'REGISTRAR CLIENTE' }}
            </h4>
            <button
              type="button"
              (click)="closeForm()"
              class="rounded-lg border border-white/15 px-3 py-1 font-mono text-xs text-zinc-300 hover:text-white"
            >
              CANCELAR
            </button>
          </div>

          <div class="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
            <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
              Nombre *
              <input
                formControlName="name"
                placeholder="EJ. MATEO GÓMEZ"
                class="rounded-lg border bg-[#0d1017] px-3 py-2 text-xs text-white focus:outline-none focus:ring-1"
                [class]="invalid('name') ? 'border-red-500 focus:ring-red-500' : 'border-white/10 focus:border-[var(--accent-primary)] focus:ring-[var(--accent-primary)]'"
              />
            </label>

            <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
              WhatsApp *
              <input
                formControlName="phone"
                placeholder="573001234567"
                class="rounded-lg border bg-[#0d1017] px-3 py-2 text-xs text-white focus:outline-none focus:ring-1"
                [class]="invalid('phone') ? 'border-red-500 focus:ring-red-500' : 'border-white/10 focus:border-[var(--accent-primary)] focus:ring-[var(--accent-primary)]'"
              />
            </label>

            <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
              Instagram
              <input
                formControlName="instagram"
                placeholder="@usuario"
                class="rounded-lg border border-white/10 bg-[#0d1017] px-3 py-2 text-xs text-white focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </label>

            <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
              Barrio / Zona
              <input
                formControlName="neighborhood"
                placeholder="Barrio Antioquia, Laureles..."
                class="rounded-lg border border-white/10 bg-[#0d1017] px-3 py-2 text-xs text-white focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </label>

            <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
              Dirección habitual
              <input
                formControlName="address"
                placeholder="Cra 65 # 25-10"
                class="rounded-lg border border-white/10 bg-[#0d1017] px-3 py-2 text-xs text-white focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </label>

            <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
              Segmento
              <select
                formControlName="segment"
                class="rounded-lg border border-white/10 bg-[#0d1017] px-3 py-2 text-xs text-white focus:border-[var(--accent-primary)] focus:outline-none"
              >
                @for (seg of segments; track seg) {
                  <option [value]="seg">{{ seg }}</option>
                }
              </select>
            </label>

            <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
              Talla preferida
              <input
                formControlName="preferredSize"
                placeholder="M, L, XL..."
                class="rounded-lg border border-white/10 bg-[#0d1017] px-3 py-2 text-xs text-white focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </label>

            <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
              Total gastado (COP)
              <input
                type="number"
                min="0"
                step="1000"
                formControlName="totalSpent"
                class="rounded-lg border border-white/10 bg-[#0d1017] px-3 py-2 text-xs text-white focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </label>

            <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
              # Pedidos
              <input
                type="number"
                min="0"
                formControlName="ordersCount"
                class="rounded-lg border border-white/10 bg-[#0d1017] px-3 py-2 text-xs text-white focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </label>

            <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300 md:col-span-2 lg:col-span-3">
              Notas de preferencia
              <input
                formControlName="notes"
                placeholder="Ej. Paga Nequi, le gustan los hoodies pesados..."
                class="rounded-lg border border-white/10 bg-[#0d1017] px-3 py-2 text-xs text-white focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </label>
          </div>

          <div class="mt-4 flex justify-end">
            <button
              type="submit"
              [disabled]="saving()"
              class="rounded-lg bg-[#10b981] px-6 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-black hover:bg-[#22c55e] disabled:opacity-50"
            >
              {{ saving() ? 'GUARDANDO...' : 'GUARDAR CLIENTE' }}
            </button>
          </div>
        </form>
      }

      <!-- Filtros por segmento + buscador -->
      <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div class="flex flex-wrap gap-1.5">
          @for (tab of segmentTabs; track tab) {
            <button
              type="button"
              (click)="segmentFilter.set(tab)"
              class="rounded-lg border px-3 py-1.5 font-mono text-[11px] font-bold uppercase transition-colors"
              [class]="segmentFilter() === tab
                ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                : 'border-white/10 bg-[#12151e] text-zinc-400 hover:text-white'"
            >
              {{ tab }}
            </button>
          }
        </div>

        <input
          type="search"
          [value]="search()"
          (input)="search.set($any($event.target).value)"
          placeholder="BUSCAR NOMBRE, BARRIO O @IG..."
          class="w-full rounded-lg border border-white/10 bg-[#12151e] px-3.5 py-2 font-mono text-xs text-white placeholder-zinc-500 focus:border-[var(--accent-primary)] focus:outline-none sm:w-72"
        />
      </div>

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
                    @if (c.preferredSize) { · Talla: <strong class="text-white">{{ c.preferredSize }}</strong> }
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
                  class="rounded-lg border border-white/15 bg-[#0d1017] px-3 py-1.5 font-bold uppercase text-[var(--accent-secondary)] hover:border-[var(--accent-primary)]"
                >
                  EDITAR
                </button>
                <button
                  type="button"
                  (click)="data.deleteCustomer(c.id)"
                  class="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-1.5 font-bold uppercase text-red-300 hover:bg-red-500/20"
                >
                  BORRAR
                </button>
              </div>
            </div>
          </article>
        } @empty {
          <div class="col-span-full rounded-xl border border-dashed border-white/15 bg-[#12151e] py-12 text-center font-mono text-xs text-zinc-500">
            No hay clientes en este segmento todavía.
          </div>
        }
      </div>
    </div>
  `
})
export class AdminCrmComponent {
  readonly data = inject(AdminDataService);
  private readonly fb = inject(FormBuilder);

  readonly segments = SEGMENTS;
  readonly segmentTabs: readonly SegmentFilter[] = ['TODOS', ...SEGMENTS];

  readonly segmentFilter = signal<SegmentFilter>('TODOS');
  readonly search = signal('');
  readonly formOpen = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly saving = signal(false);
  readonly submitted = signal(false);

  readonly filteredCustomers = computed(() => {
    const seg = this.segmentFilter();
    const q = this.search().trim().toLowerCase();
    return this.data.customers().filter(
      (c) =>
        (seg === 'TODOS' || c.segment === seg) &&
        (!q ||
          c.name.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q) ||
          (c.instagram ?? '').toLowerCase().includes(q) ||
          (c.neighborhood ?? '').toLowerCase().includes(q))
    );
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

  startCreate(): void {
    this.editingId.set(null);
    this.submitted.set(false);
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
    this.form.reset({
      name: c.name,
      phone: c.phone,
      instagram: c.instagram ?? '',
      neighborhood: c.neighborhood ?? '',
      address: c.address ?? '',
      segment: c.segment,
      preferredSize: c.preferredSize ?? '',
      totalSpent: c.totalSpent,
      ordersCount: c.ordersCount,
      notes: c.notes ?? ''
    });
    this.formOpen.set(true);
  }

  closeForm(): void {
    this.formOpen.set(false);
    this.editingId.set(null);
  }

  async save(): Promise<void> {
    this.submitted.set(true);
    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving()) return;

    this.saving.set(true);
    const raw = this.form.getRawValue();
    const payload: CustomerPayload = {
      name: raw.name,
      phone: raw.phone,
      instagram: raw.instagram || null,
      neighborhood: raw.neighborhood || null,
      address: raw.address || null,
      segment: raw.segment,
      preferredSize: raw.preferredSize || null,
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
