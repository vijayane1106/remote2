import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import {
  applyCommandToDisplay,
  createInitialDisplayState,
  extractSubnetPrefix,
  formatWirePacket,
  isPrivateLanIpv4,
  isValidIpv4,
  parsePrivateSubnetInput,
  swipeDeltaToCommand,
} from './tv-protocol.engine';

test('IPv4 validation accepts private LAN addresses and rejects invalid ones', () => {
  assert.equal(isValidIpv4('192.168.1.42'), true);
  assert.equal(isValidIpv4('10.0.0.15'), true);
  assert.equal(isValidIpv4('192.168.1.999'), false);
  assert.equal(isValidIpv4('not-an-ip'), false);
});

test('Private LAN IP and subnet parser handles full IPs and 3-octet prefixes', () => {
  assert.equal(isPrivateLanIpv4('192.168.0.105'), true);
  assert.equal(isPrivateLanIpv4('10.24.1.5'), true);
  assert.equal(isPrivateLanIpv4('172.16.5.2'), true);
  assert.equal(isPrivateLanIpv4('8.8.8.8'), false);

  assert.equal(parsePrivateSubnetInput('192.168.1.45'), '192.168.1.');
  assert.equal(parsePrivateSubnetInput('192.168.29.'), '192.168.29.');
  assert.equal(parsePrivateSubnetInput('10.0.0'), '10.0.0.');
  assert.equal(parsePrivateSubnetInput('8.8.8.8'), null);
  assert.equal(parsePrivateSubnetInput('invalid'), null);
});

test('Subnet prefix extraction derives /24 prefix from local Wi-Fi IP', () => {
  assert.equal(extractSubnetPrefix('192.168.14.88'), '192.168.14.');
  assert.equal(extractSubnetPrefix('invalid'), '192.168.1.');
});

test('Protocol packet formatter generates valid payloads across all 5 drivers', () => {
  const adb = formatWirePacket('androidTvAdb', '192.168.1.42', {
    kind: 'command',
    command: 'volumeUp',
  });
  assert.equal(adb.endpoint, 'tcp://192.168.1.42:5555');
  assert.match(adb.payload, /input keyevent 24/);

  const tizen = formatWirePacket('samsungTizen', '192.168.1.91', {
    kind: 'command',
    command: 'dpadSelect',
  });
  assert.equal(tizen.endpoint, 'ws://192.168.1.91:8001/api/v2/channels/samsung.remote.control');
  assert.match(tizen.payload, /KEY_ENTER/);

  const webos = formatWirePacket('lgWebOs', '192.168.1.50', {
    kind: 'app',
    app: 'netflix',
  });
  assert.equal(webos.endpoint, 'ws://192.168.1.50:3000');
  assert.match(webos.payload, /system\.launcher\/launch/);

  const roku = formatWirePacket('rokuEcp', '192.168.1.77', {
    kind: 'command',
    command: 'home',
  });
  assert.equal(roku.endpoint, 'http://192.168.1.77:8060');
  assert.match(roku.payload, /POST \/keypress\/home/);

  const rokuApp = formatWirePacket('rokuEcp', '192.168.1.77', {
    kind: 'app',
    app: 'youtube',
  });
  assert.equal(rokuApp.payload, 'POST /launch/youtube');
});

test('TV display state enforces volume bounds, mute toggle, and standby lock', () => {
  let state = createInitialDisplayState();
  state = applyCommandToDisplay(state, 'volumeUp');
  assert.equal(state.volume, 32);

  state = applyCommandToDisplay(state, 'mute');
  assert.equal(state.muted, true);

  state = applyCommandToDisplay(state, 'power');
  assert.equal(state.powerOn, false);

  const blocked = applyCommandToDisplay(state, 'channelUp');
  assert.equal(blocked.channel, state.channel);
});

test('Touchpad swipe vector resolves to correct 4-way D-pad direction', () => {
  assert.equal(swipeDeltaToCommand(48, 8), 'dpadRight');
  assert.equal(swipeDeltaToCommand(-48, 12), 'dpadLeft');
  assert.equal(swipeDeltaToCommand(5, -40), 'dpadUp');
  assert.equal(swipeDeltaToCommand(6, 42), 'dpadDown');
  assert.equal(swipeDeltaToCommand(4, 4), null);
});

test('All Flutter and Zip-to-APK deliverable files exist and contain zero TODO placeholders', () => {
  const deliverables = [
    'flutter_app/pubspec.yaml',
    'flutter_app/android/app/src/main/AndroidManifest.xml',
    'flutter_app/ios/Runner/Info.plist',
    'flutter_app/lib/main.dart',
    'flutter_app/lib/services/discovery_service.dart',
    'flutter_app/lib/services/tv_controller.dart',
    'flutter_app/lib/screens/remote_screen.dart',
    'flutter_app/lib/widgets/touchpad_widget.dart',
    'flutter_app/lib/widgets/numpad_modal.dart',
    'flutter_app/README.md',
    'capacitor.config.json',
    'config.xml',
    'public/manifest.webmanifest',
    'android_apk/AndroidManifest.xml',
    'android_apk/network_security_config.xml',
    'android_apk/MainActivityBridge.kt',
    'android_apk/APK_BUILD_GUIDE.md',
    'scripts/build-apk-www.mjs',
  ];

  for (const relPath of deliverables) {
    const content = readFileSync(resolve(process.cwd(), relPath), 'utf8');
    assert.ok(content.length > 60, `${relPath} should be non-empty`);
    assert.equal(/\bTODO\b/i.test(content), false, `${relPath} must not contain TODO`);
  }
});

