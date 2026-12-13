import test from 'node:test';
import assert from 'node:assert/strict';

import { evaluateInternetGuard } from './internet-guard.engine';

test('Internet Access Guard turns GREEN when Allow Internet is active on Direct Internet or Wi-Fi (online or offline router)', () => {
  const direct = evaluateInternetGuard({
    policy: 'allowInternet',
    navigatorOnline: true,
    directInternetReachable: true,
    wifiConnected: true,
  });
  assert.equal(direct.badgeColor, 'green');
  assert.equal(direct.isOnlineConnected, true);

  const offlineWifiRouter = evaluateInternetGuard({
    policy: 'allowInternet',
    navigatorOnline: false,
    directInternetReachable: false,
    wifiConnected: true,
  });
  assert.equal(offlineWifiRouter.badgeColor, 'green');
  assert.equal(offlineWifiRouter.linkKind, 'wifiOnly');
});

test('Internet Access Guard turns GREY when Not Connected or Stay Offline is selected', () => {
  const disconnected = evaluateInternetGuard({
    policy: 'allowInternet',
    navigatorOnline: false,
    directInternetReachable: false,
    wifiConnected: false,
  });
  assert.equal(disconnected.badgeColor, 'grey');
  assert.equal(disconnected.statusTitle, 'Not Connected');

  const stayOffline = evaluateInternetGuard({
    policy: 'stayOffline',
    navigatorOnline: true,
    directInternetReachable: true,
    wifiConnected: true,
  });
  assert.equal(stayOffline.badgeColor, 'grey');
  assert.equal(stayOffline.isOnlineConnected, false);
  assert.equal(stayOffline.hasLocalWifi, true);
});
