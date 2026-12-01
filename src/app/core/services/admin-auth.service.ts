import { Injectable, computed, signal } from '@angular/core';
import type { SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../../../environments/environment';
import { isSupabaseConfigured } from './supabase.service';

const DEMO_SESSION_KEY = 'lagrassa_admin_demo_session_v1';

@Injectable({ providedIn: 'root' })
export class AdminAuthService {
  readonly isDemoMode = signal(!isSupabaseConfigured());
  readonly isAuthenticated = signal(false);
  readonly userEmail = signal<string | null>(null);
  readonly isChecking = signal(false);
  readonly authError = signal<string | null>(null);

  readonly displayUser = computed(() => this.userEmail() ?? 'admin@lagrassa.co');

  private clientPromise: Promise<SupabaseClient> | null = null;

  constructor() {
    if (this.isDemoMode()) {
      const saved = this.readDemoSession();
      if (saved) {
        this.isAuthenticated.set(true);
        this.userEmail.set(saved);
      }
    }
  }

  /** Cliente Supabase dedicado con sesión persistente para operaciones autenticadas de admin. */
  async getAuthenticatedClient(): Promise<SupabaseClient> {
    if (!this.clientPromise) {
      const cleanUrl = environment.supabaseUrl.replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '');
      this.clientPromise = import('@supabase/supabase-js').then(({ createClient }) =>
        createClient(cleanUrl, environment.supabaseAnonKey, {
          auth: {
            persistSession: true,
            autoRefreshToken: true,
            storageKey: 'lagrassa_admin_supabase_auth'
          }
        })
      );
    }
    return this.clientPromise;
  }

  async restoreSession(): Promise<void> {
    if (this.isDemoMode()) {
      const saved = this.readDemoSession();
      this.isAuthenticated.set(!!saved);
      this.userEmail.set(saved);
      return;
    }

    this.isChecking.set(true);
    try {
      const client = await this.getAuthenticatedClient();
      const { data, error } = await client.auth.getUser();
      if (!error && data.user && this.hasAdminRole(data.user.app_metadata)) {
        this.isAuthenticated.set(true);
        this.userEmail.set(data.user.email ?? 'admin');
      } else {
        if (data.user) await client.auth.signOut();
        this.isAuthenticated.set(false);
        this.userEmail.set(null);
      }
    } catch {
      this.isAuthenticated.set(false);
      this.userEmail.set(null);
    } finally {
      this.isChecking.set(false);
    }
  }

  async signIn(email: string, password: string): Promise<boolean> {
    this.authError.set(null);
    const cleanEmail = email.trim().toLowerCase();

    if (this.isDemoMode()) {
      const label = cleanEmail || 'admin@lagrassa.co';
      this.writeDemoSession(label);
      this.userEmail.set(label);
      this.isAuthenticated.set(true);
      return true;
    }

    if (!cleanEmail || !password) {
      this.authError.set('Ingresa tu correo y contraseña de administrador.');
      return false;
    }

    this.isChecking.set(true);
    try {
      const client = await this.getAuthenticatedClient();
      const { data, error } = await client.auth.signInWithPassword({
        email: cleanEmail,
        password
      });
      if (error || !data.user) {
        this.authError.set('Credenciales inválidas. Verifica tu usuario en Supabase Auth.');
        return false;
      }
      if (!this.hasAdminRole(data.user.app_metadata)) {
        await client.auth.signOut();
        this.authError.set('Tu cuenta no tiene permisos de administrador (app_metadata.role = admin).');
        return false;
      }
      this.userEmail.set(data.user.email ?? cleanEmail);
      this.isAuthenticated.set(true);
      return true;
    } catch {
      this.authError.set('No pudimos conectar con Supabase Auth. Revisa tu conexión.');
      return false;
    } finally {
      this.isChecking.set(false);
    }
  }

  /** Valida el claim inmutable de servidor `app_metadata.role === 'admin'`. */
  hasAdminRole(appMetadata: Record<string, unknown> | undefined | null): boolean {
    return appMetadata?.['role'] === 'admin';
  }

  enterDemoMode(): void {
    if (!this.isDemoMode()) return;
    this.authError.set(null);
    const label = 'admin@lagrassa.co (DEMO)';
    this.writeDemoSession(label);
    this.userEmail.set(label);
    this.isAuthenticated.set(true);
  }

  async signOut(): Promise<void> {
    this.authError.set(null);
    if (this.isDemoMode()) {
      this.clearDemoSession();
    } else if (this.clientPromise) {
      try {
        const client = await this.clientPromise;
        await client.auth.signOut();
      } catch {
        /* ignore */
      }
    }
    this.isAuthenticated.set(false);
    this.userEmail.set(null);
  }

  private readDemoSession(): string | null {
    try {
      return typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(DEMO_SESSION_KEY) : null;
    } catch {
      return null;
    }
  }

  private writeDemoSession(email: string): void {
    try {
      if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(DEMO_SESSION_KEY, email);
    } catch {
      /* ignore */
    }
  }

  private clearDemoSession(): void {
    try {
      if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(DEMO_SESSION_KEY);
    } catch {
      /* ignore */
    }
  }
}
