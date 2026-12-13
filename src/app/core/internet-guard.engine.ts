export type InternetGuardPolicy = 'allowInternet' | 'stayOffline';

export type NetworkLinkKind = 'directInternet' | 'wifiOnly' | 'disconnected';

export interface InternetGuardSnapshot {
  policy: InternetGuardPolicy;
  linkKind: NetworkLinkKind;
  hasLocalWifi: boolean;
  isOnlineConnected: boolean;
  badgeColor: 'green' | 'grey';
  statusTitle: string;
  statusDetail: string;
}

export function evaluateInternetGuard(input: {
  policy: InternetGuardPolicy;
  navigatorOnline: boolean;
  directInternetReachable: boolean;
  wifiConnected: boolean;
}): InternetGuardSnapshot {
  let linkKind: NetworkLinkKind = 'disconnected';
  if (input.directInternetReachable) {
    linkKind = 'directInternet';
  } else if (input.wifiConnected || input.navigatorOnline) {
    linkKind = 'wifiOnly';
  }

  if (input.policy === 'stayOffline') {
    return {
      policy: 'stayOffline',
      linkKind,
      hasLocalWifi: input.wifiConnected,
      isOnlineConnected: false,
      badgeColor: 'grey',
      statusTitle: 'Stay Offline',
      statusDetail: input.wifiConnected
        ? 'Internet blocked by guard · Local Wi-Fi TV control remains active'
        : 'Internet blocked by guard · Offline mode active',
    };
  }

  // Policy: allowInternet
  if (linkKind === 'directInternet') {
    return {
      policy: 'allowInternet',
      linkKind,
      hasLocalWifi: input.wifiConnected,
      isOnlineConnected: true,
      badgeColor: 'green',
      statusTitle: 'Connected (Internet)',
      statusDetail: input.wifiConnected
        ? 'Direct Internet & Wi-Fi network connected'
        : 'Direct Internet connection active',
    };
  }

  if (linkKind === 'wifiOnly') {
    return {
      policy: 'allowInternet',
      linkKind,
      hasLocalWifi: true,
      isOnlineConnected: true,
      badgeColor: 'green',
      statusTitle: 'Connected (Wi-Fi)',
      statusDetail: input.wifiConnected
        ? 'Wi-Fi / local LAN connected (works with online or offline router)'
        : 'Wi-Fi / network interface connected',
    };
  }

  return {
    policy: 'allowInternet',
    linkKind: 'disconnected',
    hasLocalWifi: false,
    isOnlineConnected: false,
    badgeColor: 'grey',
    statusTitle: 'Not Connected',
    statusDetail: 'No Internet or Wi-Fi connection detected',
  };
}
