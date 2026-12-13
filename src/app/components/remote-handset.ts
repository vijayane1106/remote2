import {ChangeDetectionStrategy, Component, input, output, signal} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';

import {
  DiscoveredTv,
  PROTOCOL_CATALOG,
  QUICK_APP_CATALOG,
  QuickAppId,
  TvCommandId,
  TvConnectionState,
  swipeDeltaToCommand,
} from '../core/tv-protocol.engine';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-remote-handset',
  imports: [MatIconModule],
  template: `
    <div
      class="mx-auto w-full max-w-[410px] overflow-hidden rounded-[28px] border border-slate-200 bg-white p-3 shadow-sm transition-colors duration-200 dark:border-white/10 dark:bg-[#11151E] dark:shadow-xl"
      data-testid="remote-handset"
    >
      <!-- Top Selector + Live Connection Status Badge -->
      <div class="flex min-w-0 items-center gap-2">
        <button
          type="button"
          (click)="openDiscovery.emit()"
          aria-label="Select or scan Smart TV"
          class="flex min-h-[46px] min-w-0 flex-1 items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-left transition-colors hover:border-slate-300 hover:bg-slate-100 dark:border-white/10 dark:bg-[#171D29] dark:hover:border-white/20 dark:hover:bg-[#1C2332]"
        >
          <mat-icon class="!text-[18px] shrink-0 text-slate-600 dark:text-slate-300">tv</mat-icon>
          <div class="min-w-0 flex-1">
            <p class="truncate text-xs font-semibold text-slate-900 dark:text-white">
              {{ activeTv()?.name ?? 'Select Smart TV' }}
            </p>
            <p class="truncate font-mono text-[10px] text-slate-600 dark:text-slate-400">
              {{
                activeTv()
                  ? activeTv()!.ip + ' · ' + protocolLabel(activeTv()!.protocol)
                  : 'Tap to scan Wi-Fi'
              }}
            </p>
          </div>
          <mat-icon class="!text-[17px] shrink-0 text-slate-500 dark:text-slate-400">
            expand_more
          </mat-icon>
        </button>

        <button
          type="button"
          (click)="toggleConnection.emit()"
          [attr.aria-label]="'Connection status: ' + statusText()"
          [class]="statusBadgeClass()"
        >
          <mat-icon class="!text-[14px]">{{ statusIcon() }}</mat-icon>
          <span class="whitespace-nowrap">{{ statusText() }}</span>
        </button>
      </div>

      <!-- Power, Input, Keyboard, Settings -->
      <div class="mt-3 grid grid-cols-4 gap-2">
        <button
          type="button"
          (click)="triggerCommand('power')"
          aria-label="Power Toggle"
          class="flex min-h-[46px] flex-col items-center justify-center rounded-2xl border border-red-200 bg-red-50 text-red-600 transition-transform active:scale-95 hover:bg-red-100 dark:border-red-500/25 dark:bg-[#171D29] dark:text-red-400 dark:hover:bg-[#231922]"
        >
          <mat-icon class="!text-[20px]">power_settings_new</mat-icon>
        </button>
        <button
          type="button"
          (click)="openInputSource.emit()"
          aria-label="Input Source"
          class="flex min-h-[46px] flex-col items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-slate-800 transition-transform active:scale-95 hover:bg-slate-100 dark:border-white/10 dark:bg-[#171D29] dark:text-slate-200 dark:hover:bg-[#1E2534]"
        >
          <mat-icon class="!text-[20px]">input</mat-icon>
        </button>
        <button
          type="button"
          (click)="openKeyboard.emit()"
          aria-label="Remote Keyboard"
          class="flex min-h-[46px] flex-col items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-slate-800 transition-transform active:scale-95 hover:bg-slate-100 dark:border-white/10 dark:bg-[#171D29] dark:text-slate-200 dark:hover:bg-[#1E2534]"
        >
          <mat-icon class="!text-[20px]">keyboard</mat-icon>
        </button>
        <button
          type="button"
          (click)="triggerCommand('settings')"
          aria-label="TV Settings"
          class="flex min-h-[46px] flex-col items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-slate-800 transition-transform active:scale-95 hover:bg-slate-100 dark:border-white/10 dark:bg-[#171D29] dark:text-slate-200 dark:hover:bg-[#1E2534]"
        >
          <mat-icon class="!text-[20px]">settings</mat-icon>
        </button>
      </div>

      <!-- Mode Switch (D-Pad / Touchpad) + 123 Numpad -->
      <div class="mt-3 flex min-w-0 items-center gap-2">
        <div
          class="grid min-w-0 flex-1 grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-white/10 dark:bg-[#171D29]"
          role="tablist"
          aria-label="Navigation mode"
        >
          <button
            type="button"
            role="tab"
            [attr.aria-selected]="!touchpadMode()"
            (click)="touchpadMode.set(false)"
            [class]="
              !touchpadMode()
                ? 'flex min-h-[38px] items-center justify-center gap-1 rounded-lg bg-white text-xs font-semibold text-slate-900 shadow-xs dark:bg-[#252E3F] dark:text-white'
                : 'flex min-h-[38px] items-center justify-center gap-1 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            "
          >
            <mat-icon class="!text-[15px]">gamepad</mat-icon>
            <span>D-Pad</span>
          </button>
          <button
            type="button"
            role="tab"
            [attr.aria-selected]="touchpadMode()"
            (click)="touchpadMode.set(true)"
            [class]="
              touchpadMode()
                ? 'flex min-h-[38px] items-center justify-center gap-1 rounded-lg bg-white text-xs font-semibold text-slate-900 shadow-xs dark:bg-[#252E3F] dark:text-white'
                : 'flex min-h-[38px] items-center justify-center gap-1 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            "
          >
            <mat-icon class="!text-[15px]">touch_app</mat-icon>
            <span>Touchpad</span>
          </button>
        </div>

        <button
          type="button"
          (click)="openNumpad.emit()"
          aria-label="Open numeric keypad"
          class="inline-flex min-h-[46px] shrink-0 items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-900 transition-colors hover:bg-slate-100 dark:border-white/10 dark:bg-[#171D29] dark:text-white dark:hover:bg-[#1E2636]"
        >
          <mat-icon class="!text-[16px] text-slate-600 dark:text-slate-300">dialpad</mat-icon>
          <span class="font-mono">123</span>
        </button>
      </div>

      <!-- Primary Thumb Zone: 4-Way D-Pad or Touchpad -->
      <div class="mt-3.5">
        @if (!touchpadMode()) {
          <div
            class="relative mx-auto flex h-[196px] w-[196px] items-center justify-center rounded-full border border-slate-200 bg-slate-100 shadow-inner dark:border-white/10 dark:bg-[#171D29]"
          >
            <button
              type="button"
              (click)="triggerCommand('dpadUp')"
              aria-label="Navigate Up"
              class="absolute top-1.5 flex h-12 w-16 items-center justify-center rounded-full text-slate-700 transition-colors active:scale-95 hover:bg-slate-200/70 hover:text-slate-950 dark:text-slate-200 dark:hover:bg-white/5 dark:hover:text-white"
            >
              <mat-icon class="!text-[30px]">keyboard_arrow_up</mat-icon>
            </button>
            <button
              type="button"
              (click)="triggerCommand('dpadDown')"
              aria-label="Navigate Down"
              class="absolute bottom-1.5 flex h-12 w-16 items-center justify-center rounded-full text-slate-700 transition-colors active:scale-95 hover:bg-slate-200/70 hover:text-slate-950 dark:text-slate-200 dark:hover:bg-white/5 dark:hover:text-white"
            >
              <mat-icon class="!text-[30px]">keyboard_arrow_down</mat-icon>
            </button>
            <button
              type="button"
              (click)="triggerCommand('dpadLeft')"
              aria-label="Navigate Left"
              class="absolute left-1.5 flex h-16 w-12 items-center justify-center rounded-full text-slate-700 transition-colors active:scale-95 hover:bg-slate-200/70 hover:text-slate-950 dark:text-slate-200 dark:hover:bg-white/5 dark:hover:text-white"
            >
              <mat-icon class="!text-[30px]">keyboard_arrow_left</mat-icon>
            </button>
            <button
              type="button"
              (click)="triggerCommand('dpadRight')"
              aria-label="Navigate Right"
              class="absolute right-1.5 flex h-16 w-12 items-center justify-center rounded-full text-slate-700 transition-colors active:scale-95 hover:bg-slate-200/70 hover:text-slate-950 dark:text-slate-200 dark:hover:bg-white/5 dark:hover:text-white"
            >
              <mat-icon class="!text-[30px]">keyboard_arrow_right</mat-icon>
            </button>

            <button
              type="button"
              (click)="triggerCommand('dpadSelect')"
              aria-label="OK Select"
              class="flex h-[74px] w-[74px] items-center justify-center rounded-full border border-emerald-600 bg-emerald-600 font-display text-sm font-bold tracking-wider text-white shadow-md transition-transform active:scale-95 hover:bg-emerald-500 dark:border-emerald-500/50 dark:bg-[#202838] dark:text-white dark:hover:bg-[#273145]"
            >
              OK
            </button>
          </div>
        } @else {
          <div
            data-testid="touchpad-surface"
            (pointerdown)="onPadPointerDown($event)"
            (pointerup)="onPadPointerUp($event)"
            class="relative flex h-[196px] w-full select-none flex-col items-center justify-center rounded-3xl border border-emerald-400/60 bg-slate-50 p-4 transition-colors dark:border-emerald-500/30 dark:bg-[#171D29]"
          >
            <mat-icon class="!text-[30px] text-emerald-600 dark:text-emerald-400">
              touch_app
            </mat-icon>
            <p class="mt-2 text-xs font-semibold text-slate-900 dark:text-slate-200">
              {{ trackpadFeedback() }}
            </p>
            <p class="mt-1 text-[11px] text-slate-600 dark:text-slate-400">
              Drag to swipe · Tap center for OK
            </p>

            <div class="mt-3.5 flex items-center gap-2">
              <button
                type="button"
                (click)="triggerCommand('dpadLeft'); $event.stopPropagation()"
                aria-label="Swipe Left"
                class="min-h-[38px] rounded-lg border border-slate-200 bg-white px-3 text-[11px] font-medium text-slate-800 hover:bg-slate-100 dark:border-white/10 dark:bg-[#0B0E14] dark:text-slate-300 dark:hover:text-white"
              >
                Left
              </button>
              <button
                type="button"
                (click)="triggerCommand('dpadSelect'); $event.stopPropagation()"
                aria-label="Touchpad Tap OK"
                class="min-h-[38px] rounded-lg bg-emerald-600 px-3.5 text-[11px] font-semibold text-white hover:bg-emerald-500 dark:bg-emerald-500/20 dark:text-emerald-300 dark:hover:bg-emerald-500/30"
              >
                Tap OK
              </button>
              <button
                type="button"
                (click)="triggerCommand('dpadRight'); $event.stopPropagation()"
                aria-label="Swipe Right"
                class="min-h-[38px] rounded-lg border border-slate-200 bg-white px-3 text-[11px] font-medium text-slate-800 hover:bg-slate-100 dark:border-white/10 dark:bg-[#0B0E14] dark:text-slate-300 dark:hover:text-white"
              >
                Right
              </button>
            </div>
          </div>
        }
      </div>

      <!-- System Navigation: Back, Home, Menu, Recents -->
      <div class="mt-3.5 grid grid-cols-4 gap-2">
        <button
          type="button"
          (click)="triggerCommand('back')"
          class="flex min-h-[50px] flex-col items-center justify-center gap-0.5 rounded-2xl border border-slate-200 bg-slate-50 py-1.5 text-slate-800 transition-transform active:scale-95 hover:bg-slate-100 dark:border-white/10 dark:bg-[#171D29] dark:text-slate-300 dark:hover:text-white"
        >
          <mat-icon class="!text-[19px]">arrow_back</mat-icon>
          <span class="text-[10px] font-medium">Back</span>
        </button>
        <button
          type="button"
          (click)="triggerCommand('home')"
          class="flex min-h-[50px] flex-col items-center justify-center gap-0.5 rounded-2xl border border-slate-200 bg-slate-50 py-1.5 text-slate-800 transition-transform active:scale-95 hover:bg-slate-100 dark:border-white/10 dark:bg-[#171D29] dark:text-slate-300 dark:hover:text-white"
        >
          <mat-icon class="!text-[19px]">home</mat-icon>
          <span class="text-[10px] font-medium">Home</span>
        </button>
        <button
          type="button"
          (click)="triggerCommand('menu')"
          class="flex min-h-[50px] flex-col items-center justify-center gap-0.5 rounded-2xl border border-slate-200 bg-slate-50 py-1.5 text-slate-800 transition-transform active:scale-95 hover:bg-slate-100 dark:border-white/10 dark:bg-[#171D29] dark:text-slate-300 dark:hover:text-white"
        >
          <mat-icon class="!text-[19px]">menu</mat-icon>
          <span class="text-[10px] font-medium">Menu</span>
        </button>
        <button
          type="button"
          (click)="triggerCommand('recents')"
          class="flex min-h-[50px] flex-col items-center justify-center gap-0.5 rounded-2xl border border-slate-200 bg-slate-50 py-1.5 text-slate-800 transition-transform active:scale-95 hover:bg-slate-100 dark:border-white/10 dark:bg-[#171D29] dark:text-slate-300 dark:hover:text-white"
        >
          <mat-icon class="!text-[19px]">view_carousel</mat-icon>
          <span class="text-[10px] font-medium">Recents</span>
        </button>
      </div>

      <!-- Volume Rocker + Mute / Play + Channel Rocker -->
      <div class="mt-3.5 grid grid-cols-3 gap-2.5">
        <div
          class="flex h-[108px] flex-col items-center justify-between rounded-3xl border border-slate-200 bg-slate-50 p-1 dark:border-white/10 dark:bg-[#171D29]"
        >
          <button
            type="button"
            (click)="triggerCommand('volumeUp')"
            aria-label="Volume Up"
            class="flex w-full flex-1 items-center justify-center rounded-t-2xl text-slate-900 transition-colors active:bg-slate-200 hover:bg-slate-200/70 dark:text-white dark:active:bg-white/10 dark:hover:bg-white/5"
          >
            <mat-icon class="!text-[22px]">add</mat-icon>
          </button>
          <span class="text-[10px] font-bold tracking-widest text-slate-500 dark:text-slate-400">
            VOL
          </span>
          <button
            type="button"
            (click)="triggerCommand('volumeDown')"
            aria-label="Volume Down"
            class="flex w-full flex-1 items-center justify-center rounded-b-2xl text-slate-900 transition-colors active:bg-slate-200 hover:bg-slate-200/70 dark:text-white dark:active:bg-white/10 dark:hover:bg-white/5"
          >
            <mat-icon class="!text-[22px]">remove</mat-icon>
          </button>
        </div>

        <div class="flex flex-col justify-between gap-2">
          <button
            type="button"
            (click)="triggerCommand('mute')"
            class="flex flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl border border-slate-200 bg-slate-50 text-slate-800 transition-transform active:scale-95 hover:bg-slate-100 dark:border-white/10 dark:bg-[#171D29] dark:text-slate-200 dark:hover:bg-[#1E2636]"
          >
            <mat-icon class="!text-[19px]">volume_off</mat-icon>
            <span class="text-[10px] font-medium text-slate-600 dark:text-slate-400">Mute</span>
          </button>
          <button
            type="button"
            (click)="triggerCommand('mediaPlay')"
            class="flex flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl border border-slate-200 bg-slate-50 text-slate-800 transition-transform active:scale-95 hover:bg-slate-100 dark:border-white/10 dark:bg-[#171D29] dark:text-slate-200 dark:hover:bg-[#1E2636]"
          >
            <mat-icon class="!text-[20px]">play_arrow</mat-icon>
            <span class="text-[10px] font-medium text-slate-600 dark:text-slate-400">Play</span>
          </button>
        </div>

        <div
          class="flex h-[108px] flex-col items-center justify-between rounded-3xl border border-slate-200 bg-slate-50 p-1 dark:border-white/10 dark:bg-[#171D29]"
        >
          <button
            type="button"
            (click)="triggerCommand('channelUp')"
            aria-label="Channel Up"
            class="flex w-full flex-1 items-center justify-center rounded-t-2xl text-slate-900 transition-colors active:bg-slate-200 hover:bg-slate-200/70 dark:text-white dark:active:bg-white/10 dark:hover:bg-white/5"
          >
            <mat-icon class="!text-[22px]">keyboard_arrow_up</mat-icon>
          </button>
          <span class="text-[10px] font-bold tracking-widest text-slate-500 dark:text-slate-400">
            CH
          </span>
          <button
            type="button"
            (click)="triggerCommand('channelDown')"
            aria-label="Channel Down"
            class="flex w-full flex-1 items-center justify-center rounded-b-2xl text-slate-900 transition-colors active:bg-slate-200 hover:bg-slate-200/70 dark:text-white dark:active:bg-white/10 dark:hover:bg-white/5"
          >
            <mat-icon class="!text-[22px]">keyboard_arrow_down</mat-icon>
          </button>
        </div>
      </div>

      <!-- Media Playback Controls -->
      <div
        class="mt-3.5 grid grid-cols-5 gap-1 rounded-2xl border border-slate-200 bg-slate-50 p-1.5 dark:border-white/10 dark:bg-[#171D29]"
      >
        <button
          type="button"
          (click)="triggerCommand('mediaPrevious')"
          aria-label="Previous Track"
          class="flex h-10 items-center justify-center rounded-xl text-slate-700 hover:bg-slate-200/70 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-white/5 dark:hover:text-white"
        >
          <mat-icon class="!text-[20px]">skip_previous</mat-icon>
        </button>
        <button
          type="button"
          (click)="triggerCommand('mediaRewind')"
          aria-label="Rewind"
          class="flex h-10 items-center justify-center rounded-xl text-slate-700 hover:bg-slate-200/70 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-white/5 dark:hover:text-white"
        >
          <mat-icon class="!text-[20px]">fast_rewind</mat-icon>
        </button>
        <button
          type="button"
          (click)="triggerCommand('mediaPause')"
          aria-label="Pause"
          class="flex h-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 hover:bg-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-400 dark:hover:bg-emerald-500/25"
        >
          <mat-icon class="!text-[21px]">pause</mat-icon>
        </button>
        <button
          type="button"
          (click)="triggerCommand('mediaFastForward')"
          aria-label="Fast Forward"
          class="flex h-10 items-center justify-center rounded-xl text-slate-700 hover:bg-slate-200/70 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-white/5 dark:hover:text-white"
        >
          <mat-icon class="!text-[20px]">fast_forward</mat-icon>
        </button>
        <button
          type="button"
          (click)="triggerCommand('mediaNext')"
          aria-label="Next Track"
          class="flex h-10 items-center justify-center rounded-xl text-slate-700 hover:bg-slate-200/70 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-white/5 dark:hover:text-white"
        >
          <mat-icon class="!text-[20px]">skip_next</mat-icon>
        </button>
      </div>

      <!-- Quick App Launchers -->
      <div class="mt-3.5">
        <p class="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
          Quick App Launchers
        </p>
        <div class="mt-2 flex flex-wrap gap-1.5">
          @for (app of quickApps; track app.id) {
            <button
              type="button"
              (click)="triggerApp(app.id)"
              class="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-900 transition-colors hover:border-slate-300 hover:bg-slate-100 dark:border-white/10 dark:bg-[#171D29] dark:text-slate-100 dark:hover:border-white/25 dark:hover:bg-[#1E2636]"
            >
              <span
                class="h-2 w-2 rounded-full"
                [style.background-color]="app.accentHex"
                aria-hidden="true"
              ></span>
              <span>{{ app.label }}</span>
            </button>
          }
        </div>
      </div>
    </div>
  `,
})
export class RemoteHandset {
  readonly activeTv = input<DiscoveredTv | null>(null);
  readonly connectionState = input.required<TvConnectionState>();

