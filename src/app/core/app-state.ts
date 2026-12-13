import {
  Injectable,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { ConversionValues, NumberBase, SavedConversion } from './base-converter';
import { AppLanguage, TRANSLATIONS, TranslationBundle } from './i18n';
import {
  COLOR_TONES,
  ColorToneConfig,
  ColorToneId,
} from './theme-tones';

export type ViewMode = 'desktop' | 'mobile' | 'both';

const STORAGE_KEYS = {
  theme: 'radix_vault_theme',
  viewMode: 'radix_vault_view_mode',
  language: 'radix_vault_language',
  colorTone: 'radix_vault_color_tone',
  savedItems: 'radix_vault_saved_items',
} as const;

@Injectable({ providedIn: 'root' })
export class AppState {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  readonly isAuthenticated = signal<boolean>(false);
  readonly isDark = signal<boolean>(false);
  readonly viewMode = signal<ViewMode>('desktop');
  readonly language = signal<AppLanguage>('en');
  readonly colorTone = signal<ColorToneId>('prism');
  readonly isFullscreen = signal<boolean>(false);
  readonly savedItems = signal<SavedConversion[]>([]);

  readonly t = computed<TranslationBundle>(() => TRANSLATIONS[this.language()]);
  readonly toneConfig = computed<ColorToneConfig>(
    () => COLOR_TONES[this.colorTone()],
  );

  constructor() {
    if (this.isBrowser) {
      this.hydrateFromStorage();
      this.registerBrowserListeners();
      this.registerServiceWorker();
    }

    effect(() => {
      const dark = this.isDark();
      if (this.isBrowser) {
        document.documentElement.classList.toggle('dark', dark);
        try {
          localStorage.setItem(STORAGE_KEYS.theme, dark ? 'night' : 'day');
        } catch {
          // Storage unavailable
        }
      }
    });

    effect(() => {
      const mode = this.viewMode();
      if (this.isBrowser) {
        try {
          localStorage.setItem(STORAGE_KEYS.viewMode, mode);
        } catch {
          // Storage unavailable
        }
      }
    });

    effect(() => {
      const lang = this.language();
      if (this.isBrowser) {
        document.documentElement.lang = lang;
        try {
          localStorage.setItem(STORAGE_KEYS.language, lang);
        } catch {
          // Storage unavailable
        }
      }
    });

    effect(() => {
      const tone = this.colorTone();
      if (this.isBrowser) {
        try {
          localStorage.setItem(STORAGE_KEYS.colorTone, tone);
        } catch {
          // Storage unavailable
        }
      }
    });

    effect(() => {
      const items = this.savedItems();
      if (this.isBrowser) {
        try {
          localStorage.setItem(STORAGE_KEYS.savedItems, JSON.stringify(items));
        } catch {
          // Storage unavailable
        }
      }
    });
  }

  login(): void {
    this.isAuthenticated.set(true);
  }

  logout(): void {
    this.isAuthenticated.set(false);
    if (this.isBrowser && document.fullscreenElement) {
      document.exitFullscreen().catch(() => {
        // Ignore exit fullscreen failure
      });
    }
  }

  toggleTheme(): void {
    this.isDark.update((current) => !current);
  }

  cycleViewMode(): void {
    this.viewMode.update((current) => {
      if (current === 'desktop') return 'mobile';
      if (current === 'mobile') return 'both';
      return 'desktop';
    });
  }

  setViewMode(mode: ViewMode): void {
    this.viewMode.set(mode);
  }

  toggleLanguage(): void {
    this.language.update((current) => (current === 'en' ? 'ta' : 'en'));
  }

  setColorTone(tone: ColorToneId): void {
    this.colorTone.set(tone);
  }

  async toggleFullscreen(): Promise<void> {
    if (!this.isBrowser) {
      return;
    }
    try {
      if (!document.fullscreenElement) {
        if (document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen();
          this.isFullscreen.set(true);
        }
      } else {
        await document.exitFullscreen();
        this.isFullscreen.set(false);
      }
    } catch {
      // Fallback visual toggle when sandbox iframe restricts Fullscreen API
      this.isFullscreen.update((v) => !v);
    }
  }

  addSavedConversion(values: ConversionValues, sourceBase: NumberBase): SavedConversion {
    const entry: SavedConversion = {
      id: this.createId(),
      binary: values.binary,
      decimal: values.decimal,
      octal: values.octal,
      hexadecimal: values.hexadecimal,
      sourceBase,
      savedAt: Date.now(),
    };
    this.savedItems.update((items) => [entry, ...items]);
    return entry;
  }

  deleteSavedConversion(id: string): void {
    this.savedItems.update((items) => items.filter((item) => item.id !== id));
  }

  private hydrateFromStorage(): void {
    try {
      const savedTheme = localStorage.getItem(STORAGE_KEYS.theme);
      if (savedTheme === 'night') {
        this.isDark.set(true);
      } else if (savedTheme === 'day') {
        this.isDark.set(false);
      }

      const savedView = localStorage.getItem(STORAGE_KEYS.viewMode);
      if (savedView === 'desktop' || savedView === 'mobile' || savedView === 'both') {
        this.viewMode.set(savedView);
      }

      const savedLang = localStorage.getItem(STORAGE_KEYS.language);
      if (savedLang === 'en' || savedLang === 'ta') {
        this.language.set(savedLang);
      }

      const savedTone = localStorage.getItem(STORAGE_KEYS.colorTone);
      if (
        savedTone === 'prism' ||
        savedTone === 'ocean' ||
        savedTone === 'ember' ||
        savedTone === 'botanical'
      ) {
        this.colorTone.set(savedTone);
      }

      const rawList = localStorage.getItem(STORAGE_KEYS.savedItems);
      if (rawList) {
        const parsed: unknown = JSON.parse(rawList);
        if (Array.isArray(parsed)) {
          const valid = parsed.filter(
            (item): item is SavedConversion =>
              typeof item === 'object' &&
              item !== null &&
              typeof (item as SavedConversion).id === 'string' &&
              typeof (item as SavedConversion).binary === 'string' &&
              typeof (item as SavedConversion).decimal === 'string' &&
              typeof (item as SavedConversion).octal === 'string' &&
              typeof (item as SavedConversion).hexadecimal === 'string',
          );
          this.savedItems.set(valid);
        }
      }

      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        this.isAuthenticated.set(true);
      }
    } catch {
      // Ignore malformed storage
    }
  }

  private registerBrowserListeners(): void {
    document.addEventListener('fullscreenchange', () => {
      this.isFullscreen.set(Boolean(document.fullscreenElement));
    });
  }

  private registerServiceWorker(): void {
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js').catch(() => {
          // Service worker registration skipped if blocked in restricted context
        });
      });
    }
  }

  private createId(): string {
    if (this.isBrowser && typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
      return crypto.randomUUID();
    }
    return `item-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }
}
