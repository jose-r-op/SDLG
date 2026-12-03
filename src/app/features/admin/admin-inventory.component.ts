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
import { PRODUCT_CATEGORIES, SIZE_GROUPS } from '../../core/config/catalog-options';
import { ProductPayload } from '../../core/models/admin.model';
import {
  Product,
  StockType,
  formatOfficialPostTemplate,
  parseOfficialPostTemplate,
  parseSizes
} from '../../core/models/product.model';
import { PricePipe } from '../../core/pipes/price.pipe';
import { AdminDataService } from '../../core/services/admin-data.service';
import { ConfirmModalComponent, ConfirmModalConfig } from '../../shared/components/confirm-modal.component';
import { MultiSelectDropdownComponent } from '../../shared/components/multi-select-dropdown.component';

const SYMBOLS = ['$$', '777', '🎲', '♛', '♠', '★'] as const;
type StockFilterValue = 'TODOS' | StockType;
type StatusFilterValue = 'TODOS' | 'ACTIVA' | 'OCULTA';
type QtyFilterValue = 'TODOS' | 'CON_STOCK' | 'BAJO' | 'AGOTADO';

type PendingInventoryAction =
  | { kind: 'SAVE' }
  | { kind: 'CANCEL_FORM' }
  | { kind: 'DELETE'; product: Product }
  | { kind: 'TOGGLE_STOCK'; product: Product; nextType: StockType }
  | { kind: 'TOGGLE_STATUS'; product: Product };