  readonly commandPressed = output<TvCommandId>();
  readonly appLaunched = output<QuickAppId>();
  readonly openDiscovery = output<void>();
  readonly toggleConnection = output<void>();
  readonly openInputSource = output<void>();
  readonly openKeyboard = output<void>();
  readonly openNumpad = output<void>();

  protected readonly touchpadMode = signal(false);
  protected readonly trackpadFeedback = signal('Trackpad Surface Ready');
  protected readonly quickApps = QUICK_APP_CATALOG;

  private padStartX = 0;
  private padStartY = 0;

  protected protocolLabel(id: DiscoveredTv['protocol']): string {
    return PROTOCOL_CATALOG[id].shortLabel;
  }

  protected statusText(): string {
    switch (this.connectionState()) {
      case 'connectedOffline':
        return 'Connected';
      case 'paired':
        return 'Paired';
      case 'pairingRequired':
        return 'Allow on TV';
      case 'scanning':
        return 'Scanning';
      case 'connecting':
        return 'Connecting';
      case 'error':
        return 'Reconnect';
      case 'disconnected':
        return 'Offline';
    }
  }

  protected statusIcon(): string {
    switch (this.connectionState()) {
      case 'connectedOffline':
        return 'wifi_tethering';
      case 'paired':
        return 'link';
      case 'pairingRequired':
        return 'verified_user';
      case 'scanning':
      case 'connecting':
        return 'radar';
      case 'error':
        return 'wifi_off';
      case 'disconnected':
        return 'portable_wifi_off';
    }
  }

