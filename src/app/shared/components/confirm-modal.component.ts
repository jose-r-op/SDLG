import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  effect,
  input,
  output,
  signal
} from '@angular/core';

export interface ConfirmModalConfig {
  readonly title: string;
  readonly message: string;
  readonly detail?: string;
  readonly confirmLabel: string;
  readonly cancelLabel?: string;
  readonly variant: 'primary' | 'warning' | 'danger';
  /** Activa doble confirmación obligatoria (checkbox + botón habilitado) para acciones destructivas. */
  readonly doubleConfirm?: boolean;
  readonly doubleConfirmLabel?: string;
}

@Component({
  selector: 'app-confirm-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (config(); as cfg) {
      <div
        class="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        role="alertdialog"
        aria-modal="true"
        [attr.aria-label]="cfg.title"
        (click)="onBackdropClick($event)"
      >
        <div
          class="w-full max-w-md overflow-hidden rounded-2xl border bg-[#12151e] shadow-2xl"
          [class]="frameClass(cfg.variant)"
          (click)="$event.stopPropagation()"
        >
          <!-- Cabecera -->
          <div class="flex items-start justify-between gap-3 border-b border-white/10 px-5 py-4">
            <div class="flex items-center gap-2.5">
              <span
                class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-mono text-sm font-bold"
                [class]="iconBadgeClass(cfg.variant)"
                aria-hidden="true"
              >
                @if (cfg.variant === 'danger') {
                  ⚠
                } @else if (cfg.variant === 'warning') {
                  !
                } @else {
                  ✓
                }
              </span>
              <h3 class="font-display text-2xl leading-none tracking-wider text-white">
                {{ cfg.title }}
              </h3>
            </div>
            <button
              type="button"
              (click)="cancelled.emit()"
              aria-label="Cerrar confirmación"
              class="rounded-md px-2 py-1 font-mono text-xs text-zinc-400 hover:bg-white/10 hover:text-white"
            >
              ✕
            </button>
          </div>

          <!-- Cuerpo -->
          <div class="flex flex-col gap-3 px-5 py-4 font-mono text-xs text-zinc-300">
            <p class="leading-relaxed">{{ cfg.message }}</p>

            @if (cfg.detail) {
              <div class="rounded-xl border border-white/10 bg-[#0d1017] px-3.5 py-2.5 text-[11px] font-bold text-white">
                {{ cfg.detail }}
              </div>
            }

            @if (cfg.doubleConfirm) {
              <label
                class="mt-1 flex cursor-pointer items-start gap-2.5 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-[11px] text-red-200"
              >
                <input
                  type="checkbox"
                  [checked]="secondCheck()"
                  (change)="secondCheck.set($any($event.target).checked)"
                  class="mt-0.5 h-4 w-4 shrink-0 accent-red-500"
                />
                <span>
                  {{
                    cfg.doubleConfirmLabel ||
                      'Confirmo que deseo eliminar permanentemente este registro. Esta acción no se puede deshacer.'
                  }}
                </span>
              </label>
            }
          </div>

          <!-- Botones -->
          <div class="flex flex-wrap items-center justify-end gap-2 border-t border-white/10 bg-[#0d1017] px-5 py-3.5 font-mono text-xs">
            <button
              type="button"
              (click)="cancelled.emit()"
              class="rounded-lg border border-white/15 bg-[#12151e] px-4 py-2 font-bold uppercase text-zinc-300 hover:border-white/30 hover:text-white"
            >
              {{ cfg.cancelLabel || 'CANCELAR' }}
            </button>
            <button
              type="button"
              (click)="onConfirm()"
              [disabled]="cfg.doubleConfirm && !secondCheck()"
              class="rounded-lg px-4 py-2 font-bold uppercase tracking-wider transition-opacity disabled:cursor-not-allowed disabled:opacity-40"
              [class]="confirmBtnClass(cfg.variant)"
            >
              {{ cfg.confirmLabel }}
            </button>
          </div>
        </div>
      </div>
    }
  `
})
export class ConfirmModalComponent {
  readonly config = input<ConfirmModalConfig | null>(null);
  readonly confirmed = output<void>();
  readonly cancelled = output<void>();

  readonly secondCheck = signal(false);

  constructor() {
    effect(() => {
      // Reiniciar la casilla de doble confirmación cada vez que cambia el modal
      this.config();
      this.secondCheck.set(false);
    });
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.config()) {
      this.cancelled.emit();
    }
  }

  onBackdropClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.cancelled.emit();
    }
  }

  onConfirm(): void {
    const cfg = this.config();
    if (!cfg) return;
    if (cfg.doubleConfirm && !this.secondCheck()) return;
    this.confirmed.emit();
  }

  frameClass(variant: ConfirmModalConfig['variant']): string {
    if (variant === 'danger') return 'border-red-500/50';
    if (variant === 'warning') return 'border-amber-400/50';
    return 'border-[var(--accent-primary)]/50';
  }

  iconBadgeClass(variant: ConfirmModalConfig['variant']): string {
    if (variant === 'danger') return 'bg-red-500/20 text-red-400 border border-red-500/40';
    if (variant === 'warning') return 'bg-amber-400/20 text-amber-300 border border-amber-400/40';
    return 'bg-[#10b981]/20 text-[#34d399] border border-[#10b981]/40';
  }

  confirmBtnClass(variant: ConfirmModalConfig['variant']): string {
    if (variant === 'danger') return 'bg-red-600 text-white hover:bg-red-500';
    if (variant === 'warning') return 'bg-amber-400 text-black hover:bg-amber-300';
    return 'bg-[#10b981] text-black hover:bg-[#22c55e]';
  }
}
