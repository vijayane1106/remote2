import {ChangeDetectionStrategy, Component, input, output} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';

import {InternetGuardPolicy, InternetGuardSnapshot} from '../core/internet-guard.engine';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-internet-guard-menu',
  imports: [MatIconModule],
  template: `
    <div
      class="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/55 px-3 pt-16 backdrop-blur-xs sm:items-center sm:pt-0 dark:bg-black/75"
      role="dialog"
      aria-modal="true"
      aria-labelledby="internet-guard-title"
      data-testid="internet-guard-menu"
    >
      <div
        class="w-full max-w-[360px] rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl dark:border-white/10 dark:bg-[#111620]"
      >
        <!-- Header -->
        <div class="flex items-start justify-between gap-2.5">
          <div class="flex items-center gap-2.5">
            <span
              [class]="
                snapshot().badgeColor === 'green'
                  ? 'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                  : 'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-200 text-slate-600 dark:bg-slate-700/60 dark:text-slate-300'
              "
            >
              <mat-icon class="!text-[20px]">
                {{ snapshot().policy === 'stayOffline' ? 'gpp_maybe' : 'verified_user' }}
              </mat-icon>
            </span>
            <div>
              <h2
                id="internet-guard-title"
                class="font-display text-sm font-bold text-slate-900 dark:text-white"
              >
                Internet Access Guard
              </h2>
              <div class="mt-0.5 flex items-center gap-1.5">
                <span
                  [class]="
                    snapshot().badgeColor === 'green'
                      ? 'h-2 w-2 rounded-full bg-emerald-500'
                      : 'h-2 w-2 rounded-full bg-slate-400 dark:bg-slate-500'
                  "
                  aria-hidden="true"
                ></span>
                <span
                  data-testid="guard-status-title"
                  [class]="
                    snapshot().badgeColor === 'green'
                      ? 'text-[11px] font-semibold text-emerald-700 dark:text-emerald-400'
                      : 'text-[11px] font-semibold text-slate-600 dark:text-slate-400'
                  "
                >
                  {{ snapshot().statusTitle }}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            (click)="closed.emit()"
            aria-label="Close Internet Access Guard menu"
            class="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 dark:border-white/10 dark:bg-[#18202C] dark:text-slate-300 dark:hover:bg-[#1E2837]"
          >
            <mat-icon class="!text-[17px]">close</mat-icon>
          </button>
        </div>

        <p class="mt-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          Choose how this app connects. Local Wi-Fi Smart TV remote works in both modes.
        </p>

        <!-- Primary Two-Choice Menu -->
        <div class="mt-3 space-y-2">
          <button
            type="button"
            (click)="selectPolicy('allowInternet')"
            data-testid="guard-allow-btn"
            [class]="
              snapshot().policy === 'allowInternet'
                ? 'flex w-full items-start gap-2.5 rounded-xl border-2 border-emerald-500 bg-emerald-50 p-3 text-left transition-colors dark:border-emerald-400 dark:bg-emerald-500/15'
                : 'flex w-full items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-left transition-colors hover:bg-slate-100 dark:border-white/10 dark:bg-[#0B0E14] dark:hover:bg-[#161D2A]'
            "
          >
            <span
              class="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white dark:bg-emerald-500 dark:text-slate-950"
            >
              <mat-icon class="!text-[18px]">public</mat-icon>
            </span>
            <div class="min-w-0 flex-1">
              <div class="flex items-center justify-between gap-2">
                <span class="text-xs font-bold text-slate-900 dark:text-white">
                  Allow Internet
                </span>
                @if (snapshot().policy === 'allowInternet') {
                  <span
                    class="rounded-md bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white dark:bg-emerald-400 dark:text-slate-950"
                  >
                    Active
                  </span>
                }
              </div>
              <p class="mt-0.5 text-[11px] leading-snug text-slate-600 dark:text-slate-300">
                Green when connected via Direct Internet or Wi-Fi (online or offline). Grey when disconnected.
              </p>
            </div>
          </button>

          <button
            type="button"
            (click)="selectPolicy('stayOffline')"
            data-testid="guard-offline-btn"
            [class]="
              snapshot().policy === 'stayOffline'
                ? 'flex w-full items-start gap-2.5 rounded-xl border-2 border-slate-500 bg-slate-100 p-3 text-left transition-colors dark:border-slate-400 dark:bg-slate-700/30'
                : 'flex w-full items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-left transition-colors hover:bg-slate-100 dark:border-white/10 dark:bg-[#0B0E14] dark:hover:bg-[#161D2A]'
            "
          >
            <span
              class="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-500 text-white dark:bg-slate-600 dark:text-slate-100"
            >
              <mat-icon class="!text-[18px]">cloud_off</mat-icon>
            </span>
            <div class="min-w-0 flex-1">
              <div class="flex items-center justify-between gap-2">
                <span class="text-xs font-bold text-slate-900 dark:text-white">
                  Stay Offline
                </span>
                @if (snapshot().policy === 'stayOffline') {
                  <span
                    class="rounded-md bg-slate-600 px-1.5 py-0.5 text-[10px] font-bold text-white dark:bg-slate-400 dark:text-slate-950"
                  >
                    Active
                  </span>
                }
              </div>
              <p class="mt-0.5 text-[11px] leading-snug text-slate-600 dark:text-slate-300">
                Blocks internet requests (Grey guard). Only local Wi-Fi Smart TV remote stays active.
              </p>
            </div>
          </button>
        </div>

        <!-- Live Link Readout + Refresh -->
        <div
          class="mt-3 flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] dark:border-white/10 dark:bg-[#0B0E14]"
        >
          <span class="min-w-0 truncate text-slate-600 dark:text-slate-300">
            {{ snapshot().statusDetail }}
          </span>
          <button
            type="button"
            (click)="refreshRequested.emit()"
            [disabled]="isChecking()"
            aria-label="Refresh network connection status"
            class="inline-flex shrink-0 items-center gap-1 font-semibold text-emerald-700 hover:underline disabled:opacity-50 dark:text-emerald-400"
          >
            <mat-icon [class]="isChecking() ? '!text-[14px] animate-spin' : '!text-[14px]'">
              refresh
            </mat-icon>
            <span>Check</span>
          </button>
        </div>
      </div>
    </div>
  `,
})
export class InternetGuardMenu {
  readonly snapshot = input.required<InternetGuardSnapshot>();
  readonly isChecking = input<boolean>(false);

  readonly policySelected = output<InternetGuardPolicy>();
  readonly refreshRequested = output<void>();
  readonly closed = output<void>();

  protected selectPolicy(policy: InternetGuardPolicy): void {
    this.policySelected.emit(policy);
  }
}