  protected statusBadgeClass(): string {
    const base =
      'inline-flex min-h-[46px] shrink-0 items-center gap-1 rounded-2xl border px-2.5 py-2 text-[11px] font-semibold transition-colors ';
    switch (this.connectionState()) {
      case 'connectedOffline':
        return (
          base +
          'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300'
        );
      case 'paired':
        return (
          base +
          'border-sky-300 bg-sky-50 text-sky-800 dark:border-sky-500/40 dark:bg-sky-500/15 dark:text-sky-300'
        );
      case 'pairingRequired':
      case 'scanning':
      case 'connecting':
        return (
          base +
          'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300'
        );
      case 'error':
        return (
          base +
          'border-red-300 bg-red-50 text-red-700 dark:border-red-500/40 dark:bg-red-500/15 dark:text-red-300'
        );
      case 'disconnected':
        return (
          base +
          'border-slate-200 bg-slate-100 text-slate-700 dark:border-white/10 dark:bg-[#171D29] dark:text-slate-300'
        );
    }
  }

  protected triggerCommand(cmd: TvCommandId): void {
    this.vibrate();
    this.commandPressed.emit(cmd);
  }

  protected triggerApp(app: QuickAppId): void {
    this.vibrate();
    this.appLaunched.emit(app);
  }

  protected onPadPointerDown(event: PointerEvent): void {
    this.padStartX = event.clientX;
    this.padStartY = event.clientY;
  }

  protected onPadPointerUp(event: PointerEvent): void {
    const dx = event.clientX - this.padStartX;
    const dy = event.clientY - this.padStartY;
    const cmd = swipeDeltaToCommand(dx, dy);
    if (cmd) {
      this.trackpadFeedback.set(`Swipe -> ${cmd.replace('dpad', '')}`);
      this.triggerCommand(cmd);
    }
  }

  private vibrate(): void {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(10);
    }
  }
}