@Component({
  selector: 'app-admin-inventory',
  standalone: true,
  imports: [ReactiveFormsModule, PricePipe, MultiSelectDropdownComponent, ConfirmModalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col gap-5">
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

      <!-- Barra de Filtros por Columna (estilo Table Filters) -->
      <section class="rounded-2xl border border-white/10 bg-[#12151e] p-3.5 sm:p-4" aria-label="Filtros de inventario">
        <div class="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
          <!-- Búsqueda libre -->
          <div class="relative sm:col-span-2">
            <input
              type="search"
              [value]="search()"
              (input)="search.set($any($event.target).value)"
              placeholder="Buscar prenda, marca, código..."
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

          <!-- Filtro Columna: Categoría (Multiselect) -->
          <app-multi-select-dropdown
            [compact]="true"
            label="Categoría"
            placeholder="Categoría"
            [options]="categoryOptions()"
            [selected]="categoryFilter()"
            (selectedChange)="categoryFilter.set($event)"
          />

          <!-- Filtro Columna: Tallas (Multiselect) -->
          <app-multi-select-dropdown
            [compact]="true"
            label="Tallas"
            placeholder="Tallas"
            [groups]="sizeGroups"
            [selected]="sizeFilter()"
            (selectedChange)="sizeFilter.set($event)"
          />

          <!-- Filtro Columna: Tipo de Stock -->
          <select
            [value]="stockFilter()"
            (change)="stockFilter.set($any($event.target).value)"
            aria-label="Filtrar por tipo de stock"
            class="rounded-lg border border-white/15 bg-[#0d1017] px-3 py-2 font-mono text-xs font-bold uppercase text-zinc-200 focus:border-[var(--accent-primary)] focus:outline-none"
          >
            <option value="TODOS">Stock: Todos</option>
            <option value="EN_SITIO">Stock: En tienda</option>
            <option value="BAJO_PEDIDO">Stock: Bajo pedido</option>
          </select>

          <!-- Filtro Columna: Estado -->
          <select
            [value]="statusFilter()"
            (change)="statusFilter.set($any($event.target).value)"
            aria-label="Filtrar por estado de visibilidad"
            class="rounded-lg border border-white/15 bg-[#0d1017] px-3 py-2 font-mono text-xs font-bold uppercase text-zinc-200 focus:border-[var(--accent-primary)] focus:outline-none"
          >
            <option value="TODOS">Estado: Todos</option>
            <option value="ACTIVA">Estado: Activas</option>
            <option value="OCULTA">Estado: Ocultas</option>
          </select>
        </div>

        <!-- Fila secundaria: filtro cantidad + resumen y reset -->
        <div class="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/5 pt-3 font-mono text-[11px]">
          <div class="flex flex-wrap items-center gap-2">
            <span class="text-zinc-400">Cantidad:</span>
            @for (qf of qtyFilterOptions; track qf.value) {
              <button
                type="button"
                (click)="qtyFilter.set(qf.value)"
                class="rounded-md border px-2.5 py-1 text-[10px] font-bold uppercase transition-colors"
                [class]="qtyFilter() === qf.value
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                  : 'border-white/10 bg-[#0d1017] text-zinc-400 hover:text-white'"
              >
                {{ qf.label }}
              </button>
            }
          </div>

          <div class="flex items-center gap-3">
            <span class="text-zinc-400">
              Mostrando <strong class="text-white">{{ filteredProducts().length }}</strong> de {{ data.products().length }}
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

      <!-- Tabla / Lista de inventario -->
      <div class="overflow-x-auto rounded-2xl border border-white/10 bg-[#12151e]">
        <table class="w-full min-w-[820px] text-left font-mono text-xs">
          <thead class="border-b border-white/10 bg-[#0d1017] text-[10px] uppercase tracking-wider text-zinc-400">
            <tr>
              <th class="px-4 py-3">Prenda</th>
              <th class="px-3 py-3">Stock (Editable)</th>
              <th class="px-3 py-3 text-center">Cantidad</th>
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
                      <p class="text-[10px] text-zinc-400">
                        {{ item.category }}
                        @if (item.brandName) { · {{ item.brandName }} }
                        · {{ item.symbol || '$$' }}
                      </p>
                    </div>
                  </div>
                </td>

                <!-- Stock claramente editable (selector explícito con confirmación antes de aplicar) -->
                <td class="px-3 py-3">
                  <div class="flex flex-col gap-1">
                    <div class="relative inline-flex w-fit items-center">
                      <select
                        [value]="item.stockType"
                        (change)="requestStockTypeChange(item, $event)"
                        [attr.aria-label]="'Cambiar disponibilidad de ' + item.name"
                        class="cursor-pointer appearance-none rounded-lg border py-1.5 pl-2.5 pr-7 text-[10px] font-bold uppercase transition-colors focus:outline-none focus:ring-1 focus:ring-[var(--accent-primary)]"
                        [class]="item.stockType === 'EN_SITIO'
                          ? 'border-[#10b981]/50 bg-[#10b981]/15 text-[#34d399]'
                          : 'border-[var(--accent-primary)]/50 bg-[var(--accent-primary)]/15 text-[var(--accent-secondary)]'"
                      >
                        <option value="EN_SITIO" class="bg-[#0d1017] text-white">EN TIENDA</option>
                        <option value="BAJO_PEDIDO" class="bg-[#0d1017] text-white">BAJO PEDIDO</option>
                      </select>
                      <svg
                        class="pointer-events-none absolute right-2 h-3 w-3 opacity-80"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="2.5"
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                      >
                        <path stroke-linecap="round" stroke-linejoin="round" d="m6 9 6 6 6-6" />
                      </svg>
                    </div>
                    <span class="text-[9px] text-zinc-500">Toca para cambiar</span>
                  </div>
                </td>

                <!-- Cantidad solo visible en la tabla (editable únicamente dentro del modal) -->
                <td class="px-3 py-3 text-center">
                  <span
                    class="inline-flex min-w-14 items-center justify-center rounded-lg border px-2.5 py-1 text-xs font-bold"
                    [class]="item.stockQuantity <= 0
                      ? 'border-red-500/40 bg-red-500/10 text-red-300'
                      : item.stockQuantity <= 3
                        ? 'border-amber-400/40 bg-amber-400/10 text-amber-300'
                        : 'border-white/10 bg-[#0d1017] text-white'"
                    title="Edita la cantidad dentro del modal de Editar Prenda"
                  >
                    {{ item.stockQuantity }} uds
                  </span>
                </td>

                <td class="px-3 py-3 text-zinc-300">
                  <div class="flex max-w-[170px] flex-wrap gap-1">
                    @for (sz of item.sizes; track sz) {
                      <span class="rounded border border-white/10 bg-[#0d1017] px-1.5 py-0.5 text-[10px] font-bold text-zinc-200">
                        {{ sz }}
                      </span>
                    }
                  </div>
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
                    (click)="requestToggleStatus(item)"
                    class="rounded-lg border px-2.5 py-1 text-[10px] font-bold uppercase transition-opacity hover:opacity-85"
                    [class]="item.available
                      ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300'
                      : 'border-red-500/35 bg-red-500/15 text-red-300'"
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
                      class="rounded-lg border border-white/15 bg-[#0d1017] px-2.5 py-1.5 text-[10px] font-bold uppercase text-zinc-200 hover:border-[var(--accent-primary)]"
                    >
                      {{ copiedId() === item.id ? '✓ COPIADA' : 'FICHA' }}
                    </button>
                    <button
                      type="button"
                      (click)="startEdit(item)"
                      class="rounded-lg border border-[var(--accent-primary)]/40 bg-[#0d1017] px-2.5 py-1.5 text-[10px] font-bold uppercase text-[var(--accent-secondary)] hover:bg-[var(--accent-primary)] hover:text-white"
                    >
                      EDITAR
                    </button>
                    <button
                      type="button"
                      (click)="requestDelete(item)"
                      class="rounded-lg border border-red-500/35 bg-red-500/10 px-2.5 py-1.5 text-[10px] font-bold uppercase text-red-300 hover:bg-red-500/20"
                    >
                      BORRAR
                    </button>
                  </div>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="7" class="px-4 py-10 text-center text-zinc-500">
                  No hay prendas que coincidan con los filtros seleccionados.
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>

    <!-- Modal Bloqueante Crear / Editar Prenda -->
    @if (formOpen()) {
      <div
        class="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-6"
        role="dialog"
        aria-modal="true"
        [attr.aria-label]="editingId() ? 'Editar prenda' : 'Crear nueva prenda'"
        (click)="onFormBackdropClick($event)"
      >
        <form
          [formGroup]="form"
          (ngSubmit)="requestSave()"
          (click)="$event.stopPropagation()"
          class="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[var(--accent-primary)]/50 bg-[#12151e] shadow-2xl"
          novalidate
        >
          <!-- Cabecera fija del modal -->
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#0d1017] px-5 py-4">
            <div>
              <p class="font-mono text-[10px] uppercase tracking-widest text-zinc-400">
                // INVENTARIO LA GRA$$A COL
              </p>
              <h3 class="font-display text-2xl leading-none tracking-wider text-[var(--accent-secondary)] sm:text-3xl">
                {{ editingId() ? 'EDITAR PRENDA #' + editingId() : 'CREAR NUEVA PRENDA' }}
              </h3>
            </div>
            <div class="flex items-center gap-2">
              <button
                type="button"
                (click)="quickPostOpen.set(!quickPostOpen())"
                class="rounded-lg border border-[var(--accent-primary)]/50 bg-[#12151e] px-3 py-1.5 font-mono text-[11px] font-bold uppercase text-[var(--accent-secondary)] hover:bg-[var(--accent-primary)] hover:text-white"
              >
                {{ quickPostOpen() ? 'OCULTAR FICHA' : '📋 PEGAR FICHA OFICIAL' }}
              </button>
              <button
                type="button"
                (click)="requestCancelForm()"
                aria-label="Cancelar y cerrar modal"
                class="rounded-lg border border-white/15 px-3 py-1.5 font-mono text-xs text-zinc-300 hover:border-white/30 hover:text-white"
              >
                ✕
              </button>
            </div>
          </div>

          <!-- Cuerpo desplazable del modal -->
          <div class="flex-1 overflow-y-auto p-5">
            <!-- Pegado rápido ficha oficial -->
            @if (quickPostOpen()) {
              <div class="mb-5 rounded-xl border border-[var(--accent-primary)]/40 bg-[#0d1017] p-3.5">
                <p class="mb-2 font-mono text-[11px] text-zinc-300">
                  Pega el texto oficial (<strong class="text-[var(--accent-secondary)]">marca / calidad / Disponibilidad / Tallas EUR / Cod / Precio de venta</strong>) para autocompletar:
                </p>
                <textarea
                  rows="4"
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

            <!-- Vista previa de Imagen + Carga de archivo -->
            <div class="mb-5 grid grid-cols-1 gap-4 rounded-xl border border-white/10 bg-[#0d1017] p-4 sm:grid-cols-12">
              <div class="flex justify-center sm:col-span-4">
                <div class="relative aspect-[3/4] w-40 overflow-hidden rounded-xl border border-white/15 bg-[#07080c] sm:w-full sm:max-w-[180px]">
                  @if (previewImageUrl()) {
                    <img
                      [src]="previewImageUrl()"
                      [alt]="form.controls.name.value || 'Vista previa de prenda'"
                      class="h-full w-full object-cover"
                    />
                  } @else {
                    <div class="flex h-full items-center justify-center font-mono text-[11px] text-zinc-500">
                      SIN IMAGEN
                    </div>
                  }
                  <span class="keep-dark-surface absolute bottom-1.5 left-1.5 rounded bg-black/75 px-2 py-0.5 font-mono text-[9px] font-bold uppercase text-white">
                    VISTA PREVIA
                  </span>
                </div>
              </div>

              <div class="flex flex-col justify-center gap-3 sm:col-span-8">
                <div>
                  <p class="font-mono text-[10px] uppercase tracking-widest text-[var(--accent-secondary)]">
                    // IMAGEN DE LA PRENDA
                  </p>
                  <p class="mt-0.5 font-mono text-[11px] text-zinc-400">
                    Sube una foto desde tu equipo/celular o pega la ruta/URL directa. La vista previa se actualiza al instante.
                  </p>
                </div>

                <div class="flex flex-col gap-2 sm:flex-row">
                  <input
                    formControlName="imageUrl"
                    placeholder="/assets/products/drop-1.svg o https://..."
                    class="flex-1 rounded-lg border border-white/15 bg-[#12151e] px-3 py-2 font-mono text-xs text-white focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                  <label class="inline-flex cursor-pointer items-center justify-center rounded-lg bg-[var(--accent-primary)] px-4 py-2 font-mono text-[11px] font-bold uppercase text-white hover:opacity-90">
                    {{ uploading() ? 'SUBIENDO...' : '📷 SUBIR FOTO' }}
                    <input type="file" accept="image/*" class="hidden" (change)="onFileSelected($event)" />
                  </label>
                </div>

                @if (submitted() && form.invalid) {
                  <p class="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 font-mono text-[11px] text-red-300" role="alert">
                    Revisa los campos obligatorios marcados con * (Nombre, Categoría, al menos una Talla y Precio).
                  </p>
                }
              </div>
            </div>

            <!-- Campos del formulario -->
            <div class="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
                Nombre de la prenda *
                <input
                  formControlName="name"
                  placeholder="EJ. HOODIE BARRIO 777"
                  class="rounded-lg border bg-[#0d1017] px-3 py-2 text-xs text-white focus:outline-none focus:ring-1"
                  [class]="invalid('name') ? 'border-red-500 focus:ring-red-500' : 'border-white/15 focus:border-[var(--accent-primary)] focus:ring-[var(--accent-primary)]'"
                />
              </label>

              <!-- Categoría como Dropdown real -->
              <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
                Categoría *
                <select
                  formControlName="category"
                  class="rounded-lg border bg-[#0d1017] px-3 py-2 text-xs font-bold uppercase text-white focus:outline-none focus:ring-1"
                  [class]="invalid('category') ? 'border-red-500 focus:ring-red-500' : 'border-white/15 focus:border-[var(--accent-primary)] focus:ring-[var(--accent-primary)]'"
                >
                  @for (cat of categoryOptions(); track cat) {
                    <option [value]="cat">{{ cat }}</option>
                  }
                </select>
              </label>

              <!-- Tallas con Multiselect Dropdown (estilo Dribbble Table Filters) -->
              <div class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
                <span>Tallas disponibles *</span>
                <app-multi-select-dropdown
                  placeholder="Seleccionar tallas..."
                  [groups]="sizeGroups"
                  [selected]="selectedSizes()"
                  [invalid]="invalid('sizes')"
                  (selectedChange)="onSizesSelected($event)"
                />
              </div>

              <!-- Cantidad editable dentro del modal -->
              <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
                Cantidad en stock *
                <input
                  type="number"
                  min="0"
                  step="1"
                  formControlName="stockQuantity"
                  class="rounded-lg border border-white/15 bg-[#0d1017] px-3 py-2 text-xs font-bold text-[var(--accent-secondary)] focus:border-[var(--accent-primary)] focus:outline-none"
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
                  [class]="invalid('price') ? 'border-red-500 focus:ring-red-500' : 'border-white/15 focus:border-[var(--accent-primary)] focus:ring-[var(--accent-primary)]'"
                />
              </label>

              <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
                Costo base (COP)
                <input
                  type="number"
                  min="0"
                  step="1000"
                  formControlName="costPrice"
                  class="rounded-lg border border-white/15 bg-[#0d1017] px-3 py-2 text-xs text-white focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </label>

              <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
                Tipo de stock *
                <select
                  formControlName="stockType"
                  (change)="onStockTypeChange()"
                  class="rounded-lg border border-white/15 bg-[#0d1017] px-3 py-2 text-xs text-white focus:border-[var(--accent-primary)] focus:outline-none"
                >
                  <option value="EN_SITIO">EN TIENDA (Entrega inmediata)</option>
                  <option value="BAJO_PEDIDO">BAJO PEDIDO (Por encargo)</option>
                </select>
              </label>

              <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
                Tiempo de entrega
                <input
                  formControlName="deliveryTime"
                  placeholder="Entrega inmediata / 3 a 5 días hábiles"
                  class="rounded-lg border border-white/15 bg-[#0d1017] px-3 py-2 text-xs text-white focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </label>

              <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
                Badge (Opcional)
                <input
                  formControlName="badge"
                  placeholder="DROP NUEVO, TOP VENTAS..."
                  class="rounded-lg border border-white/15 bg-[#0d1017] px-3 py-2 text-xs text-white focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </label>

              <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
                Símbolo ruleta
                <select
                  formControlName="symbol"
                  class="rounded-lg border border-white/15 bg-[#0d1017] px-3 py-2 text-xs text-white focus:border-[var(--accent-primary)] focus:outline-none"
                >
                  @for (sym of symbols; track sym) {
                    <option [value]="sym">{{ sym }}</option>
                  }
                </select>
              </label>

              <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
                Marca (Ficha oficial)
                <input
                  formControlName="brandName"
                  placeholder="PUMA, NIKE, JORDAN, AMIRI..."
                  class="rounded-lg border border-white/15 bg-[#0d1017] px-3 py-2 text-xs text-white focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </label>

              <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
                Calidad
                <input
                  formControlName="qualityLabel"
                  placeholder="FULL CALIDAD, 1.1 ESPEJO..."
                  class="rounded-lg border border-white/15 bg-[#0d1017] px-3 py-2 text-xs text-white focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </label>

              <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
                Cod / Proveedor
                <input
                  formControlName="supplierCode"
                  placeholder="Lacentral, MedalloSneakers..."
                  class="rounded-lg border border-white/15 bg-[#0d1017] px-3 py-2 text-xs text-white focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </label>

              <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300 md:col-span-2">
                Tagline corto
                <input
                  formControlName="tagline"
                  placeholder="Algodón 280GSM · Fit boxy"
                  class="rounded-lg border border-white/15 bg-[#0d1017] px-3 py-2 text-xs text-white focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </label>

              <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300 md:col-span-2 lg:col-span-3">
                Descripción completa
                <textarea
                  formControlName="description"
                  rows="2"
                  placeholder="Detalles de tela, corte, materiales y acabados..."
                  class="resize-none rounded-lg border border-white/15 bg-[#0d1017] px-3 py-2 text-xs text-white focus:border-[var(--accent-primary)] focus:outline-none"
                ></textarea>
              </label>
            </div>

            <div class="mt-4 flex flex-wrap gap-5 border-t border-white/10 pt-4 font-mono text-xs text-zinc-200">
              <label class="inline-flex cursor-pointer items-center gap-2">
                <input type="checkbox" formControlName="available" class="h-4 w-4 accent-[#10b981]" />
                <span>Disponible en catálogo público</span>
              </label>
              <label class="inline-flex cursor-pointer items-center gap-2">
                <input type="checkbox" formControlName="featured" class="h-4 w-4 accent-[var(--accent-primary)]" />
                <span>Destacada en Ruleta del Drop</span>
              </label>
            </div>
          </div>

          <!-- Pie fijo del modal -->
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
              [disabled]="saving() || uploading()"
              class="rounded-lg bg-[#10b981] px-6 py-2.5 font-bold uppercase tracking-wider text-black transition-colors hover:bg-[#22c55e] disabled:opacity-50"
            >
              {{ saving() ? 'GUARDANDO...' : editingId() ? 'GUARDAR CAMBIOS' : 'CREAR PRENDA' }}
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
export class AdminInventoryComponent implements OnDestroy {
  readonly data = inject(AdminDataService);
  private readonly fb = inject(FormBuilder);

  readonly symbols = SYMBOLS;
  readonly sizeGroups = SIZE_GROUPS;
  readonly qtyFilterOptions: readonly { value: QtyFilterValue; label: string }[] = [
    { value: 'TODOS', label: 'Todas' },
    { value: 'CON_STOCK', label: 'Con stock' },
    { value: 'BAJO', label: 'Bajo (1-3)' },
    { value: 'AGOTADO', label: 'Agotadas (0)' }
  ];

  // Filtros de tabla por columna
  readonly search = signal('');
  readonly categoryFilter = signal<string[]>([]);
  readonly sizeFilter = signal<string[]>([]);
  readonly stockFilter = signal<StockFilterValue>('TODOS');
  readonly statusFilter = signal<StatusFilterValue>('TODOS');
  readonly qtyFilter = signal<QtyFilterValue>('TODOS');

  // Estado del modal de formulario y confirmaciones
  readonly formOpen = signal(false);
  readonly editingId = signal<number | null>(null);
  readonly selectedSizes = signal<string[]>(['S', 'M', 'L', 'XL']);
  readonly previewImageUrl = signal<string>('/assets/products/drop-1.svg');
  readonly saving = signal(false);
  readonly uploading = signal(false);
  readonly submitted = signal(false);
  readonly quickPostOpen = signal(false);
  readonly quickPostText = signal('');
  readonly copiedId = signal<number | null>(null);

  readonly confirmConfig = signal<ConfirmModalConfig | null>(null);
  private pendingAction: PendingInventoryAction | null = null;
  private pendingSelectReset: (() => void) | null = null;

  readonly inStoreCount = computed(() => this.data.products().filter((p) => p.stockType === 'EN_SITIO').length);
  readonly onOrderCount = computed(() => this.data.products().filter((p) => p.stockType === 'BAJO_PEDIDO').length);
  readonly hiddenCount = computed(() => this.data.products().filter((p) => !p.available).length);

  readonly categoryOptions = computed(() => {
    const dynamic = this.data.products().map((p) => p.category.trim().toUpperCase()).filter(Boolean);
    return Array.from(new Set([...PRODUCT_CATEGORIES, ...dynamic]));
  });

  readonly activeFiltersCount = computed(() => {
    let count = 0;
    if (this.search().trim()) count++;
    if (this.categoryFilter().length) count++;
    if (this.sizeFilter().length) count++;
    if (this.stockFilter() !== 'TODOS') count++;
    if (this.statusFilter() !== 'TODOS') count++;
    if (this.qtyFilter() !== 'TODOS') count++;
    return count;
  });

  readonly filteredProducts = computed(() => {
    const q = this.search().trim().toLowerCase();
    const cats = this.categoryFilter();
    const sizes = this.sizeFilter();
    const stock = this.stockFilter();
    const status = this.statusFilter();
    const qty = this.qtyFilter();

    return this.data.products().filter((p) => {
      if (q) {
        const hay = [
          p.name,
          p.category,
          p.brandName ?? '',
          p.supplierCode ?? '',
          p.qualityLabel ?? '',
          p.sizes.join(' ')
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (cats.length && !cats.includes(p.category.toUpperCase())) return false;
      if (sizes.length && !p.sizes.some((s) => sizes.includes(s))) return false;
      if (stock !== 'TODOS' && p.stockType !== stock) return false;
      if (status === 'ACTIVA' && !p.available) return false;
      if (status === 'OCULTA' && p.available) return false;
      if (qty === 'CON_STOCK' && p.stockQuantity <= 0) return false;
      if (qty === 'BAJO' && (p.stockQuantity <= 0 || p.stockQuantity > 3)) return false;
      if (qty === 'AGOTADO' && p.stockQuantity > 0) return false;
      return true;
    });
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

  constructor() {
    this.form.controls.imageUrl.valueChanges.subscribe((val) => {
      this.previewImageUrl.set((val ?? '').trim());
    });

    effect(() => {
      const locked = this.formOpen() || this.confirmConfig() !== null;
      if (typeof document !== 'undefined') {
        document.body.style.overflow = locked ? 'hidden' : '';
      }
    });
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.confirmConfig()) return; // ConfirmModal maneja su propio Escape
    if (this.formOpen()) {
      this.requestCancelForm();
    }
  }

  ngOnDestroy(): void {
    if (typeof document !== 'undefined') {
      document.body.style.overflow = '';
    }
  }

  resetFilters(): void {
    this.search.set('');
    this.categoryFilter.set([]);
    this.sizeFilter.set([]);
    this.stockFilter.set('TODOS');
    this.statusFilter.set('TODOS');
    this.qtyFilter.set('TODOS');
  }

  marginPct(item: Product): number {
    if (!item.price || !item.costPrice) return 0;
    return Math.round(((item.price - item.costPrice) / item.price) * 100);
  }

  invalid(field: 'name' | 'category' | 'sizes' | 'price'): boolean {
    const ctrl = this.form.controls[field];
    return ctrl.invalid && (ctrl.touched || this.submitted());
  }

  onSizesSelected(sizes: string[]): void {
    this.selectedSizes.set(sizes);
    this.form.controls.sizes.setValue(sizes.join(', '));
    this.form.controls.sizes.markAsTouched();
    this.form.controls.sizes.markAsDirty();
  }

  startCreate(): void {
    this.editingId.set(null);
    this.submitted.set(false);
    this.quickPostOpen.set(false);
    const defaultSizes = ['S', 'M', 'L', 'XL'];
    this.selectedSizes.set(defaultSizes);
    this.form.reset({
      name: '',
      category: 'ZAPATOS',
      sizes: defaultSizes.join(', '),
      stockQuantity: 8,
      price: 165000,
      costPrice: 95000,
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
    this.previewImageUrl.set('/assets/products/drop-1.svg');
    this.formOpen.set(true);
  }

  startEdit(item: Product): void {
    this.editingId.set(item.id);
    this.submitted.set(false);
    this.quickPostOpen.set(false);
    const itemSizes = item.sizes.length ? [...item.sizes] : ['ÚNICA'];
    this.selectedSizes.set(itemSizes);
    this.form.reset({
      name: item.name,
      category: item.category.toUpperCase(),
      sizes: itemSizes.join(', '),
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
    this.previewImageUrl.set(item.imageUrl);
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
        ? '¿Deseas cancelar la edición de esta prenda? Los cambios no guardados se perderán.'
        : '¿Deseas cancelar la creación de esta prenda? Se descartará la información ingresada.',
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
      title: isEdit ? 'CONFIRMAR EDICIÓN DE PRENDA' : 'CONFIRMAR CREACIÓN DE PRENDA',
      message: isEdit
        ? '¿Deseas guardar los cambios realizados en esta prenda del inventario?'
        : '¿Deseas crear y guardar esta nueva prenda en el inventario?',
      detail: `${raw.name.trim().toUpperCase()} · ${raw.category} · ${raw.stockQuantity} uds · $${Number(raw.price).toLocaleString('es-CO')}`,
      confirmLabel: isEdit ? 'SÍ, GUARDAR CAMBIOS' : 'SÍ, CREAR PRENDA',
      cancelLabel: 'REVISAR',
      variant: 'primary'
    });
  }

  requestDelete(item: Product): void {
    this.pendingAction = { kind: 'DELETE', product: item };
    this.confirmConfig.set({
      title: 'ELIMINAR PRENDA DEL INVENTARIO',
      message: 'Estás a punto de eliminar permanentemente esta prenda del catálogo y de la base de datos.',
      detail: `#${item.id} · ${item.name} (${item.category} · ${item.stockQuantity} uds)`,
      confirmLabel: 'ELIMINAR DEFINITIVAMENTE',
      cancelLabel: 'CANCELAR',
      variant: 'danger',
      doubleConfirm: true,
      doubleConfirmLabel: `Confirmo que deseo eliminar permanentemente "${item.name}" del inventario.`
    });
  }

  requestStockTypeChange(item: Product, event: Event): void {
    const select = event.target as HTMLSelectElement;
    const nextType = select.value as StockType;
    if (nextType === item.stockType) return;

    // Revertir visualmente hasta que el admin confirme en el modal
    const prevType = item.stockType;
    select.value = prevType;
    this.pendingSelectReset = () => {
      select.value = prevType;
    };

    const nextLabel = nextType === 'EN_SITIO' ? 'EN TIENDA (Entrega inmediata)' : 'BAJO PEDIDO (3 a 5 días)';
    this.pendingAction = { kind: 'TOGGLE_STOCK', product: item, nextType };
    this.confirmConfig.set({
      title: 'CAMBIAR TIPO DE STOCK',
      message: `¿Confirmas cambiar la disponibilidad de esta prenda a ${nextLabel}?`,
      detail: `${item.name} · Estado actual: ${prevType === 'EN_SITIO' ? 'EN TIENDA' : 'BAJO PEDIDO'} → ${nextType === 'EN_SITIO' ? 'EN TIENDA' : 'BAJO PEDIDO'}`,
      confirmLabel: 'SÍ, CAMBIAR STOCK',
      cancelLabel: 'MANTENER IGUAL',
      variant: 'warning'
    });
  }

  requestToggleStatus(item: Product): void {
    const nextState = item.available ? 'OCULTA (no visible al público)' : 'ACTIVA (visible en tienda)';
    this.pendingAction = { kind: 'TOGGLE_STATUS', product: item };
    this.confirmConfig.set({
      title: item.available ? 'OCULTAR PRENDA DEL CATÁLOGO' : 'ACTIVAR PRENDA EN CATÁLOGO',
      message: `¿Deseas cambiar el estado de esta prenda a ${nextState}?`,
      detail: `${item.name} · ${item.category}`,
      confirmLabel: item.available ? 'SÍ, OCULTAR' : 'SÍ, ACTIVAR',
      cancelLabel: 'CANCELAR',
      variant: 'warning'
    });
  }

  dismissConfirm(): void {
    this.pendingSelectReset?.();
    this.pendingSelectReset = null;
    this.pendingAction = null;
    this.confirmConfig.set(null);
  }

  async executeConfirmedAction(): Promise<void> {
    const action = this.pendingAction;
    this.pendingAction = null;
    this.pendingSelectReset = null;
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
        await this.data.deleteProduct(action.product.id);
        break;
      case 'TOGGLE_STOCK':
        if (action.product.stockType !== action.nextType) {
          await this.data.toggleStockType(action.product);
        }
        break;
      case 'TOGGLE_STATUS':
        await this.data.toggleAvailable(action.product);
        break;
    }
  }

  applyQuickPost(): void {
    const parsed = parseOfficialPostTemplate(this.quickPostText());
    const parsedSizes = parseSizes(parsed.sizes);
    this.selectedSizes.set(parsedSizes);
    this.form.patchValue({
      name: parsed.name || this.form.controls.name.value,
      brandName: parsed.brandName,
      qualityLabel: parsed.qualityLabel,
      stockType: parsed.stockType,
      deliveryTime: parsed.deliveryTime,
      sizes: parsedSizes.join(', '),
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
    this.quickPostOpen.set(false);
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
    if (url) {
      this.form.controls.imageUrl.setValue(url);
      this.previewImageUrl.set(url);
    }
    this.uploading.set(false);
    input.value = '';
  }

  private async performSave(): Promise<void> {
    if (this.form.invalid || this.saving()) return;
    this.saving.set(true);
    const raw = this.form.getRawValue();
    const payload: ProductPayload = {
      name: raw.name,
      category: raw.category,
      sizes: this.selectedSizes().join(', ') || raw.sizes,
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
}
