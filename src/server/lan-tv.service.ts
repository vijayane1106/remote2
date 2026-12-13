import dns from 'node:dns/promises';
import dgram from 'node:dgram';
import {readFile} from 'node:fs/promises';
import net from 'node:net';
import os from 'node:os';
import tls from 'node:tls';

import {
  DeviceCategory,
  DiscoveredTv,
  InputSourceId,
  PROTOCOL_CATALOG,
  QUICK_APP_CATALOG,
  QuickAppId,
  TvCommandId,
  TvProtocolId,
  isValidIpv4,
} from '../app/core/tv-protocol.engine';

export interface LanNetworkInfo {
  isPrivateLan: boolean;
  localIps: string[];
  subnets: string[];
}

export interface ConnectResult {
  status: 'connectedOffline' | 'pairingRequired' | 'error';
  device?: DiscoveredTv;
  message: string;
  transport: 'backend-socket';
}

interface ActiveBackendSession {
  device: DiscoveredTv;
  protocol: TvProtocolId;
  ws?: WebSocket;
  tcpSocket?: net.Socket;
  tlsSocket?: tls.TLSSocket;
  adbStreamSeq: number;
  lgMsgSeq: number;
  lgMuted: boolean;
  clientKey?: string;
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

const activeSessions = new Map<string, ActiveBackendSession>();

export function getLanNetworkInfo(): LanNetworkInfo {
  const ifaces = os.networkInterfaces();
  const localIps: string[] = [];
  const subnetSet = new Set<string>();

  for (const entries of Object.values(ifaces)) {
    if (!entries) continue;
    for (const addr of entries) {
      if (addr.family === 'IPv4' && !addr.internal && isPrivateLanIp(addr.address)) {
        localIps.push(addr.address);
        const parts = addr.address.split('.');
        subnetSet.add(`${parts[0]}.${parts[1]}.${parts[2]}.`);
      }
    }
  }

  return {
    isPrivateLan: localIps.length > 0,
    localIps,
    subnets: Array.from(subnetSet),
  };
}

function isPrivateLanIp(ip: string): boolean {
  return (
    ip.startsWith('192.168.') ||
    ip.startsWith('10.') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(ip)
  );
}

/**
 * Performs real local Wi-Fi Smart TV discovery via:
 * 1. UDP SSDP M-SEARCH (239.255.255.250:1900)
 * 2. UDP mDNS PTR queries (224.0.0.251:5353)
 * 3. Fast parallel TCP port probes on private LAN subnets (no fake/mock TVs)
 */
export async function scanLocalNetworkTvs(customSubnetPrefix?: string): Promise<{
  devices: DiscoveredTv[];
  network: LanNetworkInfo;
}> {
  const network = getLanNetworkInfo();
  const discovered = new Map<string, DiscoveredTv>();

  const mergeDevice = (tv: DiscoveredTv) => {
    const existing = discovered.get(tv.ip);
    if (!existing) {
      discovered.set(tv.ip, tv);
      return;
    }
    // Keep remote-controllable TV metadata with higher priority over generic LAN host entries.
    if (tv.isRemoteControllable && !existing.isRemoteControllable) {
      discovered.set(tv.ip, {
        ...tv,
        macAddress: tv.macAddress ?? existing.macAddress,
      });
    } else if (existing.isRemoteControllable && tv.macAddress && !existing.macAddress) {
      discovered.set(tv.ip, {...existing, macAddress: tv.macAddress});
    }
  };

  // Only scan subnets that belong to real private LANs or explicitly supplied private subnet.
  const targetSubnets = new Set<string>(network.subnets);
  if (customSubnetPrefix && /^(\d{1,3}\.){3}$/.test(customSubnetPrefix)) {
    if (isPrivateLanIp(`${customSubnetPrefix}1`)) {
      targetSubnets.add(customSubnetPrefix);
    }
  }

  const tasks: Promise<void>[] = [];

  if (network.isPrivateLan) {
    tasks.push(
      readArpLanNeighbors(network.localIps).then((items) => {
        for (const item of items) mergeDevice(item);
      }),
    );
    tasks.push(
      discoverViaSsdp(1400).then((items) => {
        for (const tv of items) mergeDevice(tv);
      }),
    );
    tasks.push(
      discoverViaMdns(1200).then((items) => {
        for (const tv of items) mergeDevice(tv);
      }),
    );
  }

  for (const prefix of targetSubnets) {
    tasks.push(
      sweepSubnetForSmartTvs(prefix).then((items) => {
        for (const tv of items) mergeDevice(tv);
      }),
    );
  }

  await Promise.all(tasks);

  const sorted = Array.from(discovered.values()).sort((a, b) => {
    const remoteDiff = Number(Boolean(b.isRemoteControllable)) - Number(Boolean(a.isRemoteControllable));
    if (remoteDiff !== 0) return remoteDiff;
    return a.name.localeCompare(b.name);
  });

  return {
    devices: sorted,
    network,
  };
}

async function readArpLanNeighbors(selfIps: string[]): Promise<DiscoveredTv[]> {
  try {
    const raw = await readFile('/proc/net/arp', 'utf8');
    const lines = raw.split('\n').slice(1);
    const selfSet = new Set(selfIps);
    const candidates: {ip: string; mac: string}[] = [];

    for (const line of lines) {
      const cols = line.trim().split(/\s+/);
      if (cols.length < 4) continue;
      const ip = cols[0];
      const flags = cols[2];
      const mac = cols[3];
      if (
        flags !== '0x0' &&
        mac !== '00:00:00:00:00:00' &&
        isPrivateLanIp(ip) &&
        !selfSet.has(ip)
      ) {
        candidates.push({ip, mac});
      }
    }

    const enriched = await Promise.all(
      candidates.slice(0, 40).map(async ({ip, mac}): Promise<DiscoveredTv> => {
        const probed = await probeSingleHost(ip, 300, true);
        if (probed) {
          return {...probed, macAddress: mac};
        }
        const hostName = await reverseLookup(ip);
        return {
          id: `${ip}:lan`,
          name: hostName || (ip.endsWith('.1') ? `Wi-Fi Router (${ip})` : `Wi-Fi Device (${ip})`),
          ip,
          port: 0,
          protocol: 'androidTvAdb',
          serviceType: 'arp',
          manufacturer: 'Same Wi-Fi Device',
          paired: false,
          isRemoteControllable: false,
          deviceCategory: ip.endsWith('.1') ? 'router' : 'other',
          openPorts: [],
          macAddress: mac,
        };
      }),
    );
    return enriched;
  } catch {
    return [];
  }
}

async function reverseLookup(ip: string): Promise<string | null> {
  try {
    const names = await Promise.race([
      dns.reverse(ip),
      new Promise<string[]>((resolve) => setTimeout(() => resolve([]), 250)),
    ]);
    return names[0] ?? null;
  } catch {
    return null;
  }
}

async function discoverViaSsdp(timeoutMs: number): Promise<DiscoveredTv[]> {
  return new Promise((resolve) => {
    const socket = dgram.createSocket({type: 'udp4', reuseAddr: true});
    const foundLocations = new Map<string, {ip: string; location?: string; server: string}>();

    socket.on('error', () => {
      try {
        socket.close();
      } catch {
        // ignore
      }
      resolve([]);
    });

    socket.on('message', (msg, rinfo) => {
      if (!isPrivateLanIp(rinfo.address)) return;
      const text = msg.toString('utf8');
      const locMatch = /LOCATION:\s*(.+)/i.exec(text);
      const srvMatch = /SERVER:\s*(.+)/i.exec(text);
      const stMatch = /ST:\s*(.+)/i.exec(text);
      const usnMatch = /USN:\s*(.+)/i.exec(text);
      const combined = `${srvMatch?.[1] ?? ''} ${stMatch?.[1] ?? ''} ${usnMatch?.[1] ?? ''}`;

      const looksLikeTv =
        /samsung|tizen|webos|lg|bravia|sony|android|google|cast|dial|roku|tv|mediarenderer/i.test(
          combined,
        );
      if (looksLikeTv) {
        foundLocations.set(rinfo.address, {
          ip: rinfo.address,
          location: locMatch?.[1]?.trim(),
          server: combined.trim(),
        });
      }
    });

    socket.bind(0, () => {
      try {
        socket.setBroadcast(true);
        const searchTargets = [
          'urn:dial-multiscreen-org:service:dial:1',
          'urn:samsung.com:device:RemoteControlReceiver:1',
          'urn:lge-com:service:webos-second-screen:1',
          'roku:ecp',
        ];
        for (const st of searchTargets) {
          const payload = Buffer.from(
            `M-SEARCH * HTTP/1.1\r\nHOST: 239.255.255.250:1900\r\nMAN: "ssdp:discover"\r\nMX: 1\r\nST: ${st}\r\n\r\n`,
          );
          socket.send(payload, 1900, '239.255.255.250');
        }
      } catch {
        // ignore multicast send errors in restricted sandboxes
      }
    });

    setTimeout(async () => {
      try {
        socket.close();
      } catch {
        // ignore
      }
      const results: DiscoveredTv[] = [];
      for (const item of foundLocations.values()) {
        const enriched = await enrichDeviceMetadata(item.ip, item.location, item.server);
        if (enriched) results.push(enriched);
      }
      resolve(results);
    }, timeoutMs);
  });
}

async function discoverViaMdns(timeoutMs: number): Promise<DiscoveredTv[]> {
  return new Promise((resolve) => {
    const socket = dgram.createSocket({type: 'udp4', reuseAddr: true});
    const ips = new Map<string, string>();

    socket.on('error', () => {
      try {
        socket.close();
      } catch {
        // ignore
      }
      resolve([]);
    });

    socket.on('message', (msg, rinfo) => {
      if (!isPrivateLanIp(rinfo.address)) return;
      const printable = msg.toString('utf8').replace(/[^\x20-\x7E]/g, ' ');
      if (/androidtvremote2|googlecast|adb-tls-connect/i.test(printable)) {
        ips.set(rinfo.address, printable);
      }
    });

    socket.bind(0, () => {
      try {
        for (const svc of ['_androidtvremote2._tcp.local', '_googlecast._tcp.local']) {
          const query = buildMdnsPtrQuery(svc);
          socket.send(query, 5353, '224.0.0.251');
        }
      } catch {
        // ignore multicast errors
      }
    });

    setTimeout(async () => {
      try {
        socket.close();
      } catch {
        // ignore
      }
      const results: DiscoveredTv[] = [];
      for (const ip of ips.keys()) {
        const probed = await probeSingleHost(ip);
        if (probed) results.push(probed);
      }
      resolve(results);
    }, timeoutMs);
  });
}

function buildMdnsPtrQuery(serviceName: string): Buffer {
  const header = Buffer.from([0x00, 0x00, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]);
  const parts: Buffer[] = [];
  for (const label of serviceName.split('.')) {
    const b = Buffer.from(label, 'utf8');
    parts.push(Buffer.from([b.length]), b);
  }
  parts.push(Buffer.from([0x00, 0x00, 0x0c, 0x00, 0x01])); // PTR, IN
  return Buffer.concat([header, ...parts]);
}

async function sweepSubnetForSmartTvs(prefix: string): Promise<DiscoveredTv[]> {
  const results: DiscoveredTv[] = [];
  const batchSize = 32;
  const hostRange = Array.from({length: 254}, (_, i) => `${prefix}${i + 1}`);

  for (let i = 0; i < hostRange.length; i += batchSize) {
    const batch = hostRange.slice(i, i + batchSize);
    const probed = await Promise.all(batch.map((ip) => probeSingleHost(ip, 180, true)));
    for (const tv of probed) {
      if (tv) results.push(tv);
    }
  }
  return results;
}

export async function probeSingleHost(
  ip: string,
  timeoutMs = 350,
  includeGeneralDevices = false,
): Promise<DiscoveredTv | null> {
  const tvPorts: {port: number; protocol: TvProtocolId}[] = [
    {port: 8001, protocol: 'samsungTizen'},
    {port: 3000, protocol: 'lgWebOs'},
    {port: 6466, protocol: 'androidTvRemoteV2'},
    {port: 5555, protocol: 'androidTvAdb'},
    {port: 8060, protocol: 'rokuEcp'},
  ];

  const generalPorts = includeGeneralDevices ? [80, 443, 22, 445, 53, 62078, 8008, 8080] : [];

  const [tvChecks, generalChecks] = await Promise.all([
    Promise.all(
      tvPorts.map(async (entry) => ({
        ...entry,
        open: await checkTcpPort(ip, entry.port, timeoutMs),
      })),
    ),
    Promise.all(
      generalPorts.map(async (port) => ({
        port,
        open: await checkTcpPort(ip, port, timeoutMs),
      })),
    ),
  ]);

  const openMatches = tvChecks.filter((c) => c.open);
  const openGeneralPorts = generalChecks.filter((c) => c.open).map((c) => c.port);
  const allOpenPorts = [
    ...openMatches.map((m) => m.port),
    ...openGeneralPorts,
  ];

  const samsung = openMatches.find((m) => m.protocol === 'samsungTizen');
  if (samsung) {
    const info = await fetchJsonWithTimeout<{device?: {name?: string; modelName?: string}}>(
      `http://${ip}:8001/api/v2/`,
      600,
    );
    return {
      id: `${ip}:8001`,
      name: info?.device?.name || `Samsung Smart TV (${ip})`,
      ip,
      port: 8001,
      protocol: 'samsungTizen',
      serviceType: 'ssdp',
      manufacturer: info?.device?.modelName || 'Samsung Tizen TV',
      paired: false,
      isRemoteControllable: true,
      deviceCategory: 'tv',
      openPorts: allOpenPorts,
    };
  }

  const roku = openMatches.find((m) => m.protocol === 'rokuEcp');
  if (roku) {
    const xml = await fetchTextWithTimeout(`http://${ip}:8060/query/device-info`, 600);
    const nameMatch = xml ? /<friendly-device-name>([^<]+)<\/friendly-device-name>/i.exec(xml) : null;
    const modelMatch = xml ? /<model-name>([^<]+)<\/model-name>/i.exec(xml) : null;
    return {
      id: `${ip}:8060`,
      name: nameMatch?.[1] || `Roku TV (${ip})`,
      ip,
      port: 8060,
      protocol: 'rokuEcp',
      serviceType: 'ssdp',
      manufacturer: modelMatch?.[1] || 'Roku Smart TV',
      paired: false,
      isRemoteControllable: true,
      deviceCategory: 'tv',
      openPorts: allOpenPorts,
    };
  }

  const androidRemote = openMatches.find(
    (m) => m.protocol === 'androidTvRemoteV2' || m.protocol === 'androidTvAdb',
  );
  if (androidRemote) {
    const castInfo = await fetchJsonWithTimeout<{name?: string}>(
      `http://${ip}:8008/setup/eureka_info`,
      600,
    );
    return {
      id: `${ip}:${androidRemote.port}`,
      name: castInfo?.name || `Android TV (${ip})`,
      ip,
      port: androidRemote.port,
      protocol: androidRemote.protocol,
      serviceType: '_androidtvremote2._tcp',
      manufacturer: 'Android TV / Google TV',
      paired: false,
      isRemoteControllable: true,
      deviceCategory: 'tv',
      openPorts: allOpenPorts,
    };
  }

  const webos = openMatches.find((m) => m.protocol === 'lgWebOs');
  if (webos) {
    return {
      id: `${ip}:3000`,
      name: `LG WebOS TV (${ip})`,
      ip,
      port: 3000,
      protocol: 'lgWebOs',
      serviceType: 'ssdp',
      manufacturer: 'LG WebOS Smart TV',
      paired: false,
      isRemoteControllable: true,
      deviceCategory: 'tv',
      openPorts: allOpenPorts,
    };
  }

  if (includeGeneralDevices && openGeneralPorts.length > 0) {
    // Check if Google Cast port 8008 reveals an Android TV even if ADB 5555/Remote 6466 isn't open
    if (openGeneralPorts.includes(8008)) {
      const castInfo = await fetchJsonWithTimeout<{name?: string}>(
        `http://${ip}:8008/setup/eureka_info`,
        500,
      );
      if (castInfo?.name) {
        return {
          id: `${ip}:6466`,
          name: castInfo.name,
          ip,
          port: 6466,
          protocol: 'androidTvRemoteV2',
          serviceType: '_googlecast._tcp',
          manufacturer: 'Google Cast / Android TV',
          paired: false,
          isRemoteControllable: true,
          deviceCategory: 'tv',
          openPorts: allOpenPorts,
        };
      }
    }

    const hostName = await reverseLookup(ip);
    const isRouter = ip.endsWith('.1') || openGeneralPorts.includes(53);
    const isMobile = openGeneralPorts.includes(62078);
    const isComputer = openGeneralPorts.includes(22) || openGeneralPorts.includes(445);
    const category: DeviceCategory = isRouter
      ? 'router'
      : isMobile
        ? 'mobile'
        : isComputer
          ? 'computer'
          : 'other';

    const defaultLabel = isRouter
      ? `Wi-Fi Router (${ip})`
      : isMobile
        ? `Phone / Mobile (${ip})`
        : isComputer
          ? `PC / Workstation (${ip})`
          : `Wi-Fi Device (${ip})`;

    return {
      id: `${ip}:lan`,
      name: hostName || defaultLabel,
      ip,
      port: openGeneralPorts[0],
      protocol: 'androidTvAdb',
      serviceType: 'arp',
      manufacturer: `Ports: ${openGeneralPorts.join(', ')}`,
      paired: false,
      isRemoteControllable: false,
      deviceCategory: category,
      openPorts: openGeneralPorts,
    };
  }

  return null;
}

async function enrichDeviceMetadata(
  ip: string,
  location?: string,
  serverHint?: string,
): Promise<DiscoveredTv | null> {
  if (location) {
    const xml = await fetchTextWithTimeout(location, 700);
    if (xml) {
      const friendly = /<friendlyName>([^<]+)<\/friendlyName>/i.exec(xml)?.[1]?.trim();
      const manufacturer = /<manufacturer>([^<]+)<\/manufacturer>/i.exec(xml)?.[1]?.trim();
      const lower = `${friendly ?? ''} ${manufacturer ?? ''} ${serverHint ?? ''}`.toLowerCase();

      let protocol: TvProtocolId = 'androidTvAdb';
      if (lower.includes('samsung') || lower.includes('tizen')) protocol = 'samsungTizen';
      else if (lower.includes('lg') || lower.includes('webos')) protocol = 'lgWebOs';
      else if (lower.includes('roku')) protocol = 'rokuEcp';

      const port = PROTOCOL_CATALOG[protocol].port;
      return {
        id: `${ip}:${port}`,
        name: friendly || `Smart TV (${ip})`,
        ip,
        port,
        protocol,
        serviceType: 'ssdp',
        manufacturer: manufacturer || 'Smart TV',
        paired: false,
        isRemoteControllable: true,
        deviceCategory: 'tv',
        openPorts: [port],
      };
    }
  }
  return probeSingleHost(ip, 450, false);
}

function checkTcpPort(ip: string, port: number, timeoutMs: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(timeoutMs);
    socket.once('connect', () => finish(true));
    socket.once('timeout', () => finish(false));
    socket.once('error', () => finish(false));
    socket.connect(port, ip);
  });
}

