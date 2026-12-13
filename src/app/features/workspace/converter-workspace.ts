import {
  ChangeDetectionStrategy,
  Component,
  PLATFORM_ID,
  computed,
  inject,
  signal,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { AppState } from '../../core/app-state';
import {
  ALL_BASES,
  BASE_RADIX,
  ConversionValues,
  NumberBase,
  SavedConversion,
  convertValues,
  normalizeBaseInput,
} from '../../core/base-converter';
import {
  COLOR_TONES,
  COLOR_TONE_IDS,
  ColorToneId,
} from '../../core/theme-tones';
import { HeaderBar } from './header-bar';

@Component({
  selector: 'app-converter-workspace',
  imports: [ReactiveFormsModule, MatIconModule, HeaderBar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="min-h-screen w-full flex flex-col transition-colors duration-300"
      [class]="state.toneConfig().canvasLight + ' ' + state.toneConfig().canvasDark"
    >
      <app-header-bar />

      <main
        class="flex-1 w-full mx-auto px-4 sm:px-6 py-5 sm:py-8 transition-all duration-300"
        [class]="mainContainerClass()"
        [attr.data-view-mode]="state.viewMode()"
      >
        <div [class]="workspaceGridClass()">
          <!-- Converter Panel -->
          <section
            class="rounded-3xl bg-white/92 dark:bg-slate-900/92 border border-slate-200/90 dark:border-slate-800 shadow-sm p-5 sm:p-7 flex flex-col justify-between transition-colors duration-200"
            [class]="converterSectionClass()"
          >
            <div>
              <!-- Top Toolbar: Multi-Color Tone Swatches + Compact View Indicator -->
              <div class="flex items-center justify-between gap-3 mb-5">
                <div class="flex items-center gap-2">
                  @for (toneId of toneIds; track toneId) {
                    <button
                      type="button"
                      (click)="selectTone(toneId)"
                      [attr.aria-label]="state.t().colorToneAria(state.t().toneNames[toneId])"
                      [attr.aria-pressed]="state.colorTone() === toneId"
                      [title]="state.t().toneNames[toneId]"
                      class="w-7 h-7 rounded-full bg-gradient-to-br p-0.5 transition-transform duration-150 cursor-pointer
                             focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 dark:focus-visible:ring-white"
                      [class]="
                        tones[toneId].swatchGradient +
                        (state.colorTone() === toneId
                          ? ' ring-2 ring-offset-2 ring-slate-900 dark:ring-white dark:ring-offset-slate-900 scale-105'
                          : ' opacity-70 hover:opacity-100')
                      "
                    >
                      <span class="sr-only">{{ state.t().toneNames[toneId] }}</span>
                    </button>
                  }
                </div>

                @if (feedbackMessage()) {
                  <span
                    class="text-xs font-medium text-emerald-700 dark:text-emerald-300 flex items-center gap-1"
                    role="status"
                    aria-live="polite"
                  >
                    <mat-icon svgIcon="check" class="!w-3.5 !h-3.5"></mat-icon>
                    <span>{{ feedbackMessage() }}</span>
                  </span>
                }
              </div>

              <!-- 4 Base Input Textboxes -->
              <form
                [formGroup]="converterForm"
                (ngSubmit)="onConvert()"
                [class]="inputsGridClass()"
                novalidate
              >
                @for (base of bases; track base) {
                  <div
                    class="rounded-2xl border p-4 transition-all duration-150 flex flex-col gap-2"
                    [class]="
                      state.toneConfig().bases[base].cardSurface +
                      ' ' +
                      state.toneConfig().bases[base].activeRing +
                      (errorBase() === base ? ' !border-rose-500 ring-2 ring-rose-500/20' : '')
                    "
                  >
                    <div class="flex items-center justify-between gap-2">
                      <label
                        [for]="'input-' + base"
                        class="text-sm font-semibold tracking-tight whitespace-nowrap"
                        [class]="state.toneConfig().bases[base].labelText"
                      >
                        {{ state.t().bases[base] }}
                      </label>

                      <div class="flex items-center gap-1.5">
                        <span
                          class="font-mono-tabular text-xs font-medium"
                          [class]="state.toneConfig().bases[base].radixText"
                        >
                          {{ radix[base] }}
                        </span>

                        @if (converterForm.controls[base].value) {
                          <button
                            type="button"
                            (click)="copyValue(base)"
                            [attr.aria-label]="state.t().copyAria(state.t().bases[base])"
                            [title]="state.t().copyAria(state.t().bases[base])"
                            class="w-7 h-7 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300
                                   hover:bg-white/80 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
                          >
                            <mat-icon
                              [svgIcon]="copiedBase() === base ? 'check' : 'content_copy'"
                              class="!w-3.5 !h-3.5"
                            ></mat-icon>
                          </button>
                        }
                      </div>
                    </div>

                    <input
                      [id]="'input-' + base"
                      [formControlName]="base"
                      type="text"
                      autocomplete="off"
                      spellcheck="false"
                      [attr.inputmode]="base === 'hexadecimal' ? 'text' : 'numeric'"
                      [placeholder]="state.t().baseRange[base]"
                      (input)="onFieldInput(base)"
                      (keydown.enter)="onConvert()"
                      class="w-full rounded-xl px-3.5 py-2.5 font-mono-tabular text-base sm:text-lg font-medium
                             bg-white/95 dark:bg-slate-950/90 text-slate-900 dark:text-slate-50
                             placeholder:text-slate-400 dark:placeholder:text-slate-500
                             border border-slate-200/80 dark:border-slate-800
                             outline-none transition-colors"
                    />
                  </div>
                }

                <!-- Inline Validation Error -->
                @if (errorMessage()) {
                  <div
                    class="col-span-full flex items-center gap-2 text-sm font-medium text-rose-600 dark:text-rose-400 px-1"
                    role="alert"
                    aria-live="polite"
                  >
                    <mat-icon svgIcon="error_outline" class="!w-4 !h-4 shrink-0"></mat-icon>
                    <span>{{ errorMessage() }}</span>
                  </div>
                }

                <!-- Action Buttons: Convert, Save, Clear -->
                <div class="col-span-full pt-2 flex flex-wrap items-center gap-3">
                  <button
                    type="submit"
                    class="flex-1 min-w-[130px] min-h-[46px] px-5 py-2.5 rounded-xl font-medium text-sm
                           inline-flex items-center justify-center gap-2 shadow-sm
                           transition-all duration-150 active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer
                           focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-slate-900 dark:focus-visible:ring-white"
                    [class]="state.toneConfig().primaryButton"
                  >
                    <mat-icon svgIcon="sync_alt" class="!w-4 !h-4"></mat-icon>
                    <span>{{ state.t().convert }}</span>
                  </button>

                  <button
                    type="button"
                    (click)="onSave()"
                    class="flex-1 min-w-[115px] min-h-[46px] px-5 py-2.5 rounded-xl font-medium text-sm
                           inline-flex items-center justify-center gap-2 shadow-sm
                           transition-all duration-150 active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer
                           focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-emerald-600"
                    [class]="state.toneConfig().secondaryButton"
                  >
                    <mat-icon svgIcon="bookmark_add" class="!w-4 !h-4"></mat-icon>
                    <span>{{ state.t().save }}</span>
                  </button>

                  <button
                    type="button"
                    (click)="onClear()"
                    class="min-w-[100px] min-h-[46px] px-4 py-2.5 rounded-xl font-medium text-sm
                           inline-flex items-center justify-center gap-2
                           bg-slate-100 text-slate-800 hover:bg-slate-200
                           dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700
                           border border-slate-200/80 dark:border-slate-700
                           transition-all duration-150 active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer
                           focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 dark:focus-visible:ring-white"
                  >
                    <mat-icon svgIcon="clear_all" class="!w-4 !h-4"></mat-icon>
                    <span>{{ state.t().clear }}</span>
                  </button>
                </div>
              </form>
            </div>
          </section>

          <!-- Saved List Box -->
          <section
            class="rounded-3xl bg-white/92 dark:bg-slate-900/92 border border-slate-200/90 dark:border-slate-800 shadow-sm p-5 sm:p-7 flex flex-col transition-colors duration-200"
            [class]="savedSectionClass()"
            [attr.aria-label]="state.t().savedList"
          >
            <div class="flex items-center justify-between gap-3 pb-4 border-b border-slate-200/80 dark:border-slate-800">
              <div class="flex items-center gap-2 text-slate-900 dark:text-slate-50">
                <mat-icon svgIcon="bookmark_list" class="!w-5 !h-5"></mat-icon>
                <h2 class="font-display text-base font-semibold">
                  {{ state.t().savedList }}
                </h2>
              </div>

              <span class="font-mono-tabular text-xs font-semibold text-slate-500 dark:text-slate-400">
                {{ state.savedItems().length }}
              </span>
            </div>

            @if (state.savedItems().length === 0) {
              <div
                class="flex-1 min-h-[200px] flex flex-col items-center justify-center text-center gap-2.5 py-8 text-slate-400 dark:text-slate-500"
              >
                <mat-icon svgIcon="bookmark_list" class="!w-8 !h-8 opacity-50"></mat-icon>
                <p class="text-sm font-medium">{{ state.t().noSavedItems }}</p>
              </div>
            } @else {
              <ul
                role="list"
                data-testid="saved-list"
                class="radix-scroll mt-4 overflow-y-auto pr-1"
                [class]="savedListGridClass()"
              >
                @for (item of state.savedItems(); track item.id) {
                  <li
                    class="rounded-2xl border border-slate-200/85 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-950/60 p-3.5
                           flex items-start justify-between gap-3 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
                  >
                    <button
                      type="button"
                      (click)="loadSavedItem(item)"
                      [attr.aria-label]="state.t().loadItemAria(item.decimal)"
                      class="flex-1 min-w-0 text-left grid grid-cols-2 gap-x-3 gap-y-2 cursor-pointer
                             focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 dark:focus-visible:ring-white rounded-lg"
                    >
                      @for (base of bases; track base) {
                        <div class="min-w-0">
                          <div
                            class="text-[11px] font-semibold tracking-wide"
                            [class]="state.toneConfig().bases[base].listAccent"
                          >
                            {{ state.t().baseShort[base] }}
                          </div>
                          <div
                            class="font-mono-tabular text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100 truncate"
                            [title]="item[base]"
                          >
                            {{ item[base] }}
                          </div>
                        </div>
                      }
                    </button>

                    <button
                      type="button"
                      (click)="onDeleteSaved(item.id)"
                      [attr.aria-label]="state.t().deleteItemAria(item.decimal)"
                      [title]="state.t().delete"
                      class="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center shrink-0
                             text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/60
                             border border-transparent hover:border-rose-200 dark:hover:border-rose-800/60
                             transition-colors cursor-pointer
                             focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-600"
                    >
                      <mat-icon svgIcon="delete_outline" class="!w-5 !h-5"></mat-icon>
                    </button>
                  </li>
                }
              </ul>
            }
          </section>
        </div>
      </main>
    </div>
  `,
})
export class ConverterWorkspace {
  readonly state = inject(AppState);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  readonly bases = ALL_BASES;
  readonly radix = BASE_RADIX;
  readonly toneIds = COLOR_TONE_IDS;
  readonly tones = COLOR_TONES;

  readonly converterForm = new FormGroup({
    binary: new FormControl<string>('', { nonNullable: true }),
    decimal: new FormControl<string>('', { nonNullable: true }),
    octal: new FormControl<string>('', { nonNullable: true }),
    hexadecimal: new FormControl<string>('', { nonNullable: true }),
  });

  readonly lastEditedBase = signal<NumberBase | null>(null);
  readonly errorMessage = signal<string>('');
  readonly errorBase = signal<NumberBase | null>(null);
  readonly feedbackMessage = signal<string>('');
  readonly copiedBase = signal<NumberBase | null>(null);

  private feedbackTimer: ReturnType<typeof setTimeout> | null = null;
  private copyTimer: ReturnType<typeof setTimeout> | null = null;

  readonly mainContainerClass = computed(() => {
    const mode = this.state.viewMode();
    if (mode === 'mobile') {
      return 'max-w-[430px]';
    }
    return 'max-w-7xl';
  });

  readonly workspaceGridClass = computed(() => {
    const mode = this.state.viewMode();
    if (mode === 'mobile') {
      return 'grid grid-cols-1 gap-5';
    }
    if (mode === 'both') {
      return 'grid grid-cols-1 gap-6';
    }
    return 'grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch';
  });

  readonly converterSectionClass = computed(() => {
    const mode = this.state.viewMode();
    if (mode === 'desktop') {
      return 'lg:col-span-7';
    }
    return '';
  });

  readonly savedSectionClass = computed(() => {
    const mode = this.state.viewMode();
    if (mode === 'desktop') {
      return 'lg:col-span-5 lg:max-h-[calc(100vh-8rem)]';
    }
    return '';
  });

  readonly inputsGridClass = computed(() => {
    const mode = this.state.viewMode();
    if (mode === 'mobile') {
      return 'grid grid-cols-1 gap-3.5';
    }
    if (mode === 'both') {
      return 'grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4';
    }
    return 'grid grid-cols-1 sm:grid-cols-2 gap-4';
  });

  readonly savedListGridClass = computed(() => {
    const mode = this.state.viewMode();
    if (mode === 'both') {
      return 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 max-h-[420px]';
    }
    return 'flex flex-col gap-3 max-h-[460px]';
  });

  selectTone(tone: ColorToneId): void {
    this.state.setColorTone(tone);
  }

  onFieldInput(base: NumberBase): void {
    this.lastEditedBase.set(base);
    this.errorMessage.set('');
    this.errorBase.set(null);
  }

  onConvert(): boolean {
    const rawValues = this.readValues();
    const result = convertValues(rawValues, this.lastEditedBase());

    if (!result.ok || !result.values) {
      if (result.errorCode === 'INVALID_FORMAT' && result.errorBase) {
        this.errorBase.set(result.errorBase);
        this.errorMessage.set(
          this.state.t().errorInvalid(this.state.t().bases[result.errorBase]),
        );
      } else {
        this.errorBase.set(null);
        this.errorMessage.set(this.state.t().errorEmpty);
      }
      return false;
    }

    this.errorMessage.set('');
    this.errorBase.set(null);
    this.converterForm.setValue(result.values, { emitEvent: false });
    if (result.sourceBase) {
      this.lastEditedBase.set(result.sourceBase);
    }
    return true;
  }

  onSave(): void {
    const rawValues = this.readValues();
    const result = convertValues(rawValues, this.lastEditedBase());

    if (!result.ok || !result.values || !result.sourceBase) {
      if (result.errorCode === 'INVALID_FORMAT' && result.errorBase) {
        this.errorBase.set(result.errorBase);
        this.errorMessage.set(
          this.state.t().errorInvalid(this.state.t().bases[result.errorBase]),
        );
      } else {
        this.errorBase.set(null);
        this.errorMessage.set(this.state.t().errorEmpty);
      }
      return;
    }

    this.errorMessage.set('');
    this.errorBase.set(null);
    this.converterForm.setValue(result.values, { emitEvent: false });
    this.state.addSavedConversion(result.values, result.sourceBase);
    this.showTransientFeedback(this.state.t().savedNotice);
  }

  onClear(): void {
    this.converterForm.setValue(
      { binary: '', decimal: '', octal: '', hexadecimal: '' },
      { emitEvent: false },
    );
    this.lastEditedBase.set(null);
    this.errorMessage.set('');
    this.errorBase.set(null);
    this.feedbackMessage.set('');
  }

  loadSavedItem(item: SavedConversion): void {
    this.converterForm.setValue(
      {
        binary: item.binary,
        decimal: item.decimal,
        octal: item.octal,
        hexadecimal: item.hexadecimal,
      },
      { emitEvent: false },
    );
    this.lastEditedBase.set(item.sourceBase);
    this.errorMessage.set('');
    this.errorBase.set(null);
  }

  onDeleteSaved(id: string): void {
    this.state.deleteSavedConversion(id);
  }

  async copyValue(base: NumberBase): Promise<void> {
    if (!this.isBrowser) {
      return;
    }
    const val = normalizeBaseInput(this.converterForm.controls[base].value);
    if (!val) {
      return;
    }
    try {
      await navigator.clipboard.writeText(val);
      this.copiedBase.set(base);
      this.showTransientFeedback(this.state.t().copied);
      if (this.copyTimer) {
        clearTimeout(this.copyTimer);
      }
      this.copyTimer = setTimeout(() => {
        this.copiedBase.set(null);
      }, 1500);
    } catch {
      // Clipboard unavailable in restricted context
    }
  }

  private readValues(): ConversionValues {
    return {
      binary: this.converterForm.controls.binary.value,
      decimal: this.converterForm.controls.decimal.value,
      octal: this.converterForm.controls.octal.value,
      hexadecimal: this.converterForm.controls.hexadecimal.value,
    };
  }

  private showTransientFeedback(message: string): void {
    this.feedbackMessage.set(message);
    if (this.feedbackTimer) {
      clearTimeout(this.feedbackTimer);
    }
    this.feedbackTimer = setTimeout(() => {
      this.feedbackMessage.set('');
    }, 1800);
  }
}
