import { Injectable, signal } from '@angular/core';

export interface StoreThemeConfig {
  presetId: string;
  primary: string;
  secondary: string;
  surfaceBg: string;
  heroBannerUrl: string;
  lateralImageUrl: string;
  lateralBgColor: string;
  lateralTextColor: string;
  showLaterals: boolean;
  bannerHeadline: string;
}

export interface ThemePreset {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly primary: string;
  readonly secondary: string;
  readonly surfaceBg: string;
}

export const THEME_STORAGE_KEY = 'lagrassa_theme_v1';

export const THEME_PRESETS: readonly ThemePreset[] = [
  {
    id: 'medallo-stunt',
    name: 'MEDALLO STUNT',
    description: 'Azul eléctrico + cromo hielo sobre negro asfalto (estilo DT / calle)',
    primary: '#3b82f6',
    secondary: '#38bdf8',
    surfaceBg: '#06070a'
  },
  {
    id: 'dt-cromo',
    name: 'DT CROMO',
    description: 'Acero metálico + plata hielo minimalista de calle',
    primary: '#475569',
    secondary: '#e2e8f0',
    surfaceBg: '#07080b'
  },
  {
    id: 'barrio-nocturno',
    name: 'BARRIO NOCTURNO',
    description: 'Violeta eléctrico + azul hielo estilo noche en Medallo',
    primary: '#8b5cf6',
    secondary: '#38bdf8',
    surfaceBg: '#07060d'
  },
  {
    id: 'pique-racing',
    name: 'PIQUE RACING',
    description: 'Azul cobalto + acento carmesí suave + asfalto',
    primary: '#2563eb',
    secondary: '#f43f5e',
    surfaceBg: '#07070b'
  }
];

export const DEFAULT_THEME_CONFIG: StoreThemeConfig = {
  presetId: 'medallo-stunt',
  primary: '#3b82f6',
  secondary: '#38bdf8',
  surfaceBg: '#06070a',
  heroBannerUrl: '/assets/banners/stunt-banner.jpg',
  lateralImageUrl: '/assets/banners/pique-dt.png',
  lateralBgColor: '#06070a',
  lateralTextColor: '#38bdf8',
  showLaterals: true,
  bannerHeadline: 'PIQUES · DT · GORRAS · SNEAKERS // MEDELLÍN'
};

/** Determina si un color hex es claro (luminancia relativa WCAG > 0.5) para usar letra negra. */
export function isLightColor(hex: string): boolean {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return false;
  const r = Number.parseInt(full.slice(0, 2), 16) / 255;
  const g = Number.parseInt(full.slice(2, 4), 16) / 255;
  const b = Number.parseInt(full.slice(4, 6), 16) / 255;
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.52;
}

export function getContrastText(hex: string): '#09090b' | '#ffffff' {
  return isLightColor(hex) ? '#09090b' : '#ffffff';
}

@Injectable({ providedIn: 'root' })
export class ThemeConfigService {
  readonly config = signal<StoreThemeConfig>(this.restore());

  constructor() {
    this.applyCssVars(this.config());
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', (e) => {
        if (e.key === THEME_STORAGE_KEY) {
          const next = this.restore();
          this.config.set(next);
          this.applyCssVars(next);
        }
      });
    }
  }

  updateTheme(patch: Partial<StoreThemeConfig>): void {
    const next: StoreThemeConfig = { ...this.config(), ...patch };
    this.config.set(next);
    this.applyCssVars(next);
    this.persist(next);
  }

  applyPreset(presetId: string): void {
    const found = THEME_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    this.updateTheme({
      presetId: found.id,
      primary: found.primary,
      secondary: found.secondary,
      surfaceBg: found.surfaceBg
    });
  }

  resetDefaults(): void {
    this.config.set({ ...DEFAULT_THEME_CONFIG });
    this.applyCssVars(DEFAULT_THEME_CONFIG);
    this.persist(DEFAULT_THEME_CONFIG);
  }

  private applyCssVars(cfg: StoreThemeConfig): void {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    const lightSurface = isLightColor(cfg.surfaceBg);

    root.setAttribute('data-theme-mode', lightSurface ? 'light' : 'dark');
    root.style.setProperty('color-scheme', lightSurface ? 'light' : 'dark');
    root.style.setProperty('--accent-primary', cfg.primary);
    root.style.setProperty('--accent-secondary', cfg.secondary);
    root.style.setProperty('--bg-deep', cfg.surfaceBg);
    root.style.setProperty('--text-on-primary', getContrastText(cfg.primary));
    root.style.setProperty('--text-on-secondary', getContrastText(cfg.secondary));
    root.style.setProperty('--text-main', lightSurface ? '#09090b' : '#f4f6fb');
    root.style.setProperty('--text-muted', lightSurface ? '#475569' : '#9ca3af');
    root.style.setProperty('--bg-surface', lightSurface ? '#f1f5f9' : '#0d1017');
    root.style.setProperty('--bg-card', lightSurface ? '#ffffff' : '#12151e');
  }

  private persist(cfg: StoreThemeConfig): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(cfg));
      }
    } catch {
      /* ignore */
    }
  }

  private restore(): StoreThemeConfig {
    try {
      if (typeof localStorage === 'undefined') return { ...DEFAULT_THEME_CONFIG };
      const raw = localStorage.getItem(THEME_STORAGE_KEY);
      if (!raw) return { ...DEFAULT_THEME_CONFIG };
      const parsed = JSON.parse(raw) as Partial<StoreThemeConfig>;
      return {
        ...DEFAULT_THEME_CONFIG,
        ...parsed
      };
    } catch {
      return { ...DEFAULT_THEME_CONFIG };
    }
  }
}
