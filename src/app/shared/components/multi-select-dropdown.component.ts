import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  computed,
  inject,
  input,
  output,
  signal
} from '@angular/core';
import { MultiSelectGroup } from '../../core/config/catalog-options';

@Component({
  selector: 'app-multi-select-dropdown',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'relative block' },
  template: `
    <!-- Botón disparador del dropdown -->
    <button
      type="button"
      (click)="toggle()"
      [attr.aria-expanded]="open()"
      aria-haspopup="listbox"
      class="flex w-full items-center justify-between gap-2 rounded-lg border bg-[#0d1017] text-left font-mono text-xs transition-colors focus:outline-none focus:ring-1"
      [class]="triggerClasses()"
    >
      <div class="flex min-w-0 flex-1 flex-wrap items-center gap-1">
        @if (compact()) {
          <span class="truncate text-[11px] font-bold uppercase" [class]="selected().length ? 'text-white' : 'text-zinc-400'">
            {{ label() || placeholder() }}
          </span>
          @if (selected().length > 0) {
            <span class="rounded-full bg-[var(--accent-primary)] px-1.5 py-0.5 text-[10px] font-bold text-white">
              {{ selected().length }}
            </span>
          }
        } @else if (selected().length === 0) {
          <span class="truncate text-zinc-500">{{ placeholder() }}</span>
        } @else {
          @for (item of visibleChips(); track item) {
            <span class="inline-flex items-center gap-1 rounded-md border border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/15 px-1.5 py-0.5 text-[10px] font-bold uppercase text-[var(--accent-secondary)]">
              {{ item }}
              <span
                role="button"
                tabindex="-1"
                (click)="$event.stopPropagation(); removeItem(item)"
                class="cursor-pointer opacity-75 hover:opacity-100"
                [attr.aria-label]="'Quitar ' + item"
              >
                ×
              </span>
            </span>
          }
          @if (overflowCount() > 0) {
            <span class="rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] font-bold text-zinc-300">
              +{{ overflowCount() }}
            </span>
          }
        }
      </div>

      <div class="flex shrink-0 items-center gap-1">
        @if (selected().length > 0 && compact()) {
          <span
            role="button"
            tabindex="-1"
            (click)="$event.stopPropagation(); clearAll()"
            aria-label="Limpiar selección"
            class="inline-flex h-4 w-4 items-center justify-center rounded-full bg-white/10 text-[10px] text-zinc-300 hover:bg-red-500/30 hover:text-red-200"
          >
            ×
          </span>
        }
        <svg
          class="h-3.5 w-3.5 text-zinc-400 transition-transform duration-150"
          [class.rotate-180]="open()"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path stroke-linecap="round" stroke-linejoin="round" d="m6 9 6 6 6-6" />
        </svg>
      </div>
    </button>

    <!-- Panel flotante estilo Table Filters -->
    @if (open()) {
      <div
        class="absolute z-[60] mt-1.5 w-full min-w-[250px] overflow-hidden rounded-xl border border-white/15 bg-[#0d1017] shadow-2xl"
        [class]="align() === 'right' ? 'right-0' : 'left-0'"
        role="listbox"
        aria-multiselectable="true"
        (click)="$event.stopPropagation()"
      >
        <!-- Buscador interno -->
        @if (searchable()) {
          <div class="border-b border-white/10 p-2.5">
            <div class="relative">
              <input
                type="search"
                [value]="query()"
                (input)="query.set($any($event.target).value)"
                placeholder="Buscar opción..."
                class="w-full rounded-lg border border-white/10 bg-[#12151e] py-1.5 pl-7 pr-2.5 font-mono text-[11px] text-white placeholder-zinc-500 focus:border-[var(--accent-primary)] focus:outline-none"
              />
              <svg
                class="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500"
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
          </div>
        }

        <!-- Pestañas rápidas por grupo (Ropa, Calzado, Pantalón, Única) -->
        @if (groups().length > 0) {
          <div class="flex flex-wrap gap-1 border-b border-white/10 bg-[#12151e]/60 px-2.5 py-2">
            <button
              type="button"
              (click)="activeGroupId.set('ALL')"
              class="rounded-md px-2 py-0.5 font-mono text-[10px] font-bold uppercase transition-colors"
              [class]="activeGroupId() === 'ALL'
                ? 'bg-[var(--accent-primary)] text-white'
                : 'bg-[#0d1017] text-zinc-400 hover:text-white'"
            >
              Todas
            </button>
            @for (g of groups(); track g.id) {
              <button
                type="button"
                (click)="activeGroupId.set(g.id)"
                class="rounded-md px-2 py-0.5 font-mono text-[10px] font-bold uppercase transition-colors"
                [class]="activeGroupId() === g.id
                  ? 'bg-[var(--accent-primary)] text-white'
                  : 'bg-[#0d1017] text-zinc-400 hover:text-white'"
              >
                {{ g.label }}
              </button>
            }
          </div>
        }

        <!-- Acciones rápidas sobre el conjunto visible -->
        @if (filteredOptions().length > 1) {
          <div class="flex items-center justify-between border-b border-white/5 px-3 py-1.5 font-mono text-[10px]">
            <button
              type="button"
              (click)="selectVisible()"
              class="font-bold uppercase text-[var(--accent-secondary)] hover:underline"
            >
              Seleccionar visibles ({{ filteredOptions().length }})
            </button>
            @if (selected().length > 0) {
              <button
                type="button"
                (click)="clearAll()"
                class="uppercase text-zinc-400 hover:text-red-300"
              >
                Limpiar
              </button>
            }
          </div>
        }

        <!-- Lista de checkboxes -->
        <div class="max-h-52 overflow-y-auto p-1.5">
          @for (opt of filteredOptions(); track opt) {
            <button
              type="button"
              role="option"
              [attr.aria-selected]="isSelected(opt)"
              (click)="toggleOption(opt)"
              class="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left font-mono text-xs transition-colors"
              [class]="isSelected(opt)
                ? 'bg-[var(--accent-primary)]/15 text-white'
                : 'text-zinc-300 hover:bg-white/5 hover:text-white'"
            >
              <span class="flex items-center gap-2.5 truncate">
                <span
                  class="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[10px] font-bold transition-colors"
                  [class]="isSelected(opt)
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                    : 'border-white/25 bg-[#12151e] text-transparent'"
                  aria-hidden="true"
                >
                  ✓
                </span>
                <span class="truncate font-bold uppercase">{{ opt }}</span>
              </span>
            </button>
          } @empty {
            <p class="px-3 py-4 text-center font-mono text-[11px] text-zinc-500">
              Sin resultados para "{{ query() }}".
            </p>
          }
        </div>

        <!-- Pie del dropdown -->
        <div class="flex items-center justify-between gap-2 border-t border-white/10 bg-[#12151e] px-3 py-2 font-mono text-[10px]">
          <span class="text-zinc-400">
            {{ selected().length }} {{ selected().length === 1 ? 'seleccionada' : 'seleccionadas' }}
          </span>
          <div class="flex items-center gap-1.5">
            @if (selected().length > 0) {
              <button
                type="button"
                (click)="clearAll()"
                class="rounded-md border border-white/15 px-2.5 py-1 font-bold uppercase text-zinc-300 hover:text-white"
              >
                Limpiar
              </button>
            }
            <button
              type="button"
              (click)="close()"
              class="rounded-md bg-[var(--accent-primary)] px-3 py-1 font-bold uppercase text-white hover:opacity-90"
            >
              Listo
            </button>
          </div>
        </div>
      </div>
    }
  `
})
export class MultiSelectDropdownComponent {
  private readonly host = inject(ElementRef<HTMLElement>);