async function fetchTextWithTimeout(url: string, timeoutMs: number): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(url, {signal: controller.signal});
    if (!resp.ok) return null;
    return await resp.text();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs: number): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(url, {signal: controller.signal});
    if (!resp.ok) return null;
    return (await resp.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function connectToLanTv(device: DiscoveredTv): Promise<ConnectResult> {
  if (!isValidIpv4(device.ip)) {
    return {
      status: 'error',
      message: 'Invalid local IPv4 address.',
      transport: 'backend-socket',
    };
  }

  await disconnectFromLanTv(device.id);

  if (device.protocol === 'samsungTizen') {
    return connectSamsungTizen(device);
  }
  if (device.protocol === 'lgWebOs') {
    return connectLgWebOs(device);
  }
  if (device.protocol === 'androidTvAdb') {
    return connectAndroidAdb(device);
  }
  if (device.protocol === 'androidTvRemoteV2') {
    return connectAndroidRemoteV2(device);
  }
  if (device.protocol === 'rokuEcp') {
    const ok = await checkTcpPort(device.ip, 8060, 1500);
    if (!ok) {
      return {
        status: 'error',
        message: `No Roku ECP listener found on ${device.ip}:8060.`,
        transport: 'backend-socket',
      };
    }
    activeSessions.set(device.id, {
      device,
      protocol: 'rokuEcp',
      adbStreamSeq: 1,
      lgMsgSeq: 1,
      lgMuted: false,
    });
    return {
      status: 'connectedOffline',
      device: {...device, paired: true},
      message: `Connected to ${device.name} (${device.ip}:8060)`,
      transport: 'backend-socket',
    };
  }

  return {
    status: 'error',
    message: 'Unsupported TV protocol.',
    transport: 'backend-socket',
  };
}

function connectSamsungTizen(device: DiscoveredTv): Promise<ConnectResult> {
  return new Promise((resolve) => {
    const appName = Buffer.from('LAN Remote').toString('base64');
    const url = `ws://${device.ip}:${device.port || 8001}/api/v2/channels/samsung.remote.control?name=${appName}`;
    let settled = false;
    const ws = new WebSocket(url);

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        try {
          ws.close();
        } catch {
          // ignore
        }
        resolve({
          status: 'error',
          message: `Timed out reaching Samsung TV at ${device.ip}:${device.port || 8001}. Ensure phone/server and TV are on the same Wi-Fi.`,
          transport: 'backend-socket',
        });
      }
    }, 3500);

    ws.addEventListener('open', () => {
      activeSessions.set(device.id, {
        device,
        protocol: 'samsungTizen',
        ws,
        adbStreamSeq: 1,
        lgMsgSeq: 1,
        lgMuted: false,
      });
    });

    ws.addEventListener('message', (event) => {
      if (settled) return;
      const text = typeof event.data === 'string' ? event.data : '';
      if (text.includes('ms.channel.connect') || text.includes('ms.channel.ready')) {
        settled = true;
        clearTimeout(timer);
        resolve({
          status: 'connectedOffline',
          device: {...device, paired: true},
          message: `Connected to ${device.name} via Samsung Tizen WebSocket`,
          transport: 'backend-socket',
        });
      } else if (text.includes('ms.channel.unauthorized')) {
        settled = true;
        clearTimeout(timer);
        resolve({
          status: 'pairingRequired',
          device,
          message: 'Accept the remote permission popup on your Samsung TV screen.',
          transport: 'backend-socket',
        });
      }
    });

    ws.addEventListener('error', () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({
        status: 'error',
        message: `Unable to open Samsung WebSocket at ${device.ip}:8001. Verify TV IP and Wi-Fi connection.`,
        transport: 'backend-socket',
      });
    });
  });
}

