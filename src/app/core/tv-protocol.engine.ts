export type TvProtocolId =
  | 'androidTvAdb'
  | 'androidTvRemoteV2'
  | 'samsungTizen'
  | 'lgWebOs'
  | 'rokuEcp';

export type TvConnectionState =
  | 'disconnected'
  | 'scanning'
  | 'connecting'
  | 'paired'
  | 'pairingRequired'
  | 'connectedOffline'
  | 'error';

export type TvCommandId =
  | 'power'
  | 'inputSource'
  | 'settings'
  | 'dpadUp'
  | 'dpadDown'
  | 'dpadLeft'
  | 'dpadRight'
  | 'dpadSelect'
  | 'back'
  | 'home'
  | 'menu'
  | 'recents'
  | 'volumeUp'
  | 'volumeDown'
  | 'mute'
  | 'channelUp'
  | 'channelDown'
  | 'mediaPlay'
  | 'mediaPause'
  | 'mediaRewind'
  | 'mediaFastForward'
  | 'mediaNext'
  | 'mediaPrevious';

export type QuickAppId = 'youtube' | 'netflix' | 'primeVideo' | 'hotstar' | 'spotify';

export type InputSourceId = 'HDMI 1' | 'HDMI 2' | 'HDMI 3' | 'Live TV' | 'AV / USB';

export interface ProtocolMeta {
  id: TvProtocolId;
  label: string;
  shortLabel: string;
  port: number;
  transport: string;
  brands: string;
}

export type DeviceCategory = 'tv' | 'router' | 'computer' | 'mobile' | 'other';

export interface WifiConnectionInfo {
  environmentMode: 'nativeApk' | 'localHttp' | 'cloudHttps';
  ssid: string;
  deviceIp: string | null;
  gatewayIp: string | null;
  subnetPrefix: string | null;
  networkType: string;
  canScanLocally: boolean;
  reasonIfLimited: string | null;
}

export interface DiscoveredTv {
  id: string;
  name: string;
  ip: string;
  port: number;
  protocol: TvProtocolId;
  serviceType:
    | '_androidtvremote2._tcp'
    | '_googlecast._tcp'
    | '_adb-tls-connect._tcp'
    | 'ssdp'
    | 'arp'
    | 'manual';
  manufacturer: string;
  paired: boolean;
  clientKey?: string;
  isRemoteControllable?: boolean;
  deviceCategory?: DeviceCategory;
  openPorts?: number[];
  macAddress?: string;
}

export interface WirePacketLog {
  id: number;
  timestamp: string;
  protocol: TvProtocolId;
  endpoint: string;
  payload: string;
  actionLabel: string;
}

export interface TvDisplayState {
  powerOn: boolean;
  volume: number;
  muted: boolean;
  channel: number;
  inputSource: InputSourceId;
  activeApp: 'Home' | QuickAppId | 'Settings' | 'Live TV';
  focusedTileIndex: number;
  searchQuery: string;
  mediaPlaying: boolean;
  mediaPositionSec: number;
  lastToast: string;
  recentModalOpen: boolean;
  menuDrawerOpen: boolean;
}

export const PROTOCOL_CATALOG: Record<TvProtocolId, ProtocolMeta> = {
  androidTvAdb: {
    id: 'androidTvAdb',
    label: 'Android TV (ADB TCP :5555)',
    shortLabel: 'ADB :5555',
    port: 5555,
    transport: 'Raw TCP Socket (CNXN/OPEN)',
    brands: 'Sony, Xiaomi/Mi, TCL, OnePlus, Vu, Realme, Hisense',
  },
  androidTvRemoteV2: {
    id: 'androidTvRemoteV2',
    label: 'Android TV Remote v2 (:6466)',
    shortLabel: 'Remote v2 :6466',
    port: 6466,
    transport: 'TLS Protobuf Socket',
    brands: 'Google TV, Chromecast, Sony Bravia',
  },
  samsungTizen: {
    id: 'samsungTizen',
    label: 'Samsung Tizen (WS :8001)',
    shortLabel: 'Tizen WS :8001',
    port: 8001,
    transport: 'Local WebSocket JSON',
    brands: 'Samsung Smart TV (2016+)',
  },
  lgWebOs: {
    id: 'lgWebOs',
    label: 'LG WebOS (WS :3000)',
    shortLabel: 'WebOS WS :3000',
    port: 3000,
    transport: 'Local SSAP WebSocket',
    brands: 'LG OLED / NanoCell WebOS',
  },
  rokuEcp: {
    id: 'rokuEcp',
    label: 'Roku TV (ECP :8060)',
    shortLabel: 'Roku :8060',
    port: 8060,
    transport: 'Local HTTP ECP',
    brands: 'Roku TV, TCL Roku, Hisense Roku',
  },
};

