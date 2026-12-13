import { NumberBase } from './base-converter';

export type ColorToneId = 'prism' | 'ocean' | 'ember' | 'botanical';

export interface BaseToneStyles {
  cardSurface: string;
  activeRing: string;
  labelText: string;
  radixText: string;
  dotColor: string;
  listAccent: string;
}

export interface ColorToneConfig {
  id: ColorToneId;
  swatchGradient: string;
  canvasLight: string;
  canvasDark: string;
  primaryButton: string;
  secondaryButton: string;
  pinFocusRing: string;
  brandAccent: string;
  bases: Record<NumberBase, BaseToneStyles>;
}

export const COLOR_TONE_IDS: readonly ColorToneId[] = [
  'prism',
  'ocean',
  'ember',
  'botanical',
] as const;

export const COLOR_TONES: Record<ColorToneId, ColorToneConfig> = {
  prism: {
    id: 'prism',
    swatchGradient: 'from-blue-600 via-emerald-500 to-rose-500',
    canvasLight:
      'bg-[radial-gradient(ellipse_at_top_left,_rgba(59,130,246,0.08),transparent_50%),radial-gradient(ellipse_at_bottom_right,_rgba(16,185,129,0.08),transparent_50%)] bg-slate-50',
    canvasDark:
      'dark:bg-[radial-gradient(ellipse_at_top_left,_rgba(59,130,246,0.14),transparent_50%),radial-gradient(ellipse_at_bottom_right,_rgba(16,185,129,0.12),transparent_50%)] dark:bg-slate-950',
    primaryButton:
      'bg-slate-900 text-white hover:bg-slate-800 dark:bg-blue-500 dark:text-slate-950 dark:hover:bg-blue-400',
    secondaryButton:
      'bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400',
    pinFocusRing:
      'focus:border-blue-600 focus:ring-blue-600/20 dark:focus:border-blue-400 dark:focus:ring-blue-400/25',
    brandAccent: 'from-blue-600 via-teal-500 to-amber-500',
    bases: {
      binary: {
        cardSurface:
          'bg-blue-50/70 border-blue-200/80 dark:bg-blue-950/35 dark:border-blue-800/60',
        activeRing:
          'focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-600/20 dark:focus-within:border-blue-400 dark:focus-within:ring-blue-400/25',
        labelText: 'text-blue-900 dark:text-blue-200',
        radixText: 'text-blue-700/80 dark:text-blue-300/80',
        dotColor: 'bg-blue-600 dark:bg-blue-400',
        listAccent: 'text-blue-700 dark:text-blue-300',
      },
      decimal: {
        cardSurface:
          'bg-emerald-50/70 border-emerald-200/80 dark:bg-emerald-950/35 dark:border-emerald-800/60',
        activeRing:
          'focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-600/20 dark:focus-within:border-emerald-400 dark:focus-within:ring-emerald-400/25',
        labelText: 'text-emerald-900 dark:text-emerald-200',
        radixText: 'text-emerald-700/80 dark:text-emerald-300/80',
        dotColor: 'bg-emerald-600 dark:bg-emerald-400',
        listAccent: 'text-emerald-700 dark:text-emerald-300',
      },
      octal: {
        cardSurface:
          'bg-amber-50/70 border-amber-200/80 dark:bg-amber-950/35 dark:border-amber-800/60',
        activeRing:
          'focus-within:border-amber-600 focus-within:ring-2 focus-within:ring-amber-600/20 dark:focus-within:border-amber-400 dark:focus-within:ring-amber-400/25',
        labelText: 'text-amber-900 dark:text-amber-200',
        radixText: 'text-amber-700/80 dark:text-amber-300/80',
        dotColor: 'bg-amber-600 dark:bg-amber-400',
        listAccent: 'text-amber-700 dark:text-amber-300',
      },
      hexadecimal: {
        cardSurface:
          'bg-rose-50/70 border-rose-200/80 dark:bg-rose-950/35 dark:border-rose-800/60',
        activeRing:
          'focus-within:border-rose-600 focus-within:ring-2 focus-within:ring-rose-600/20 dark:focus-within:border-rose-400 dark:focus-within:ring-rose-400/25',
        labelText: 'text-rose-900 dark:text-rose-200',
        radixText: 'text-rose-700/80 dark:text-rose-300/80',
        dotColor: 'bg-rose-600 dark:bg-rose-400',
        listAccent: 'text-rose-700 dark:text-rose-300',
      },
    },
  },
  ocean: {
    id: 'ocean',
    swatchGradient: 'from-cyan-600 via-sky-500 to-indigo-600',
    canvasLight:
      'bg-[radial-gradient(ellipse_at_top_left,_rgba(6,182,212,0.09),transparent_50%),radial-gradient(ellipse_at_bottom_right,_rgba(79,70,229,0.08),transparent_50%)] bg-slate-50',
    canvasDark:
      'dark:bg-[radial-gradient(ellipse_at_top_left,_rgba(6,182,212,0.14),transparent_50%),radial-gradient(ellipse_at_bottom_right,_rgba(79,70,229,0.14),transparent_50%)] dark:bg-slate-950',
    primaryButton:
      'bg-cyan-700 text-white hover:bg-cyan-800 dark:bg-cyan-400 dark:text-slate-950 dark:hover:bg-cyan-300',
    secondaryButton:
      'bg-indigo-600 text-white hover:bg-indigo-700 dark:bg-indigo-400 dark:text-slate-950 dark:hover:bg-indigo-300',
    pinFocusRing:
      'focus:border-cyan-600 focus:ring-cyan-600/20 dark:focus:border-cyan-400 dark:focus:ring-cyan-400/25',
    brandAccent: 'from-cyan-600 via-sky-500 to-indigo-600',
    bases: {
      binary: {
        cardSurface:
          'bg-cyan-50/75 border-cyan-200/80 dark:bg-cyan-950/35 dark:border-cyan-800/60',
        activeRing:
          'focus-within:border-cyan-600 focus-within:ring-2 focus-within:ring-cyan-600/20 dark:focus-within:border-cyan-400 dark:focus-within:ring-cyan-400/25',
        labelText: 'text-cyan-900 dark:text-cyan-200',
        radixText: 'text-cyan-700/80 dark:text-cyan-300/80',
        dotColor: 'bg-cyan-600 dark:bg-cyan-400',
        listAccent: 'text-cyan-700 dark:text-cyan-300',
      },
      decimal: {
        cardSurface:
          'bg-sky-50/75 border-sky-200/80 dark:bg-sky-950/35 dark:border-sky-800/60',
        activeRing:
          'focus-within:border-sky-600 focus-within:ring-2 focus-within:ring-sky-600/20 dark:focus-within:border-sky-400 dark:focus-within:ring-sky-400/25',
        labelText: 'text-sky-900 dark:text-sky-200',
        radixText: 'text-sky-700/80 dark:text-sky-300/80',
        dotColor: 'bg-sky-600 dark:bg-sky-400',
        listAccent: 'text-sky-700 dark:text-sky-300',
      },
      octal: {
        cardSurface:
          'bg-teal-50/75 border-teal-200/80 dark:bg-teal-950/35 dark:border-teal-800/60',
        activeRing:
          'focus-within:border-teal-600 focus-within:ring-2 focus-within:ring-teal-600/20 dark:focus-within:border-teal-400 dark:focus-within:ring-teal-400/25',
        labelText: 'text-teal-900 dark:text-teal-200',
        radixText: 'text-teal-700/80 dark:text-teal-300/80',
        dotColor: 'bg-teal-600 dark:bg-teal-400',
        listAccent: 'text-teal-700 dark:text-teal-300',
      },
      hexadecimal: {
        cardSurface:
          'bg-indigo-50/75 border-indigo-200/80 dark:bg-indigo-950/35 dark:border-indigo-800/60',
        activeRing:
          'focus-within:border-indigo-600 focus-within:ring-2 focus-within:ring-indigo-600/20 dark:focus-within:border-indigo-400 dark:focus-within:ring-indigo-400/25',
        labelText: 'text-indigo-900 dark:text-indigo-200',
        radixText: 'text-indigo-700/80 dark:text-indigo-300/80',
        dotColor: 'bg-indigo-600 dark:bg-indigo-400',
        listAccent: 'text-indigo-700 dark:text-indigo-300',
      },
    },
  },
  ember: {
    id: 'ember',
    swatchGradient: 'from-orange-500 via-rose-500 to-amber-500',
    canvasLight:
      'bg-[radial-gradient(ellipse_at_top_left,_rgba(249,115,22,0.08),transparent_50%),radial-gradient(ellipse_at_bottom_right,_rgba(244,63,94,0.08),transparent_50%)] bg-stone-50',
    canvasDark:
      'dark:bg-[radial-gradient(ellipse_at_top_left,_rgba(249,115,22,0.13),transparent_50%),radial-gradient(ellipse_at_bottom_right,_rgba(244,63,94,0.12),transparent_50%)] dark:bg-stone-950',
    primaryButton:
      'bg-orange-600 text-white hover:bg-orange-700 dark:bg-orange-400 dark:text-stone-950 dark:hover:bg-orange-300',
    secondaryButton:
      'bg-rose-600 text-white hover:bg-rose-700 dark:bg-rose-400 dark:text-stone-950 dark:hover:bg-rose-300',
    pinFocusRing:
      'focus:border-orange-600 focus:ring-orange-600/20 dark:focus:border-orange-400 dark:focus:ring-orange-400/25',
    brandAccent: 'from-orange-500 via-rose-500 to-amber-500',
    bases: {
      binary: {
        cardSurface:
          'bg-orange-50/75 border-orange-200/80 dark:bg-orange-950/35 dark:border-orange-800/60',
        activeRing:
          'focus-within:border-orange-600 focus-within:ring-2 focus-within:ring-orange-600/20 dark:focus-within:border-orange-400 dark:focus-within:ring-orange-400/25',
        labelText: 'text-orange-900 dark:text-orange-200',
        radixText: 'text-orange-700/80 dark:text-orange-300/80',
        dotColor: 'bg-orange-600 dark:bg-orange-400',
        listAccent: 'text-orange-700 dark:text-orange-300',
      },
      decimal: {
        cardSurface:
          'bg-amber-50/75 border-amber-200/80 dark:bg-amber-950/35 dark:border-amber-800/60',
        activeRing:
          'focus-within:border-amber-600 focus-within:ring-2 focus-within:ring-amber-600/20 dark:focus-within:border-amber-400 dark:focus-within:ring-amber-400/25',
        labelText: 'text-amber-900 dark:text-amber-200',
        radixText: 'text-amber-700/80 dark:text-amber-300/80',
        dotColor: 'bg-amber-600 dark:bg-amber-400',
        listAccent: 'text-amber-700 dark:text-amber-300',
      },
      octal: {
        cardSurface:
          'bg-rose-50/75 border-rose-200/80 dark:bg-rose-950/35 dark:border-rose-800/60',
        activeRing:
          'focus-within:border-rose-600 focus-within:ring-2 focus-within:ring-rose-600/20 dark:focus-within:border-rose-400 dark:focus-within:ring-rose-400/25',
        labelText: 'text-rose-900 dark:text-rose-200',
        radixText: 'text-rose-700/80 dark:text-rose-300/80',
        dotColor: 'bg-rose-600 dark:bg-rose-400',
        listAccent: 'text-rose-700 dark:text-rose-300',
      },
      hexadecimal: {
        cardSurface:
          'bg-fuchsia-50/75 border-fuchsia-200/80 dark:bg-fuchsia-950/35 dark:border-fuchsia-800/60',
        activeRing:
          'focus-within:border-fuchsia-600 focus-within:ring-2 focus-within:ring-fuchsia-600/20 dark:focus-within:border-fuchsia-400 dark:focus-within:ring-fuchsia-400/25',
        labelText: 'text-fuchsia-900 dark:text-fuchsia-200',
        radixText: 'text-fuchsia-700/80 dark:text-fuchsia-300/80',
        dotColor: 'bg-fuchsia-600 dark:bg-fuchsia-400',
        listAccent: 'text-fuchsia-700 dark:text-fuchsia-300',
      },
    },
  },
  botanical: {
    id: 'botanical',
    swatchGradient: 'from-emerald-600 via-lime-600 to-teal-600',
    canvasLight:
      'bg-[radial-gradient(ellipse_at_top_left,_rgba(16,185,129,0.09),transparent_50%),radial-gradient(ellipse_at_bottom_right,_rgba(132,204,22,0.08),transparent_50%)] bg-zinc-50',
    canvasDark:
      'dark:bg-[radial-gradient(ellipse_at_top_left,_rgba(16,185,129,0.14),transparent_50%),radial-gradient(ellipse_at_bottom_right,_rgba(132,204,22,0.1),transparent_50%)] dark:bg-zinc-950',
    primaryButton:
      'bg-emerald-700 text-white hover:bg-emerald-800 dark:bg-emerald-400 dark:text-zinc-950 dark:hover:bg-emerald-300',
    secondaryButton:
      'bg-teal-700 text-white hover:bg-teal-800 dark:bg-teal-400 dark:text-zinc-950 dark:hover:bg-teal-300',
    pinFocusRing:
      'focus:border-emerald-600 focus:ring-emerald-600/20 dark:focus:border-emerald-400 dark:focus:ring-emerald-400/25',
    brandAccent: 'from-emerald-600 via-teal-500 to-lime-600',
    bases: {
      binary: {
        cardSurface:
          'bg-emerald-50/75 border-emerald-200/80 dark:bg-emerald-950/35 dark:border-emerald-800/60',
        activeRing:
          'focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-600/20 dark:focus-within:border-emerald-400 dark:focus-within:ring-emerald-400/25',
        labelText: 'text-emerald-900 dark:text-emerald-200',
        radixText: 'text-emerald-700/80 dark:text-emerald-300/80',
        dotColor: 'bg-emerald-600 dark:bg-emerald-400',
        listAccent: 'text-emerald-700 dark:text-emerald-300',
      },
      decimal: {
        cardSurface:
          'bg-teal-50/75 border-teal-200/80 dark:bg-teal-950/35 dark:border-teal-800/60',
        activeRing:
          'focus-within:border-teal-600 focus-within:ring-2 focus-within:ring-teal-600/20 dark:focus-within:border-teal-400 dark:focus-within:ring-teal-400/25',
        labelText: 'text-teal-900 dark:text-teal-200',
        radixText: 'text-teal-700/80 dark:text-teal-300/80',
        dotColor: 'bg-teal-600 dark:bg-teal-400',
        listAccent: 'text-teal-700 dark:text-teal-300',
      },
      octal: {
        cardSurface:
          'bg-lime-50/75 border-lime-200/80 dark:bg-lime-950/35 dark:border-lime-800/60',
        activeRing:
          'focus-within:border-lime-600 focus-within:ring-2 focus-within:ring-lime-600/20 dark:focus-within:border-lime-400 dark:focus-within:ring-lime-400/25',
        labelText: 'text-lime-900 dark:text-lime-200',
        radixText: 'text-lime-700/80 dark:text-lime-300/80',
        dotColor: 'bg-lime-600 dark:bg-lime-400',
        listAccent: 'text-lime-700 dark:text-lime-300',
      },
      hexadecimal: {
        cardSurface:
          'bg-amber-50/75 border-amber-200/80 dark:bg-amber-950/35 dark:border-amber-800/60',
        activeRing:
          'focus-within:border-amber-600 focus-within:ring-2 focus-within:ring-amber-600/20 dark:focus-within:border-amber-400 dark:focus-within:ring-amber-400/25',
        labelText: 'text-amber-900 dark:text-amber-200',
        radixText: 'text-amber-700/80 dark:text-amber-300/80',
        dotColor: 'bg-amber-600 dark:bg-amber-400',
        listAccent: 'text-amber-700 dark:text-amber-300',
      },
    },
  },
};
