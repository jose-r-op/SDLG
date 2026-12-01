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

  ngOnDestroy(): void {
    if (typeof window !== 'undefined') {
      window.removeEventListener('popstate', this.onPopState);
    }
  }
}