function connectLgWebOs(device: DiscoveredTv): Promise<ConnectResult> {
  return new Promise((resolve) => {
    const url = `ws://${device.ip}:${device.port || 3000}`;
    let settled = false;
    const ws = new WebSocket(url);

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        try {
          ws.close();
        } catch {
          // ignore
        }
        resolve({
          status: 'error',
          message: `Timed out connecting to LG WebOS TV at ${device.ip}:3000.`,
          transport: 'backend-socket',
        });
      }
    }, 4000);

    ws.addEventListener('open', () => {
      const session: ActiveBackendSession = {
        device,
        protocol: 'lgWebOs',
        ws,
        adbStreamSeq: 1,
        lgMsgSeq: 1,
        lgMuted: false,
      };
      activeSessions.set(device.id, session);

      ws.send(
        JSON.stringify({
          type: 'register',
          id: 'reg_1',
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
    });

    ws.addEventListener('message', (event) => {
      if (settled) return;
      try {
        const msg = JSON.parse(String(event.data)) as {
          type?: string;
          payload?: {'client-key'?: string; pairingType?: string};
        };
        if (msg.type === 'registered') {
          settled = true;
          clearTimeout(timer);
          const clientKey = msg.payload?.['client-key'];
          const session = activeSessions.get(device.id);
          if (session && clientKey) session.clientKey = clientKey;
          resolve({
            status: 'connectedOffline',
            device: {...device, paired: true, clientKey},
            message: `Connected to ${device.name} via LG WebOS SSAP`,
            transport: 'backend-socket',
          });
        } else if (msg.type === 'response' && msg.payload?.pairingType === 'PROMPT') {
          settled = true;
          clearTimeout(timer);
          resolve({
            status: 'pairingRequired',
            device,
            message: 'Click "Allow" on the LG TV pairing popup to complete connection.',
            transport: 'backend-socket',
          });
        }
      } catch {
        // ignore non-json frames
      }
    });

    ws.addEventListener('error', () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({
        status: 'error',
        message: `Unable to reach LG WebOS TV at ${device.ip}:3000.`,
        transport: 'backend-socket',
      });
    });
  });
}

