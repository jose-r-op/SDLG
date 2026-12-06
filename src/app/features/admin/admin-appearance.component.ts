import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { THEME_PRESETS, ThemeConfigService } from '../../core/services/theme-config.service';

@Component({
  selector: 'app-admin-appearance',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col gap-6">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p class="font-mono text-[10px] uppercase tracking-widest text-sky-400">
            // ESTILO MEDALLO · MODIFICABLE EN VIVO
          </p>
          <h3 class="font-display text-3xl tracking-wider text-white sm:text-4xl">
            APARIENCIA, BANNER DE MOTOS &amp; LATERALES
          </h3>
          <p class="mt-1 font-mono text-xs text-zinc-400">
            Cambia la paleta de colores, sube un banner o GIF/MP4 de piques en moto y activa o personaliza los laterales. Se aplica al instante en la tienda.
          </p>
        </div>

        <button
          type="button"
          (click)="theme.resetDefaults()"
          class="rounded-lg border border-white/15 bg-[#12151e] px-3.5 py-2 font-mono text-xs font-bold uppercase text-zinc-300 hover:border-sky-400 hover:text-white"
        >
          RESTAURAR MEDALLO STUNT
        </button>
      </div>

      <!-- Presets rápidos de color -->
      <section class="rounded-2xl border border-white/10 bg-[#12151e] p-5">
        <h4 class="mb-3 font-mono text-xs font-bold uppercase tracking-widest text-sky-300">
          // PALETAS PREDISEÑADAS (SIN ESTILO BABILON)
        </h4>
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          @for (preset of presets; track preset.id) {
            <button
              type="button"
              (click)="theme.applyPreset(preset.id)"
              class="flex flex-col gap-2 rounded-xl border p-3.5 text-left transition-colors"
              [class]="theme.config().presetId === preset.id
                ? 'border-sky-400 bg-sky-500/10'
                : 'border-white/10 bg-[#0d1017] hover:border-white/30'"
            >
              <div class="flex items-center justify-between">
                <span class="font-display text-xl tracking-wider text-white">{{ preset.name }}</span>
                <div class="flex gap-1.5">
                  <span class="h-4 w-4 rounded-full border border-white/20" [style.background-color]="preset.primary"></span>
                  <span class="h-4 w-4 rounded-full border border-white/20" [style.background-color]="preset.secondary"></span>
                </div>
              </div>
              <p class="font-mono text-[10px] text-zinc-400">{{ preset.description }}</p>
            </button>
          }
        </div>

        <!-- Selectores de color libre -->
        <div class="mt-5 grid grid-cols-1 gap-4 border-t border-white/10 pt-5 sm:grid-cols-3">
          <label class="flex items-center justify-between rounded-xl border border-white/10 bg-[#0d1017] px-4 py-3 font-mono text-xs text-zinc-200">
            <span>Color Principal</span>
            <input
              type="color"
              [value]="theme.config().primary"
              (input)="theme.updateTheme({ presetId: 'custom', primary: $any($event.target).value })"
              class="h-8 w-12 cursor-pointer rounded border-0 bg-transparent"
            />
          </label>

          <label class="flex items-center justify-between rounded-xl border border-white/10 bg-[#0d1017] px-4 py-3 font-mono text-xs text-zinc-200">
            <span>Color Secundario / Cromo</span>
            <input
              type="color"
              [value]="theme.config().secondary"
              (input)="theme.updateTheme({ presetId: 'custom', secondary: $any($event.target).value })"
              class="h-8 w-12 cursor-pointer rounded border-0 bg-transparent"
            />
          </label>

          <label class="flex items-center justify-between rounded-xl border border-white/10 bg-[#0d1017] px-4 py-3 font-mono text-xs text-zinc-200">
            <span>Fondo Asfalto</span>
            <input
              type="color"
              [value]="theme.config().surfaceBg"
              (input)="theme.updateTheme({ presetId: 'custom', surfaceBg: $any($event.target).value })"
              class="h-8 w-12 cursor-pointer rounded border-0 bg-transparent"
            />
          </label>
        </div>
      </section>

      <!-- Banner Principal (Foto / GIF / Video MP4) + Laterales -->
      <div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section class="rounded-2xl border border-white/10 bg-[#12151e] p-5">
          <h4 class="mb-3 font-mono text-xs font-bold uppercase tracking-widest text-sky-300">
            // BANNER PRINCIPAL (FOTO, GIF O VIDEO MP4)
          </h4>

          <div class="mb-3 overflow-hidden rounded-xl border border-white/15 bg-[#06070a]">
            @if (isVideo(theme.config().heroBannerUrl)) {
              <video [src]="theme.config().heroBannerUrl" autoplay loop muted playsinline class="h-36 w-full object-cover"></video>
            } @else {
              <img [src]="theme.config().heroBannerUrl" alt="Vista previa banner" class="h-36 w-full object-cover" />
            }
          </div>

          <div class="flex flex-col gap-3 font-mono text-xs">
            <label class="flex flex-col gap-1 text-[11px] uppercase text-zinc-300">
              Texto de la cinta superior
              <input
                [value]="theme.config().bannerHeadline"
                (input)="theme.updateTheme({ bannerHeadline: $any($event.target).value })"
                class="rounded-lg border border-white/10 bg-[#0d1017] px-3 py-2 text-xs text-white focus:border-sky-400 focus:outline-none"
              />
            </label>

            <label class="flex flex-col gap-1 text-[11px] uppercase text-zinc-300">
              URL de Imagen, GIF o Video MP4
              <input
                [value]="theme.config().heroBannerUrl"
                (input)="theme.updateTheme({ heroBannerUrl: $any($event.target).value })"
                placeholder="/assets/banners/stunt-banner.webp o https://.../pique.gif"
                class="rounded-lg border border-white/10 bg-[#0d1017] px-3 py-2 text-xs text-white focus:border-sky-400 focus:outline-none"
              />
            </label>

            <div class="flex flex-wrap gap-2">
              <button
                type="button"
                (click)="theme.updateTheme({ heroBannerUrl: '/assets/banners/stunt-banner.webp' })"
                class="rounded border border-white/15 bg-[#0d1017] px-2.5 py-1.5 text-[10px] font-bold uppercase text-zinc-200 hover:border-sky-400"
              >
                USAR COLLAGE IG STUNT
              </button>
              <button
                type="button"
                (click)="theme.updateTheme({ heroBannerUrl: '/assets/banners/pique-dt.webp' })"
                class="rounded border border-white/15 bg-[#0d1017] px-2.5 py-1.5 text-[10px] font-bold uppercase text-zinc-200 hover:border-sky-400"
              >
                USAR PIQUE DT NOCHE
              </button>
              <label class="cursor-pointer rounded border border-sky-400/40 bg-sky-500/10 px-2.5 py-1.5 text-[10px] font-bold uppercase text-sky-300 hover:bg-sky-500 hover:text-black">
                SUBIR GIF / FOTO
                <input type="file" accept="image/*,.gif" class="hidden" (change)="onUpload($event, 'heroBannerUrl')" />
              </label>
            </div>
          </div>
        </section>

        <!-- Laterales animados -->
        <section class="rounded-2xl border border-white/10 bg-[#12151e] p-5">
          <div class="mb-3 flex items-center justify-between">
            <h4 class="font-mono text-xs font-bold uppercase tracking-widest text-sky-300">
              // LATERALES ANIMADOS (PIQUES / GIF)
            </h4>
            <label class="inline-flex cursor-pointer items-center gap-2 font-mono text-xs text-white">
              <input
                type="checkbox"
                [checked]="theme.config().showLaterals"
                (change)="theme.updateTheme({ showLaterals: $any($event.target).checked })"
                class="h-4 w-4 accent-sky-400"
              />
              <span>{{ theme.config().showLaterals ? 'ACTIVOS' : 'OCULTOS' }}</span>
            </label>
          </div>

          <div class="mb-3 overflow-hidden rounded-xl border border-white/15 bg-[#06070a]">
            <img [src]="theme.config().lateralImageUrl" alt="Vista previa lateral" class="h-36 w-full object-cover opacity-75" />
          </div>

          <div class="flex flex-col gap-3 font-mono text-xs">
            <div class="grid grid-cols-2 gap-2.5">
              <label class="flex items-center justify-between rounded-lg border border-white/10 bg-[#0d1017] px-3 py-2 text-[11px] text-zinc-200">
                <span>Fondo Lateral</span>
                <input
                  type="color"
                  [value]="theme.config().lateralBgColor"
                  (input)="theme.updateTheme({ lateralBgColor: $any($event.target).value })"
                  class="h-7 w-10 cursor-pointer rounded border-0 bg-transparent"
                />
              </label>

              <label class="flex items-center justify-between rounded-lg border border-white/10 bg-[#0d1017] px-3 py-2 text-[11px] text-zinc-200">
                <span>Texto Lateral</span>
                <input
                  type="color"
                  [value]="theme.config().lateralTextColor"
                  (input)="theme.updateTheme({ lateralTextColor: $any($event.target).value })"
                  class="h-7 w-10 cursor-pointer rounded border-0 bg-transparent"
                />
              </label>
            </div>

            <label class="flex flex-col gap-1 text-[11px] uppercase text-zinc-300">
              Imagen o GIF de fondo en los laterales
              <input
                [value]="theme.config().lateralImageUrl"
                (input)="theme.updateTheme({ lateralImageUrl: $any($event.target).value })"
                class="rounded-lg border border-white/10 bg-[#0d1017] px-3 py-2 text-xs text-white focus:border-sky-400 focus:outline-none"
              />
            </label>

            <div class="flex flex-wrap gap-2">
              <button
                type="button"
                (click)="theme.updateTheme({ lateralImageUrl: '/assets/banners/pique-dt.webp' })"
                class="rounded border border-white/15 bg-[#0d1017] px-2.5 py-1.5 text-[10px] font-bold uppercase text-zinc-200 hover:border-sky-400"
              >
                PIQUE DT NOCHE
              </button>
              <label class="cursor-pointer rounded border border-sky-400/40 bg-sky-500/10 px-2.5 py-1.5 text-[10px] font-bold uppercase text-sky-300 hover:bg-sky-500 hover:text-black">
                SUBIR GIF / FOTO LATERAL
                <input type="file" accept="image/*,.gif" class="hidden" (change)="onUpload($event, 'lateralImageUrl')" />
              </label>
            </div>
          </div>
        </section>
      </div>
    </div>
  `
})
export class AdminAppearanceComponent {
  readonly theme = inject(ThemeConfigService);
  readonly presets = THEME_PRESETS;

  isVideo(url: string): boolean {
    return /\.(mp4|webm)(\?.*)?$/i.test(url);
  }

  onUpload(event: Event, field: 'heroBannerUrl' | 'lateralImageUrl'): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        this.theme.updateTheme({ [field]: reader.result });
      }
    };
    reader.readAsDataURL(file);
    input.value = '';
  }
}
