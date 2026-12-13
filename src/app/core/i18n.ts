import { NumberBase } from './base-converter';

export type AppLanguage = 'en' | 'ta';

export interface TranslationBundle {
  appName: string;
  pinTitle: string;
  pinDigitAria: (index: number) => string;
  showPin: string;
  hidePin: string;
  invalidPin: string;
  dayMode: string;
  nightMode: string;
  viewMobile: string;
  viewDesktop: string;
  viewBoth: string;
  switchLanguage: string;
  enterFullscreen: string;
  exitFullscreen: string;
  logout: string;
  bases: Record<NumberBase, string>;
  baseShort: Record<NumberBase, string>;
  baseRange: Record<NumberBase, string>;
  convert: string;
  save: string;
  clear: string;
  savedList: string;
  noSavedItems: string;
  delete: string;
  deleteItemAria: (decimal: string) => string;
  loadItemAria: (decimal: string) => string;
  copyAria: (baseLabel: string) => string;
  copied: string;
  errorEmpty: string;
  errorInvalid: (baseLabel: string) => string;
  savedNotice: string;
  colorToneAria: (toneName: string) => string;
  toneNames: {
    prism: string;
    ocean: string;
    ember: string;
    botanical: string;
  };
  mobilePreviewLabel: string;
  desktopPreviewLabel: string;
}

export const TRANSLATIONS: Record<AppLanguage, TranslationBundle> = {
  en: {
    appName: 'Radix Vault',
    pinTitle: 'PIN',
    pinDigitAria: (index: number) => `PIN digit ${index}`,
    showPin: 'Show PIN',
    hidePin: 'Hide PIN',
    invalidPin: 'Invalid PIN',
    dayMode: 'Switch to Day Mode',
    nightMode: 'Switch to Night Mode',
    viewMobile: 'View: Mobile',
    viewDesktop: 'View: Desktop',
    viewBoth: 'View: Both',
    switchLanguage: 'Switch to Tamil',
    enterFullscreen: 'Enter Fullscreen',
    exitFullscreen: 'Exit Fullscreen',
    logout: 'Logout',
    bases: {
      binary: 'Binary',
      decimal: 'Decimal',
      octal: 'Octal',
      hexadecimal: 'Hexadecimal',
    },
    baseShort: {
      binary: 'BIN',
      decimal: 'DEC',
      octal: 'OCT',
      hexadecimal: 'HEX',
    },
    baseRange: {
      binary: '0–1',
      decimal: '0–9',
      octal: '0–7',
      hexadecimal: '0–9, A–F',
    },
    convert: 'Convert',
    save: 'Save',
    clear: 'Clear',
    savedList: 'Saved List',
    noSavedItems: 'No saved items',
    delete: 'Delete',
    deleteItemAria: (decimal: string) => `Delete saved entry ${decimal}`,
    loadItemAria: (decimal: string) => `Load saved entry ${decimal}`,
    copyAria: (baseLabel: string) => `Copy ${baseLabel} value`,
    copied: 'Copied',
    errorEmpty: 'Enter a value in any field',
    errorInvalid: (baseLabel: string) => `Invalid ${baseLabel} value`,
    savedNotice: 'Saved',
    colorToneAria: (toneName: string) => `Select ${toneName} color tone`,
    toneNames: {
      prism: 'Prism',
      ocean: 'Ocean',
      ember: 'Ember',
      botanical: 'Botanical',
    },
    mobilePreviewLabel: 'Mobile',
    desktopPreviewLabel: 'Desktop',
  },
  ta: {
    appName: 'எண் மாற்றி',
    pinTitle: 'PIN',
    pinDigitAria: (index: number) => `PIN இலக்கம் ${index}`,
    showPin: 'PIN காண்பி',
    hidePin: 'PIN மறை',
    invalidPin: 'தவறான PIN',
    dayMode: 'பகல் நிலை',
    nightMode: 'இரவு நிலை',
    viewMobile: 'காட்சி: மொபைல்',
    viewDesktop: 'காட்சி: கணினி',
    viewBoth: 'காட்சி: இரண்டும்',
    switchLanguage: 'ஆங்கிலம்',
    enterFullscreen: 'முழுத்திரை',
    exitFullscreen: 'முழுத்திரை வெளியேறு',
    logout: 'வெளியேறு',
    bases: {
      binary: 'இருமம் (Binary)',
      decimal: 'தசமம் (Decimal)',
      octal: 'எண்மம் (Octal)',
      hexadecimal: 'பதினாறுமம் (Hex)',
    },
    baseShort: {
      binary: 'இரு',
      decimal: 'தச',
      octal: 'எண்',
      hexadecimal: 'பதி',
    },
    baseRange: {
      binary: '0–1',
      decimal: '0–9',
      octal: '0–7',
      hexadecimal: '0–9, A–F',
    },
    convert: 'மாற்று',
    save: 'சேமி',
    clear: 'அழி',
    savedList: 'சேமித்த பட்டியல்',
    noSavedItems: 'சேமித்தவை இல்லை',
    delete: 'நீக்கு',
    deleteItemAria: (decimal: string) => `சேமித்த ${decimal} நீக்கு`,
    loadItemAria: (decimal: string) => `சேமித்த ${decimal} ஏற்று`,
    copyAria: (baseLabel: string) => `${baseLabel} நகலெடு`,
    copied: 'நகலெடுக்கப்பட்டது',
    errorEmpty: 'ஏதேனும் ஒரு பெட்டியில் மதிப்பு உள்ளிடவும்',
    errorInvalid: (baseLabel: string) => `தவறான ${baseLabel} மதிப்பு`,
    savedNotice: 'சேமிக்கப்பட்டது',
    colorToneAria: (toneName: string) => `${toneName} வண்ண நிலை`,
    toneNames: {
      prism: 'பிரிசம்',
      ocean: 'கடல்',
      ember: 'அனல்',
      botanical: 'பசுமை',
    },
    mobilePreviewLabel: 'மொபைல்',
    desktopPreviewLabel: 'கணினி',
  },
};
