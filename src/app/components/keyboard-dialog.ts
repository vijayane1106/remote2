import {ChangeDetectionStrategy, Component, output, signal} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-keyboard-dialog',
  imports: [ReactiveFormsModule, MatIconModule],
  template: `
    <div
      class="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4 dark:bg-black/75"
      role="dialog"
      aria-modal="true"
      aria-labelledby="keyboard-dialog-title"
    >
      <div
        class="w-full max-w-[430px] rounded-t-3xl border border-slate-200 bg-white p-5 shadow-2xl sm:max-w-md sm:rounded-2xl dark:border-white/10 dark:bg-[#111620]"
      >
        <div class="flex items-center justify-between">
          <h2
            id="keyboard-dialog-title"
            class="font-display text-base font-semibold text-slate-900 dark:text-white"
          >
            TV Remote Keyboard
          </h2>
          <button
            type="button"
            (click)="closed.emit()"
            aria-label="Close remote keyboard"
            class="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-white"
          >
            <mat-icon class="!text-[18px]">close</mat-icon>
          </button>
        </div>

        <p class="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
          Send search queries or text directly to the active input field on your Smart TV over Wi-Fi.
        </p>

        <form [formGroup]="form" (ngSubmit)="submitText()" class="mt-4 space-y-3">
          <div>
            <label for="remote-keyboard-input" class="sr-only">Text to send to TV</label>
            <input
              id="remote-keyboard-input"
              type="text"
              formControlName="query"
              placeholder="e.g. Nature 4K Dolby Vision"
              class="min-h-[46px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-sm text-slate-900 placeholder:text-slate-500 focus:border-emerald-600 focus:outline-none dark:border-white/10 dark:bg-[#0B0E14] dark:text-white dark:focus:border-emerald-500"
            />
          </div>
          @if (errorMsg()) {
            <p class="text-xs text-red-600 dark:text-red-400" role="alert">{{ errorMsg() }}</p>
          }

          <div class="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              (click)="closed.emit()"
              class="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:bg-transparent dark:text-slate-300 dark:hover:bg-white/5"
            >
              Cancel
            </button>
            <button
              type="submit"
              class="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400 whitespace-nowrap shrink-0"
            >
              <mat-icon class="!text-[16px]">send</mat-icon>
              <span>Send to TV</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  `,
})
export class KeyboardDialog {
  readonly closed = output<void>();
  readonly textSubmitted = output<string>();

  protected readonly errorMsg = signal<string | null>(null);
  protected readonly form = new FormGroup({
    query: new FormControl('', {nonNullable: true, validators: [Validators.required]}),
  });

  protected submitText(): void {
    const val = this.form.controls.query.value.trim();
    if (val.length === 0) {
      this.errorMsg.set('Enter at least one character to send to the TV.');
      return;
    }
    this.errorMsg.set(null);
    this.textSubmitted.emit(val);
    this.closed.emit();
  }
}
