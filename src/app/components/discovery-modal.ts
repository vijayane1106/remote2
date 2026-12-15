import {ChangeDetectionStrategy, Component, computed, input, output, signal} from '@angular/core';
import {FormControl, FormGroup, ReactiveFormsModule, Validators} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';

import {
  DeviceCategory,
  DiscoveredTv,
  PROTOCOL_CATALOG,
  TvProtocolId,
  WifiConnectionInfo,
  isValidIpv4,
  parsePrivateSubnetInput,
} from '../core/tv-protocol.engine';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-discovery-modal',
  imports: [ReactiveFormsModule, MatIconModule],
  template: `
    <div
      class="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4 dark:bg-black/75"
      role="dialog"
      aria-modal="true"
      aria-labelledby="discovery-dialog-title"
    >
      <div
        class="max-h-[92dvh] w-full max-w-[430px] overflow-y-auto rounded-t-3xl border border-slate-200 bg-white p-4 shadow-2xl sm:max-w-lg sm:rounded-2xl sm:p-5 dark:border-white/10 dark:bg-[#111620]"
      >
        <!-- Header -->
        <div
          class="flex items-start justify-between gap-3 border-b border-slate-200 pb-3 dark:border-white/10"
        >
          <div class="min-w-0">
            <h2
              id="discovery-dialog-title"
              class="font-display text-base font-bold text-slate-900 dark:text-white"
            >
              Same Wi-Fi Devices &amp; TVs
            </h2>
            <p class="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              Green = Remote-ready TVs · Neutral = Other Wi-Fi devices
            </p>
          </div>

          <div class="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              (click)="triggerRescan()"
              [disabled]="isScanning()"
              class="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-emerald-700 transition-colors hover:bg-slate-100 disabled:opacity-60 dark:border-white/10 dark:bg-[#18202C] dark:text-emerald-400 dark:hover:bg-[#1E2837]"
            >
              <mat-icon class="!text-[16px] !leading-none">radar</mat-icon>
              <span>{{ isScanning() ? 'Scanning...' : 'Scan Again' }}</span>
            </button>
            <button
              type="button"
              (click)="closed.emit()"
              aria-label="Close TV discovery dialog"
              class="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-white/10 dark:bg-[#18202C] dark:text-slate-300 dark:hover:bg-[#1E2837] dark:hover:text-white"
            >
              <mat-icon class="!text-[18px]">close</mat-icon>
            </button>
          </div>
        </div>

        <!-- Current Device Wi-Fi Details Card -->
        <div
          class="mt-3.5 rounded-2xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-[#0B0E14]"
          data-testid="wifi-details-card"
        >
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-1.5">
              <mat-icon class="!text-[17px] text-emerald-600 dark:text-emerald-400">wifi</mat-icon>
              <span class="text-xs font-bold text-slate-900 dark:text-white">
                Device Wi-Fi Connection
              </span>
            </div>
            <span
              [class]="
                wifiInfo()?.environmentMode === 'cloudHttps'
                  ? 'rounded-lg bg-amber-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-800 dark:bg-amber-500/15 dark:text-amber-300'
                  : 'rounded-lg bg-emerald-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300'
              "
            >
              {{ modeLabel() }}
            </span>
          </div>

          <div class="mt-2.5 grid grid-cols-2 gap-2 text-[11px]">
            <div class="rounded-xl border border-slate-200 bg-white px-2.5 py-2 dark:border-white/10 dark:bg-[#121722]">
              <p class="text-slate-500 dark:text-slate-400">Wi-Fi / Network</p>
              <p class="mt-0.5 truncate font-semibold text-slate-900 dark:text-white">
                {{ wifiInfo()?.ssid ?? 'Checking...' }}
              </p>
            </div>
            <div class="rounded-xl border border-slate-200 bg-white px-2.5 py-2 dark:border-white/10 dark:bg-[#121722]">
              <p class="text-slate-500 dark:text-slate-400">Device IP</p>
              <p class="mt-0.5 truncate font-mono font-semibold text-slate-900 dark:text-white">
                {{ wifiInfo()?.deviceIp ?? 'Hidden in browser' }}
              </p>
            </div>
            <div class="rounded-xl border border-slate-200 bg-white px-2.5 py-2 dark:border-white/10 dark:bg-[#121722]">
              <p class="text-slate-500 dark:text-slate-400">Subnet Range</p>
              <p class="mt-0.5 truncate font-mono font-semibold text-slate-900 dark:text-white">
                {{ wifiInfo()?.subnetPrefix ? wifiInfo()!.subnetPrefix + '0/24' : 'Enter IP below' }}
              </p>
            </div>
            <div class="rounded-xl border border-slate-200 bg-white px-2.5 py-2 dark:border-white/10 dark:bg-[#121722]">
              <p class="text-slate-500 dark:text-slate-400">Router Gateway</p>
              <p class="mt-0.5 truncate font-mono font-semibold text-slate-900 dark:text-white">
                {{ wifiInfo()?.gatewayIp ?? '--' }}
              </p>
            </div>
          </div>

          <!-- Custom Subnet / Phone IP Scanner -->
          <form [formGroup]="subnetForm" (ngSubmit)="scanCustomSubnet()" class="mt-2.5 flex gap-1.5">
            <input
              type="text"
              formControlName="subnet"
              aria-label="Phone Wi-Fi IP or Subnet"
              placeholder="e.g. 192.168.1.10"
              class="min-h-[38px] min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-2.5 font-mono text-xs text-slate-900 placeholder:text-slate-500 focus:border-emerald-600 focus:outline-none dark:border-white/10 dark:bg-[#121722] dark:text-white dark:focus:border-emerald-500"
            />
            <button
              type="submit"
              [disabled]="isScanning()"
              class="inline-flex min-h-[38px] shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-3 text-[11px] font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-60 dark:border-white/10 dark:bg-[#18202C] dark:text-slate-200 dark:hover:bg-[#1E2837]"
            >
              <mat-icon class="!text-[15px]">search</mat-icon>
              <span>Scan Range</span>
            </button>
          </form>
          @if (subnetError()) {
            <p class="mt-1 text-[11px] text-red-600 dark:text-red-400">{{ subnetError() }}</p>
          }

          @if (wifiInfo()?.reasonIfLimited) {
            <p
              class="mt-2 rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-2 text-[11px] leading-relaxed text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
            >
              {{ wifiInfo()!.reasonIfLimited }}
            </p>
          }
        </div>

        <!-- Connection Error / Pairing Banner -->
        @if (connectionError()) {
          <div
            role="alert"
            class="mt-3 flex items-start gap-2 rounded-xl border border-red-300 bg-red-50 p-3 text-xs text-red-800 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-300"
          >
            <mat-icon class="!text-[17px] shrink-0 text-red-600 dark:text-red-400">
              error_outline
            </mat-icon>
            <p class="leading-relaxed">{{ connectionError() }}</p>
          </div>
        }

        <!-- Remote-Ready Smart TVs (GREEN Highlight) -->
        <div class="mt-4 space-y-4">
          <div>
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-1.5">
                <span class="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true"></span>
                <h3 class="text-xs font-bold text-emerald-800 dark:text-emerald-300">
                  Remote-Ready Smart TVs (Tap to Connect)
                </h3>
              </div>
              <span class="font-mono text-[11px] tabular-nums text-emerald-700 dark:text-emerald-400">
                {{ remoteReadyTvs().length }} ready
              </span>
            </div>

            <div class="mt-2 space-y-2">
              @if (isScanning()) {
                <div
                  class="flex items-center gap-2.5 rounded-xl border border-emerald-300 bg-emerald-50 p-3.5 text-xs font-medium text-emerald-800 dark:border-emerald-500/30 dark:bg-[#0B0E14] dark:text-emerald-300"
                >
                  <mat-icon class="!text-[18px] animate-spin">sync</mat-icon>
                  <span>Scanning Wi-Fi for Smart TVs &amp; connected LAN devices...</span>
                </div>
              } @else {
                @for (tv of remoteReadyTvs(); track tv.id) {
                  <button
                    type="button"
                    (click)="connectTv.emit(tv)"
                    [disabled]="isConnecting()"
                    data-testid="remote-ready-tv"
                    [class]="
                      activeTvId() === tv.id
                        ? 'flex min-h-[56px] w-full items-center justify-between rounded-xl border-2 border-emerald-600 bg-emerald-100 p-3 text-left transition-colors dark:border-emerald-400 dark:bg-emerald-500/20'
                        : 'flex min-h-[56px] w-full items-center justify-between rounded-xl border border-emerald-500/70 bg-emerald-50 p-3 text-left transition-colors hover:bg-emerald-100 dark:border-emerald-500/50 dark:bg-emerald-500/10 dark:hover:bg-emerald-500/20'
                    "
                  >
                    <div class="flex min-w-0 items-center gap-2.5 pr-2">
                      <span
                        class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white dark:bg-emerald-500 dark:text-slate-950"
                      >
                        <mat-icon class="!text-[19px]">tv</mat-icon>
                      </span>
                      <div class="min-w-0">
                        <p class="truncate text-sm font-bold text-emerald-950 dark:text-white">
                          {{ tv.name }}
                        </p>
                        <p class="mt-0.5 truncate font-mono text-[11px] text-emerald-800 dark:text-emerald-300">
                          {{ tv.ip }}:{{ tv.port }} · {{ tv.manufacturer }}
                        </p>
                      </div>
                    </div>
                    <span
                      class="shrink-0 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white dark:bg-emerald-400 dark:text-slate-950"
                    >
                      {{ activeTvId() === tv.id ? 'Active' : isConnecting() ? 'Wait...' : 'Connect' }}
                    </span>
                  </button>
                } @empty {
                  <div
                    class="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-700 dark:border-white/10 dark:bg-[#0B0E14] dark:text-slate-300"
                  >
                    <p class="font-semibold text-slate-900 dark:text-white">
                      No remote-ready Smart TVs responded yet.
                    </p>
                    <p class="mt-1 text-slate-600 dark:text-slate-400">
                      Turn on TV Wi-Fi &amp; Network Remote / ADB Debugging, or enter the TV's local
                      IP below.
                    </p>
                  </div>
                }
              }
            </div>
          </div>

          <!-- Other Same Wi-Fi Connected Devices (Non-TV / Ports Closed) -->
          @if (!isScanning() && otherWifiDevices().length > 0) {
            <div>
              <div class="flex items-center justify-between">
                <h3 class="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Other Devices on Same Wi-Fi
                </h3>
                <span class="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                  {{ otherWifiDevices().length }} devices
                </span>
              </div>
              <div class="mt-2 space-y-1.5">
                @for (dev of otherWifiDevices(); track dev.id) {
                  <div
                    class="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 dark:border-white/10 dark:bg-[#0B0E14]"
                    data-testid="other-wifi-device"
                  >
                    <div class="flex min-w-0 items-center gap-2.5 pr-2">
                      <mat-icon class="!text-[18px] shrink-0 text-slate-500 dark:text-slate-400">
                        {{ categoryIcon(dev.deviceCategory) }}
                      </mat-icon>
                      <div class="min-w-0">
                        <p class="truncate text-xs font-semibold text-slate-900 dark:text-slate-200">
                          {{ dev.name }}
                        </p>
                        <p class="truncate font-mono text-[10.5px] text-slate-600 dark:text-slate-400">
                          {{ dev.ip }} · {{ dev.manufacturer }}
                          @if (dev.macAddress) {
                            <span> · {{ dev.macAddress }}</span>
                          }
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      (click)="prefillIp(dev.ip)"
                      class="shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:bg-[#171D29] dark:text-slate-300 dark:hover:bg-[#1E2636]"
                    >
                      Use IP
                    </button>
                  </div>
                }
              </div>
            </div>
          }

          <!-- Saved Paired TVs -->
          @if (savedTvs().length > 0) {
            <div>
              <div class="flex items-center justify-between">
                <h3 class="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Previously Paired TVs
                </h3>
                <span class="font-mono text-[11px] tabular-nums text-slate-600 dark:text-slate-400">
                  {{ savedTvs().length }} saved
                </span>
              </div>
              <div class="mt-2 space-y-2">
                @for (tv of savedTvs(); track tv.id) {
                  <div
                    [class]="
                      activeTvId() === tv.id
                        ? 'flex items-center justify-between rounded-xl border border-emerald-500 bg-emerald-50 p-3 dark:border-emerald-500/50 dark:bg-emerald-500/10'
                        : 'flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-[#0B0E14]'
                    "
                  >
                    <button
                      type="button"
                      (click)="connectTv.emit(tv)"
                      [disabled]="isConnecting()"
                      class="min-w-0 flex-1 pr-2 text-left"
                    >
                      <p class="truncate text-sm font-medium text-slate-900 dark:text-white">
                        {{ tv.name }}
                      </p>
                      <p class="mt-0.5 truncate font-mono text-[11px] text-slate-600 dark:text-slate-400">
                        {{ tv.ip }}:{{ tv.port }} · {{ protocolShortLabel(tv.protocol) }}
                      </p>
                    </button>
                    <button
                      type="button"
                      (click)="removeSavedTv.emit(tv.ip)"
                      [attr.aria-label]="'Remove saved TV ' + tv.name"
                      class="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200/70 hover:text-red-600 dark:text-slate-400 dark:hover:bg-white/5 dark:hover:text-red-400"
                    >
                      <mat-icon class="!text-[17px]">delete_outline</mat-icon>
                    </button>
                  </div>
                }
              </div>
            </div>
          }
        </div>

        <!-- Direct Wi-Fi IP + Brand Protocol Connect -->
        <form
          [formGroup]="manualForm"
          (ngSubmit)="submitManualIp()"
          class="mt-4 border-t border-slate-200 pt-4 dark:border-white/10"
        >
          <div class="flex items-center justify-between gap-2">
            <p class="text-xs font-bold text-slate-900 dark:text-white">
              Enter TV Wi-Fi IP Address
            </p>
            <button
              type="button"
              (click)="showIpHelp.set(!showIpHelp())"
              data-testid="toggle-ip-help"
              class="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
            >
              <mat-icon class="!text-[15px]">help_outline</mat-icon>
              <span>{{ showIpHelp() ? 'Hide IP Guide' : 'How to find IP?' }}</span>
            </button>
          </div>

          @if (showIpHelp()) {
            <div
              data-testid="ip-help-guide"
              class="mt-2.5 space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-3 text-[11px] leading-relaxed text-slate-700 dark:border-white/10 dark:bg-[#0B0E14] dark:text-slate-300"
            >
              <p class="font-bold text-slate-900 dark:text-white">
                1. How to find your Smart TV's Wi-Fi IP:
              </p>
              <ul class="list-disc space-y-1 pl-4">
                <li>
                  <strong class="text-slate-900 dark:text-white">Android / Google TV / Sony / Mi:</strong>
                  Settings -&gt; Network &amp; Internet -&gt; Select your Wi-Fi -&gt; IP Address (enable
                  Developer Options -&gt; Network Debugging for ADB :5555).
                </li>
                <li>
                  <strong class="text-slate-900 dark:text-white">Samsung TV:</strong> Settings -&gt; General -&gt;
                  Network -&gt; Network Status -&gt; IP Settings (accept popup on TV).
                </li>
                <li>
                  <strong class="text-slate-900 dark:text-white">LG WebOS TV:</strong> Settings -&gt; Network -&gt;
                  Wi-Fi Connection -&gt; Advanced Wi-Fi Settings (turn on LG Connect Apps).
                </li>
                <li>
                  <strong class="text-slate-900 dark:text-white">Roku TV:</strong> Settings -&gt; Network -&gt; About
                  -&gt; IP Address.
                </li>
              </ul>
              <p class="font-bold text-slate-900 dark:text-white">
                2. How to enter Wi-Fi IP &amp; Zip-to-APK:
              </p>
              <p>
                Type the 4 numbers with dots (for example <span class="font-mono font-semibold">192.168.1.45</span>), pick your TV brand below, and tap
                <strong>Connect IP</strong>. For Zip-to-APK tools, zip the pre-built
                <span class="font-mono">www/</span> folder (or <span class="font-mono">www/</span> +
                <span class="font-mono">config.xml</span>) — do not wrap the
                <span class="font-mono">https://</span> preview link.
              </p>
            </div>
          }

          <div class="mt-2.5 space-y-2.5">
            <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <label for="manual-tv-ip" class="sr-only">TV Local IP Address</label>
                <input
                  id="manual-tv-ip"
                  type="text"
                  inputmode="decimal"
                  formControlName="ip"
                  [placeholder]="ipPlaceholder()"
                  class="min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 font-mono text-sm text-slate-900 placeholder:text-slate-500 focus:border-emerald-600 focus:outline-none dark:border-white/10 dark:bg-[#0B0E14] dark:text-white dark:focus:border-emerald-500"
                />
              </div>
              <div>
                <label for="manual-tv-protocol" class="sr-only">TV Brand / Protocol</label>
                <select
                  id="manual-tv-protocol"
                  formControlName="protocol"
                  class="min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-xs font-medium text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-white/10 dark:bg-[#0B0E14] dark:text-white dark:focus:border-emerald-500"
                >
                  @for (proto of protocolList; track proto.id) {
                    <option [value]="proto.id">{{ proto.label }}</option>
                  }
                </select>
              </div>
            </div>

            <div class="flex gap-2">
              <input
                id="manual-tv-name"
                type="text"
                formControlName="name"
                aria-label="Optional TV label"
                placeholder="TV Name (optional)"
                class="min-h-[44px] min-w-0 flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-500 focus:border-emerald-600 focus:outline-none dark:border-white/10 dark:bg-[#0B0E14] dark:text-white dark:focus:border-emerald-500"
              />
              <button
                type="submit"
                [disabled]="isConnecting()"
                class="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 disabled:opacity-60 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
              >
                <mat-icon class="!text-[17px]">cast_connected</mat-icon>
                <span>{{ isConnecting() ? 'Connecting...' : 'Connect IP' }}</span>
              </button>
            </div>
          </div>

          @if (ipError()) {
            <p class="mt-2 text-xs text-red-600 dark:text-red-400" role="alert">{{ ipError() }}</p>
          }
        </form>

        <!-- Clean APK-Ready ZIP Exports (Fixes "Flutter Demo" & Missing index.html Errors) -->
        @if (wifiInfo()?.environmentMode !== 'nativeApk') {
          <div
            data-testid="apk-zip-export-card"
            class="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-[#0B0E14]"
          >
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-1.5">
                <mat-icon class="!text-[16px] text-emerald-600 dark:text-emerald-400">
                  folder_zip
                </mat-icon>
                <span class="text-xs font-bold text-slate-900 dark:text-white">
                  Zip-to-APK Export (Ready ZIPs)
                </span>
              </div>
              <span class="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                Fixes Flutter Demo
              </span>
            </div>
            <p class="mt-1 text-[11px] leading-snug text-slate-600 dark:text-slate-400">
              Full workspace ZIP puts files in subfolders. Download the exact ZIP for your converter:
            </p>
            <div class="mt-2.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                (click)="downloadApkZip('web')"
                [disabled]="downloadingZip() !== null"
                data-testid="download-web-zip-btn"
                class="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-emerald-500/50 bg-emerald-50 px-2.5 py-2 text-[11px] font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 disabled:opacity-60 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25"
              >
                <mat-icon class="!text-[15px]">html</mat-icon>
                <span>{{ downloadingZip() === 'web' ? 'Packing...' : 'Web APK ZIP' }}</span>
              </button>
              <button
                type="button"
                (click)="downloadApkZip('flutter')"
                [disabled]="downloadingZip() !== null"
                data-testid="download-flutter-zip-btn"
                class="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-[11px] font-semibold text-slate-800 transition-colors hover:bg-slate-100 disabled:opacity-60 dark:border-white/10 dark:bg-[#141A24] dark:text-slate-200 dark:hover:bg-[#1C2433]"
              >
                <mat-icon class="!text-[15px]">android</mat-icon>
                <span>{{ downloadingZip() === 'flutter' ? 'Packing...' : 'Flutter APK ZIP' }}</span>
              </button>
            </div>
            @if (zipDownloadStatus()) {
              <p class="mt-2 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                {{ zipDownloadStatus() }}
              </p>
            }
          </div>
        }
      </div>
    </div>
  `,
})
export class DiscoveryModal {
  readonly isScanning = input.required<boolean>();
  readonly isConnecting = input<boolean>(false);
  readonly discoveredTvs = input.required<DiscoveredTv[]>();
  readonly savedTvs = input.required<DiscoveredTv[]>();
  readonly selectedProtocol = input.required<TvProtocolId>();
  readonly activeTvId = input<string | null>(null);
  readonly wifiInfo = input<WifiConnectionInfo | null>(null);
  readonly detectedSubnets = input<string[]>([]);
  readonly mixedContentBlocked = input<boolean>(false);
  readonly isHostedCloudEnvironment = input<boolean>(false);
  readonly connectionError = input<string | null>(null);