function connectAndroidAdb(device: DiscoveredTv): Promise<ConnectResult> {
  return new Promise((resolve) => {
    const port = device.port || 5555;
    const socket = new net.Socket();
    let settled = false;

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        socket.destroy();
        resolve({
          status: 'error',
          message: `Timed out reaching Android TV ADB at ${device.ip}:${port}. Enable Network Debugging on the TV.`,
          transport: 'backend-socket',
        });
      }
    }, 3000);

    socket.connect(port, device.ip, () => {
      socket.setNoDelay(true);
      const banner = Buffer.from('host::features=shell_v2,cmd\0', 'utf8');
      socket.write(buildAdbFrame(0x4e584e43, 0x01000000, 256 * 1024, banner));

      activeSessions.set(device.id, {
        device,
        protocol: 'androidTvAdb',
        tcpSocket: socket,
        adbStreamSeq: 1,
        lgMsgSeq: 1,
        lgMuted: false,
      });

      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve({
          status: 'connectedOffline',
          device: {...device, paired: true},
          message: `Connected to ${device.name} (${device.ip}:${port} ADB TCP)`,
          transport: 'backend-socket',
        });
      }
    });

    socket.on('error', () => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve({
          status: 'error',
          message: `Connection refused at ${device.ip}:${port}. Ensure ADB over Wi-Fi is enabled on the TV.`,
          transport: 'backend-socket',
        });
      }
    });
  });
}

