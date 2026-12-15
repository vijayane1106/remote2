import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  PLATFORM_ID,
  computed,
  inject,
  signal,
} from '@angular/core';
import {isPlatformBrowser} from '@angular/common';
import {MatIconModule} from '@angular/material/icon';

import {DiscoveryModal} from './components/discovery-modal';
import {InputSourceDialog} from './components/input-source-dialog';
import {InternetGuardMenu} from './components/internet-guard-menu';
import {KeyboardDialog} from './components/keyboard-dialog';
import {NumpadDialog} from './components/numpad-dialog';
import {RemoteHandset} from './components/remote-handset';
import {TvDisplayInspector} from './components/tv-display-inspector';
import {InternetGuardPolicy} from './core/internet-guard.engine';
import {
  DiscoveredTv,
  InputSourceId,
  QUICK_APP_CATALOG,
  QuickAppId,
  TvCommandId,
  TvConnectionState,
  TvDisplayState,
  TvProtocolId,
  WifiConnectionInfo,
  applyCommandToDisplay,
  createInitialDisplayState,
} from './core/tv-protocol.engine';
import {InternetGuardService} from './services/internet-guard.service';
import {LanClientService} from './services/lan-client.service';

const SAVED_TVS_STORAGE_KEY = 'lan_remote_studio_saved_tvs_v1';
const THEME_STORAGE_KEY = 'lan_remote_theme_v1';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-root',
  imports: [
    MatIconModule,
    RemoteHandset,
    TvDisplayInspector,
    DiscoveryModal,
    InternetGuardMenu,
    NumpadDialog,
    KeyboardDialog,
    InputSourceDialog,
  ],
  template: `
    <div
      class="min-h-dvh bg-slate-100 text-slate-900 transition-colors duration-200 dark:bg-[#080B11] dark:text-slate-100"
    >
      <!-- Mobile-Optimized Sticky Top Bar -->
      <header
        class="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md transition-colors duration-200 dark:border-white/10 dark:bg-[#0B0E14]/95"
      >
        <div class="mx-auto flex max-w-[430px] items-center justify-between gap-2 px-3.5 py-2.5">
          <div class="min-w-0">
            <a
              href="#top"
              (click)="preventDefaultLink($event)"
              class="block truncate font-display text-sm font-bold tracking-tight text-slate-900 dark:text-white"
            >
              Wi-Fi TV Remote
            </a>
            <p class="truncate text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
              {{ wifiSubtitle() }}
            </p>
          </div>

          <div class="flex shrink-0 items-center gap-1.5">
            <!-- Internet Access Guard Icon -->
            <button
              type="button"
              (click)="openGuardMenu()"
              [attr.aria-label]="'Internet access guard: ' + guardSnapshot().statusTitle"
              [attr.title]="guardSnapshot().statusTitle + ' — ' + guardSnapshot().statusDetail"
              data-testid="net-guard-btn"
              [class]="
                guardSnapshot().badgeColor === 'green'
                  ? 'relative inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-xl border border-emerald-500/50 bg-emerald-50 text-emerald-700 transition-colors hover:bg-emerald-100 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/25'
                  : 'relative inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-slate-100 text-slate-500 transition-colors hover:bg-slate-200 dark:border-white/10 dark:bg-[#171D29] dark:text-slate-400 dark:hover:bg-[#1E2636]'
              "
            >
              <mat-icon class="!text-[19px]">
                {{ guardSnapshot().policy === 'stayOffline' ? 'cloud_off' : 'shield' }}
              </mat-icon>
              <span
                [class]="
                  guardSnapshot().badgeColor === 'green'
                    ? 'absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#0B0E14]'
                    : 'absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-slate-400 ring-2 ring-white dark:bg-slate-500 dark:ring-[#0B0E14]'
                "
                aria-hidden="true"
              ></span>
            </button>

            <!-- Day / Night Switch -->
            <button
              type="button"
              (click)="toggleTheme()"
              [attr.aria-label]="isDarkTheme() ? 'Switch to Day theme' : 'Switch to Night theme'"
              [attr.aria-pressed]="isDarkTheme()"
              data-testid="theme-toggle"
              class="inline-flex min-h-[40px] shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 dark:border-white/10 dark:bg-[#171D29] dark:text-slate-100 dark:hover:bg-[#1E2636]"
            >
              <mat-icon class="!text-[16px] text-amber-500 dark:text-amber-300">
                {{ isDarkTheme() ? 'light_mode' : 'dark_mode' }}
              </mat-icon>
              <span>{{ isDarkTheme() ? 'Day' : 'Night' }}</span>
            </button>

            <!-- Scan Same-Wi-Fi TVs -->
            <button
              type="button"
              (click)="openDiscoveryAndScan()"
              class="inline-flex min-h-[40px] shrink-0 items-center gap-1 whitespace-nowrap rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
            >
              <mat-icon class="!text-[16px]">radar</mat-icon>
              <span>Scan</span>
            </button>
          </div>
        </div>
      </header>

      <!-- Single-Column Mobile Workspace -->
      <main class="mx-auto max-w-[430px] space-y-3.5 px-3 py-3.5 pb-6">
        <!-- Optional inline feedback banner when pressing keys before connecting a TV -->
        @if (actionNotice()) {
          <div
            role="status"
            class="flex items-center justify-between gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
          >
            <span>{{ actionNotice() }}</span>
            <button
              type="button"
              (click)="openDiscoveryAndScan()"
              class="shrink-0 font-semibold text-emerald-700 underline underline-offset-2 dark:text-emerald-300"
            >
              Scan
            </button>
          </div>
        }

        <app-remote-handset
          [activeTv]="activeTv()"
          [connectionState]="connectionState()"
          (commandPressed)="handleCommand($event)"
          (appLaunched)="handleAppLaunch($event)"
          (openDiscovery)="openDiscoveryAndScan()"
          (toggleConnection)="handleToggleConnection()"
          (openInputSource)="handleOpenInputSource()"
          (openKeyboard)="handleOpenKeyboard()"
          (openNumpad)="handleOpenNumpad()"
        />

        <app-tv-display-inspector
          [activeTv]="activeTv()"
          [display]="displayState()"
          [selectedProtocol]="selectedProtocol()"
          (quickLaunch)="handleAppLaunch($event)"
        />
      </main>

      @if (discoveryOpen()) {
        <app-discovery-modal
          [isScanning]="isScanning()"
          [isConnecting]="isConnecting()"
          [discoveredTvs]="discoveredTvs()"
          [savedTvs]="savedTvs()"
          [selectedProtocol]="selectedProtocol()"
          [activeTvId]="activeTv()?.id ?? null"
          [wifiInfo]="wifiInfo()"
          [detectedSubnets]="detectedSubnets()"
          [mixedContentBlocked]="mixedContentBlocked()"
          [isHostedCloudEnvironment]="isHostedCloudEnvironment()"
          [connectionError]="connectionError()"
          (closed)="discoveryOpen.set(false)"
          (rescan)="triggerScan($event)"
          (connectTv)="handleConnectTv($event)"
          (removeSavedTv)="handleRemoveSavedTv($event)"
        />
      }

      @if (numpadOpen()) {
        <app-numpad-dialog
          (closed)="numpadOpen.set(false)"
          (channelSubmitted)="handleChannelSubmit($event)"
        />
      }

      @if (keyboardOpen()) {
        <app-keyboard-dialog
          (closed)="keyboardOpen.set(false)"
          (textSubmitted)="handleTextSubmit($event)"
        />
      }

      @if (inputDialogOpen()) {
        <app-input-source-dialog
          [activeSource]="displayState().inputSource"
          (closed)="inputDialogOpen.set(false)"
          (sourceSelected)="handleInputSelect($event)"
        />
      }
      @if (guardMenuOpen()) {
        <app-internet-guard-menu
          [snapshot]="guardSnapshot()"
          [isChecking]="internetGuard.isChecking()"
          (policySelected)="handleGuardPolicySelected($event)"
          (refreshRequested)="handleRefreshGuard()"
          (closed)="guardMenuOpen.set(false)"
        />
      }
    </div>
  `,
})
export class App implements OnInit {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly lanClient = inject(LanClientService);
  protected readonly internetGuard = inject(InternetGuardService);