export const QUICK_APP_CATALOG: {
  id: QuickAppId;
  label: string;
  androidPackage: string;
  tizenAppId: string;
  webOsAppId: string;
  accentHex: string;
  tagline: string;
}[] = [
  {
    id: 'youtube',
    label: 'YouTube',
    androidPackage: 'com.google.android.youtube.tv',
    tizenAppId: '111299001912',
    webOsAppId: 'youtube.leanback.v4',
    accentHex: '#EF4444',
    tagline: '4K HDR Streaming & Live Channels',
  },
  {
    id: 'netflix',
    label: 'Netflix',
    androidPackage: 'com.netflix.ninja',
    tizenAppId: '3201907018807',
    webOsAppId: 'netflix',
    accentHex: '#E11D48',
    tagline: 'Dolby Vision Cinema Originals',
  },
  {
    id: 'primeVideo',
    label: 'Prime Video',
    androidPackage: 'com.amazon.amazonvideo.livingroom',
    tizenAppId: '3201910019365',
    webOsAppId: 'amazon',
    accentHex: '#38BDF8',
    tagline: 'Included Movies & Live Sports',
  },
  {
    id: 'hotstar',
    label: 'Hotstar',
    androidPackage: 'in.startv.hotstar',
    tizenAppId: '3201812017431',
    webOsAppId: 'in.startv.hotstar',
    accentHex: '#6366F1',
    tagline: 'Live Cricket, Movies & Specials',
  },
  {
    id: 'spotify',
    label: 'Spotify',
    androidPackage: 'com.spotify.tv.android',
    tizenAppId: '3201606009684',
    webOsAppId: 'spotify-beehive',
    accentHex: '#10B981',
    tagline: 'Lossless Living Room Audio',
  },
];

export function createInitialDisplayState(): TvDisplayState {
  return {
    powerOn: true,
    volume: 28,
    muted: false,
    channel: 104,
    inputSource: 'HDMI 1',
    activeApp: 'Home',
    focusedTileIndex: 0,
    searchQuery: '',
    mediaPlaying: true,
    mediaPositionSec: 412,
    lastToast: 'Ready for local Wi-Fi commands',
    recentModalOpen: false,
    menuDrawerOpen: false,
  };
}

