import { ChangeDetectionStrategy, Component, OnInit, inject, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { BRAND_CONFIG } from '../../core/config/brand.config';
import { AdminTab } from '../../core/models/admin.model';
import { AdminAuthService } from '../../core/services/admin-auth.service';
import { AdminDataService } from '../../core/services/admin-data.service';
import { ThemeConfigService } from '../../core/services/theme-config.service';
import { AdminAppearanceComponent } from './admin-appearance.component';
import { AdminCashFlowComponent } from './admin-cash-flow.component';
import { AdminCrmComponent } from './admin-crm.component';
import { AdminInventoryComponent } from './admin-inventory.component';
import { AdminPricingEngineComponent } from './admin-pricing-engine.component';
import { AdminSuppliersStudyComponent } from './admin-suppliers-study.component';

@Component({
  selector: 'app-admin-shell',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    AdminInventoryComponent,
    AdminPricingEngineComponent,
    AdminCashFlowComponent,
    AdminCrmComponent,
    AdminSuppliersStudyComponent,
    AdminAppearanceComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="min-h-screen bg-[var(--bg-deep)] text-zinc-100">
      @if (!auth.isAuthenticated()) {
        <!-- Pantalla de Acceso Admin -->
        <div class="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-12">
          <div class="rounded-2xl border border-[var(--accent-primary)]/40 bg-[#0d1017] p-6 sm:p-8">
            <div class="mb-6 text-center">
              <span class="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--accent-primary)]/50 bg-[#12151e] font-display text-xl text-[var(--accent-secondary)]">
                $$
              </span>
              <h1 class="mt-3 font-display text-4xl tracking-wider text-white">{{ brand.name }}</h1>
              <p class="mt-1 font-mono text-[11px] uppercase tracking-widest text-zinc-400">
                // PANEL DE ADMINISTRACIÓN
              </p>
            </div>

            <form [formGroup]="loginForm" (ngSubmit)="login()" class="flex flex-col gap-3.5" novalidate>
              <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
                Correo Administrador
                <input
                  type="email"
                  formControlName="email"
                  autocomplete="username"
                  placeholder="admin@lagrassa.co"
                  class="rounded-lg border border-white/10 bg-[#12151e] px-3 py-2.5 text-xs text-white focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </label>

              <label class="flex flex-col gap-1 font-mono text-[11px] uppercase text-zinc-300">
                Contraseña
                <input
                  type="password"
                  formControlName="password"
                  autocomplete="current-password"
                  placeholder="••••••••"
                  class="rounded-lg border border-white/10 bg-[#12151e] px-3 py-2.5 text-xs text-white focus:border-[var(--accent-primary)] focus:outline-none"
                />
              </label>

              @if (auth.authError()) {
                <p class="rounded-lg border border-red-500/40 bg-red-500/10 p-2.5 font-mono text-[11px] text-red-300" role="alert">
                  {{ auth.authError() }}
                </p>
              }

              <button
                type="submit"
                [disabled]="auth.isChecking()"
                class="mt-2 w-full rounded-lg bg-[var(--accent-primary)] px-4 py-3 font-mono text-xs font-bold uppercase tracking-widest text-white hover:opacity-90 disabled:opacity-50"
              >
                {{ auth.isChecking() ? 'VERIFICANDO...' : 'INGRESAR AL PANEL' }}
              </button>
            </form>

            @if (auth.isDemoMode()) {
              <div class="mt-4 border-t border-white/10 pt-4 text-center">
                <p class="mb-2.5 font-mono text-[10px] text-zinc-400">
                  Supabase está en modo demo local. Puedes entrar directo a probar los 4 módulos:
                </p>
                <button
                  type="button"
                  (click)="enterDemo()"
                  class="w-full rounded-lg border border-[#10b981]/50 bg-[#10b981]/10 px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-[#34d399] hover:bg-[#10b981] hover:text-black"
                >
                  ENTRAR EN MODO DEMO
                </button>
              </div>
            }

            <button
              type="button"
              (click)="exitAdmin.emit()"
              class="mt-5 w-full text-center font-mono text-[11px] uppercase tracking-wider text-zinc-400 hover:text-white"
            >
              ← VOLVER A LA TIENDA PÚBLICA
            </button>
          </div>
        </div>
      } @else {
        <!-- Cabecera Admin -->
        <header class="sticky top-0 z-30 border-b border-white/10 bg-[#0d1017]/95">
          <div class="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
            <div class="flex items-center gap-2.5">
              <span class="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--accent-primary)]/50 bg-[#12151e] font-display text-sm text-[var(--accent-secondary)]">
                $$
              </span>
              <div>
                <h1 class="font-display text-xl leading-none tracking-wider text-white sm:text-2xl">
                  {{ brand.shortName }} <span class="text-[var(--accent-secondary)]">ADMIN</span>
                </h1>
                <p class="hidden font-mono text-[10px] text-zinc-400 sm:block">
                  {{ auth.displayUser() }} · {{ auth.isDemoMode() ? 'MODO DEMO LOCAL' : 'SUPABASE EN VIVO' }}
                </p>
              </div>
            </div>

            <div class="flex items-center gap-2 font-mono text-[11px]">
              <button
                type="button"
                (click)="exitAdmin.emit()"
                class="rounded-lg border border-white/15 bg-[#12151e] px-3 py-1.5 font-bold uppercase text-zinc-200 hover:border-[var(--accent-primary)] hover:text-[var(--accent-secondary)]"
              >
                VER TIENDA
              </button>
              <button
                type="button"
                (click)="logout()"
                class="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-1.5 font-bold uppercase text-red-300 hover:bg-red-500/20"
              >
                SALIR
              </button>
            </div>
          </div>

          <!-- Navegación de los 4 Módulos -->
          <div class="border-t border-white/5 bg-[var(--bg-deep)]">
            <nav
              class="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 py-2 sm:px-6"
              role="tablist"
              aria-label="Módulos de administración"
            >
              @for (tab of tabs; track tab.id) {
                <button
                  type="button"
                  role="tab"
                  [attr.aria-selected]="activeTab() === tab.id"
                  (click)="activeTab.set(tab.id)"
                  class="shrink-0 rounded-lg border px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider transition-colors"
                  [class]="activeTab() === tab.id
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-white'
                    : 'border-transparent bg-[#12151e] text-zinc-400 hover:border-white/15 hover:text-white'"
                >
                  {{ tab.label }}
                </button>
              }
            </nav>
          </div>
        </header>

        <!-- Contenido principal -->
        <main class="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
          @if (data.toast()) {
            <div
              class="mb-4 rounded-xl border border-[#10b981]/40 bg-[#10b981]/15 px-4 py-3 font-mono text-xs font-bold text-[#34d399]"
              role="status"
            >
              ✓ {{ data.toast() }}
            </div>
          }

          @if (data.error()) {
            <div
              class="mb-4 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 font-mono text-xs text-red-300"
              role="alert"
            >
              {{ data.error() }}
            </div>
          }

          @if (data.isLoading()) {
            <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
              @for (i of [1, 2, 3]; track i) {
                <div class="skeleton-dark h-32 rounded-2xl"></div>
              }
            </div>
          } @else {
            @switch (activeTab()) {
              @case ('INVENTARIO') {
                <app-admin-inventory />
              }
              @case ('PRECIOS') {
                <app-admin-pricing-engine />
              }
              @case ('CAJA') {
                <app-admin-cash-flow />
              }
              @case ('CRM') {
                <app-admin-crm />
              }
              @case ('PROVEEDORES') {
                <app-admin-suppliers-study />
              }
              @case ('APARIENCIA') {
                <app-admin-appearance />
              }
            }
          }
        </main>
      }
    </div>
  `
})
export class AdminShellComponent implements OnInit {
  readonly auth = inject(AdminAuthService);
  readonly data = inject(AdminDataService);
  readonly theme = inject(ThemeConfigService);
  private readonly fb = inject(FormBuilder);

  readonly brand = BRAND_CONFIG;
  readonly exitAdmin = output<void>();

  readonly activeTab = signal<AdminTab>('INVENTARIO');
  readonly tabs: readonly { id: AdminTab; label: string }[] = [
    { id: 'INVENTARIO', label: '📦 INVENTARIO' },
    { id: 'PRECIOS', label: '💰 MOTOR DE PRECIOS' },
    { id: 'CAJA', label: '📊 ESTUDIO DE CAJA' },
    { id: 'CRM', label: '👥 CRM CLIENTES' },
    { id: 'PROVEEDORES', label: '🤝 PROVEEDORES & EXCEL' },
    { id: 'APARIENCIA', label: '🎨 APARIENCIA & BANNER' }
  ];

  readonly loginForm = this.fb.nonNullable.group({
    email: ['admin@lagrassa.co', [Validators.required]],
    password: ['']
  });

  async ngOnInit(): Promise<void> {
    await this.auth.restoreSession();
    if (this.auth.isAuthenticated()) {
      await this.data.loadAll();
    }
  }

  async login(): Promise<void> {
    const { email, password } = this.loginForm.getRawValue();
    const ok = await this.auth.signIn(email, password);
    if (ok) await this.data.loadAll();
  }

  async enterDemo(): Promise<void> {
    this.auth.enterDemoMode();
    await this.data.loadAll();
  }

  async logout(): Promise<void> {
    await this.auth.signOut();
  }
}
