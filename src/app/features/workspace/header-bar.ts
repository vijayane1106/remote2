import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { AppState } from '../../core/app-state';

@Component({
  selector: 'app-header-bar',
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header
      class="sticky top-0 z-30 w-full h-16 bg-white/85 dark:bg-slate-900/85 backdrop-blur-md
             border-b border-slate-200/85 dark:border-slate-800/90 transition-colors duration-200"
    >
      <div class="max-w-7xl mx-auto h-full px-3 sm:px-6 flex items-center justify-between gap-4">
        <!-- Brand Mark (Single-Line) -->
        <div class="flex items-center gap-2.5 min-w-0 shrink-0">
          <div
            class="w-8 h-8 rounded-xl bg-slate-950 dark:bg-slate-800 flex items-center justify-center relative overflow-hidden shrink-0"
            aria-hidden="true"
          >
            <span
              class="absolute inset-x-0 top-0 h-1 bg-gradient-to-r"
              [class]="state.toneConfig().brandAccent"
            ></span>
            <span class="font-mono-tabular text-xs font-bold text-white tracking-tighter">01</span>
          </div>
          <span
            class="font-display text-base sm:text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap truncate"
          >
            {{ state.t().appName }}
          </span>
        </div>

        <!-- Right Side: Day/Night, Mobile/Desktop/Both, Tam/Eng, Fullscreen, Logout -->
        <nav
          class="flex items-center gap-1 sm:gap-1.5 shrink-0"
          aria-label="Workspace controls"
        >
          <!-- 1. Day / Night -->
          <button
            type="button"
            (click)="state.toggleTheme()"
            [attr.aria-label]="state.isDark() ? state.t().dayMode : state.t().nightMode"
            [title]="state.isDark() ? state.t().dayMode : state.t().nightMode"
            class="min-w-[40px] min-h-[40px] sm:min-w-[42px] sm:min-h-[42px] rounded-xl flex items-center justify-center
                   text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800
                   border border-transparent hover:border-slate-200 dark:hover:border-slate-700
                   transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 dark:focus-visible:ring-white cursor-pointer"
          >
            <mat-icon
              [svgIcon]="state.isDark() ? 'light_mode' : 'dark_mode'"
              class="!w-5 !h-5"
            ></mat-icon>
          </button>

          <!-- 2. Mobile / Desktop / Both -->
          <button
            type="button"
            (click)="state.cycleViewMode()"
            [attr.aria-label]="viewModeLabel()"
            [title]="viewModeLabel()"
            class="min-w-[40px] min-h-[40px] sm:min-w-[42px] sm:min-h-[42px] px-2 rounded-xl flex items-center justify-center gap-1
                   text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800
                   border border-transparent hover:border-slate-200 dark:hover:border-slate-700
                   transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 dark:focus-visible:ring-white cursor-pointer"
          >
            <mat-icon [svgIcon]="viewModeIcon()" class="!w-5 !h-5"></mat-icon>
          </button>

          <!-- 3. Tamil / English -->
          <button
            type="button"
            (click)="state.toggleLanguage()"
            [attr.aria-label]="state.t().switchLanguage"
            [title]="state.t().switchLanguage"
            class="min-w-[40px] min-h-[40px] sm:min-w-[42px] sm:min-h-[42px] px-2 rounded-xl flex items-center justify-center gap-1
                   text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800
                   border border-transparent hover:border-slate-200 dark:hover:border-slate-700
                   transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 dark:focus-visible:ring-white cursor-pointer"
          >
            <mat-icon svgIcon="translate" class="!w-4 !h-4"></mat-icon>
            <span class="text-xs font-semibold leading-none whitespace-nowrap">
              {{ state.language() === 'en' ? 'த' : 'EN' }}
            </span>
          </button>

          <!-- 4. Fullscreen -->
          <button
            type="button"
            (click)="state.toggleFullscreen()"
            [attr.aria-label]="state.isFullscreen() ? state.t().exitFullscreen : state.t().enterFullscreen"
            [title]="state.isFullscreen() ? state.t().exitFullscreen : state.t().enterFullscreen"
            class="min-w-[40px] min-h-[40px] sm:min-w-[42px] sm:min-h-[42px] rounded-xl flex items-center justify-center
                   text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800
                   border border-transparent hover:border-slate-200 dark:hover:border-slate-700
                   transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 dark:focus-visible:ring-white cursor-pointer"
          >
            <mat-icon
              [svgIcon]="state.isFullscreen() ? 'fullscreen_exit' : 'fullscreen'"
              class="!w-5 !h-5"
            ></mat-icon>
          </button>

          <span
            class="h-5 w-px bg-slate-200 dark:bg-slate-800 mx-0.5 sm:mx-1"
            aria-hidden="true"
          ></span>

          <!-- 5. Logout -->
          <button
            type="button"
            (click)="state.logout()"
            [attr.aria-label]="state.t().logout"
            [title]="state.t().logout"
            class="min-w-[40px] min-h-[40px] sm:min-w-[42px] sm:min-h-[42px] rounded-xl flex items-center justify-center
                   text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50
                   border border-transparent hover:border-rose-200 dark:hover:border-rose-800/60
                   transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600 cursor-pointer"
          >
            <mat-icon svgIcon="logout" class="!w-5 !h-5"></mat-icon>
          </button>
        </nav>
      </div>
    </header>
  `,
})
export class HeaderBar {
  readonly state = inject(AppState);

  readonly viewModeIcon = computed(() => {
    const mode = this.state.viewMode();
    if (mode === 'mobile') return 'smartphone';
    if (mode === 'both') return 'devices';
    return 'desktop_windows';
  });

  readonly viewModeLabel = computed(() => {
    const mode = this.state.viewMode();
    if (mode === 'mobile') return this.state.t().viewMobile;
    if (mode === 'both') return this.state.t().viewBoth;
    return this.state.t().viewDesktop;
  });
}