export function isValidIpv4(ip: string): boolean {
  const trimmed = ip.trim();
  const regex =
    /^((25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/;
  return regex.test(trimmed);
}

export function extractSubnetPrefix(localIp: string): string {
  if (!isValidIpv4(localIp)) return '192.168.1.';
  const parts = localIp.trim().split('.');
  return `${parts[0]}.${parts[1]}.${parts[2]}.`;
}

export function isPrivateLanIpv4(ip: string): boolean {
  const trimmed = ip.trim();
  return (
    trimmed.startsWith('192.168.') ||
    trimmed.startsWith('10.') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(trimmed)
  );
}

export function parsePrivateSubnetInput(input: string): string | null {
  const clean = input.trim().replace(/\.$/, '');
  if (!clean) return null;
  if (isValidIpv4(clean)) {
    return isPrivateLanIpv4(clean) ? extractSubnetPrefix(clean) : null;
  }
  const threeOctets = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(clean);
  if (threeOctets) {
    const candidate = `${threeOctets[1]}.${threeOctets[2]}.${threeOctets[3]}.1`;
    if (isValidIpv4(candidate) && isPrivateLanIpv4(candidate)) {
      return `${threeOctets[1]}.${threeOctets[2]}.${threeOctets[3]}.`;
    }
  }
  return null;
}

const ANDROID_KEYCODES: Record<TvCommandId, number> = {
  power: 26,
  inputSource: 178,
  settings: 176,
  dpadUp: 19,
  dpadDown: 20,
  dpadLeft: 21,
  dpadRight: 22,
  dpadSelect: 23,
  back: 4,
  home: 3,
  menu: 82,
  recents: 187,
  volumeUp: 24,
  volumeDown: 25,
  mute: 164,
  channelUp: 166,
  channelDown: 167,
  mediaPlay: 126,
  mediaPause: 127,
  mediaRewind: 89,
  mediaFastForward: 90,
  mediaNext: 87,
  mediaPrevious: 88,
};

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

const WEBOS_URIS: Partial<Record<TvCommandId, string>> = {
  power: 'ssap://system/turnOff',
  volumeUp: 'ssap://audio/volumeUp',
  volumeDown: 'ssap://audio/volumeDown',
  mute: 'ssap://audio/setMute',
  channelUp: 'ssap://tv/channelUp',
  channelDown: 'ssap://tv/channelDown',
  mediaPlay: 'ssap://media.controls/play',
  mediaPause: 'ssap://media.controls/pause',
  mediaRewind: 'ssap://media.controls/rewind',
  mediaFastForward: 'ssap://media.controls/fastForward',
  home: 'ssap://system.launcher/launch',
  settings: 'ssap://system.launcher/launch',
};

export function formatWirePacket(
  protocol: TvProtocolId,
  ip: string,
  action:
    | { kind: 'command'; command: TvCommandId }
    | { kind: 'text'; text: string }
    | { kind: 'channel'; channel: number }
    | { kind: 'app'; app: QuickAppId }
    | { kind: 'input'; source: InputSourceId },
): { endpoint: string; payload: string } {
  const port = PROTOCOL_CATALOG[protocol].port;

  if (protocol === 'androidTvAdb') {
    const endpoint = `tcp://${ip}:${port}`;
    switch (action.kind) {
      case 'command':
        return {
          endpoint,
          payload: `OPEN shell:input keyevent ${ANDROID_KEYCODES[action.command]}`,
        };
      case 'text':
        return {
          endpoint,
          payload: `OPEN shell:input text "${action.text.replace(/ /g, '%s')}"`,
        };
      case 'channel':
        return {
          endpoint,
          payload: `OPEN shell:input text "${action.channel}" && input keyevent 23`,
        };
      case 'app': {
        const pkg = QUICK_APP_CATALOG.find((a) => a.id === action.app)?.androidPackage ?? '';
        return {
          endpoint,
          payload: `OPEN shell:monkey -p ${pkg} -c android.intent.category.LEANBACK_LAUNCHER 1`,
        };
      }
      case 'input':
        return {
          endpoint,
          payload: `OPEN shell:input keyevent 178 # ${action.source}`,
        };
    }
  }

  if (protocol === 'androidTvRemoteV2') {
    const endpoint = `tls://${ip}:${port}`;
    switch (action.kind) {
      case 'command':
        return {
          endpoint,
          payload: `RemoteKeyInject { key_code: ${ANDROID_KEYCODES[action.command]}, direction: SHORT }`,
        };
      case 'text':
        return {
          endpoint,
          payload: `RemoteImeBatchEdit { text: "${action.text}" }`,
        };
      case 'channel':
        return {
          endpoint,
          payload: `RemoteKeyInject Sequence("${action.channel}" + ENTER)`,
        };
      case 'app':
        return {
          endpoint,
          payload: `RemoteAppLinkLaunchRequest { app_link: "${action.app}" }`,
        };
      case 'input':
        return {
          endpoint,
          payload: `RemoteKeyInject { key_code: 178, source: "${action.source}" }`,
        };
    }
  }

  if (protocol === 'samsungTizen') {
    const endpoint = `ws://${ip}:${port}/api/v2/channels/samsung.remote.control`;
    switch (action.kind) {
      case 'command':
        return {
          endpoint,
          payload: JSON.stringify({
            method: 'ms.remote.control',
            params: { Cmd: 'Click', DataOfCmd: TIZEN_KEYS[action.command] },
          }),
        };
      case 'text':
        return {
          endpoint,
          payload: JSON.stringify({
            method: 'ms.remote.control',
            params: { Cmd: action.text, TypeOfRemote: 'SendInputString' },
          }),
        };
      case 'channel':
        return {
          endpoint,
          payload: JSON.stringify({
            method: 'ms.remote.control',
            params: { Cmd: 'Click', DataOfCmd: `CH_${action.channel}` },
          }),
        };
      case 'app': {
        const appId = QUICK_APP_CATALOG.find((a) => a.id === action.app)?.tizenAppId ?? '';
        return {
          endpoint,
          payload: JSON.stringify({
            method: 'ms.channel.emit',
            params: { event: 'ed.apps.launch', data: { appId } },
          }),
        };
      }
      case 'input':
        return {
          endpoint,
          payload: JSON.stringify({
            method: 'ms.remote.control',
            params: { Cmd: 'Click', DataOfCmd: 'KEY_SOURCE', target: action.source },
          }),
        };
    }
  }

  if (protocol === 'rokuEcp') {
    const endpoint = `http://${ip}:${port}`;
    switch (action.kind) {
      case 'command':
        return {
          endpoint,
          payload: `POST /keypress/${action.command}`,
        };
      case 'text':
        return {
          endpoint,
          payload: `POST /keypress/Lit_${encodeURIComponent(action.text)}`,
        };
      case 'channel':
        return {
          endpoint,
          payload: `POST /launch/tvinput.dtv?ch=${action.channel}`,
        };
      case 'app':
        return {
          endpoint,
          payload: `POST /launch/${action.app}`,
        };
      case 'input':
        return {
          endpoint,
          payload: `POST /keypress/InputTuner # ${action.source}`,
        };
    }
  }

  // LG WebOS SSAP
  const endpoint = `ws://${ip}:${port}`;
  switch (action.kind) {
    case 'command': {
      const uri = WEBOS_URIS[action.command] ?? 'ssap://com.webos.service.networkinput/sendButton';
      return {
        endpoint,
        payload: JSON.stringify({ type: 'request', uri, command: action.command }),
      };
    }
    case 'text':
      return {
        endpoint,
        payload: JSON.stringify({
          type: 'request',
          uri: 'ssap://com.webos.service.ime/insertText',
          payload: { text: action.text },
        }),
      };
    case 'channel':
      return {
        endpoint,
        payload: JSON.stringify({
          type: 'request',
          uri: 'ssap://tv/openChannel',
          payload: { channelNumber: String(action.channel) },
        }),
      };
    case 'app': {
      const webOsId = QUICK_APP_CATALOG.find((a) => a.id === action.app)?.webOsAppId ?? '';
      return {
        endpoint,
        payload: JSON.stringify({
          type: 'request',
          uri: 'ssap://system.launcher/launch',
          payload: { id: webOsId },
        }),
      };
    }
    case 'input':
      return {
        endpoint,
        payload: JSON.stringify({
          type: 'request',
          uri: 'ssap://tv/switchInput',
          payload: { inputId: action.source },
        }),
      };
  }
}

export function applyCommandToDisplay(
  state: TvDisplayState,
  command: TvCommandId,
): TvDisplayState {
  if (command === 'power') {
    const nextPower = !state.powerOn;
    return {
      ...state,
      powerOn: nextPower,
      recentModalOpen: false,
      menuDrawerOpen: false,
      lastToast: nextPower ? 'TV Powered On' : 'TV Standby',
    };
  }

  if (!state.powerOn) {
    return {
      ...state,
      lastToast: 'TV is in Standby — press Power to wake',
    };
  }

  switch (command) {
    case 'volumeUp':
      return {
        ...state,
        muted: false,
        volume: Math.min(100, state.volume + 4),
        lastToast: `Volume ${Math.min(100, state.volume + 4)}`,
      };
    case 'volumeDown':
      return {
        ...state,
        muted: false,
        volume: Math.max(0, state.volume - 4),
        lastToast: `Volume ${Math.max(0, state.volume - 4)}`,
      };
    case 'mute':
      return {
        ...state,
        muted: !state.muted,
        lastToast: !state.muted ? 'Audio Muted' : `Volume ${state.volume}`,
      };
    case 'channelUp':
      return {
        ...state,
        activeApp: 'Live TV',
        channel: state.channel + 1,
        lastToast: `Channel ${state.channel + 1}`,
      };
    case 'channelDown':
      return {
        ...state,
        activeApp: 'Live TV',
        channel: Math.max(1, state.channel - 1),
        lastToast: `Channel ${Math.max(1, state.channel - 1)}`,
      };
    case 'dpadLeft':
      return {
        ...state,
        focusedTileIndex: (state.focusedTileIndex + 4) % 5,
        lastToast: 'Focus moved Left',
      };
    case 'dpadRight':
      return {
        ...state,
        focusedTileIndex: (state.focusedTileIndex + 1) % 5,
        lastToast: 'Focus moved Right',
      };
    case 'dpadUp':
      return {
        ...state,
        focusedTileIndex: Math.max(0, state.focusedTileIndex - 1),
        lastToast: 'Focus moved Up',
      };
    case 'dpadDown':
      return {
        ...state,
        focusedTileIndex: Math.min(4, state.focusedTileIndex + 1),
        lastToast: 'Focus moved Down',
      };
    case 'dpadSelect': {
      const selectedApp = QUICK_APP_CATALOG[state.focusedTileIndex]?.id ?? 'youtube';
      return {
        ...state,
        activeApp: state.activeApp === 'Home' ? selectedApp : state.activeApp,
        recentModalOpen: false,
        lastToast:
          state.activeApp === 'Home'
            ? `Opened ${QUICK_APP_CATALOG[state.focusedTileIndex]?.label}`
            : 'OK / Select confirmed',
      };
    }
    case 'home':
      return {
        ...state,
        activeApp: 'Home',
        recentModalOpen: false,
        menuDrawerOpen: false,
        lastToast: 'Returned to TV Home',
      };
    case 'back':
      return {
        ...state,
        activeApp: state.recentModalOpen || state.menuDrawerOpen ? state.activeApp : 'Home',
        recentModalOpen: false,
        menuDrawerOpen: false,
        lastToast: 'Back',
      };
    case 'settings':
      return {
        ...state,
        activeApp: 'Settings',
        recentModalOpen: false,
        menuDrawerOpen: false,
        lastToast: 'Opened TV System Settings',
      };
    case 'menu':
      return {
        ...state,
        menuDrawerOpen: !state.menuDrawerOpen,
        recentModalOpen: false,
        lastToast: !state.menuDrawerOpen ? 'App Drawer Opened' : 'App Drawer Closed',
      };
    case 'recents':
      return {
        ...state,
        recentModalOpen: !state.recentModalOpen,
        menuDrawerOpen: false,
        lastToast: !state.recentModalOpen ? 'Recent Apps Switcher' : 'Closed Recents',
      };
    case 'mediaPlay':
      return { ...state, mediaPlaying: true, lastToast: 'Playback Resumed' };
    case 'mediaPause':
      return { ...state, mediaPlaying: false, lastToast: 'Playback Paused' };
    case 'mediaRewind':
      return {
        ...state,
        mediaPositionSec: Math.max(0, state.mediaPositionSec - 15),
        lastToast: 'Rewind -15s',
      };
    case 'mediaFastForward':
      return {
        ...state,
        mediaPositionSec: state.mediaPositionSec + 15,
        lastToast: 'Fast-Forward +15s',
      };
    case 'mediaNext':
      return { ...state, mediaPositionSec: 0, mediaPlaying: true, lastToast: 'Next Item' };
    case 'mediaPrevious':
      return { ...state, mediaPositionSec: 0, mediaPlaying: true, lastToast: 'Previous Item' };
    case 'inputSource':
      return { ...state, lastToast: `Input: ${state.inputSource}` };
  }
}

export function swipeDeltaToCommand(dx: number, dy: number): TvCommandId | null {
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);
  if (Math.hypot(dx, dy) < 24) return null;
  if (absX > absY) {
    return dx > 0 ? 'dpadRight' : 'dpadLeft';
  }
  return dy > 0 ? 'dpadDown' : 'dpadUp';
}
