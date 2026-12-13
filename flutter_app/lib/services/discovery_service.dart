import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:bonsoir/bonsoir.dart';
import 'package:flutter/foundation.dart';
import 'package:network_info_plus/network_info_plus.dart';
import 'package:permission_handler/permission_handler.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// Supported local-LAN control protocols (zero cloud dependency).
enum TvProtocol {
  androidTvAdb('Android TV (ADB TCP :5555)', 5555),
  androidTvRemoteV2('Android TV Remote v2 (:6466)', 6466),
  samsungTizen('Samsung Tizen (WS :8001)', 8001),
  lgWebOs('LG WebOS (WS :3000)', 3000);

  const TvProtocol(this.label, this.defaultPort);
  final String label;
  final int defaultPort;
}

/// Represents a Smart TV or Wi-Fi device discovered on the local LAN.
class TvDevice {
  const TvDevice({
    required this.id,
    required this.name,
    required this.ip,
    required this.port,
    required this.protocol,
    this.serviceType = 'manual',
    this.manufacturer = 'Smart TV',
    this.lastConnectedEpochMs,
    this.clientKey,
    this.isRemoteControllable = true,
    this.deviceCategory = 'tv',
  });

  final String id;
  final String name;
  final String ip;
  final int port;
  final TvProtocol protocol;
  final String serviceType;
  final String manufacturer;
  final int? lastConnectedEpochMs;
  final String? clientKey;
  final bool isRemoteControllable;
  final String deviceCategory;

  TvDevice copyWith({
    String? name,
    String? ip,
    int? port,
    TvProtocol? protocol,
    String? serviceType,
    String? manufacturer,
    int? lastConnectedEpochMs,
    String? clientKey,
    bool? isRemoteControllable,
    String? deviceCategory,
  }) {
    return TvDevice(
      id: id,
      name: name ?? this.name,
      ip: ip ?? this.ip,
      port: port ?? this.port,
      protocol: protocol ?? this.protocol,
      serviceType: serviceType ?? this.serviceType,
      manufacturer: manufacturer ?? this.manufacturer,
      lastConnectedEpochMs: lastConnectedEpochMs ?? this.lastConnectedEpochMs,
      clientKey: clientKey ?? this.clientKey,
      isRemoteControllable: isRemoteControllable ?? this.isRemoteControllable,
      deviceCategory: deviceCategory ?? this.deviceCategory,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name,
        'ip': ip,
        'port': port,
        'protocol': protocol.name,
        'serviceType': serviceType,
        'manufacturer': manufacturer,
        'lastConnectedEpochMs': lastConnectedEpochMs,
        'clientKey': clientKey,
        'isRemoteControllable': isRemoteControllable,
        'deviceCategory': deviceCategory,
      };

  factory TvDevice.fromJson(Map<String, dynamic> json) {
    final protocolName = json['protocol'] as String? ?? TvProtocol.androidTvAdb.name;
    final protocol = TvProtocol.values.firstWhere(
      (p) => p.name == protocolName,
      orElse: () => TvProtocol.androidTvAdb,
    );
    return TvDevice(
      id: json['id'] as String? ?? '${json['ip']}:${json['port']}',
      name: json['name'] as String? ?? 'Smart TV',
      ip: json['ip'] as String? ?? '',
      port: json['port'] as int? ?? protocol.defaultPort,
      protocol: protocol,
      serviceType: json['serviceType'] as String? ?? 'saved',
      manufacturer: json['manufacturer'] as String? ?? 'Smart TV',
      lastConnectedEpochMs: json['lastConnectedEpochMs'] as int?,
      clientKey: json['clientKey'] as String?,
      isRemoteControllable: json['isRemoteControllable'] as bool? ?? true,
      deviceCategory: json['deviceCategory'] as String? ?? 'tv',
    );
  }
}

/// Offline mDNS / Bonjour discovery & local SharedPreferences persistence service.
class DiscoveryService extends ChangeNotifier {
  static const String _savedDevicesPrefsKey = 'offline_tv_remote_saved_devices_v1';
  static const List<String> _mdnsServiceTypes = [
    '_androidtvremote2._tcp',
    '_googlecast._tcp',
    '_adb-tls-connect._tcp',
  ];

