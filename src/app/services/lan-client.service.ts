import {Injectable, PLATFORM_ID, inject} from '@angular/core';
import {isPlatformBrowser} from '@angular/common';

import {
  DiscoveredTv,
  InputSourceId,
  QUICK_APP_CATALOG,
  QuickAppId,
  TvCommandId,
  WifiConnectionInfo,
  extractSubnetPrefix,
  isPrivateLanIpv4,
  isValidIpv4,
  parsePrivateSubnetInput,
} from '../core/tv-protocol.engine';

export interface ScanEnvironmentReport {
  devices: DiscoveredTv[];
  wifiInfo: WifiConnectionInfo;
  detectedSubnets: string[];
  browserSubnet: string | null;
  mixedContentBlocked: boolean;
  isHostedCloudEnvironment: boolean;
}

export type LanActionPayload =
  | {kind: 'command'; command: TvCommandId}
  | {kind: 'text'; text: string}
  | {kind: 'channel'; channel: number}
  | {kind: 'app'; app: QuickAppId}
  | {kind: 'input'; source: InputSourceId};

interface NativeAndroidRemoteBridge {
  getWifiInfoJson?: () => string;
  scanLanJson?: (subnetPrefix: string) => string;
  connectTvJson?: (deviceJson: string) => string;
  sendActionJson?: (actionJson: string) => string;
  disconnectTv?: () => void;
}

interface NetworkInfoBrowser extends Navigator {
  connection?: {
    type?: string;
    effectiveType?: string;
  };
}

declare global {
  interface Window {
    AndroidRemoteBridge?: NativeAndroidRemoteBridge;
    Capacitor?: {isNativePlatform?: () => boolean};
  }
}

const TIZEN_KEYS: Record<TvCommandId, string> = {
  power: 'KEY_POWER',
  inputSource: 'KEY_SOURCE',
  settings: 'KEY_TOOLS',
  dpadUp: 'KEY_UP',
  dpadDown: 'KEY_DOWN',
  dpadLeft: 'KEY_LEFT',
  dpadRight: 'KEY_RIGHT',
  dpadSelect: 'KEY_ENTER',
  back: 'KEY_RETURN',
  home: 'KEY_HOME',
  menu: 'KEY_MENU',
  recents: 'KEY_APPS',
  volumeUp: 'KEY_VOLUP',
  volumeDown: 'KEY_VOLDOWN',
  mute: 'KEY_MUTE',
  channelUp: 'KEY_CHUP',
  channelDown: 'KEY_CHDOWN',
  mediaPlay: 'KEY_PLAY',
  mediaPause: 'KEY_PAUSE',
  mediaRewind: 'KEY_REWIND',
  mediaFastForward: 'KEY_FF',
  mediaNext: 'KEY_FF_',
  mediaPrevious: 'KEY_REWIND_',
};

const ROKU_KEYS: Partial<Record<TvCommandId, string>> = {
  power: 'PowerOff',
  inputSource: 'InputTuner',
  dpadUp: 'Up',
  dpadDown: 'Down',
  dpadLeft: 'Left',
  dpadRight: 'Right',
  dpadSelect: 'Select',
  back: 'Back',
  home: 'Home',
  menu: 'Info',
  volumeUp: 'VolumeUp',
  volumeDown: 'VolumeDown',
  mute: 'VolumeMute',
  mediaPlay: 'Play',
  mediaPause: 'Play',
  mediaRewind: 'Rev',
  mediaFastForward: 'Fwd',
};

@Injectable({providedIn: 'root'})
export class LanClientService {
  private readonly platformId = inject(PLATFORM_ID);
  private directWs: WebSocket | null = null;
  private directDeviceId: string | null = null;
  private directRokuIp: string | null = null;
  private nativeConnectedId: string | null = null;
  private backendDeviceId: string | null = null;
  private lgSeq = 1;
  private lgMuted = false;

  private getNativeBridge(): NativeAndroidRemoteBridge | null {
    if (!isPlatformBrowser(this.platformId)) return null;
    return window.AndroidRemoteBridge ?? null;
  }