function connectAndroidRemoteV2(device: DiscoveredTv): Promise<ConnectResult> {
  return new Promise((resolve) => {
    const port = device.port || 6466;
    let settled = false;
    const tlsSocket = tls.connect(
      {
        host: device.ip,
        port,
        rejectUnauthorized: false,
        timeout: 3000,
      },
      () => {
        activeSessions.set(device.id, {
          device,
          protocol: 'androidTvRemoteV2',
          tlsSocket,
          adbStreamSeq: 1,
          lgMsgSeq: 1,
          lgMuted: false,
        });
        if (!settled) {
          settled = true;
          resolve({
            status: 'connectedOffline',
            device: {...device, paired: true},
            message: `Connected to ${device.name} (Android TV Remote v2 :${port})`,
            transport: 'backend-socket',
          });
        }
      },
    );

    tlsSocket.on('error', () => {
      if (!settled) {
        settled = true;
        resolve({
          status: 'error',
          message: `Unable to reach Android TV Remote v2 at ${device.ip}:${port}.`,
          transport: 'backend-socket',
        });
      }
    });
  });
}

function buildAdbFrame(cmd: number, arg0: number, arg1: number, payload: Buffer): Buffer {
  const header = Buffer.alloc(24);
  let checksum = 0;
  for (const b of payload) {
    checksum = (checksum + b) >>> 0;
  }
  header.writeUInt32LE(cmd >>> 0, 0);
  header.writeUInt32LE(arg0 >>> 0, 4);
  header.writeUInt32LE(arg1 >>> 0, 8);
  header.writeUInt32LE(payload.length >>> 0, 12);
  header.writeUInt32LE(checksum >>> 0, 16);
  header.writeUInt32LE((cmd ^ 0xffffffff) >>> 0, 20);
  return Buffer.concat([header, payload]);
}