  final NetworkInfo _networkInfo = NetworkInfo();
  final List<BonsoirDiscovery> _activeDiscoveries = [];
  final List<StreamSubscription<BonsoirDiscoveryEvent>> _subscriptions = [];
  final Map<String, TvDevice> _discoveredMap = {};

  List<TvDevice> _savedDevices = [];
  bool _isScanning = false;
  String? _localWifiIp;
  String? _wifiSsid;
  String? _gatewayIp;
  String? _subnetMask;
  String? _subnetPrefix;
  String? _lastError;
  RawDatagramSocket? _ssdpSocket;

  List<TvDevice> get discoveredDevices => _discoveredMap.values.toList()
    ..sort((a, b) {
      final remoteDiff = (b.isRemoteControllable ? 1 : 0) - (a.isRemoteControllable ? 1 : 0);
      if (remoteDiff != 0) return remoteDiff;
      return a.name.compareTo(b.name);
    });

  List<TvDevice> get remoteReadyDevices =>
      discoveredDevices.where((d) => d.isRemoteControllable).toList();

  List<TvDevice> get otherWifiDevices =>
      discoveredDevices.where((d) => !d.isRemoteControllable).toList();

  List<TvDevice> get savedDevices => List.unmodifiable(_savedDevices);
  bool get isScanning => _isScanning;
  String? get localWifiIp => _localWifiIp;
  String? get wifiSsid => _wifiSsid;
  String? get gatewayIp => _gatewayIp;
  String? get subnetMask => _subnetMask;
  String get subnetPrefix => _subnetPrefix ?? '192.168.1.';
  String? get lastError => _lastError;

  /// Loads persisted TVs and detects the phone's local Wi-Fi SSID, IP, Gateway & subnet prefix.
  Future<void> initialize() async {
    await loadSavedDevices();
    await detectLocalSubnet();
  }

  /// Requests Android 13+ Nearby Wi-Fi / Location permissions required for mDNS & subnet read.
  Future<bool> ensureLocalNetworkPermissions() async {
    if (kIsWeb) return false;
    if (Platform.isAndroid) {
      final statuses = await [
        Permission.nearbyWifiDevices,
        Permission.locationWhenInUse,
      ].request();
      final nearbyGranted = statuses[Permission.nearbyWifiDevices]?.isGranted ?? false;
      final locationGranted = statuses[Permission.locationWhenInUse]?.isGranted ?? false;
      return nearbyGranted || locationGranted;
    }
    return true;
  }

  /// Detects local Wi-Fi IPv4, SSID, Gateway IP, and sets subnet prefix (e.g. 192.168.1.).
  Future<String?> detectLocalSubnet() async {
    try {
      String? wifiIp = await _networkInfo.getWifiIP();
      _wifiSsid = (await _networkInfo.getWifiName())?.replaceAll('"', '');
      _gatewayIp = await _networkInfo.getWifiGatewayIP();
      _subnetMask = await _networkInfo.getWifiSubmask();

      // Fallback to NetworkInterface enumeration if NetworkInfo returns null on certain OEMs.
      if (wifiIp == null || wifiIp.isEmpty) {
        final interfaces = await NetworkInterface.list(
          type: InternetAddressType.IPv4,
          includeLoopback: false,
        );
        for (final iface in interfaces) {
          for (final addr in iface.addresses) {
            if (_isPrivateLanIpv4(addr.address)) {
              wifiIp = addr.address;
              break;
            }
          }
          if (wifiIp != null) break;
        }
      }

      if (wifiIp != null && isValidIpv4(wifiIp)) {
        _localWifiIp = wifiIp;
        final parts = wifiIp.split('.');
        _subnetPrefix = '${parts[0]}.${parts[1]}.${parts[2]}.';
        _gatewayIp ??= '${_subnetPrefix}1';
        notifyListeners();
      }
      return _localWifiIp;
    } catch (e) {
      _lastError = 'Unable to inspect Wi-Fi interface: $e';
      notifyListeners();
      return null;
    }
  }

