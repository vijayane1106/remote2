import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  PLATFORM_ID,
  QueryList,
  ViewChildren,
  ViewChild,
  inject,
  output,
  signal,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { FormArray, FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { animate } from 'motion';
import { AppState } from '../../core/app-state';
import { sanitizePinDigit, verifyPin } from '../../core/base-converter';

@Component({
  selector: 'app-pin-lock',
  imports: [ReactiveFormsModule, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main
      class="min-h-screen w-full flex items-center justify-center p-4 sm:p-6 transition-colors duration-300"
      [class]="state.toneConfig().canvasLight + ' ' + state.toneConfig().canvasDark"
    >
      <section
        class="w-full max-w-md rounded-3xl bg-white/95 dark:bg-slate-900/95 border border-slate-200/90 dark:border-slate-800 shadow-sm p-8 sm:p-10 transition-colors duration-300"
        [attr.aria-label]="state.t().pinTitle"
      >
        <!-- Multi-tone architectural emblem -->
        <div class="flex flex-col items-center gap-4 mb-8">
          <div
            class="w-14 h-14 rounded-2xl bg-slate-950 dark:bg-slate-800 text-white flex items-center justify-center relative overflow-hidden shadow-sm"
            aria-hidden="true"
          >
            <div
              class="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r"
              [class]="state.toneConfig().brandAccent"
            ></div>
            <mat-icon svgIcon="lock" class="!w-6 !h-6"></mat-icon>
          </div>

          <h1
            class="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 text-center"
          >
            {{ state.t().appName }}
          </h1>
        </div>

        <!-- 4-Digit PIN Row + Eye Toggle (Zero Submit Button) -->
        <div
          #pinGroup
          class="flex items-center justify-center gap-2.5 sm:gap-3"
          role="group"
          [attr.aria-label]="state.t().pinTitle"
        >
          @for (ctrl of pinControls.controls; track $index) {
            <input
              #pinInput
              [id]="'pin-digit-' + $index"
              [formControl]="ctrl"
              [type]="showPin() ? 'text' : 'password'"
              inputmode="numeric"
              autocomplete="one-time-code"
              maxlength="1"
              [attr.aria-label]="state.t().pinDigitAria($index + 1)"
              [attr.aria-invalid]="hasError()"
              (input)="onDigitInput($index, $event)"
              (keydown)="onKeyDown($index, $event)"
              (paste)="onPaste($event)"
              class="w-13 h-15 sm:w-14 sm:h-16 rounded-2xl text-center font-mono-tabular text-2xl font-semibold
                     bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-50
                     border transition-all duration-150 outline-none focus:ring-4"
              [class]="
                hasError()
                  ? 'border-rose-500 ring-2 ring-rose-500/20 dark:border-rose-400'
                  : 'border-slate-300 dark:border-slate-700 ' + state.toneConfig().pinFocusRing
              "
            />
          }

          <button
            type="button"
            (click)="toggleVisibility()"
            [attr.aria-label]="showPin() ? state.t().hidePin : state.t().showPin"
            [attr.aria-pressed]="showPin()"
            [title]="showPin() ? state.t().hidePin : state.t().showPin"
            class="ml-1 min-w-[44px] min-h-[44px] w-11 h-11 rounded-xl flex items-center justify-center
                   text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white
                   hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700
                   transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 dark:focus-visible:ring-white cursor-pointer"
          >
            <mat-icon
              [svgIcon]="showPin() ? 'visibility_off' : 'visibility'"
              class="!w-5 !h-5"
            ></mat-icon>
          </button>
        </div>

        <!-- Compact Multi-tone indicator bars representing the 4 numeral systems -->
        <div class="mt-8 flex items-center justify-center gap-2" aria-hidden="true">
          <span class="h-1 w-8 rounded-full" [class]="state.toneConfig().bases.binary.dotColor"></span>
          <span class="h-1 w-8 rounded-full" [class]="state.toneConfig().bases.decimal.dotColor"></span>
          <span class="h-1 w-8 rounded-full" [class]="state.toneConfig().bases.octal.dotColor"></span>
          <span class="h-1 w-8 rounded-full" [class]="state.toneConfig().bases.hexadecimal.dotColor"></span>
        </div>

        <!-- Inline Error Slot (fixed height to prevent layout jump) -->
        <div class="mt-4 min-h-[24px] flex items-center justify-center" role="alert" aria-live="polite">
          @if (hasError()) {
            <span class="inline-flex items-center gap-1.5 text-sm font-medium text-rose-600 dark:text-rose-400">
              <mat-icon svgIcon="error_outline" class="!w-4 !h-4"></mat-icon>
              <span>{{ state.t().invalidPin }}</span>
            </span>
          }
        </div>
      </section>
    </main>
  `,
})
export class PinLock implements AfterViewInit {
  readonly state = inject(AppState);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  readonly unlocked = output<void>();

  readonly showPin = signal<boolean>(false);
  readonly hasError = signal<boolean>(false);

  readonly pinControls = new FormArray<FormControl<string>>([
    new FormControl<string>('', { nonNullable: true }),
    new FormControl<string>('', { nonNullable: true }),
    new FormControl<string>('', { nonNullable: true }),
    new FormControl<string>('', { nonNullable: true }),
  ]);

  @ViewChildren('pinInput') private pinInputs?: QueryList<ElementRef<HTMLInputElement>>;
  @ViewChild('pinGroup') private pinGroupRef?: ElementRef<HTMLDivElement>;

  ngAfterViewInit(): void {
    if (this.isBrowser) {
      queueMicrotask(() => this.focusBox(0));
    }
  }

  toggleVisibility(): void {
    this.showPin.update((visible) => !visible);
    if (this.isBrowser) {
      const firstEmpty = this.pinControls.controls.findIndex((c) => !c.value);
      const targetIdx = firstEmpty === -1 ? 3 : firstEmpty;
      queueMicrotask(() => this.focusBox(targetIdx));
    }
  }

  onDigitInput(index: number, event: Event): void {
    const input = event.target as HTMLInputElement;
    const cleaned = sanitizePinDigit(input.value);

    this.hasError.set(false);
    this.pinControls.at(index).setValue(cleaned, { emitEvent: false });
    input.value = cleaned;

    if (!cleaned) {
      return;
    }

    if (index < 3) {
      this.focusBox(index + 1);
    }

    this.checkIfComplete();
  }

  onKeyDown(index: number, event: KeyboardEvent): void {
    if (event.key === 'Backspace') {
      const currentVal = this.pinControls.at(index).value;
      if (!currentVal && index > 0) {
        event.preventDefault();
        this.pinControls.at(index - 1).setValue('', { emitEvent: false });
        this.focusBox(index - 1);
      } else {
        this.hasError.set(false);
      }
      return;
    }

    if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault();
      this.focusBox(index - 1);
      return;
    }

    if (event.key === 'ArrowRight' && index < 3) {
      event.preventDefault();
      this.focusBox(index + 1);
    }
  }

  onPaste(event: ClipboardEvent): void {
    event.preventDefault();
    const raw = event.clipboardData?.getData('text') ?? '';
    const digits = raw.replace(/\D/g, '').slice(0, 4).split('');
    if (digits.length === 0) {
      return;
    }

    this.hasError.set(false);
    for (let i = 0; i < 4; i++) {
      this.pinControls.at(i).setValue(digits[i] ?? '', { emitEvent: false });
    }

    const nextIndex = Math.min(digits.length, 3);
    this.focusBox(nextIndex);
    this.checkIfComplete();
  }

  private checkIfComplete(): void {
    const digits = this.pinControls.controls.map((c) => c.value);
    if (digits.some((d) => d.length !== 1)) {
      return;
    }

    if (verifyPin(digits)) {
      this.hasError.set(false);
      this.unlocked.emit();
    } else {
      this.triggerErrorFeedback();
    }
  }

  private triggerErrorFeedback(): void {
    this.hasError.set(true);

    if (this.isBrowser && this.pinGroupRef?.nativeElement) {
      animate(
        this.pinGroupRef.nativeElement,
        { x: [0, -10, 10, -8, 8, -4, 4, 0] },
        { duration: 0.36, ease: 'easeOut' },
      );
    }

    for (let i = 0; i < 4; i++) {
      this.pinControls.at(i).setValue('', { emitEvent: false });
    }

    if (this.isBrowser) {
      queueMicrotask(() => this.focusBox(0));
    }
  }

  private focusBox(index: number): void {
    const list = this.pinInputs?.toArray();
    const target = list?.[index]?.nativeElement;
    if (target) {
      target.focus();
      target.select();
    }
  }
}