export async function sendCommandToLanTv(
  deviceId: string,
  action:
    | {kind: 'command'; command: TvCommandId}
    | {kind: 'text'; text: string}
    | {kind: 'channel'; channel: number}
    | {kind: 'app'; app: QuickAppId}
    | {kind: 'input'; source: InputSourceId},
): Promise<{ok: boolean; message: string}> {
  const session = activeSessions.get(deviceId);
  if (!session) {
    return {ok: false, message: 'No active local socket session for this TV.'};
  }

  try {
    if (session.protocol === 'samsungTizen' && session.ws) {
      if (action.kind === 'command') {
        session.ws.send(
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
        session.ws.send(
          JSON.stringify({
            method: 'ms.remote.control',
            params: {
              Cmd: Buffer.from(action.text, 'utf8').toString('base64'),
              DataOfCmd: 'base64',
              TypeOfRemote: 'SendInputString',
            },
          }),
        );
      } else if (action.kind === 'app') {
        const appId = QUICK_APP_CATALOG.find((a) => a.id === action.app)?.tizenAppId ?? '';
        session.ws.send(
          JSON.stringify({
            method: 'ms.channel.emit',
            params: {event: 'ed.apps.launch', to: 'host', data: {appId, action_type: 'DEEP_LINK'}},
          }),
        );
      } else if (action.kind === 'channel') {
        for (const ch of String(action.channel).split('')) {
          session.ws.send(
            JSON.stringify({
              method: 'ms.remote.control',
              params: {Cmd: 'Click', DataOfCmd: `KEY_${ch}`, Option: 'false', TypeOfRemote: 'SendRemoteKey'},
            }),
          );
        }
      } else if (action.kind === 'input') {
        session.ws.send(
          JSON.stringify({
            method: 'ms.remote.control',
            params: {Cmd: 'Click', DataOfCmd: 'KEY_SOURCE', Option: 'false', TypeOfRemote: 'SendRemoteKey'},
          }),
        );
      }
      return {ok: true, message: 'Sent via Samsung Tizen WebSocket'};
    }

    if (session.protocol === 'lgWebOs' && session.ws) {
      const sendSsap = (uri: string, payload?: Record<string, unknown>) => {
        session.ws!.send(
          JSON.stringify({
            id: `cmd_${session.lgMsgSeq++}`,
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
            session.lgMuted = !session.lgMuted;
            sendSsap('ssap://audio/setMute', {mute: session.lgMuted});
            break;
          case 'channelUp':
            sendSsap('ssap://tv/channelUp');
            break;
          case 'channelDown':
            sendSsap('ssap://tv/channelDown');
            break;
          case 'mediaPlay':
            sendSsap('ssap://media.controls/play');
            break;
          case 'mediaPause':
            sendSsap('ssap://media.controls/pause');
            break;
          case 'home':
            sendSsap('ssap://system.launcher/launch', {id: 'com.webos.app.home'});
            break;
          case 'settings':
            sendSsap('ssap://system.launcher/launch', {id: 'com.palm.app.settings'});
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
      } else if (action.kind === 'channel') {
        sendSsap('ssap://tv/openChannel', {channelNumber: String(action.channel)});
      } else if (action.kind === 'input') {
        sendSsap('ssap://tv/switchInput', {inputId: action.source});
      }
      return {ok: true, message: 'Sent via LG WebOS SSAP'};
    }

    if (session.protocol === 'androidTvAdb' && session.tcpSocket) {
      const sendShell = (cmd: string) => {
        const streamId = session.adbStreamSeq++;
        const payload = Buffer.from(`shell:${cmd}\0`, 'utf8');
        session.tcpSocket!.write(buildAdbFrame(0x4e45504f, streamId, 0, payload));
      };
      if (action.kind === 'command') {
        sendShell(`input keyevent ${ANDROID_KEYCODES[action.command]}`);
      } else if (action.kind === 'text') {
        sendShell(`input text "${action.text.replace(/ /g, '%s')}"`);
      } else if (action.kind === 'channel') {
        sendShell(`input text "${action.channel}" && input keyevent 23`);
      } else if (action.kind === 'app') {
        const pkg = QUICK_APP_CATALOG.find((a) => a.id === action.app)?.androidPackage ?? '';
        sendShell(`monkey -p ${pkg} -c android.intent.category.LEANBACK_LAUNCHER 1`);
      } else if (action.kind === 'input') {
        sendShell('input keyevent 178');
      }
      return {ok: true, message: 'Sent via Android ADB TCP:5555'};
    }

    if (session.protocol === 'rokuEcp') {
      const base = `http://${session.device.ip}:8060`;
      if (action.kind === 'command') {
        const key = ROKU_KEYS[action.command] ?? 'Select';
        await fetch(`${base}/keypress/${key}`, {method: 'POST'});
      } else if (action.kind === 'text') {
        for (const ch of action.text) {
          await fetch(`${base}/keypress/Lit_${encodeURIComponent(ch)}`, {method: 'POST'});
        }
      } else if (action.kind === 'app') {
        const rokuIds: Record<QuickAppId, string> = {
          youtube: '837',
          netflix: '12',
          primeVideo: '13',
          hotstar: '291097',
          spotify: '22297',
        };
        await fetch(`${base}/launch/${rokuIds[action.app] ?? '837'}`, {method: 'POST'});
      } else if (action.kind === 'channel') {
        await fetch(`${base}/launch/tvinput.dtv?ch=${action.channel}`, {method: 'POST'});
      } else if (action.kind === 'input') {
        await fetch(`${base}/keypress/InputTuner`, {method: 'POST'});
      }
      return {ok: true, message: 'Sent via Roku ECP'};
    }

    return {ok: true, message: 'Sent over active LAN socket'};
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'LAN socket write failed.',
    };
  }
}

export async function disconnectFromLanTv(deviceId: string): Promise<void> {
  const session = activeSessions.get(deviceId);
  if (!session) return;
  try {
    session.ws?.close();
  } catch {
    // ignore
  }
  try {
    session.tcpSocket?.destroy();
  } catch {
    // ignore
  }
  try {
    session.tlsSocket?.destroy();
  } catch {
    // ignore
  }
  activeSessions.delete(deviceId);
}