  /// Scans local Wi-Fi via mDNS + SSDP + full /24 LAN TCP probe for TVs and other devices.
  Future<void> startScan({Duration timeout = const Duration(seconds: 10)}) async {
    await stopScan();
    _lastError = null;
    _discoveredMap.clear();
    _isScanning = true;
    notifyListeners();

    await ensureLocalNetworkPermissions();
    await detectLocalSubnet();

    unawaited(_discoverViaSsdp());
    unawaited(_sweepLocalSubnet());

    try {
      for (final serviceType in _mdnsServiceTypes) {
        final discovery = BonsoirDiscovery(type: serviceType);
        await discovery.ready;

        final sub = discovery.eventStream?.listen((event) {
          if (event.type == BonsoirDiscoveryEventType.discoveryServiceFound) {
            event.service?.resolve(discovery.serviceResolver);
          } else if (event.type == BonsoirDiscoveryEventType.discoveryServiceResolved) {
            final resolved = event.service;
            if (resolved is ResolvedBonsoirService) {
              _registerResolvedService(serviceType, resolved);
            }
          } else if (event.type == BonsoirDiscoveryEventType.discoveryServiceLost) {
            final lostName = event.service?.name;
            if (lostName != null) {
              _discoveredMap.removeWhere((_, device) => device.name == lostName);
              notifyListeners();
            }
          }
        });

        if (sub != null) {
          _subscriptions.add(sub);
        }
        _activeDiscoveries.add(discovery);
        await discovery.start();
      }

      // Automatically stop scanning after timeout to preserve mobile battery.
      Timer(timeout, () {
        if (_isScanning) {
          stopScan();
        }
      });
    } catch (e) {
      _lastError = 'Wi-Fi scan failed: $e';
      _isScanning = false;
      notifyListeners();
    }
  }

  Future<void> _discoverViaSsdp() async {
    try {
      final sock = await RawDatagramSocket.bind(InternetAddress.anyIPv4, 0);
      _ssdpSocket = sock;
      sock.broadcastEnabled = true;
      sock.listen((event) {
        if (event != RawSocketEvent.read) return;
        final dg = sock.receive();
        if (dg == null) return;
        final ip = dg.address.address;
        if (!_isPrivateLanIpv4(ip)) return;
        final text = utf8.decode(dg.data, allowMalformed: true).toLowerCase();
        if (text.contains('samsung') || text.contains('tizen')) {
          _upsertDevice(TvDevice(
            id: '$ip:8001',
            name: 'Samsung Smart TV ($ip)',
            ip: ip,
            port: 8001,
            protocol: TvProtocol.samsungTizen,
            serviceType: 'ssdp',
            manufacturer: 'Samsung Tizen TV',
            isRemoteControllable: true,
            deviceCategory: 'tv',
          ));
        } else if (text.contains('webos') || text.contains('lge')) {
          _upsertDevice(TvDevice(
            id: '$ip:3000',
            name: 'LG WebOS TV ($ip)',
            ip: ip,
            port: 3000,
            protocol: TvProtocol.lgWebOs,
            serviceType: 'ssdp',
            manufacturer: 'LG WebOS TV',
            isRemoteControllable: true,
            deviceCategory: 'tv',
          ));
        } else if (text.contains('android') || text.contains('bravia') || text.contains('dial')) {
          _upsertDevice(TvDevice(
            id: '$ip:5555',
            name: 'Smart TV ($ip)',
            ip: ip,
            port: 5555,
            protocol: TvProtocol.androidTvAdb,
            serviceType: 'ssdp',
            manufacturer: 'Android / Smart TV',
            isRemoteControllable: true,
            deviceCategory: 'tv',
          ));
        }
      });

      final targets = [
        'urn:dial-multiscreen-org:service:dial:1',
        'urn:samsung.com:device:RemoteControlReceiver:1',
        'urn:lge-com:service:webos-second-screen:1',
      ];
      for (final st in targets) {
        final msg = 'M-SEARCH * HTTP/1.1\r\nHOST: 239.255.255.250:1900\r\nMAN: "ssdp:discover"\r\nMX: 1\r\nST: $st\r\n\r\n';
        sock.send(utf8.encode(msg), InternetAddress('239.255.255.250'), 1900);
      }
    } catch (_) {
      // Ignore SSDP bind errors
    }
  }