  readonly closed = output<void>();
  readonly rescan = output<string | undefined>();
  readonly connectTv = output<DiscoveredTv>();
  readonly removeSavedTv = output<string>();

  protected readonly ipError = signal<string | null>(null);
  protected readonly subnetError = signal<string | null>(null);
  protected readonly showIpHelp = signal<boolean>(false);
  protected readonly downloadingZip = signal<'web' | 'flutter' | null>(null);
  protected readonly zipDownloadStatus = signal<string | null>(null);
  protected readonly protocolList = Object.values(PROTOCOL_CATALOG);

  protected readonly manualForm = new FormGroup({
    ip: new FormControl('', {nonNullable: true, validators: [Validators.required]}),
    name: new FormControl('', {nonNullable: true}),
    protocol: new FormControl<TvProtocolId>('androidTvAdb', {nonNullable: true}),
  });

  protected readonly subnetForm = new FormGroup({
    subnet: new FormControl('', {nonNullable: true}),
  });

  protected readonly remoteReadyTvs = computed(() =>
    this.discoveredTvs().filter((d) => d.isRemoteControllable !== false),
  );

  protected readonly otherWifiDevices = computed(() =>
    this.discoveredTvs().filter((d) => d.isRemoteControllable === false),
  );

  protected readonly modeLabel = computed(() => {
    const mode = this.wifiInfo()?.environmentMode;
    if (mode === 'nativeApk') return 'APK Local Wi-Fi';
    if (mode === 'localHttp') return 'Local LAN HTTP';
    return 'Cloud HTTPS';
  });