  private isAndroidWebViewUa(): boolean {
    if (!isPlatformBrowser(this.platformId)) return false;
    const ua = navigator.userAgent || '';
    return /; wv\b/i.test(ua) || (/Android/i.test(ua) && /Version\/\d/i.test(ua));
  }

  private isCapacitorOrApkWebView(): boolean {
    if (!isPlatformBrowser(this.platformId)) return false;
    const proto = window.location.protocol;
    const host = window.location.hostname;
    const win = window as Window & {cordova?: unknown};
    return (
      Boolean(this.getNativeBridge()) ||
      Boolean(window.Capacitor?.isNativePlatform?.()) ||
      Boolean(win.cordova) ||
      proto === 'capacitor:' ||
      proto === 'ionic:' ||
      proto === 'app:' ||
      proto === 'content:' ||
      proto === 'file:' ||
      host === 'appassets.androidplatform.net'
    );
  }

  /**
   * Collects device Wi-Fi details from Android Bridge, WebRTC ICE, Browser Network API, and local backend.
   */
  async inspectDeviceWifi(manualSubnetOrIp?: string): Promise<WifiConnectionInfo> {
    if (!isPlatformBrowser(this.platformId)) {
      return {
        environmentMode: 'localHttp',
        ssid: 'SSR Server',
        deviceIp: null,
        gatewayIp: null,
        subnetPrefix: null,
        networkType: 'unknown',
        canScanLocally: false,
        reasonIfLimited: null,
      };
    }

    const nav = navigator as NetworkInfoBrowser;
    const netType = nav.connection?.type || nav.connection?.effectiveType || 'browser';

    // 1. Check Native Android APK WebView Bridge first
    const nativeBridge = this.getNativeBridge();
    if (nativeBridge?.getWifiInfoJson) {
      try {
        const nativeInfo = JSON.parse(nativeBridge.getWifiInfoJson()) as Partial<WifiConnectionInfo>;
        const prefix =
          parsePrivateSubnetInput(manualSubnetOrIp ?? '') ??
          nativeInfo.subnetPrefix ??
          (nativeInfo.deviceIp ? extractSubnetPrefix(nativeInfo.deviceIp) : null);
        return {
          environmentMode: 'nativeApk',
          ssid: nativeInfo.ssid || 'Android Wi-Fi',
          deviceIp: nativeInfo.deviceIp ?? null,
          gatewayIp: nativeInfo.gatewayIp ?? (prefix ? `${prefix}1` : null),
          subnetPrefix: prefix,
          networkType: 'wifi',
          canScanLocally: true,
          reasonIfLimited: null,
        };
      } catch {
        // Fall through to browser inspection
      }
    }

    const browserIp = await this.detectBrowserLocalIpv4();
    let backendIps: string[] = [];
    let backendSubnets: string[] = [];
    let backendIsPrivateLan = false;

    try {
      const infoResp = await fetch('/api/lan/info');
      if (infoResp.ok) {
        const info = (await infoResp.json()) as {
          isPrivateLan: boolean;
          localIps: string[];
          subnets: string[];
        };
        backendIsPrivateLan = info.isPrivateLan;
        backendIps = info.localIps ?? [];
        backendSubnets = info.subnets ?? [];
      }
    } catch {
      // Static APK bundle has no Node backend; expected
    }

    const isHttpsOrigin = window.location.protocol === 'https:';
    const host = window.location.hostname;
    const port = window.location.port;
    const isLocalHostOrigin =
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === 'appassets.androidplatform.net' ||
      isPrivateLanIpv4(host) ||
      this.isCapacitorOrApkWebView();

    const parsedManual = parsePrivateSubnetInput(manualSubnetOrIp ?? '');
    const detectedIp = browserIp ?? backendIps[0] ?? (isPrivateLanIpv4(host) ? host : null);
    const detectedPrefix =
      parsedManual ??
      (detectedIp ? extractSubnetPrefix(detectedIp) : null) ??
      backendSubnets[0] ??
      null;

    const isApkLocalhost =
      (host === 'localhost' || host === '127.0.0.1') &&
      !backendIsPrivateLan &&
      port !== '3000' &&
      (this.isAndroidWebViewUa() || window.location.protocol !== 'http:');

    const isApkContainer = this.isCapacitorOrApkWebView() || isApkLocalhost;
    const mixedContentBlocked = isHttpsOrigin && !isLocalHostOrigin;
    const environmentMode: WifiConnectionInfo['environmentMode'] = isApkContainer
      ? 'nativeApk'
      : isLocalHostOrigin && !mixedContentBlocked
        ? 'localHttp'
        : 'cloudHttps';

    const canScanLocally =
      environmentMode === 'nativeApk' ||
      (!mixedContentBlocked && (backendIsPrivateLan || Boolean(detectedPrefix)));

    let reasonIfLimited: string | null = null;
    if (environmentMode === 'cloudHttps' && this.isAndroidWebViewUa()) {
      reasonIfLimited =
        'This APK wrapped the remote https:// preview URL instead of the offline www/ bundle. Re-build the APK from the www/ ZIP (or load http://YOUR_PC_IP:3000) for direct Wi-Fi TV control.';
    } else if (environmentMode === 'cloudHttps') {
      reasonIfLimited =
        'Cloud HTTPS preview runs on a remote server, not your home Wi-Fi router. To scan and control TVs on your Wi-Fi, convert the built www/ ZIP to an Android APK or run locally on http://YOUR_PC_IP:3000.';
    } else if (!detectedPrefix && (environmentMode === 'localHttp' || environmentMode === 'nativeApk')) {
      reasonIfLimited =
        'Phone Wi-Fi IP was not exposed automatically. Enter your phone or router Wi-Fi IP below (e.g. 192.168.1.10) to scan that subnet.';
    }

    return {
      environmentMode,
      ssid:
        environmentMode === 'cloudHttps'
          ? 'Cloud HTTPS (Isolated)'
          : environmentMode === 'nativeApk'
            ? 'APK Local Wi-Fi'
            : netType === 'wifi'
              ? 'Connected Wi-Fi LAN'
              : 'Local Wi-Fi / LAN',
      deviceIp: detectedIp,
      gatewayIp: detectedPrefix ? `${detectedPrefix}1` : null,
      subnetPrefix: detectedPrefix,
      networkType: netType,
      canScanLocally,
      reasonIfLimited,
    };
  }