  Future<void> _sweepLocalSubnet() async {
    final prefix = subnetPrefix;
    final ips = List<String>.generate(254, (i) => '$prefix${i + 1}')
      ..removeWhere((ip) => ip == _localWifiIp);

    const batchSize = 24;
    for (var i = 0; i < ips.length && _isScanning; i += batchSize) {
      final batch = ips.sublist(i, (i + batchSize > ips.length) ? ips.length : i + batchSize);
      await Future.wait(batch.map(_probeLanHost));
    }
  }

  Future<void> _probeLanHost(String ip) async {
    final tvPorts = [
      (8001, TvProtocol.samsungTizen, 'Samsung Smart TV ($ip)', 'Samsung Tizen TV'),
      (3000, TvProtocol.lgWebOs, 'LG WebOS TV ($ip)', 'LG WebOS TV'),
      (6466, TvProtocol.androidTvRemoteV2, 'Android TV ($ip)', 'Android TV / Google TV'),
      (5555, TvProtocol.androidTvAdb, 'Android TV ADB ($ip)', 'Android TV / Google TV'),
    ];
    for (final (port, proto, name, mfg) in tvPorts) {
      if (await probeLocalPort(ip, port, timeout: const Duration(milliseconds: 180))) {
        _upsertDevice(TvDevice(
          id: '$ip:$port',
          name: name,
          ip: ip,
          port: port,
          protocol: proto,
          serviceType: 'lan-probe',
          manufacturer: mfg,
          isRemoteControllable: true,
          deviceCategory: 'tv',
        ));
        return;
      }
    }

    // Check general ports so other same-Wi-Fi devices (router, phones, PCs) appear in list
    for (final port in [80, 443, 62078, 22]) {
      if (await probeLocalPort(ip, port, timeout: const Duration(milliseconds: 140))) {
        final isRouter = ip == _gatewayIp || ip.endsWith('.1');
        _upsertDevice(TvDevice(
          id: '$ip:lan',
          name: isRouter ? 'Wi-Fi Router ($ip)' : 'Wi-Fi Device ($ip)',
          ip: ip,
          port: port,
          protocol: TvProtocol.androidTvAdb,
          serviceType: 'lan-host',
          manufacturer: isRouter ? 'Gateway / Router' : 'Other Wi-Fi Device (Port $port)',
          isRemoteControllable: false,
          deviceCategory: isRouter ? 'router' : 'other',
        ));
        return;
      }
    }
  }

  void _upsertDevice(TvDevice device) {
    final existing = _discoveredMap[device.ip];
    if (existing == null || (device.isRemoteControllable && !existing.isRemoteControllable)) {
      _discoveredMap[device.ip] = device;
      notifyListeners();
    }
  }

  void _registerResolvedService(String serviceType, ResolvedBonsoirService service) {
    final hostIp = service.host;
    if (hostIp == null || !isValidIpv4(hostIp)) return;

    final attributes = service.attributes;
    final friendlyName = attributes['fn'] ??
        attributes['n'] ??
        service.name.replaceAll(RegExp(r'\._.*$'), '');
    final model = attributes['md'] ?? _inferManufacturer(friendlyName, serviceType);

    final protocol = switch (serviceType) {
      '_androidtvremote2._tcp' => TvProtocol.androidTvRemoteV2,
      '_adb-tls-connect._tcp' => TvProtocol.androidTvAdb,
      _ => TvProtocol.androidTvAdb,
    };

    final port = serviceType == '_googlecast._tcp'
        ? TvProtocol.androidTvAdb.defaultPort
        : (service.port > 0 ? service.port : protocol.defaultPort);

    final key = hostIp;
    final existing = _discoveredMap[key];
    // Prefer _androidtvremote2._tcp metadata if multiple mDNS records resolve for the same IP.
    if (existing == null || serviceType == '_androidtvremote2._tcp') {
      _discoveredMap[key] = TvDevice(
        id: '$hostIp:$port',
        name: friendlyName.trim().isEmpty ? 'Android TV ($hostIp)' : friendlyName.trim(),
        ip: hostIp,
        port: port,
        protocol: protocol,
        serviceType: serviceType,
        manufacturer: model,
      );
      notifyListeners();
    }
  }