  protected readonly guardSnapshot = this.internetGuard.snapshot;
  protected readonly isDarkTheme = signal<boolean>(true);
  protected readonly activeTv = signal<DiscoveredTv | null>(null);
  protected readonly discoveredTvs = signal<DiscoveredTv[]>([]);
  protected readonly savedTvs = signal<DiscoveredTv[]>([]);
  protected readonly selectedProtocol = signal<TvProtocolId>('androidTvAdb');
  protected readonly connectionState = signal<TvConnectionState>('disconnected');
  protected readonly isScanning = signal<boolean>(false);
  protected readonly isConnecting = signal<boolean>(false);

  protected readonly wifiInfo = signal<WifiConnectionInfo | null>(null);
  protected readonly detectedSubnets = signal<string[]>([]);
  protected readonly mixedContentBlocked = signal<boolean>(false);
  protected readonly isHostedCloudEnvironment = signal<boolean>(false);
  protected readonly connectionError = signal<string | null>(null);
  protected readonly actionNotice = signal<string | null>(null);

  protected readonly wifiSubtitle = computed(() => {
    const info = this.wifiInfo();
    if (!info) return 'Remote Simulator';
    if (info.deviceIp) return `Wi-Fi ${info.deviceIp}`;
    if (info.subnetPrefix) return `LAN ${info.subnetPrefix}0/24`;
    return info.environmentMode === 'nativeApk'
      ? 'APK Wi-Fi Ready'
      : info.environmentMode === 'cloudHttps'
        ? 'Remote Simulator (Cloud)'
        : 'Remote Simulator';
  });

