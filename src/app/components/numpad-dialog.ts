import {ChangeDetectionStrategy, Component, output, signal} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-numpad-dialog',
  imports: [MatIconModule],
  template: `
    <div
      class="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4 dark:bg-black/75"
      role="dialog"
      aria-modal="true"
      aria-labelledby="numpad-dialog-title"
    >
      <div
        class="w-full max-w-[430px] rounded-t-3xl border border-slate-200 bg-white p-5 shadow-2xl sm:max-w-xs sm:rounded-2xl dark:border-white/10 dark:bg-[#111620]"
      >
        <div class="flex items-center justify-between">
          <h2
            id="numpad-dialog-title"
            class="font-display text-base font-semibold text-slate-900 dark:text-white"
          >
            Direct Channel Keypad
          </h2>
          <button
            type="button"
            (click)="closed.emit()"
            aria-label="Close channel keypad"
            class="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-white"
          >
            <mat-icon class="!text-[18px]">close</mat-icon>
          </button>
        </div>

        <div
          class="mt-3 flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 dark:border-white/10 dark:bg-[#0B0E14]"
        >
          <span class="font-mono text-xs font-semibold tracking-wider text-emerald-700 dark:text-emerald-400">
            CH
          </span>
          <span class="font-mono text-2xl font-bold tracking-widest tabular-nums text-slate-900 dark:text-white">
            {{ buffer() || '---' }}
          </span>
          <button
            type="button"
            (click)="backspace()"
            [disabled]="buffer().length === 0"
            aria-label="Backspace channel digit"
            class="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-slate-700 hover:bg-slate-200/70 disabled:opacity-30 dark:text-slate-300 dark:hover:bg-white/5"
          >
            <mat-icon class="!text-[18px]">backspace</mat-icon>
          </button>
        </div>

        <div class="mt-4 grid grid-cols-3 gap-2.5">
          @for (digit of digits; track digit) {
            <button
              type="button"
              (click)="appendDigit(digit)"
              class="min-h-[50px] rounded-xl border border-slate-200 bg-slate-50 font-mono text-lg font-bold text-slate-900 transition-transform active:scale-95 hover:bg-slate-100 dark:border-white/10 dark:bg-[#171D29] dark:text-white dark:hover:bg-[#1E2636]"
            >
              {{ digit }}
            </button>
          }
          <button
            type="button"
            (click)="clear()"
            class="min-h-[50px] rounded-xl border border-slate-200 bg-slate-100 text-xs font-semibold text-slate-700 transition-transform active:scale-95 hover:bg-slate-200 dark:border-white/10 dark:bg-[#1C2331] dark:text-slate-300 dark:hover:bg-[#232C3D]"
          >
            CLR
          </button>
          <button
            type="button"
            (click)="appendDigit('0')"
            class="min-h-[50px] rounded-xl border border-slate-200 bg-slate-50 font-mono text-lg font-bold text-slate-900 transition-transform active:scale-95 hover:bg-slate-100 dark:border-white/10 dark:bg-[#171D29] dark:text-white dark:hover:bg-[#1E2636]"
          >
            0
          </button>
          <button
            type="button"
            (click)="submit()"
            [disabled]="buffer().length === 0"
            class="min-h-[50px] rounded-xl bg-emerald-600 text-sm font-bold text-white transition-transform active:scale-95 hover:bg-emerald-500 disabled:opacity-40 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
          >
            GO
          </button>
        </div>
      </div>
    </div>
  `,
})
export class NumpadDialog {
  readonly closed = output<void>();
  readonly channelSubmitted = output<number>();

  protected readonly digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
  protected readonly buffer = signal<string>('');

  protected appendDigit(digit: string): void {
    if (this.buffer().length >= 4) return;
    this.buffer.update((prev) => prev + digit);
  }

  protected backspace(): void {
    this.buffer.update((prev) => prev.slice(0, -1));
  }

  protected clear(): void {
    this.buffer.set('');
  }

  protected submit(): void {
    const num = Number.parseInt(this.buffer(), 10);
    if (!Number.isNaN(num) && num > 0) {
      this.channelSubmitted.emit(num);
      this.closed.emit();
    }
  }
}