  String _inferManufacturer(String name, String serviceType) {
    final lower = name.toLowerCase();
    if (lower.contains('sony') || lower.contains('bravia')) return 'Sony Bravia';
    if (lower.contains('xiaomi') || lower.contains('mi tv') || lower.contains('patchwall')) {
      return 'Xiaomi / Mi TV';
    }
    if (lower.contains('tcl')) return 'TCL Google TV';
    if (lower.contains('oneplus')) return 'OnePlus TV';
    if (lower.contains('hisense')) return 'Hisense';
    if (lower.contains('vu')) return 'Vu Smart TV';
    if (lower.contains('realme')) return 'Realme TV';
    if (lower.contains('samsung') || lower.contains('tizen')) return 'Samsung Tizen';
    if (lower.contains('lg') || lower.contains('webos')) return 'LG WebOS';
    if (serviceType == '_googlecast._tcp') return 'Google TV / Cast';
    return 'Android TV';
  }

  Future<void> stopScan() async {
    _ssdpSocket?.close();
    _ssdpSocket = null;
    for (final sub in _subscriptions) {
      await sub.cancel();
    }
    _subscriptions.clear();

    for (final discovery in _activeDiscoveries) {
      try {
        await discovery.stop();
      } catch (_) {
        // Ignore teardown errors when socket already closed.
      }
    }
    _activeDiscoveries.clear();

    if (_isScanning) {
      _isScanning = false;
      notifyListeners();
    }
  }

  Future<void> loadSavedDevices() async {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString(_savedDevicesPrefsKey);
    if (raw == null || raw.isEmpty) {
      _savedDevices = [];
      notifyListeners();
      return;
    }

    try {
      final decoded = jsonDecode(raw) as List<dynamic>;
      _savedDevices = decoded
          .whereType<Map<String, dynamic>>()
          .map(TvDevice.fromJson)
          .where((d) => d.ip.isNotEmpty)
          .toList()
        ..sort((a, b) =>
            (b.lastConnectedEpochMs ?? 0).compareTo(a.lastConnectedEpochMs ?? 0));
    } catch (_) {
      _savedDevices = [];
    }
    notifyListeners();
  }

  Future<void> saveDevice(TvDevice device) async {
    final updated = device.copyWith(
      lastConnectedEpochMs: DateTime.now().millisecondsSinceEpoch,
    );
    _savedDevices.removeWhere((d) => d.ip == updated.ip);
    _savedDevices.insert(0, updated);

    final prefs = await SharedPreferences.getInstance();
    final payload = jsonEncode(_savedDevices.map((d) => d.toJson()).toList());
    await prefs.setString(_savedDevicesPrefsKey, payload);
    notifyListeners();
  }

  Future<void> removeSavedDevice(String ip) async {
    _savedDevices.removeWhere((d) => d.ip == ip);
    final prefs = await SharedPreferences.getInstance();
    final payload = jsonEncode(_savedDevices.map((d) => d.toJson()).toList());
    await prefs.setString(_savedDevicesPrefsKey, payload);
    notifyListeners();
  }

  /// Probes whether a TCP port on the local TV responds within [timeout].
  Future<bool> probeLocalPort(
    String ip,
    int port, {
    Duration timeout = const Duration(milliseconds: 1200),
  }) async {
    try {
      final socket = await Socket.connect(ip, port, timeout: timeout);
      await socket.close();
      return true;
    } catch (_) {
      return false;
    }
  }

  static bool isValidIpv4(String input) {
    final regex = RegExp(
      r'^((25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$',
    );
    return regex.hasMatch(input.trim());
  }

  static bool _isPrivateLanIpv4(String ip) {
    return ip.startsWith('192.168.') ||
        ip.startsWith('10.') ||
        RegExp(r'^172\.(1[6-9]|2\d|3[0-1])\.').hasMatch(ip);
  }

  @override
  void dispose() {
    stopScan();
    super.dispose();
  }
}