  private readonly tvDisplayById = signal<Record<string, TvDisplayState>>({});

  protected readonly displayState = computed<TvDisplayState>(() => {
    const tvId = this.activeTv()?.id;
    if (!tvId) return createInitialDisplayState();
    return this.tvDisplayById()[tvId] ?? createInitialDisplayState();
  });

  protected readonly guardMenuOpen = signal<boolean>(false);
  protected readonly discoveryOpen = signal<boolean>(false);
  protected readonly numpadOpen = signal<boolean>(false);
  protected readonly keyboardOpen = signal<boolean>(false);
  protected readonly inputDialogOpen = signal<boolean>(false);

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.restoreTheme();
      this.restoreSavedTvs();
      const skipStartupMenu = new URLSearchParams(window.location.search).get('autostart') === '1';
      if (!skipStartupMenu) {
        this.guardMenuOpen.set(true);
      }
      void this.lanClient.inspectDeviceWifi().then((info) => {
        this.wifiInfo.set(info);
        void this.internetGuard.refreshConnectivity(info);
      });
    }
  }

  protected openGuardMenu(): void {
    this.guardMenuOpen.set(true);
    void this.handleRefreshGuard();
  }

  protected handleGuardPolicySelected(policy: InternetGuardPolicy): void {
    this.internetGuard.setPolicy(policy);
    this.guardMenuOpen.set(false);
    void this.handleRefreshGuard();
  }

  protected handleRefreshGuard(): void {
    void this.lanClient.inspectDeviceWifi().then((info) => {
      this.wifiInfo.set(info);
      void this.internetGuard.refreshConnectivity(info);
    });
  }

  protected preventDefaultLink(event: Event): void {
    event.preventDefault();
  }

  protected toggleTheme(): void {
    const nextDark = !this.isDarkTheme();
    this.isDarkTheme.set(nextDark);
    this.applyThemeClass(nextDark);
    if (isPlatformBrowser(this.platformId)) {
      try {
        localStorage.setItem(THEME_STORAGE_KEY, nextDark ? 'dark' : 'light');
      } catch {
        // Ignore storage errors
      }
    }
  }

  protected openDiscoveryAndScan(): void {
    this.connectionError.set(null);
    this.discoveryOpen.set(true);
    void this.triggerScan();
  }

  protected async triggerScan(customSubnetPrefix?: string): Promise<void> {
    this.isScanning.set(true);
    this.connectionError.set(null);
    if (!this.activeTv()) {
      this.connectionState.set('scanning');
    }

    try {
      const report = await this.lanClient.scanSameWifi(customSubnetPrefix);
      this.wifiInfo.set(report.wifiInfo);
      this.discoveredTvs.set(report.devices);
      this.detectedSubnets.set(report.detectedSubnets);
      this.mixedContentBlocked.set(report.mixedContentBlocked);
      this.isHostedCloudEnvironment.set(report.isHostedCloudEnvironment);
      void this.internetGuard.refreshConnectivity(report.wifiInfo);
    } finally {
      this.isScanning.set(false);
      if (!this.activeTv()) {
        this.connectionState.set('disconnected');
      }
    }
  }

  protected async handleConnectTv(tv: DiscoveredTv): Promise<void> {
    this.isConnecting.set(true);
    this.connectionError.set(null);
    this.connectionState.set('connecting');

    try {
      const result = await this.lanClient.connect(tv);
      if (result.status === 'error') {
        this.connectionError.set(result.message);
        this.connectionState.set(this.activeTv() ? 'connectedOffline' : 'disconnected');
        return;
      }

      const connectedTv: DiscoveredTv = result.device;
      this.activeTv.set(connectedTv);
      this.selectedProtocol.set(connectedTv.protocol);
      this.connectionState.set(result.status);
      this.actionNotice.set(null);
      this.discoveryOpen.set(false);

      this.tvDisplayById.update((map) => ({
        ...map,
        [connectedTv.id]: {
          ...(map[connectedTv.id] ?? createInitialDisplayState()),
          lastToast: result.message,
        },
      }));

      this.savedTvs.update((prev) => {
        const next = [connectedTv, ...prev.filter((d) => d.ip !== connectedTv.ip)];
        this.persistSavedTvs(next);
        return next;
      });
    } finally {
      this.isConnecting.set(false);
    }
  }

  protected handleRemoveSavedTv(ip: string): void {
    this.savedTvs.update((prev) => {
      const next = prev.filter((d) => d.ip !== ip);
      this.persistSavedTvs(next);
      return next;
    });
    if (this.activeTv()?.ip === ip) {
      void this.disconnectActiveTv();
    }
  }

  protected handleToggleConnection(): void {
    if (this.connectionState() === 'connectedOffline') {
      void this.disconnectActiveTv();
    } else if (this.activeTv()) {
      void this.handleConnectTv(this.activeTv()!);
    } else {
      this.openDiscoveryAndScan();
    }
  }

  protected handleOpenInputSource(): void {
    if (!this.requireConnectedTv()) return;
    this.inputDialogOpen.set(true);
  }

  protected handleOpenKeyboard(): void {
    if (!this.requireConnectedTv()) return;
    this.keyboardOpen.set(true);
  }

  protected handleOpenNumpad(): void {
    if (!this.requireConnectedTv()) return;
    this.numpadOpen.set(true);
  }

  protected handleCommand(cmd: TvCommandId): void {
    if (!this.requireConnectedTv()) return;
    this.updateActiveDisplay((state) => applyCommandToDisplay(state, cmd));
    void this.dispatchAction({kind: 'command', command: cmd});
  }

  protected handleAppLaunch(appId: QuickAppId): void {
    if (!this.requireConnectedTv()) return;
    const label = QUICK_APP_CATALOG.find((a) => a.id === appId)?.label ?? appId;
    this.updateActiveDisplay((state) => ({
      ...state,
      powerOn: true,
      activeApp: appId,
      recentModalOpen: false,
      menuDrawerOpen: false,
      lastToast: `Launched ${label}`,
    }));
    void this.dispatchAction({kind: 'app', app: appId});
  }

  protected handleChannelSubmit(channel: number): void {
    if (!this.requireConnectedTv()) return;
    this.updateActiveDisplay((state) => ({
      ...state,
      powerOn: true,
      activeApp: 'Live TV',
      channel,
      lastToast: `Tuned to CH ${channel}`,
    }));
    void this.dispatchAction({kind: 'channel', channel});
  }

  protected handleTextSubmit(text: string): void {
    if (!this.requireConnectedTv()) return;
    this.updateActiveDisplay((state) => ({
      ...state,
      powerOn: true,
      searchQuery: text,
      lastToast: `Keyboard sent "${text}"`,
    }));
    void this.dispatchAction({kind: 'text', text});
  }

  protected handleInputSelect(source: InputSourceId): void {
    if (!this.requireConnectedTv()) return;
    this.updateActiveDisplay((state) => ({
      ...state,
      powerOn: true,
      inputSource: source,
      lastToast: `Switched input to ${source}`,
    }));
    void this.dispatchAction({kind: 'input', source});
  }

  private async disconnectActiveTv(): Promise<void> {
    await this.lanClient.disconnect();
    this.activeTv.set(null);
    this.connectionState.set('disconnected');
  }

  private requireConnectedTv(): boolean {
    if (!this.activeTv() || this.connectionState() === 'disconnected') {
      this.actionNotice.set('No Smart TV connected yet. Tap Scan to connect your Wi-Fi TV.');
      return false;
    }
    this.actionNotice.set(null);
    return true;
  }

  private async dispatchAction(
    action: Parameters<LanClientService['sendAction']>[0],
  ): Promise<void> {
    const res = await this.lanClient.sendAction(action);
    if (!res.ok) {
      this.connectionState.set('error');
      this.updateActiveDisplay((state) => ({
        ...state,
        lastToast: res.message,
      }));
    }
  }

  private updateActiveDisplay(updater: (current: TvDisplayState) => TvDisplayState): void {
    const tvId = this.activeTv()?.id;
    if (!tvId) return;
    this.tvDisplayById.update((map) => {
      const current = map[tvId] ?? createInitialDisplayState();
      return {
        ...map,
        [tvId]: updater(current),
      };
    });
  }

  private restoreTheme(): void {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      const dark = saved !== 'light';
      this.isDarkTheme.set(dark);
      this.applyThemeClass(dark);
    } catch {
      this.applyThemeClass(true);
    }
  }

  private applyThemeClass(dark: boolean): void {
    if (!isPlatformBrowser(this.platformId)) return;
    const root = document.documentElement;
    if (dark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }

  private restoreSavedTvs(): void {
    try {
      const raw = localStorage.getItem(SAVED_TVS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as DiscoveredTv[];
        if (Array.isArray(parsed)) {
          this.savedTvs.set(parsed);
        }
      }
    } catch {
      // Ignore malformed localStorage entries.
    }
  }

  private persistSavedTvs(list: DiscoveredTv[]): void {
    if (isPlatformBrowser(this.platformId)) {
      try {
        localStorage.setItem(SAVED_TVS_STORAGE_KEY, JSON.stringify(list));
      } catch {
        // Ignore storage quota errors.
      }
    }
  }
}
