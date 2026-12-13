import {ChangeDetectionStrategy, Component, input, output} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';

import {
  DiscoveredTv,
  PROTOCOL_CATALOG,
  QUICK_APP_CATALOG,
  QuickAppId,
  TvDisplayState,
  TvProtocolId,
} from '../core/tv-protocol.engine';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-tv-display-inspector',
  imports: [MatIconModule],
  template: `
    <div class="mx-auto w-full max-w-[410px]">
      <div
        class="flex flex-col rounded-[24px] border border-slate-200 bg-white p-3.5 shadow-sm transition-colors duration-200 dark:border-white/10 dark:bg-[#11151E]"
        data-testid="tv-display"
      >
        <div class="flex flex-wrap items-center justify-between gap-2 pb-2.5">
          <div class="flex min-w-0 flex-wrap items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
            <span class="truncate font-display text-xs font-bold text-slate-900 dark:text-white">
              {{ activeTv()?.name ?? 'No TV Connected' }}
            </span>
            @if (activeTv()) {
              <span aria-hidden="true">·</span>
              <span class="font-mono text-[11px] text-slate-600 dark:text-slate-400">
                {{ activeTv()!.ip }}
              </span>
              <span aria-hidden="true">·</span>
              <span class="font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                {{ display().inputSource }}
              </span>
            }
          </div>
          @if (activeTv()) {
            <div class="flex items-center gap-2 font-mono text-[11px] tabular-nums text-slate-700 dark:text-slate-300">
              <span>{{ display().muted ? 'MUTED' : 'VOL ' + display().volume }}</span>
              <span aria-hidden="true">·</span>
              <span>CH {{ display().channel }}</span>
            </div>
          }
        </div>

        <!-- Compact Mobile TV Screen Feedback -->
        <div
          class="relative flex min-h-[164px] flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-slate-900 p-3.5 text-slate-100 dark:border-white/10 dark:bg-[#080B10]"
        >
          @if (!activeTv()) {
            <div class="flex flex-1 flex-col items-center justify-center py-3 text-center">
              <mat-icon class="!text-[32px] text-slate-400">cast</mat-icon>
              <p class="mt-2 font-display text-sm font-semibold text-white">
                No Smart TV Connected
              </p>
              <p class="mt-1 max-w-[260px] text-[11px] leading-relaxed text-slate-400">
                Tap Scan above to discover Smart TVs on your Wi-Fi or connect using your TV's IP.
              </p>
            </div>
          } @else if (!display().powerOn) {
            <div class="flex flex-1 flex-col items-center justify-center py-3 text-center">
              <mat-icon class="!text-[34px] text-slate-500">power_settings_new</mat-icon>
              <p class="mt-1.5 font-display text-sm font-semibold text-slate-300">
                {{ activeTv()!.name }} — Standby
              </p>
              <p class="mt-0.5 text-[11px] text-slate-400">
                Press Power on the remote to send wake key.
              </p>
            </div>
          } @else {
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2 text-xs">
                <span class="font-display text-sm font-semibold text-white">
                  {{ activeAppLabel() }}
                </span>
                @if (display().searchQuery) {
                  <span class="rounded bg-white/10 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                    "{{ display().searchQuery }}"
                  </span>
                }
              </div>
              <div class="rounded-lg border border-white/10 bg-[#121722] px-2.5 py-1 font-mono text-[10px] text-slate-200">
                {{ display().lastToast }}
              </div>
            </div>

            @if (display().activeApp === 'Home') {
              <div class="my-3 grid grid-cols-5 gap-1.5">
                @for (app of apps; track app.id; let idx = $index) {
                  <button
                    type="button"
                    (click)="quickLaunch.emit(app.id)"
                    [class]="
                      display().focusedTileIndex === idx
                        ? 'flex flex-col items-start justify-between rounded-lg border-2 border-emerald-400 bg-[#172030] p-2 text-left'
                        : 'flex flex-col items-start justify-between rounded-lg border border-white/10 bg-[#111622] p-2 text-left opacity-80 hover:opacity-100'
                    "
                  >
                    <span
                      class="h-1.5 w-4 rounded-full"
                      [style.background-color]="app.accentHex"
                      aria-hidden="true"
                    ></span>
                    <span class="mt-3 truncate font-display text-[10px] font-semibold text-white">
                      {{ app.label }}
                    </span>
                  </button>
                }
              </div>
            } @else if (display().activeApp === 'Settings') {
              <div class="my-2.5 rounded-xl border border-white/10 bg-[#111622] p-3">
                <p class="font-display text-xs font-semibold text-white">
                  TV Settings — {{ activeTv()!.name }}
                </p>
                <p class="mt-1 font-mono text-[10px] text-slate-400">
                  {{ activeTv()!.ip }}:{{ currentProtocolMeta().port }} · {{ currentProtocolMeta().label }}
                </p>
              </div>
            } @else if (display().activeApp === 'Live TV') {
              <div class="my-2.5 flex items-center justify-between rounded-xl border border-white/10 bg-[#111622] p-3">
                <div>
                  <p class="font-mono text-[10px] text-emerald-400">LIVE TUNER</p>
                  <p class="font-display text-lg font-bold tabular-nums text-white">
                    Channel {{ display().channel }}
                  </p>
                </div>
                <mat-icon class="!text-[28px] text-slate-400">live_tv</mat-icon>
              </div>
            } @else {
              <div class="my-2.5 rounded-xl border border-white/10 bg-[#111622] p-3">
                <div class="flex items-center justify-between">
                  <p class="font-display text-sm font-bold text-white">{{ activeAppLabel() }}</p>
                  <span class="font-mono text-[10px] text-emerald-300">
                    {{ display().mediaPlaying ? 'PLAYING' : 'PAUSED' }}
                  </span>
                </div>
                <div class="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    class="h-full bg-emerald-400 transition-all"
                    [style.width.%]="mediaProgressPercent()"
                  ></div>
                </div>
              </div>
            }

            <div class="flex items-center justify-between gap-2 border-t border-white/10 pt-2">
              <div class="flex items-center gap-1.5">
                <mat-icon class="!text-[15px] text-slate-400">
                  {{ display().muted ? 'volume_off' : 'volume_up' }}
                </mat-icon>
                <div class="h-1.5 w-20 overflow-hidden rounded-full bg-white/10">
                  <div
                    class="h-full bg-emerald-400 transition-all"
                    [style.width.%]="display().muted ? 0 : display().volume"
                  ></div>
                </div>
                <span class="font-mono text-[10px] tabular-nums text-slate-300">
                  {{ display().muted ? '0' : display().volume }}%
                </span>
              </div>

              @if (display().menuDrawerOpen) {
                <span class="font-mono text-[10px] text-sky-300">App Drawer</span>
              } @else if (display().recentModalOpen) {
                <span class="font-mono text-[10px] text-amber-300">Recent Apps</span>
              } @else {
                <span class="font-mono text-[10px] text-slate-400">Local Wi-Fi Socket</span>
              }
            </div>
          }
        </div>
      </div>
    </div>
  `,
})
export class TvDisplayInspector {
  readonly activeTv = input<DiscoveredTv | null>(null);
  readonly display = input.required<TvDisplayState>();
  readonly selectedProtocol = input.required<TvProtocolId>();

  readonly quickLaunch = output<QuickAppId>();

  protected readonly apps = QUICK_APP_CATALOG;

  protected currentProtocolMeta() {
    return PROTOCOL_CATALOG[this.selectedProtocol()];
  }

  protected activeAppLabel(): string {
    const app = this.display().activeApp;
    if (app === 'Home' || app === 'Settings' || app === 'Live TV') return app;
    return QUICK_APP_CATALOG.find((a) => a.id === app)?.label ?? app;
  }

  protected mediaProgressPercent(): number {
    return Math.min(100, Math.round((this.display().mediaPositionSec / 2700) * 100));
  }
}
