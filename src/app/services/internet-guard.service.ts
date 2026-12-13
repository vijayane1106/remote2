import {Injectable, OnDestroy, PLATFORM_ID, computed, inject, signal} from '@angular/core';
import {isPlatformBrowser} from '@angular/common';

import {
  InternetGuardPolicy,
  InternetGuardSnapshot,
  evaluateInternetGuard,
} from '../core/internet-guard.engine';
import {WifiConnectionInfo} from '../core/tv-protocol.engine';

const GUARD_POLICY_STORAGE_KEY = 'lan_remote_internet_guard_policy_v1';

@Injectable({providedIn: 'root'})
export class InternetGuardService implements OnDestroy {
  private readonly platformId = inject(PLATFORM_ID);

  readonly policy = signal<InternetGuardPolicy>('allowInternet');
  readonly navigatorOnline = signal<boolean>(true);
  readonly directInternetReachable = signal<boolean>(false);
  readonly wifiConnected = signal<boolean>(false);
  readonly isChecking = signal<boolean>(false);

  readonly snapshot = computed<InternetGuardSnapshot>(() =>
    evaluateInternetGuard({
      policy: this.policy(),
      navigatorOnline: this.navigatorOnline(),
      directInternetReachable: this.directInternetReachable(),
      wifiConnected: this.wifiConnected(),
    }),
  );

  private onlineListener: (() => void) | null = null;
  private offlineListener: (() => void) | null = null;

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      this.restorePolicy();
      this.navigatorOnline.set(navigator.onLine);
      this.onlineListener = () => {
        this.navigatorOnline.set(true);
        void this.refreshConnectivity();
      };
      this.offlineListener = () => {
        this.navigatorOnline.set(false);
        this.directInternetReachable.set(false);
        void this.refreshConnectivity();
      };
      window.addEventListener('online', this.onlineListener);
      window.addEventListener('offline', this.offlineListener);
    }
  }

  ngOnDestroy(): void {
    if (isPlatformBrowser(this.platformId)) {
      if (this.onlineListener) window.removeEventListener('online', this.onlineListener);
      if (this.offlineListener) window.removeEventListener('offline', this.offlineListener);
    }
  }

  setPolicy(nextPolicy: InternetGuardPolicy): void {
    this.policy.set(nextPolicy);
    if (isPlatformBrowser(this.platformId)) {
      try {
        localStorage.setItem(GUARD_POLICY_STORAGE_KEY, nextPolicy);
      } catch {
        // Ignore storage quota restrictions
      }
    }
    if (nextPolicy === 'stayOffline') {
      // Strictly stop treating external internet as active while blocked by guard
      this.directInternetReachable.set(false);
    } else {
      void this.refreshConnectivity();
    }
  }

  syncFromWifiInfo(info: WifiConnectionInfo | null): void {
    if (!info) return;
    const hasLocalLink =
      Boolean(info.deviceIp) ||
      Boolean(info.subnetPrefix) ||
      info.networkType === 'wifi' ||
      info.environmentMode === 'nativeApk';
    this.wifiConnected.set(hasLocalLink);
  }

  async refreshConnectivity(info?: WifiConnectionInfo | null): Promise<InternetGuardSnapshot> {
    if (info) {
      this.syncFromWifiInfo(info);
    }
    if (!isPlatformBrowser(this.platformId)) {
      return this.snapshot();
    }

    this.navigatorOnline.set(navigator.onLine);

    if (this.policy() === 'stayOffline') {
      this.directInternetReachable.set(false);
      return this.snapshot();
    }

    if (!navigator.onLine) {
      this.directInternetReachable.set(false);
      return this.snapshot();
    }

    this.isChecking.set(true);
    try {
      // Determine Wi-Fi / LAN vs Direct Internet without triggering failed console errors offline:
      const navConn = (navigator as Navigator & {connection?: {type?: string}}).connection;
      const netType = navConn?.type;
      if (netType === 'wifi' || netType === 'ethernet') {
        this.wifiConnected.set(true);
      }

      // Check lightweight same-origin health or navigation connectivity cleanly
      const isApkContainer =
        Boolean((window as Window & {AndroidRemoteBridge?: unknown}).AndroidRemoteBridge) ||
        Boolean((window as Window & {Capacitor?: {isNativePlatform?: () => boolean}}).Capacitor?.isNativePlatform?.()) ||
        window.location.protocol === 'file:' ||
        window.location.protocol === 'capacitor:' ||
        window.location.hostname === 'appassets.androidplatform.net' ||
        /; wv\b/i.test(navigator.userAgent);

      if (isApkContainer) {
        const reachable = await this.probeInternetCleanly();
        this.directInternetReachable.set(reachable);
      } else if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
        try {
          const ctrl = new AbortController();
          const t = setTimeout(() => ctrl.abort(), 1600);
          const res = await fetch('/api/lan/info', {method: 'GET', signal: ctrl.signal});
          clearTimeout(t);
          this.directInternetReachable.set(res.ok && navigator.onLine);
        } catch {
          this.directInternetReachable.set(false);
        }
      } else {
        this.directInternetReachable.set(navigator.onLine);
      }
    } finally {
      this.isChecking.set(false);
    }

    return this.snapshot();
  }

  private async probeInternetCleanly(): Promise<boolean> {
    if (!navigator.onLine) return false;
    // In local browser or APK WebView, verify whether DNS/internet responds cleanly via no-cors HEAD/GET fallback.
    // If offline Wi-Fi router has no WAN, fetch rejects cleanly and wifiOnly keeps status Green if Wi-Fi is connected.
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 1500);
    try {
      await fetch('https://www.gstatic.com/generate_204', {
        method: 'GET',
        mode: 'no-cors',
        cache: 'no-store',
        signal: ctrl.signal,
      });
      return true;
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  }

  private restorePolicy(): void {
    try {
      const saved = localStorage.getItem(GUARD_POLICY_STORAGE_KEY);
      if (saved === 'stayOffline' || saved === 'allowInternet') {
        this.policy.set(saved);
      }
    } catch {
      // Default remains allowInternet until user selects in startup menu
    }
  }
}
