import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-product-card-skeleton',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block', 'aria-hidden': 'true' },
  template: `
    <div class="flex h-full flex-col overflow-hidden rounded-xl border border-white/10 bg-[#15151a]">
      <div class="skeleton-dark aspect-[3/4] w-full"></div>
      <div class="flex flex-1 flex-col gap-2.5 p-3 sm:p-4">
        <div class="flex justify-between">
          <div class="skeleton-dark h-3 w-16 rounded"></div>
          <div class="skeleton-dark h-4 w-20 rounded"></div>
        </div>
        <div class="skeleton-dark h-4 w-4/5 rounded"></div>
        <div class="flex gap-1.5 pt-1">
          <div class="skeleton-dark h-7 w-8 rounded"></div>
          <div class="skeleton-dark h-7 w-8 rounded"></div>
          <div class="skeleton-dark h-7 w-8 rounded"></div>
        </div>
        <div class="skeleton-dark mt-auto h-10 w-full rounded-lg"></div>
      </div>
    </div>
  `
})
export class ProductCardSkeletonComponent {}
