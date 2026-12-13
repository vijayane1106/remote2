import {ChangeDetectionStrategy, Component, input, output} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';

import {InputSourceId} from '../core/tv-protocol.engine';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-input-source-dialog',
  imports: [MatIconModule],
  template: `
    <div
      class="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4 dark:bg-black/75"
      role="dialog"
      aria-modal="true"
      aria-labelledby="input-dialog-title"
    >
      <div
        class="w-full max-w-[430px] rounded-t-3xl border border-slate-200 bg-white p-5 shadow-2xl sm:max-w-sm sm:rounded-2xl dark:border-white/10 dark:bg-[#111620]"
      >
        <div class="flex items-center justify-between">
          <h2
            id="input-dialog-title"
            class="font-display text-base font-semibold text-slate-900 dark:text-white"
          >
            Select TV Input Source
          </h2>
          <button
            type="button"
            (click)="closed.emit()"
            aria-label="Close input source dialog"
            class="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-white"
          >
            <mat-icon class="!text-[18px]">close</mat-icon>
          </button>
        </div>

        <div class="mt-4 grid grid-cols-2 gap-2.5">
          @for (source of sources; track source) {
            <button
              type="button"
              (click)="selectInput(source)"
              [class]="
                activeSource() === source
                  ? 'flex min-h-[48px] items-center gap-2 rounded-xl border border-emerald-500 bg-emerald-50 px-3.5 py-2.5 text-left text-sm font-semibold text-emerald-800 dark:border-emerald-500/60 dark:bg-emerald-500/15 dark:text-emerald-300'
                  : 'flex min-h-[48px] items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left text-sm font-medium text-slate-800 hover:border-slate-300 hover:bg-slate-100 dark:border-white/10 dark:bg-[#0B0E14] dark:text-slate-200 dark:hover:border-white/20 dark:hover:bg-[#161C28]'
              "
            >
              <mat-icon class="!text-[18px] text-emerald-600 dark:text-emerald-400">
                settings_input_hdmi
              </mat-icon>
              <span>{{ source }}</span>
            </button>
          }
        </div>
      </div>
    </div>
  `,
})
export class InputSourceDialog {
  readonly activeSource = input.required<InputSourceId>();
  readonly closed = output<void>();
  readonly sourceSelected = output<InputSourceId>();

  protected readonly sources: InputSourceId[] = ['HDMI 1', 'HDMI 2', 'HDMI 3', 'Live TV', 'AV / USB'];

  protected selectInput(source: InputSourceId): void {
    this.sourceSelected.emit(source);
    this.closed.emit();
  }
}