  /**
   * Scans ALL same-Wi-Fi devices (Smart TVs + other LAN devices) without ever returning fake TVs.
   */
  async scanSameWifi(manualSubnetOrIp?: string): Promise<ScanEnvironmentReport> {
    const wifiInfo = await this.inspectDeviceWifi(manualSubnetOrIp);
    if (!isPlatformBrowser(this.platformId)) {
      return {
        devices: [],
        wifiInfo,
        detectedSubnets: [],
        browserSubnet: null,
        mixedContentBlocked: false,
        isHostedCloudEnvironment: false,
      };
    }

    const parsedManual = parsePrivateSubnetInput(manualSubnetOrIp ?? '');
    const targetSubnet = parsedManual ?? wifiInfo.subnetPrefix ?? undefined;
    const merged = new Map<string, DiscoveredTv>();

    const mergeDevice = (tv: DiscoveredTv) => {
      const existing = merged.get(tv.ip);
      if (!existing) {
        merged.set(tv.ip, tv);
        return;
      }
      if (tv.isRemoteControllable && !existing.isRemoteControllable) {
        merged.set(tv.ip, tv);
      }
    };

    // 1. Native Android APK Bridge scan (full ARP + mDNS + SSDP + TCP sweep directly on phone Wi-Fi)
    const nativeBridge = this.getNativeBridge();
    if (nativeBridge?.scanLanJson) {
      try {
        const raw = nativeBridge.scanLanJson(targetSubnet ?? '');
        const nativeDevices = JSON.parse(raw) as DiscoveredTv[];
        for (const d of nativeDevices) mergeDevice(d);
      } catch {
        // Ignore bridge parse error
      }
    }

    // 2. Backend Node LAN scanner (ARP + SSDP + mDNS + TCP sweep when running on local Wi-Fi Node server)
    let backendSubnets: string[] = [];
    if (!this.isCapacitorOrApkWebView()) {
      try {
        const resp = await fetch('/api/lan/scan', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({subnet: targetSubnet}),
        });
        if (resp.ok) {
          const data = (await resp.json()) as {
            devices: DiscoveredTv[];
            network: {isPrivateLan: boolean; subnets: string[]};
          };
          backendSubnets = data.network?.subnets ?? [];
          for (const tv of data.devices ?? []) {
            mergeDevice(tv);
          }
        }
      } catch {
        // Static APK build has no /api/lan/scan backend
      }
    }