  protected readonly ipPlaceholder = computed(() => {
    const first = this.wifiInfo()?.subnetPrefix ?? this.detectedSubnets()[0];
    return first ? `${first}45` : '192.168.1.45';
  });

  protected protocolShortLabel(id: TvProtocolId): string {
    return PROTOCOL_CATALOG[id].shortLabel;
  }

  protected categoryIcon(cat?: DeviceCategory): string {
    switch (cat) {
      case 'router':
        return 'router';
      case 'mobile':
        return 'smartphone';
      case 'computer':
        return 'laptop';
      case 'tv':
        return 'tv';
      default:
        return 'devices';
    }
  }

  protected prefillIp(ip: string): void {
    this.manualForm.controls.ip.setValue(ip);
    this.ipError.set(null);
  }

  protected scanCustomSubnet(): void {
    const raw = this.subnetForm.controls.subnet.value.trim();
    if (!raw) {
      this.subnetError.set(null);
      this.rescan.emit(undefined);
      return;
    }
    const parsed = parsePrivateSubnetInput(raw);
    if (!parsed) {
      this.subnetError.set('Enter a private Wi-Fi IP or prefix like 192.168.1.10 or 192.168.1.');
      return;
    }
    this.subnetError.set(null);
    this.rescan.emit(parsed);
  }

