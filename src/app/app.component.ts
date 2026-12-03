import { ChangeDetectionStrategy, Component, OnDestroy, signal } from '@angular/core';
import { AdminShellComponent } from './features/admin/admin-shell.component';
import { CartDrawerComponent } from './features/cart-drawer/cart-drawer.component';
import { StorefrontComponent } from './features/storefront/storefront.component';

function checkAdminPath(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.pathname.startsWith('/admin') || window.location.hash.startsWith('#/admin');
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [StorefrontComponent, CartDrawerComponent, AdminShellComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (isAdminRoute()) {
      @defer {
        <app-admin-shell (exitAdmin)="goToStore()" />
      } @placeholder {
        <div class="flex min-h-screen items-center justify-center bg-[#070709] font-mono text-xs uppercase tracking-widest text-[#ffd166]">
          CARGANDO PANEL ADMIN...
        </div>
      } @error {
        <div class="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#070709] px-4 text-center font-mono text-xs text-zinc-200">
          <p class="uppercase tracking-widest text-[var(--accent-secondary)]">
            Se publicó una nueva versión del panel.
          </p>
          <button
            type="button"
            (click)="reloadPage()"
            class="rounded-lg bg-[var(--accent-primary)] px-5 py-2.5 font-bold uppercase tracking-wider text-white"
          >
            RECARGAR APLICACIÓN
          </button>
        </div>
      }
    } @else {
      <app-storefront />
      <app-cart-drawer />
    }
  `
})
export class AppComponent implements OnDestroy {
  readonly isAdminRoute = signal(checkAdminPath());

  private readonly onPopState = (): void => {
    this.isAdminRoute.set(checkAdminPath());
  };

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('popstate', this.onPopState);
    }
  }

  goToAdmin(): void {
    if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/admin')) {
      window.history.pushState({}, '', '/admin');
    }
    this.isAdminRoute.set(true);
  }

  goToStore(): void {
    if (typeof window !== 'undefined' && window.location.pathname !== '/') {
      window.history.pushState({}, '', '/');
    }
    this.isAdminRoute.set(false);
  }

  reloadPage(): void {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  }

  ngOnDestroy(): void {
    if (typeof window !== 'undefined') {
      window.removeEventListener('popstate', this.onPopState);
    }
  }
}
