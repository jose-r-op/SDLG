import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ProductPayload } from '../../core/models/admin.model';
import {
  Product,
  StockType,
  formatOfficialPostTemplate,
  parseOfficialPostTemplate
} from '../../core/models/product.model';
import { PricePipe } from '../../core/pipes/price.pipe';
import { AdminDataService } from '../../core/services/admin-data.service';

const SYMBOLS = ['$$', '777', '🎲', '♛', '♠', '★'] as const;

@Component({
  selector: 'app-admin-inventory',
  standalone: true,
  imports: [ReactiveFormsModule, PricePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col gap-6">
      <!-- Resumen rápido + Acción Crear -->
      <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div class="flex flex-wrap gap-2 font-mono text-xs">
          <span class="rounded-lg border border-white/10 bg-[#12151e] px-3 py-1.5 text-zinc-300">
            TOTAL: <strong class="text-white">{{ data.products().length }}</strong>
          </span>
          <span class="rounded-lg border border-[#10b981]/30 bg-[#10b981]/10 px-3 py-1.5 text-[#34d399]">
            EN TIENDA: <strong>{{ inStoreCount() }}</strong>
          </span>
          <span class="rounded-lg border border-[var(--accent-primary)]/30 bg-[var(--accent-primary)]/10 px-3 py-1.5 text-[var(--accent-secondary)]">
            BAJO PEDIDO: <strong>{{ onOrderCount() }}</strong>
          </span>
          <span class="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-1.5 text-red-300">
            OCULTAS: <strong>{{ hiddenCount() }}</strong>
          </span>
        </div>

        <button
          type="button"
          (click)="startCreate()"
          class="inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--accent-primary)] px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-white transition-colors hover:opacity-90"
        >
          + NUEVA PRENDA
        </button>
      </div>

      <!-- Formulario Crear / Editar -->
      @if (formOpen()) {
        <form
          [formGroup]="form"
          (ngSubmit)="save()"
          class="rounded-2xl border border-[var(--accent-primary)]/40 bg-[#12151e] p-4 sm:p-6"
          novalidate
        >
          <div class="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
            <h3 class="font-display text-2xl tracking-wider text-[var(--accent-secondary)]">
              {{ editingId() ? 'EDITAR PRENDA #' + editingId() : 'CREAR NUEVA PRENDA' }}
            </h3>
            <div class="flex items-center gap-2">
              <button
                type="button"
                (click)="quickPostOpen.set(!quickPostOpen())"
                class="rounded-lg border border-[var(--accent-primary)]/50 bg-[#0d1017] px-3 py-1 font-mono text-[11px] font-bold uppercase text-[var(--accent-secondary)] hover:bg-[var(--accent-primary)] hover:text-white"
              >
                {{ quickPostOpen() ? 'OCULTAR PEGADO' : '📋 PEGAR FICHA OFICIAL' }}
              </button>
              <button
                type="button"
                (click)="closeForm()"
                class="rounded-lg border border-white/15 px-3 py-1 font-mono text-xs text-zinc-300 hover:text-white"
              >
                CANCELAR
              </button>
            </div>
          </div>

          <!-- Importador rápido desde la estructura oficial de publicación -->
          @if (quickPostOpen()) {
            <div class="mb-4 rounded-xl border border-[var(--accent-primary)]/40 bg-[#0d1017] p-3.5">
              <p class="mb-2 font-mono text-[11px] text-zinc-300">
                Pega el texto oficial (<strong class="text-[var(--accent-secondary)]">marca / calidad / Disponibilidad / Tallas EUR / Cod / Precio de venta</strong>) para autocompletar:
              </p>
              <textarea
                rows="5"
                [value]="quickPostText()"
                (input)="quickPostText.set($any($event.target).value)"
                placeholder="marca PUMA&#10;calidad FULL CALIDAD&#10;Disponibilidad: Linea Bajo pedido&#10;Tallas: EUR 36 al 39&#10;Cod: Lacentral&#10;Precio de venta: $155.000"
                class="w-full rounded-lg border border-white/10 bg-[#12151e] p-2.5 font-mono text-xs text-white placeholder-zinc-500 focus:border-[var(--accent-primary)] focus:outline-none"
              ></textarea>
              <div class="mt-2 flex justify-end">
                <button
                  type="button"
                  (click)="applyQuickPost()"
                  class="rounded-lg bg-[var(--accent-primary)] px-4 py-1.5 font-mono text-[11px] font-bold uppercase text-white"
                >
                  AUTOCOMPLETAR FORMULARIO
                </button>
              </div>
            </div>
          }

          <div class="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
              Nombre de la prenda *
              <input
                formControlName="name"
                placeholder="EJ. HOODIE BARRIO 777"
                class="rounded-lg border bg-[#0d1017] px-3 py-2 text-xs text-white focus:outline-none focus:ring-1"
                [class]="invalid('name') ? 'border-red-500 focus:ring-red-500' : 'border-white/10 focus:border-[var(--accent-primary)] focus:ring-[var(--accent-primary)]'"
              />
            </label>

            <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
              Categoría *
              <input
                formControlName="category"
                list="lagrassa-categories"
                placeholder="ZAPATOS, CAMISETAS, HOODIES, GORRAS..."
                class="rounded-lg border bg-[#0d1017] px-3 py-2 text-xs text-white focus:outline-none focus:ring-1"
                [class]="invalid('category') ? 'border-red-500 focus:ring-red-500' : 'border-white/10 focus:border-[var(--accent-primary)] focus:ring-[var(--accent-primary)]'"
              />
              <datalist id="lagrassa-categories">
                <option value="ZAPATOS"></option>
                <option value="CAMISETAS"></option>
                <option value="HOODIES"></option>
                <option value="GORRAS"></option>
                <option value="CHAQUETAS"></option>
                <option value="PANTALONES"></option>
                <option value="ACCESORIOS"></option>
              </datalist>
            </label>

            <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
              Tallas (separadas por coma) *
              <input
                formControlName="sizes"
                placeholder="S, M, L, XL · 38, 39, 40, 41, 42 · ÚNICA"
                class="rounded-lg border bg-[#0d1017] px-3 py-2 text-xs text-white focus:outline-none focus:ring-1"
                [class]="invalid('sizes') ? 'border-red-500 focus:ring-red-500' : 'border-white/10 focus:border-[var(--accent-primary)] focus:ring-[var(--accent-primary)]'"
              />
            </label>

            <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
              Cantidad en stock *
              <input
                type="number"
                min="0"
                step="1"
                formControlName="stockQuantity"
                class="rounded-lg border border-white/10 bg-[#0d1017] px-3 py-2 text-xs font-bold text-[var(--accent-secondary)] focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </label>

            <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
              Precio de venta (COP) *
              <input
                type="number"
                min="0"
                step="1000"
                formControlName="price"
                class="rounded-lg border bg-[#0d1017] px-3 py-2 text-xs text-white focus:outline-none focus:ring-1"
                [class]="invalid('price') ? 'border-red-500 focus:ring-red-500' : 'border-white/10 focus:border-[var(--accent-primary)] focus:ring-[var(--accent-primary)]'"
              />
            </label>

            <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
              Costo base (COP)
              <input
                type="number"
                min="0"
                step="1000"
                formControlName="costPrice"
                class="rounded-lg border border-white/10 bg-[#0d1017] px-3 py-2 text-xs text-white focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </label>

            <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
              Tipo de stock *
              <select
                formControlName="stockType"
                (change)="onStockTypeChange()"
                class="rounded-lg border border-white/10 bg-[#0d1017] px-3 py-2 text-xs text-white focus:border-[var(--accent-primary)] focus:outline-none"
              >
                <option value="EN_SITIO">EN TIENDA (EN_SITIO)</option>
                <option value="BAJO_PEDIDO">BAJO PEDIDO (BAJO_PEDIDO)</option>
              </select>
            </label>

            <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
              Tiempo de entrega
              <input
                formControlName="deliveryTime"
                placeholder="Entrega inmediata / 3 a 5 días hábiles"
                class="rounded-lg border border-white/10 bg-[#0d1017] px-3 py-2 text-xs text-white focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </label>

            <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
              Badge (Opcional)
              <input
                formControlName="badge"
                placeholder="DROP NUEVO, TOP VENTAS..."
                class="rounded-lg border border-white/10 bg-[#0d1017] px-3 py-2 text-xs text-white focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </label>

            <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
              Símbolo ruleta
              <select
                formControlName="symbol"
                class="rounded-lg border border-white/10 bg-[#0d1017] px-3 py-2 text-xs text-white focus:border-[var(--accent-primary)] focus:outline-none"
              >
                @for (sym of symbols; track sym) {
                  <option [value]="sym">{{ sym }}</option>
                }
              </select>
            </label>

            <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300 md:col-span-2">
              URL de Foto o Subir Imagen
              <div class="flex flex-col gap-2 sm:flex-row">
                <input
                  formControlName="imageUrl"
                  placeholder="/assets/products/drop-1.svg o https://..."
                  class="flex-1 rounded-lg border border-white/10 bg-[#0d1017] px-3 py-2 text-xs text-white focus:border-[var(--accent-primary)] focus:outline-none"
                />
                <label class="inline-flex cursor-pointer items-center justify-center rounded-lg border border-[var(--accent-primary)]/40 bg-[#0d1017] px-3 py-2 font-mono text-[11px] font-bold text-[var(--accent-secondary)] hover:bg-[#1e1b12]">
                  {{ uploading() ? 'SUBIENDO...' : 'SUBIR FOTO' }}
                  <input type="file" accept="image/*" class="hidden" (change)="onFileSelected($event)" />
                </label>
              </div>
            </label>

            <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
              Tagline corto
              <input
                formControlName="tagline"
                placeholder="Algodón 280GSM · Fit boxy"
                class="rounded-lg border border-white/10 bg-[#0d1017] px-3 py-2 text-xs text-white focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </label>

            <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
              Marca (Ficha oficial)
              <input
                formControlName="brandName"
                placeholder="PUMA, NIKE, JORDAN, AMIRI..."
                class="rounded-lg border border-white/10 bg-[#0d1017] px-3 py-2 text-xs text-white focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </label>

            <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
              Calidad
              <input
                formControlName="qualityLabel"
                placeholder="FULL CALIDAD, 1.1 ESPEJO..."
                class="rounded-lg border border-white/10 bg-[#0d1017] px-3 py-2 text-xs text-white focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </label>

            <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
              Cod / Proveedor
              <input
                formControlName="supplierCode"
                placeholder="Lacentral, MedalloSneakers..."
                class="rounded-lg border border-white/10 bg-[#0d1017] px-3 py-2 text-xs text-white focus:border-[var(--accent-primary)] focus:outline-none"
              />
            </label>

            <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300 md:col-span-2 lg:col-span-3">
              Descripción
              <textarea
                formControlName="description"
                rows="2"
                placeholder="Detalles de tela, corte y estampado..."
                class="resize-none rounded-lg border border-white/10 bg-[#0d1017] px-3 py-2 text-xs text-white focus:border-[var(--accent-primary)] focus:outline-none"
              ></textarea>
            </label>
          </div>

          <div class="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-4">
            <div class="flex flex-wrap gap-5 font-mono text-xs text-zinc-200">
              <label class="inline-flex cursor-pointer items-center gap-2">
                <input type="checkbox" formControlName="available" class="h-4 w-4 accent-[#10b981]" />
                <span>Disponible en catálogo</span>
              </label>
              <label class="inline-flex cursor-pointer items-center gap-2">
                <input type="checkbox" formControlName="featured" class="h-4 w-4 accent-[var(--accent-primary)]" />
                <span>Destacada en Casino Slot Carousel</span>
              </label>
            </div>

            <button
              type="submit"
              [disabled]="saving() || uploading()"
              class="rounded-lg bg-[#10b981] px-6 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-black transition-colors hover:bg-[#22c55e] disabled:opacity-50"
            >
              {{ saving() ? 'GUARDANDO...' : editingId() ? 'GUARDAR CAMBIOS' : 'CREAR PRENDA' }}
            </button>
          </div>
        </form>
      }

      <!-- Buscador de inventario -->
      <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <input
          type="search"
          [value]="search()"
          (input)="search.set($any($event.target).value)"
          placeholder="FILTRAR POR NOMBRE, CATEGORÍA O TALLA..."
          class="w-full rounded-lg border border-white/10 bg-[#12151e] px-3.5 py-2.5 font-mono text-xs text-white placeholder-zinc-500 focus:border-[var(--accent-primary)] focus:outline-none sm:max-w-md"
        />
      </div>

      <!-- Tabla / Lista de inventario -->
      <div class="overflow-x-auto rounded-2xl border border-white/10 bg-[#12151e]">
        <table class="w-full min-w-[760px] text-left font-mono text-xs">
          <thead class="border-b border-white/10 bg-[#0d1017] text-[10px] uppercase tracking-wider text-zinc-400">
            <tr>
              <th class="px-4 py-3">Prenda</th>
              <th class="px-3 py-3">Stock</th>
              <th class="px-3 py-3">Cantidad</th>
              <th class="px-3 py-3">Tallas</th>
              <th class="px-3 py-3">Precio / Costo</th>
              <th class="px-3 py-3">Estado</th>
              <th class="px-4 py-3 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-white/5">
            @for (item of filteredProducts(); track item.id) {
              <tr class="hover:bg-white/[0.02]">
                <td class="px-4 py-3">
                  <div class="flex items-center gap-3">
                    <img
                      [src]="item.imageUrl"
                      [alt]="item.name"
                      width="44"
                      height="56"
                      class="h-14 w-11 shrink-0 rounded border border-white/10 bg-[var(--bg-deep)] object-cover"
                    />
                    <div class="min-w-0">
                      <p class="truncate font-bold uppercase text-white">
                        {{ item.name }}
                        @if (item.featured) {
                          <span class="ml-1 text-[var(--accent-secondary)]" title="Destacada en ruleta">★</span>
                        }
                      </p>
                      <p class="text-[10px] text-zinc-400">{{ item.category }} · {{ item.symbol || '$$' }}</p>
                    </div>
                  </div>
                </td>
                <td class="px-3 py-3">
                  <button
                    type="button"
                    (click)="data.toggleStockType(item)"
                    title="Clic para alternar EN TIENDA / BAJO PEDIDO"
                    class="rounded px-2 py-1 text-[10px] font-bold uppercase transition-opacity hover:opacity-85"
                    [class]="item.stockType === 'EN_SITIO'
                      ? 'bg-[#10b981]/20 text-[#34d399] border border-[#10b981]/40'
                      : 'bg-[var(--accent-primary)]/20 text-[var(--accent-secondary)] border border-[var(--accent-primary)]/40'"
                  >
                    {{ item.stockType === 'EN_SITIO' ? 'EN TIENDA' : 'BAJO PEDIDO' }}
                  </button>
                </td>
                <td class="px-3 py-3">
                  <div class="inline-flex items-center rounded border border-white/15 bg-[#0d1017]">
                    <button
                      type="button"
                      (click)="data.adjustStockQuantity(item, -1)"
                      [disabled]="item.stockQuantity <= 0"
                      class="h-7 w-7 text-sm font-bold text-zinc-300 hover:bg-white/10 hover:text-white disabled:opacity-30"
                      [attr.aria-label]="'Restar unidad a ' + item.name"
                    >
                      −
                    </button>
                    <span
                      class="min-w-8 px-1.5 text-center text-xs font-bold"
                      [class]="item.stockQuantity <= 0 ? 'text-red-400' : item.stockQuantity <= 3 ? 'text-[var(--accent-secondary)]' : 'text-white'"
                    >
                      {{ item.stockQuantity }}
                    </span>
                    <button
                      type="button"
                      (click)="data.adjustStockQuantity(item, 1)"
                      class="h-7 w-7 text-sm font-bold text-zinc-300 hover:bg-white/10 hover:text-white"
                      [attr.aria-label]="'Sumar unidad a ' + item.name"
                    >
                      +
                    </button>
                  </div>
                </td>
                <td class="px-3 py-3 text-zinc-300">
                  {{ item.sizes.join(', ') }}
                </td>
                <td class="px-3 py-3">
                  <p class="font-bold text-white">{{ item.price | price }}</p>
                  @if (item.costPrice) {
                    <p class="text-[10px] text-zinc-400">
                      Costo: {{ item.costPrice | price }} ({{ marginPct(item) }}%)
                    </p>
                  } @else {
                    <p class="text-[10px] text-zinc-500">Sin costo base</p>
                  }
                </td>
                <td class="px-3 py-3">
                  <button
                    type="button"
                    (click)="data.toggleAvailable(item)"
                    class="rounded px-2 py-1 text-[10px] font-bold uppercase"
                    [class]="item.available
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : 'bg-red-500/15 text-red-300 border border-red-500/30'"
                  >
                    {{ item.available ? 'ACTIVA' : 'OCULTA' }}
                  </button>
                </td>
                <td class="px-4 py-3 text-right">
                  <div class="inline-flex gap-1.5">
                    <button
                      type="button"
                      (click)="copyPost(item)"
                      title="Copiar ficha oficial para Instagram / WhatsApp"
                      class="rounded border border-white/15 bg-[#0d1017] px-2.5 py-1 text-[10px] font-bold uppercase text-zinc-200 hover:border-[var(--accent-primary)]"
                    >
                      {{ copiedId() === item.id ? '✓ COPIADA' : 'FICHA' }}
                    </button>
                    <button
                      type="button"
                      (click)="startEdit(item)"
                      class="rounded border border-white/15 bg-[#0d1017] px-2.5 py-1 text-[10px] font-bold uppercase text-[var(--accent-secondary)] hover:border-[var(--accent-primary)]"
                    >
                      EDITAR
                    </button>
                    <button
                      type="button"
                      (click)="remove(item)"
                      class="rounded border border-red-500/30 bg-red-500/10 px-2.5 py-1 text-[10px] font-bold uppercase text-red-300 hover:bg-red-500/20"
                    >
                      BORRAR
                    </button>
                  </div>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="7" class="px-4 py-10 text-center text-zinc-500">
                  No hay prendas que coincidan con el filtro.
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `
})
export class AdminInventoryComponent {
  readonly data = inject(AdminDataService);
  private readonly fb = inject(FormBuilder);

  readonly symbols = SYMBOLS;
  readonly search = signal('');
  readonly formOpen = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly saving = signal(false);
  readonly uploading = signal(false);
  readonly submitted = signal(false);
  readonly quickPostOpen = signal(false);
  readonly quickPostText = signal('');
  readonly copiedId = signal<number | null>(null);

  readonly inStoreCount = computed(() => this.data.products().filter((p) => p.stockType === 'EN_SITIO').length);
  readonly onOrderCount = computed(() => this.data.products().filter((p) => p.stockType === 'BAJO_PEDIDO').length);
  readonly hiddenCount = computed(() => this.data.products().filter((p) => !p.available).length);

  readonly filteredProducts = computed(() => {
    const q = this.search().trim().toLowerCase();
    if (!q) return this.data.products();
    return this.data.products().filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.sizes.join(' ').toLowerCase().includes(q)
    );
  });

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    category: ['CAMISETAS', [Validators.required]],
    sizes: ['S, M, L, XL', [Validators.required]],
    stockQuantity: [8, [Validators.required, Validators.min(0)]],
    price: [95000, [Validators.required, Validators.min(0)]],
    costPrice: [45000, [Validators.min(0)]],
    stockType: ['EN_SITIO' as StockType, [Validators.required]],
    deliveryTime: ['Entrega inmediata / Hoy mismo'],
    badge: [''],
    symbol: ['$$'],
    imageUrl: ['/assets/products/drop-1.svg'],
    tagline: [''],
    brandName: [''],
    qualityLabel: ['FULL CALIDAD'],
    supplierCode: [''],
    description: [''],
    available: [true],
    featured: [false]
  });

  marginPct(item: Product): number {
    if (!item.price || !item.costPrice) return 0;
    return Math.round(((item.price - item.costPrice) / item.price) * 100);
  }

  invalid(field: 'name' | 'category' | 'sizes' | 'price'): boolean {
    const ctrl = this.form.controls[field];
    return ctrl.invalid && (ctrl.touched || this.submitted());
  }

  startCreate(): void {
    this.editingId.set(null);
    this.submitted.set(false);
    this.form.reset({
      name: '',
      category: 'CAMISETAS',
      sizes: 'S, M, L, XL',
      stockQuantity: 8,
      price: 95000,
      costPrice: 45000,
      stockType: 'EN_SITIO',
      deliveryTime: 'Entrega inmediata / Hoy mismo',
      badge: 'DROP NUEVO',
      symbol: '$$',
      imageUrl: '/assets/products/drop-1.svg',
      tagline: '',
      brandName: '',
      qualityLabel: 'FULL CALIDAD',
      supplierCode: '',
      description: '',
      available: true,
      featured: false
    });
    this.formOpen.set(true);
  }

  startEdit(item: Product): void {
    this.editingId.set(item.id);
    this.submitted.set(false);
    this.form.reset({
      name: item.name,
      category: item.category,
      sizes: item.sizes.join(', '),
      stockQuantity: item.stockQuantity,
      price: item.price,
      costPrice: item.costPrice ?? 0,
      stockType: item.stockType,
      deliveryTime: item.deliveryTime,
      badge: item.badge ?? '',
      symbol: item.symbol ?? '$$',
      imageUrl: item.imageUrl,
      tagline: item.tagline ?? '',
      brandName: item.brandName ?? '',
      qualityLabel: item.qualityLabel ?? 'FULL CALIDAD',
      supplierCode: item.supplierCode ?? '',
      description: item.description ?? '',
      available: item.available,
      featured: item.featured
    });
    this.formOpen.set(true);
  }

  applyQuickPost(): void {
    const parsed = parseOfficialPostTemplate(this.quickPostText());
    this.form.patchValue({
      name: parsed.name || this.form.controls.name.value,
      brandName: parsed.brandName,
      qualityLabel: parsed.qualityLabel,
      stockType: parsed.stockType,
      deliveryTime: parsed.deliveryTime,
      sizes: parsed.sizes,
      supplierCode: parsed.supplierCode,
      price: parsed.price || this.form.controls.price.value,
      category: parsed.category !== 'GENERAL' ? parsed.category : this.form.controls.category.value,
      badge: parsed.qualityLabel
    });
    this.quickPostOpen.set(false);
  }

  async copyPost(item: Product): Promise<void> {
    const text = formatOfficialPostTemplate(item);
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        this.copiedId.set(item.id);
        setTimeout(() => this.copiedId.set(null), 1600);
      }
    } catch {
      /* ignore */
    }
  }

  closeForm(): void {
    this.formOpen.set(false);
    this.editingId.set(null);
  }

  onStockTypeChange(): void {
    const mode = this.form.controls.stockType.value;
    this.form.controls.deliveryTime.setValue(
      mode === 'EN_SITIO' ? 'Entrega inmediata / Hoy mismo' : '3 a 5 días hábiles'
    );
  }

  async onFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    this.uploading.set(true);
    const url = await this.data.uploadProductImage(file);
    if (url) this.form.controls.imageUrl.setValue(url);
    this.uploading.set(false);
    input.value = '';
  }

  async save(): Promise<void> {
    this.submitted.set(true);
    this.form.markAllAsTouched();
    if (this.form.invalid || this.saving()) return;

    this.saving.set(true);
    const raw = this.form.getRawValue();
    const payload: ProductPayload = {
      name: raw.name,
      category: raw.category,
      sizes: raw.sizes,
      stockQuantity: Math.max(0, Number(raw.stockQuantity) || 0),
      price: Number(raw.price) || 0,
      costPrice: Number(raw.costPrice) || 0,
      stockType: raw.stockType,
      deliveryTime: raw.deliveryTime,
      badge: raw.badge || null,
      symbol: raw.symbol || '$$',
      imageUrl: raw.imageUrl,
      tagline: raw.tagline || null,
      brandName: raw.brandName || null,
      qualityLabel: raw.qualityLabel || null,
      supplierCode: raw.supplierCode || null,
      description: raw.description || null,
      available: raw.available,
      featured: raw.featured
    };

    const id = this.editingId();
    const result = id ? await this.data.updateProduct(id, payload) : await this.data.createProduct(payload);
    this.saving.set(false);
    if (result) this.closeForm();
  }

  async remove(item: Product): Promise<void> {
    await this.data.deleteProduct(item.id);
  }
}
