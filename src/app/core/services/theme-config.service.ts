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
    primary: '#2563eb',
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
    primary: '#7c3aed',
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
  primary: '#2563eb',
  secondary: '#38bdf8',
  surfaceBg: '#06070a',
  heroBannerUrl: '/assets/banners/stunt-banner.webp',
  lateralImageUrl: '/assets/banners/pique-dt.webp',
  lateralBgColor: '#06070a',
  lateralTextColor: '#38bdf8',
  showLaterals: true,
  bannerHeadline: 'PIQUES · DT · GORRAS · SNEAKERS // MEDELLÍN'
};

/** Calcula luminancia relativa real según estándar WCAG 2.1 (sRGB linearizado). */
function relativeLuminance(hex: string): number {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return 0;
  const linear = (channel: number): number =>
    channel <= 0.03928 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4);
  const r = linear(Number.parseInt(full.slice(0, 2), 16) / 255);
  const g = linear(Number.parseInt(full.slice(2, 4), 16) / 255);
  const b = linear(Number.parseInt(full.slice(4, 6), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Determina si un color hex ofrece mayor contraste WCAG 2.1 con texto negro (#09090b) que con blanco. */
export function isLightColor(hex: string): boolean {
  const lum = relativeLuminance(hex);
  const whiteContrast = (1.0 + 0.05) / (lum + 0.05);
  const darkContrast = (lum + 0.05) / (relativeLuminance('#09090b') + 0.05);
  return darkContrast > whiteContrast;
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
      const merged: StoreThemeConfig = {
        ...DEFAULT_THEME_CONFIG,
        ...parsed
      };
      // Migrar automáticamente tonos previos con contraste < 4.5:1 y banners a WebP
      if (merged.presetId === 'medallo-stunt' && merged.primary.toLowerCase() === '#3b82f6') {
        merged.primary = '#2563eb';
      }
      if (merged.presetId === 'barrio-nocturno' && merged.primary.toLowerCase() === '#8b5cf6') {
        merged.primary = '#7c3aed';
      }
      if (merged.heroBannerUrl === '/assets/banners/stunt-banner.jpg') {
        merged.heroBannerUrl = '/assets/banners/stunt-banner.webp';
      } else if (merged.heroBannerUrl === '/assets/banners/pique-dt.png') {
        merged.heroBannerUrl = '/assets/banners/pique-dt.webp';
      }
      if (merged.lateralImageUrl === '/assets/banners/pique-dt.png') {
        merged.lateralImageUrl = '/assets/banners/pique-dt.webp';
      }
      return merged;
    } catch {
      return { ...DEFAULT_THEME_CONFIG };
    }
  }
}