  protected triggerRescan(): void {
    const rawSubnet = this.subnetForm.controls.subnet.value.trim();
    const parsedSubnet = parsePrivateSubnetInput(rawSubnet);
    if (parsedSubnet) {
      this.rescan.emit(parsedSubnet);
      return;
    }
    const rawIp = this.manualForm.controls.ip.value.trim();
    const parsedFromIp = parsePrivateSubnetInput(rawIp);
    this.rescan.emit(parsedFromIp ?? undefined);
  }

  protected submitManualIp(): void {
    const rawIp = this.manualForm.controls.ip.value.trim();
    if (!isValidIpv4(rawIp)) {
      this.ipError.set('Enter a valid local TV IPv4 address such as 192.168.1.45 or 10.0.0.22.');
      return;
    }
    this.ipError.set(null);
    const chosenProtocol = this.manualForm.controls.protocol.value;
    const proto = PROTOCOL_CATALOG[chosenProtocol];
    const rawName = this.manualForm.controls.name.value.trim();
    this.connectTv.emit({
      id: `${rawIp}:${proto.port}`,
      name: rawName.length > 0 ? rawName : `${proto.shortLabel} (${rawIp})`,
      ip: rawIp,
      port: proto.port,
      protocol: chosenProtocol,
      serviceType: 'manual',
      manufacturer: proto.brands.split(',')[0]?.trim() || 'Smart TV',
      paired: false,
      isRemoteControllable: true,
      deviceCategory: 'tv',
    });
  }

  protected async downloadApkZip(kind: 'web' | 'flutter'): Promise<void> {
    this.downloadingZip.set(kind);
    this.zipDownloadStatus.set(null);
    const endpoint = kind === 'web' ? '/api/apk/web-zip' : '/api/apk/flutter-zip';
    const filename =
      kind === 'web' ? 'wifi-tv-remote-web-apk.zip' : 'wifi-tv-remote-flutter-apk.zip';

    try {
      const resp = await fetch(endpoint);
      if (!resp.ok) {
        this.zipDownloadStatus.set('Failed to prepare ZIP archive. Refresh and try again.');
        return;
      }
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      anchor.style.display = 'none';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      this.zipDownloadStatus.set(
        kind === 'web'
          ? `Downloaded ${filename} (index.html at ZIP root — upload to HTML Zip-to-APK).`
          : `Downloaded ${filename} (pubspec.yaml + lib/main.dart at ZIP root — upload to Flutter APK builder).`,
      );
    } catch {
      this.zipDownloadStatus.set('Could not download ZIP from current host.');
    } finally {
      this.downloadingZip.set(null);
    }
  }
}