    // 3. Direct browser/WebView LAN HTTP probe (works on local http:// or Android APK without server)
    const mixedContentBlocked = wifiInfo.environmentMode === 'cloudHttps';
    if (!mixedContentBlocked && targetSubnet) {
      const directFound = await this.probeBrowserSubnet(targetSubnet);
      for (const dev of directFound) {
        mergeDevice(dev);
      }
    }

    const sorted = Array.from(merged.values()).sort((a, b) => {
      const remoteDiff =
        Number(Boolean(b.isRemoteControllable !== false)) -
        Number(Boolean(a.isRemoteControllable !== false));
      if (remoteDiff !== 0) return remoteDiff;
      return a.name.localeCompare(b.name);
    });

    const allSubnets = Array.from(
      new Set([...backendSubnets, ...(targetSubnet ? [targetSubnet] : [])]),
    );

    return {
      devices: sorted,
      wifiInfo,
      detectedSubnets: allSubnets,
      browserSubnet: wifiInfo.subnetPrefix,
      mixedContentBlocked,
      isHostedCloudEnvironment: wifiInfo.environmentMode === 'cloudHttps',
    };
  }

  /**
   * Connects to a real Smart TV over native APK bridge, direct browser WebSocket/ECP, or local Express socket bridge.
   */
  async connect(device: DiscoveredTv): Promise<{
    status: 'connectedOffline' | 'pairingRequired' | 'error';
    device: DiscoveredTv;
    message: string;
  }> {
    await this.disconnect();

    if (!isValidIpv4(device.ip)) {
      return {
        status: 'error',
        device,
        message: 'Enter a valid local IPv4 address (e.g. 192.168.1.45).',
      };
    }

    // 1. Native Android APK Bridge (handles ADB :5555, Remote v2 :6466, Tizen, WebOS, Roku directly on Android)
    const nativeBridge = this.getNativeBridge();
    if (nativeBridge?.connectTvJson) {
      try {
        const res = JSON.parse(nativeBridge.connectTvJson(JSON.stringify(device))) as {
          status: 'connectedOffline' | 'pairingRequired' | 'error';
          message: string;
        };
        if (res.status === 'connectedOffline' || res.status === 'pairingRequired') {
          this.nativeConnectedId = device.id;
        }
        return {
          status: res.status,
          device: {...device, paired: res.status === 'connectedOffline', isRemoteControllable: true},
          message: res.message,
        };
      } catch {
        // Fall through
      }
    }

    // 2. Direct Browser / WebView HTTP & WebSocket (enabled on local HTTP AND all APK WebViews including https://localhost or WebViewAssetLoader)
    const allowDirectWebViewTransport =
      isPlatformBrowser(this.platformId) &&
      (window.location.protocol !== 'https:' ||
        this.isCapacitorOrApkWebView() ||
        window.location.hostname === 'localhost' ||
        window.location.hostname === '127.0.0.1' ||
        this.isAndroidWebViewUa());

    if (allowDirectWebViewTransport) {
      if (device.protocol === 'samsungTizen' || device.protocol === 'lgWebOs') {
        const directResult = await this.connectDirectBrowserWebSocket(device);
        if (directResult.status !== 'error') {
          return directResult;
        }
      } else if (device.protocol === 'rokuEcp') {
        const rokuOk = await this.probeRokuHttp(device.ip);
        if (rokuOk) {
          this.directRokuIp = device.ip;
          return {
            status: 'connectedOffline',
            device: {...device, paired: true, isRemoteControllable: true},
            message: `Connected directly to Roku TV (${device.ip}:8060)`,
          };
        }
      }
    }

    // 3. Express LAN socket bridge (/api/lan/connect)
    if (!this.isCapacitorOrApkWebView()) {
      try {
        const resp = await fetch('/api/lan/connect', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({device}),
        });
        if (resp.ok) {
          const result = (await resp.json()) as {
            status: 'connectedOffline' | 'pairingRequired' | 'error';
            device?: DiscoveredTv;
            message: string;
          };
          if (result.status === 'connectedOffline' || result.status === 'pairingRequired') {
            this.backendDeviceId = result.device?.id ?? device.id;
          }
          return {
            status: result.status,
            device: result.device ?? device,
            message: result.message,
          };
        }
      } catch {
        // Network error
      }
    }

    const isCloud =
      isPlatformBrowser(this.platformId) &&
      window.location.protocol === 'https:' &&
      window.location.hostname !== 'localhost';

    return {
      status: 'error',
      device,
      message: isCloud
        ? `Cannot reach ${device.ip}:${device.port} from Cloud HTTPS preview. Run locally on your Wi-Fi or install as an Android APK to control your TV.`
        : `Unable to reach ${device.ip}:${device.port}. Confirm TV IP, same Wi-Fi SSID, and TV Remote/ADB permissions.`,
    };
  }

  async sendAction(action: LanActionPayload): Promise<{ok: boolean; message: string}> {
    const nativeBridge = this.getNativeBridge();
    if (this.nativeConnectedId && nativeBridge?.sendActionJson) {
      try {
        return JSON.parse(nativeBridge.sendActionJson(JSON.stringify(action))) as {
          ok: boolean;
          message: string;
        };
      } catch {
        return {ok: false, message: 'Android native bridge command failed.'};
      }
    }

    if (this.directWs && this.directWs.readyState === WebSocket.OPEN && this.directDeviceId) {
      return this.sendOverDirectWebSocket(action);
    }

    if (this.directRokuIp) {
      return this.sendOverDirectRoku(this.directRokuIp, action);
    }

    if (this.backendDeviceId) {
      try {
        const resp = await fetch('/api/lan/command', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({deviceId: this.backendDeviceId, action}),
        });
        if (resp.ok) {
          return (await resp.json()) as {ok: boolean; message: string};
        }
      } catch {
        return {ok: false, message: 'Lost connection to local TV socket.'};
      }
    }

    return {ok: false, message: 'No active TV socket connection.'};
  }

  async disconnect(): Promise<void> {
    if (this.nativeConnectedId) {
      this.getNativeBridge()?.disconnectTv?.();
      this.nativeConnectedId = null;
    }

    this.directRokuIp = null;

    if (this.directWs) {
      try {
        this.directWs.close();
      } catch {
        // ignore
      }
      this.directWs = null;
      this.directDeviceId = null;
    }

    if (this.backendDeviceId) {
      const id = this.backendDeviceId;
      this.backendDeviceId = null;
      try {
        await fetch('/api/lan/disconnect', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({deviceId: id}),
        });
      } catch {
        // ignore
      }
    }
  }

  private async probeRokuHttp(ip: string): Promise<boolean> {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 1400);
    try {
      await fetch(`http://${ip}:8060/query/device-info`, {mode: 'no-cors', signal: ctrl.signal});
      return true;
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  }

  private async sendOverDirectRoku(
    ip: string,
    action: LanActionPayload,
  ): Promise<{ok: boolean; message: string}> {
    const base = `http://${ip}:8060`;
    try {
      if (action.kind === 'command') {
        const key = ROKU_KEYS[action.command] ?? 'Select';
        await fetch(`${base}/keypress/${key}`, {method: 'POST', mode: 'no-cors'});
      } else if (action.kind === 'text') {
        for (const ch of action.text) {
          await fetch(`${base}/keypress/Lit_${encodeURIComponent(ch)}`, {
            method: 'POST',
            mode: 'no-cors',
          });
        }
      } else if (action.kind === 'app') {
        const ids: Record<QuickAppId, string> = {
          youtube: '837',
          netflix: '12',
          primeVideo: '13',
          hotstar: '291097',
          spotify: '22297',
        };
        await fetch(`${base}/launch/${ids[action.app] ?? '837'}`, {method: 'POST', mode: 'no-cors'});
      } else if (action.kind === 'channel') {
        await fetch(`${base}/launch/tvinput.dtv?ch=${action.channel}`, {
          method: 'POST',
          mode: 'no-cors',
        });
      } else if (action.kind === 'input') {
        await fetch(`${base}/keypress/InputTuner`, {method: 'POST', mode: 'no-cors'});
      }
      return {ok: true, message: 'Sent directly via Roku ECP'};
    } catch {
      return {ok: false, message: 'Roku ECP request failed.'};
    }
  }

  private async connectDirectBrowserWebSocket(device: DiscoveredTv): Promise<{
    status: 'connectedOffline' | 'pairingRequired' | 'error';
    device: DiscoveredTv;
    message: string;
  }> {
    return new Promise((resolve) => {
      const isSamsung = device.protocol === 'samsungTizen';
      const url = isSamsung
        ? `ws://${device.ip}:${device.port || 8001}/api/v2/channels/samsung.remote.control?name=${btoa('LAN Remote')}`
        : `ws://${device.ip}:${device.port || 3000}`;

      let settled = false;
      let ws: WebSocket;
      try {
        ws = new WebSocket(url);
      } catch {
        resolve({status: 'error', device, message: 'Browser blocked local WebSocket.'});
        return;
      }

      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          try {
            ws.close();
          } catch {
            // ignore
          }
          resolve({status: 'error', device, message: `Timed out connecting to ${device.ip}.`});
        }
      }, 2800);

      ws.onopen = () => {
        this.directWs = ws;
        this.directDeviceId = device.id;
        if (!isSamsung) {
          ws.send(
            JSON.stringify({
              type: 'register',
              id: `reg_${this.lgSeq++}`,
              payload: {
                forcePairing: false,
                pairingType: 'PROMPT',
                ...(device.clientKey ? {'client-key': device.clientKey} : {}),
                manifest: {
                  manifestVersion: 1,
                  appVersion: '1.0.0',
                  permissions: [
                    'LAUNCH',
                    'CONTROL_AUDIO',
                    'CONTROL_POWER',
                    'CONTROL_DISPLAY',
                    'CONTROL_INPUT_MEDIA_PLAYBACK',
                    'CONTROL_INPUT_TV',
                    'CONTROL_INPUT_TEXT',
                    'CONTROL_MOUSE_AND_KEYBOARD',
                  ],
                },
              },
            }),
          );
        }
      };

      ws.onmessage = (evt) => {
        if (settled) return;
        const text = String(evt.data ?? '');
        if (isSamsung && (text.includes('ms.channel.connect') || text.includes('ms.channel.ready'))) {
          settled = true;
          clearTimeout(timer);
          resolve({
            status: 'connectedOffline',
            device: {...device, paired: true, isRemoteControllable: true},
            message: `Connected directly to ${device.name}`,
          });
        } else if (isSamsung && text.includes('ms.channel.unauthorized')) {
          settled = true;
          clearTimeout(timer);
          resolve({
            status: 'pairingRequired',
            device: {...device, isRemoteControllable: true},
            message: 'Tap "Allow" on your Samsung TV screen to authorize remote control.',
          });
        } else if (!isSamsung && text.includes('registered')) {
          settled = true;
          clearTimeout(timer);
          resolve({
            status: 'connectedOffline',
            device: {...device, paired: true, isRemoteControllable: true},
            message: `Connected directly to ${device.name}`,
          });
        } else if (!isSamsung && text.includes('PROMPT')) {
          settled = true;
          clearTimeout(timer);
          resolve({
            status: 'pairingRequired',
            device: {...device, isRemoteControllable: true},
            message: 'Tap "Allow" on your LG TV screen to complete pairing.',
          });
        }
      };

      ws.onerror = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve({status: 'error', device, message: `Unable to open ws://${device.ip}`});
      };
    });
  }

  private sendOverDirectWebSocket(action: LanActionPayload): {ok: boolean; message: string} {
    const ws = this.directWs;
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      return {ok: false, message: 'WebSocket closed.'};
    }

    const isSamsung = ws.url.includes(':8001');
    if (isSamsung) {
      if (action.kind === 'command') {
        ws.send(
          JSON.stringify({
            method: 'ms.remote.control',
            params: {
              Cmd: 'Click',
              DataOfCmd: TIZEN_KEYS[action.command],
              Option: 'false',
              TypeOfRemote: 'SendRemoteKey',
            },
          }),
        );
      } else if (action.kind === 'text') {
        ws.send(
          JSON.stringify({
            method: 'ms.remote.control',
            params: {
              Cmd: btoa(action.text),
              DataOfCmd: 'base64',
              TypeOfRemote: 'SendInputString',
            },
          }),
        );
      } else if (action.kind === 'app') {
        const appId = QUICK_APP_CATALOG.find((a) => a.id === action.app)?.tizenAppId ?? '';
        ws.send(
          JSON.stringify({
            method: 'ms.channel.emit',
            params: {event: 'ed.apps.launch', to: 'host', data: {appId, action_type: 'DEEP_LINK'}},
          }),
        );
      }
      return {ok: true, message: 'Sent directly via Tizen WebSocket'};
    }

    const sendSsap = (uri: string, payload?: Record<string, unknown>) => {
      ws.send(
        JSON.stringify({
          id: `cmd_${this.lgSeq++}`,
          type: 'request',
          uri,
          ...(payload ? {payload} : {}),
        }),
      );
    };

    if (action.kind === 'command') {
      switch (action.command) {
        case 'power':
          sendSsap('ssap://system/turnOff');
          break;
        case 'volumeUp':
          sendSsap('ssap://audio/volumeUp');
          break;
        case 'volumeDown':
          sendSsap('ssap://audio/volumeDown');
          break;
        case 'mute':
          this.lgMuted = !this.lgMuted;
          sendSsap('ssap://audio/setMute', {mute: this.lgMuted});
          break;
        case 'channelUp':
          sendSsap('ssap://tv/channelUp');
          break;
        case 'channelDown':
          sendSsap('ssap://tv/channelDown');
          break;
        default:
          sendSsap('ssap://com.webos.service.networkinput/sendButton', {
            name: action.command.replace('dpad', '').toUpperCase(),
          });
      }
    } else if (action.kind === 'text') {
      sendSsap('ssap://com.webos.service.ime/insertText', {text: action.text, replace: 0});
    } else if (action.kind === 'app') {
      const webOsId = QUICK_APP_CATALOG.find((a) => a.id === action.app)?.webOsAppId ?? '';
      sendSsap('ssap://system.launcher/launch', {id: webOsId});
    }
    return {ok: true, message: 'Sent directly via WebOS SSAP'};
  }

  private async detectBrowserLocalIpv4(): Promise<string | null> {
    if (typeof RTCPeerConnection === 'undefined') return null;
    return new Promise((resolve) => {
      let done = false;
      const pc = new RTCPeerConnection({iceServers: []});
      const finish = (ip: string | null) => {
        if (done) return;
        done = true;
        try {
          pc.close();
        } catch {
          // ignore
        }
        resolve(ip);
      };

      const timer = setTimeout(() => finish(null), 900);
      pc.createDataChannel('lan-probe');
      pc.onicecandidate = (evt) => {
        const cand = evt.candidate?.candidate;
        if (!cand) return;
        const match = /(\d{1,3}(?:\.\d{1,3}){3})/.exec(cand);
        const ip = match?.[1];
        if (ip && isPrivateLanIpv4(ip)) {
          clearTimeout(timer);
          finish(ip);
        }
      };

      pc.createOffer()
        .then((offer) => pc.setLocalDescription(offer))
        .catch(() => {
          clearTimeout(timer);
          finish(null);
        });
    });
  }

  private async probeBrowserSubnet(prefix: string): Promise<DiscoveredTv[]> {
    const found: DiscoveredTv[] = [];
    const ips = Array.from({length: 254}, (_, i) => `${prefix}${i + 1}`);
    const batchSize = 24;

    for (let i = 0; i < ips.length; i += batchSize) {
      const batch = ips.slice(i, i + batchSize);
      const batchResults = await Promise.all(
        batch.map(async (ip): Promise<DiscoveredTv | null> => {
          const samsung = await this.fetchJsonTimeout<{device?: {name?: string; modelName?: string}}>(
            `http://${ip}:8001/api/v2/`,
            200,
          );
          if (samsung?.device) {
            return {
              id: `${ip}:8001`,
              name: samsung.device.name || `Samsung Smart TV (${ip})`,
              ip,
              port: 8001,
              protocol: 'samsungTizen',
              serviceType: 'ssdp',
              manufacturer: samsung.device.modelName || 'Samsung Tizen TV',
              paired: false,
              isRemoteControllable: true,
              deviceCategory: 'tv',
              openPorts: [8001],
            };
          }

          const cast = await this.fetchJsonTimeout<{name?: string}>(
            `http://${ip}:8008/setup/eureka_info`,
            200,
          );
          if (cast?.name) {
            return {
              id: `${ip}:5555`,
              name: cast.name,
              ip,
              port: 5555,
              protocol: 'androidTvAdb',
              serviceType: '_googlecast._tcp',
              manufacturer: 'Android TV / Google TV',
              paired: false,
              isRemoteControllable: true,
              deviceCategory: 'tv',
              openPorts: [8008],
            };
          }

          if (await this.probeHttpNoCors(`http://${ip}:8060/query/device-info`, 180)) {
            return {
              id: `${ip}:8060`,
              name: `Roku TV (${ip})`,
              ip,
              port: 8060,
              protocol: 'rokuEcp',
              serviceType: 'ssdp',
              manufacturer: 'Roku Smart TV',
              paired: false,
              isRemoteControllable: true,
              deviceCategory: 'tv',
              openPorts: [8060],
            };
          }

          if (await this.probeHttpNoCors(`http://${ip}:8001/api/v2/`, 180)) {
            return {
              id: `${ip}:8001`,
              name: `Samsung TV (${ip})`,
              ip,
              port: 8001,
              protocol: 'samsungTizen',
              serviceType: 'ssdp',
              manufacturer: 'Samsung Tizen TV',
              paired: false,
              isRemoteControllable: true,
              deviceCategory: 'tv',
              openPorts: [8001],
            };
          }

          if (ip.endsWith('.1')) {
            const routerAlive = await this.probeHttpNoCors(`http://${ip}:80/`, 250);
            if (routerAlive) {
              return {
                id: `${ip}:lan`,
                name: `Wi-Fi Router (${ip})`,
                ip,
                port: 80,
                protocol: 'androidTvAdb',
                serviceType: 'arp',
                manufacturer: 'Gateway / Router',
                paired: false,
                isRemoteControllable: false,
                deviceCategory: 'router',
                openPorts: [80],
              };
            }
          }

          return null;
        }),
      );

      for (const item of batchResults) {
        if (item) found.push(item);
      }
    }
    return found;
  }

  private async probeHttpNoCors(url: string, timeoutMs: number): Promise<boolean> {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      await fetch(url, {mode: 'no-cors', signal: ctrl.signal});
      return true;
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  }

  private async fetchJsonTimeout<T>(url: string, timeoutMs: number): Promise<T | null> {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, {signal: ctrl.signal});
      if (!res.ok) return null;
      return (await res.json()) as T;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }
}