  readonly label = input<string>('');
  readonly placeholder = input<string>('Seleccionar opciones...');
  readonly options = input<readonly string[]>([]);
  readonly groups = input<readonly MultiSelectGroup[]>([]);
  readonly selected = input<readonly string[]>([]);
  readonly searchable = input(true);
  readonly invalid = input(false);
  readonly compact = input(false);
  readonly align = input<'left' | 'right'>('left');

  readonly selectedChange = output<string[]>();

  readonly open = signal(false);
  readonly query = signal('');
  readonly activeGroupId = signal<string>('ALL');

  readonly allOptions = computed(() => {
    const groupOpts = this.groups().flatMap((g) => [...g.options]);
    const merged = [...this.options(), ...groupOpts, ...this.selected()];
    return Array.from(new Set(merged.map((v) => v.trim()).filter(Boolean)));
  });

  readonly filteredOptions = computed(() => {
    const groupId = this.activeGroupId();
    const groups = this.groups();
    let pool: readonly string[];

    if (groupId !== 'ALL' && groups.length > 0) {
      const target = groups.find((g) => g.id === groupId);
      pool = target ? target.options : this.allOptions();
    } else {
      pool = this.allOptions();
    }

    const q = this.query().trim().toLowerCase();
    if (!q) return pool;
    return pool.filter((opt) => opt.toLowerCase().includes(q));
  });

  readonly visibleChips = computed(() => this.selected().slice(0, 4));
  readonly overflowCount = computed(() => Math.max(0, this.selected().length - 4));

  readonly triggerClasses = computed(() => {
    const pad = this.compact() ? 'px-3 py-2' : 'min-h-[38px] px-3 py-1.5';
    const border = this.invalid()
      ? 'border-red-500 focus:ring-red-500'
      : this.open() || (this.compact() && this.selected().length > 0)
        ? 'border-[var(--accent-primary)] focus:ring-[var(--accent-primary)]'
        : 'border-white/15 hover:border-white/30 focus:border-[var(--accent-primary)] focus:ring-[var(--accent-primary)]';
    return `${pad} ${border}`;
  });

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (this.open() && !this.host.nativeElement.contains(event.target as Node)) {
      this.close();
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.open()) this.close();
  }

  toggle(): void {
    this.open.set(!this.open());
    if (!this.open()) {
      this.query.set('');
    }
  }

  close(): void {
    this.open.set(false);
    this.query.set('');
  }

  isSelected(opt: string): boolean {
    return this.selected().includes(opt);
  }

  toggleOption(opt: string): void {
    const current = this.selected();
    const next = current.includes(opt) ? current.filter((v) => v !== opt) : [...current, opt];
    this.selectedChange.emit(next);
  }

  removeItem(opt: string): void {
    this.selectedChange.emit(this.selected().filter((v) => v !== opt));
  }

  selectVisible(): void {
    const merged = Array.from(new Set([...this.selected(), ...this.filteredOptions()]));
    this.selectedChange.emit(merged);
  }

  clearAll(): void {
    this.selectedChange.emit([]);
  }
}
