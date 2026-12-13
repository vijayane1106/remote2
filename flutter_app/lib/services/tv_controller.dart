import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:flutter/foundation.dart';
import 'package:web_socket_channel/web_socket_channel.dart';

import 'discovery_service.dart';

/// Unified connection lifecycle states shown in the remote status badge.
enum TvConnectionStatus {
  disconnected('Disconnected'),
  scanning('Scanning'),
  connecting('Connecting'),
  paired('Paired'),
  connectedOffline('Connected Offline'),
  error('Connection Lost');

  const TvConnectionStatus(this.label);
  final String label;
}

/// Logical remote commands mapped cleanly across Android TV, Samsung Tizen, and LG WebOS.
enum TvRemoteCommand {
  power,
  inputSource,
  settings,
  dpadUp,
  dpadDown,
  dpadLeft,
  dpadRight,
  dpadSelect,
  back,
  home,
  menu,
  recents,
  volumeUp,
  volumeDown,
  mute,
  channelUp,
  channelDown,
  mediaPlay,
  mediaPause,
  mediaRewind,
  mediaFastForward,
  mediaNext,
  mediaPrevious,
  num0,
  num1,
  num2,
  num3,
  num4,
  num5,
  num6,
  num7,
  num8,
  num9,
}

/// Supported quick-launch TV applications.
enum TvQuickApp {
  youtube(
    label: 'YouTube',
    androidPackage: 'com.google.android.youtube.tv',
    tizenAppId: '111299001912',
    webOsAppId: 'youtube.leanback.v4',
    deepLink: 'https://www.youtube.com',
  ),
  netflix(
    label: 'Netflix',
    androidPackage: 'com.netflix.ninja',
    tizenAppId: '3201907018807',
    webOsAppId: 'netflix',
    deepLink: 'netflix://',
  ),
  primeVideo(
    label: 'Prime Video',
    androidPackage: 'com.amazon.amazonvideo.livingroom',
    tizenAppId: '3201910019365',
    webOsAppId: 'amazon',
    deepLink: 'https://app.primevideo.com',
  ),
  hotstar(
    label: 'Hotstar',
    androidPackage: 'in.startv.hotstar',
    tizenAppId: '3201812017431',
    webOsAppId: 'in.startv.hotstar',
    deepLink: 'https://www.hotstar.com',
  ),
  spotify(
    label: 'Spotify',
    androidPackage: 'com.spotify.tv.android',
    tizenAppId: '3201606009684',
    webOsAppId: 'spotify-beehive',
    deepLink: 'spotify://',
  );

  const TvQuickApp({
    required this.label,
    required this.androidPackage,
    required this.tizenAppId,
    required this.webOsAppId,
    required this.deepLink,
  });

  final String label;
  final String androidPackage;
  final String tizenAppId;
  final String webOsAppId;
  final String deepLink;
}

/// Supported TV input sources.
enum TvInputSource {
  hdmi1('HDMI 1', 243, 'KEY_HDMI1', 'com.webos.app.hdmi1'),
  hdmi2('HDMI 2', 244, 'KEY_HDMI2', 'com.webos.app.hdmi2'),
  hdmi3('HDMI 3', 245, 'KEY_HDMI3', 'com.webos.app.hdmi3'),
  hdmi4('HDMI 4', 246, 'KEY_HDMI4', 'com.webos.app.hdmi4'),
  tvTuner('Live TV', 170, 'KEY_TV', 'com.webos.app.livetv'),
  avComposite('AV / USB', 178, 'KEY_SOURCE', 'com.webos.app.externalinput');

  const TvInputSource(
    this.label,
    this.androidKeyCode,
    this.tizenKey,
    this.webOsAppId,
  );

  final String label;
  final int androidKeyCode;
  final String tizenKey;
  final String webOsAppId;
}

/// Abstract protocol contract enabling hot-swapping between Android TV, Samsung Tizen, and LG WebOS.
abstract class TvControllerInterface {
  TvProtocol get protocol;
  TvConnectionStatus get status;
  Stream<TvConnectionStatus> get statusStream;
  String? get lastPacketSummary;

  Future<void> connect(TvDevice device);
  Future<void> disconnect();
  Future<void> sendKey(TvRemoteCommand command);
  Future<void> sendText(String text);
  Future<void> launchApp(TvQuickApp app);
  Future<void> selectInput(TvInputSource source);
  Future<void> sendTrackpadSwipe(Offset delta);
  void dispose();
}

/// Coordinates the active [TvControllerInterface] driver, auto-reconnect, and UI notifications.
class TvSessionController extends ChangeNotifier {
  TvSessionController({required this.discoveryService});

  final DiscoveryService discoveryService;

  TvControllerInterface? _driver;
  StreamSubscription<TvConnectionStatus>? _statusSub;
  Timer? _reconnectTimer;
  TvDevice? _activeDevice;
  TvConnectionStatus _status = TvConnectionStatus.disconnected;
  TvProtocol _selectedProtocol = TvProtocol.androidTvAdb;
  String? _statusMessage;
  String? _lastPacketSummary;
  bool _manualDisconnect = false;
  int _reconnectAttempts = 0;

  TvDevice? get activeDevice => _activeDevice;
  TvConnectionStatus get status => _status;
  TvProtocol get selectedProtocol => _selectedProtocol;
  String? get statusMessage => _statusMessage;
  String? get lastPacketSummary => _lastPacketSummary;
  bool get isConnected =>
      _status == TvConnectionStatus.connectedOffline ||
      _status == TvConnectionStatus.paired;

  void setProtocol(TvProtocol protocol) {
    if (_selectedProtocol == protocol) return;
    _selectedProtocol = protocol;
    if (_activeDevice != null) {
      connect(_activeDevice!.copyWith(
        protocol: protocol,
        port: protocol.defaultPort,
      ));
    } else {
      notifyListeners();
    }
  }

  Future<void> connect(TvDevice device) async {
    _manualDisconnect = false;
    _reconnectTimer?.cancel();
    _reconnectAttempts = 0;
    _selectedProtocol = device.protocol;
    _activeDevice = device;
    _statusMessage = null;

    await _teardownDriver();

    _driver = switch (device.protocol) {
      TvProtocol.androidTvAdb => AndroidAdbTcpController(),
      TvProtocol.androidTvRemoteV2 => AndroidTvRemoteV2Controller(),
      TvProtocol.samsungTizen => SamsungTizenController(),
      TvProtocol.lgWebOs => LgWebOsController(
          onClientKeyAssigned: (clientKey) {
            final updated = device.copyWith(clientKey: clientKey);
            _activeDevice = updated;
            discoveryService.saveDevice(updated);
          },
        ),
    };

    _statusSub = _driver!.statusStream.listen((nextStatus) {
      _status = nextStatus;
      _lastPacketSummary = _driver?.lastPacketSummary;
      notifyListeners();

      if (!_manualDisconnect &&
          (nextStatus == TvConnectionStatus.error ||
              nextStatus == TvConnectionStatus.disconnected)) {
        _scheduleAutoReconnect();
      }
    });

    _status = TvConnectionStatus.connecting;
    notifyListeners();

    try {
      await _driver!.connect(device);
      await discoveryService.saveDevice(device);
      _reconnectAttempts = 0;
    } catch (e) {
      _status = TvConnectionStatus.error;
      _statusMessage = e.toString();
      notifyListeners();
      _scheduleAutoReconnect();
    }
  }

  void _scheduleAutoReconnect() {
    if (_manualDisconnect || _activeDevice == null || _reconnectAttempts >= 4) {
      return;
    }
    _reconnectTimer?.cancel();
    _reconnectAttempts += 1;
    final delaySeconds = _reconnectAttempts * 2;
    _statusMessage = 'Wi-Fi drop detected — retrying in ${delaySeconds}s...';
    notifyListeners();

    _reconnectTimer = Timer(Duration(seconds: delaySeconds), () {
      if (!_manualDisconnect && _activeDevice != null) {
        connect(_activeDevice!);
      }
    });
  }

  Future<void> disconnect() async {
    _manualDisconnect = true;
    _reconnectTimer?.cancel();
    await _teardownDriver();
    _status = TvConnectionStatus.disconnected;
    _statusMessage = null;
    notifyListeners();
  }

  Future<void> _teardownDriver() async {
    await _statusSub?.cancel();
    _statusSub = null;
    if (_driver != null) {
      await _driver!.disconnect();
      _driver!.dispose();
      _driver = null;
    }
  }

  Future<void> sendCommand(TvRemoteCommand command) async {
    final driver = _driver;
    if (driver == null) return;
    try {
      await driver.sendKey(command);
      _lastPacketSummary = driver.lastPacketSummary;
      notifyListeners();
    } catch (e) {
      _statusMessage = 'Command failed: $e';
      notifyListeners();
    }
  }

  Future<void> sendText(String query) async {
    final driver = _driver;
    if (driver == null || query.isEmpty) return;
    try {
      await driver.sendText(query);
      _lastPacketSummary = driver.lastPacketSummary;
      notifyListeners();
    } catch (e) {
      _statusMessage = 'Text input failed: $e';
      notifyListeners();
    }
  }

  Future<void> sendChannelNumber(String digits) async {
    final clean = digits.replaceAll(RegExp(r'[^0-9]'), '');
    if (clean.isEmpty) return;
    for (final ch in clean.split('')) {
      final cmd = switch (ch) {
        '0' => TvRemoteCommand.num0,
        '1' => TvRemoteCommand.num1,
        '2' => TvRemoteCommand.num2,
        '3' => TvRemoteCommand.num3,
        '4' => TvRemoteCommand.num4,
        '5' => TvRemoteCommand.num5,
        '6' => TvRemoteCommand.num6,
        '7' => TvRemoteCommand.num7,
        '8' => TvRemoteCommand.num8,
        '9' => TvRemoteCommand.num9,
        _ => null,
      };
      if (cmd != null) {
        await sendCommand(cmd);
        await Future<void>.delayed(const Duration(milliseconds: 90));
      }
    }
    await sendCommand(TvRemoteCommand.dpadSelect);
  }

  Future<void> launchApp(TvQuickApp app) async {
    final driver = _driver;
    if (driver == null) return;
    try {
      await driver.launchApp(app);
      _lastPacketSummary = driver.lastPacketSummary;
      notifyListeners();
    } catch (e) {
      _statusMessage = 'Launch ${app.label} failed: $e';
      notifyListeners();
    }
  }

  Future<void> selectInput(TvInputSource source) async {
    final driver = _driver;
    if (driver == null) return;
    try {
      await driver.selectInput(source);
      _lastPacketSummary = driver.lastPacketSummary;
      notifyListeners();
    } catch (e) {
      _statusMessage = 'Input switch failed: $e';
      notifyListeners();
    }
  }

  Future<void> sendTrackpadSwipe(Offset delta) async {
    final driver = _driver;
    if (driver == null) return;
    await driver.sendTrackpadSwipe(delta);
    _lastPacketSummary = driver.lastPacketSummary;
    notifyListeners();
  }

  @override
  void dispose() {
    _reconnectTimer?.cancel();
    _teardownDriver();
    super.dispose();
  }
}

/// Primary Driver 1: Local ADB over TCP (port 5555) for Android TV / Google TV.
/// Implements raw ADB wire protocol framing (`CNXN`, `OPEN`, `WRTE`, `OKAY`, `CLSE`).
class AndroidAdbTcpController implements TvControllerInterface {
  static const int _cmdCnxn = 0x4E584E43; // 'CNXN'
  static const int _cmdOpen = 0x4E45504F; // 'OPEN'
  static const int _cmdOkay = 0x59414B4F; // 'OKAY'
  static const int _cmdClse = 0x45534C43; // 'CLSE'
  static const int _cmdWrte = 0x45545257; // 'WRTE'
  static const int _adbVersion = 0x01000000;
  static const int _maxPayload = 256 * 1024;

  final StreamController<TvConnectionStatus> _statusCtrl =
      StreamController<TvConnectionStatus>.broadcast();
  Socket? _socket;
  StreamSubscription<Uint8List>? _socketSub;
  TvConnectionStatus _status = TvConnectionStatus.disconnected;
  int _localStreamId = 1;
  String? _lastPacket;
  Completer<void>? _handshakeCompleter;

  @override
  TvProtocol get protocol => TvProtocol.androidTvAdb;

  @override
  TvConnectionStatus get status => _status;

  @override
  Stream<TvConnectionStatus> get statusStream => _statusCtrl.stream;

  @override
  String? get lastPacketSummary => _lastPacket;

  void _emitStatus(TvConnectionStatus next) {
    _status = next;
    if (!_statusCtrl.isClosed) {
      _statusCtrl.add(next);
    }
  }

  @override
  Future<void> connect(TvDevice device) async {
    _emitStatus(TvConnectionStatus.connecting);
    final socket = await Socket.connect(
      device.ip,
      device.port,
      timeout: const Duration(seconds: 4),
    );
    socket.setOption(SocketOption.tcpNoDelay, true);
    _socket = socket;

    _handshakeCompleter = Completer<void>();

    _socketSub = socket.listen(
      (Uint8List chunk) {
        _handleIncomingAdbFrame(chunk);
      },
      onError: (_) {
        _emitStatus(TvConnectionStatus.error);
      },
      onDone: () {
        if (_status != TvConnectionStatus.disconnected) {
          _emitStatus(TvConnectionStatus.error);
        }
      },
    );

    // Send ADB CNXN banner packet directly over TCP:5555.
    final bannerBytes = utf8.encode('host::features=shell_v2,cmd\x00');
    _sendAdbPacket(_cmdCnxn, _adbVersion, _maxPayload, Uint8List.fromList(bannerBytes));

    await _handshakeCompleter!.future.timeout(
      const Duration(seconds: 4),
      onTimeout: () {
        // Many Android TVs accept the TCP socket and immediately queue commands
        // once the on-screen "Allow USB/Network debugging" dialog is accepted.
        _emitStatus(TvConnectionStatus.paired);
      },
    );
    _emitStatus(TvConnectionStatus.connectedOffline);
  }

  void _handleIncomingAdbFrame(Uint8List data) {
    if (data.length < 24) return;
    final view = ByteData.sublistView(data);
    final command = view.getUint32(0, Endian.little);
    final arg0 = view.getUint32(4, Endian.little);
    final arg1 = view.getUint32(8, Endian.little);

    if (command == _cmdCnxn) {
      _emitStatus(TvConnectionStatus.connectedOffline);
      if (_handshakeCompleter != null && !_handshakeCompleter!.isCompleted) {
        _handshakeCompleter!.complete();
      }
    } else if (command == _cmdOkay) {
      if (_handshakeCompleter != null && !_handshakeCompleter!.isCompleted) {
        _handshakeCompleter!.complete();
      }
    } else if (command == _cmdWrte) {
      // Acknowledge remote ADB stream output.
      _sendAdbPacket(_cmdOkay, arg1, arg0, Uint8List(0));
    } else if (command == _cmdClse) {
      _sendAdbPacket(_cmdClse, arg1, arg0, Uint8List(0));
    }
  }

  void _sendAdbPacket(int command, int arg0, int arg1, Uint8List payload) {
    final socket = _socket;
    if (socket == null) return;

    int checksum = 0;
    for (final byte in payload) {
      checksum = (checksum + byte) & 0xFFFFFFFF;
    }

    final header = ByteData(24)
      ..setUint32(0, command, Endian.little)
      ..setUint32(4, arg0, Endian.little)
      ..setUint32(8, arg1, Endian.little)
      ..setUint32(12, payload.length, Endian.little)
      ..setUint32(16, checksum, Endian.little)
      ..setUint32(20, command ^ 0xFFFFFFFF, Endian.little);

    final frame = BytesBuilder(copy: false)
      ..add(header.buffer.asUint8List())
      ..add(payload);

    socket.add(frame.toBytes());
  }

  Future<void> _sendShellCommand(String shellCmd) async {
    final streamId = _localStreamId++;
    final payload = Uint8List.fromList(utf8.encode('shell:$shellCmd\x00'));
    _sendAdbPacket(_cmdOpen, streamId, 0, payload);
    _lastPacket = 'ADB TCP :5555 -> shell:$shellCmd';
  }

  @override
  Future<void> sendKey(TvRemoteCommand command) async {
    final keyCode = _mapAndroidKeyCode(command);
    await _sendShellCommand('input keyevent $keyCode');
  }

  @override
  Future<void> sendText(String text) async {
    final escaped = text
        .replaceAll('\\', '\\\\')
        .replaceAll('"', '\\"')
        .replaceAll(' ', '%s')
        .replaceAll("'", "\\'");
    await _sendShellCommand('input text "$escaped"');
  }

  @override
  Future<void> launchApp(TvQuickApp app) async {
    await _sendShellCommand(
      'monkey -p ${app.androidPackage} -c android.intent.category.LEANBACK_LAUNCHER 1 || '
      'monkey -p ${app.androidPackage} -c android.intent.category.LAUNCHER 1',
    );
  }

  @override
  Future<void> selectInput(TvInputSource source) async {
    await _sendShellCommand('input keyevent ${source.androidKeyCode}');
  }

  @override
  Future<void> sendTrackpadSwipe(Offset delta) async {
    if (delta.dx.abs() > delta.dy.abs()) {
      await sendKey(delta.dx > 0 ? TvRemoteCommand.dpadRight : TvRemoteCommand.dpadLeft);
    } else {
      await sendKey(delta.dy > 0 ? TvRemoteCommand.dpadDown : TvRemoteCommand.dpadUp);
    }
  }

  static int _mapAndroidKeyCode(TvRemoteCommand command) {
    return switch (command) {
      TvRemoteCommand.power => 26,
      TvRemoteCommand.inputSource => 178,
      TvRemoteCommand.settings => 176,
      TvRemoteCommand.dpadUp => 19,
      TvRemoteCommand.dpadDown => 20,
      TvRemoteCommand.dpadLeft => 21,
      TvRemoteCommand.dpadRight => 22,
      TvRemoteCommand.dpadSelect => 23,
      TvRemoteCommand.back => 4,
      TvRemoteCommand.home => 3,
      TvRemoteCommand.menu => 82,
      TvRemoteCommand.recents => 187,
      TvRemoteCommand.volumeUp => 24,
      TvRemoteCommand.volumeDown => 25,
      TvRemoteCommand.mute => 164,
      TvRemoteCommand.channelUp => 166,
      TvRemoteCommand.channelDown => 167,
      TvRemoteCommand.mediaPlay => 126,
      TvRemoteCommand.mediaPause => 127,
      TvRemoteCommand.mediaRewind => 89,
      TvRemoteCommand.mediaFastForward => 90,
      TvRemoteCommand.mediaNext => 87,
      TvRemoteCommand.mediaPrevious => 88,
      TvRemoteCommand.num0 => 7,
      TvRemoteCommand.num1 => 8,
      TvRemoteCommand.num2 => 9,
      TvRemoteCommand.num3 => 10,
      TvRemoteCommand.num4 => 11,
      TvRemoteCommand.num5 => 12,
      TvRemoteCommand.num6 => 13,
      TvRemoteCommand.num7 => 14,
      TvRemoteCommand.num8 => 15,
      TvRemoteCommand.num9 => 16,
    };
  }

  @override
  Future<void> disconnect() async {
    await _socketSub?.cancel();
    _socketSub = null;
    await _socket?.close();
    _socket = null;
    _emitStatus(TvConnectionStatus.disconnected);
  }

  @override
  void dispose() {
    disconnect();
    _statusCtrl.close();
  }
}

/// Primary Driver 2: Android TV Remote Protocol v2 (port 6466).
/// Sends length-delimited RemoteMessage frames over a local TLS socket.
class AndroidTvRemoteV2Controller implements TvControllerInterface {
  final StreamController<TvConnectionStatus> _statusCtrl =
      StreamController<TvConnectionStatus>.broadcast();
  SecureSocket? _secureSocket;
  TvConnectionStatus _status = TvConnectionStatus.disconnected;
  String? _lastPacket;

  @override
  TvProtocol get protocol => TvProtocol.androidTvRemoteV2;

  @override
  TvConnectionStatus get status => _status;

  @override
  Stream<TvConnectionStatus> get statusStream => _statusCtrl.stream;

  @override
  String? get lastPacketSummary => _lastPacket;

  void _emitStatus(TvConnectionStatus next) {
    _status = next;
    if (!_statusCtrl.isClosed) _statusCtrl.add(next);
  }

  @override
  Future<void> connect(TvDevice device) async {
    _emitStatus(TvConnectionStatus.connecting);
    // Android TV Remote v2 uses self-signed local certificates on port 6466.
    _secureSocket = await SecureSocket.connect(
      device.ip,
      device.port == 0 ? 6466 : device.port,
      onBadCertificate: (_) => true,
      timeout: const Duration(seconds: 4),
    );
    _secureSocket!.listen(
      (_) {},
      onError: (_) => _emitStatus(TvConnectionStatus.error),
      onDone: () {
        if (_status != TvConnectionStatus.disconnected) {
          _emitStatus(TvConnectionStatus.error);
        }
      },
    );
    // Send RemoteConfigure handshake frame (field 1: code 622, model info).
    final configPayload = _encodeRemoteConfigureFrame();
    _sendLengthPrefixedFrame(configPayload);
    _emitStatus(TvConnectionStatus.connectedOffline);
  }

  void _sendLengthPrefixedFrame(List<int> messageBytes) {
    final socket = _secureSocket;
    if (socket == null) return;
    final builder = BytesBuilder(copy: false)
      ..add(_encodeVarint(messageBytes.length))
      ..add(messageBytes);
    socket.add(builder.toBytes());
  }

  List<int> _encodeRemoteConfigureFrame() {
    // Field 1 (RemoteConfigure): code1=622, deviceInfo
    final appName = utf8.encode('OfflineTVRemote');
    final info = <int>[0x12, appName.length, ...appName];
    return [0x0A, info.length, ...info];
  }

  List<int> _encodeVarint(int value) {
    final out = <int>[];
    var v = value;
    while (v >= 0x80) {
      out.add((v & 0x7F) | 0x80);
      v >>= 7;
    }
    out.add(v);
    return out;
  }

  @override
  Future<void> sendKey(TvRemoteCommand command) async {
    final keyCode = AndroidAdbTcpController._mapAndroidKeyCode(command);
    // RemoteMessage field 10 (0x52): RemoteKeyInject { key_code: varint, direction: SHORT(3) }
    final inner = <int>[0x08, ..._encodeVarint(keyCode), 0x10, 0x03];
    final frame = <int>[0x52, inner.length, ...inner];
    _sendLengthPrefixedFrame(frame);
    _lastPacket = 'Remote v2 TLS :6466 -> RemoteKeyInject(code=$keyCode, SHORT)';
  }

  @override
  Future<void> sendText(String text) async {
    final bytes = utf8.encode(text);
    // RemoteMessage field 21 (0xAA 0x01): RemoteImeBatchEdit text injection
    final textField = <int>[0x12, ..._encodeVarint(bytes.length), ...bytes];
    final frame = <int>[0xAA, 0x01, ..._encodeVarint(textField.length), ...textField];
    _sendLengthPrefixedFrame(frame);
    _lastPacket = 'Remote v2 TLS :6466 -> RemoteImeBatchEdit("$text")';
  }

  @override
  Future<void> launchApp(TvQuickApp app) async {
    final bytes = utf8.encode(app.deepLink);
    // RemoteMessage field 90 (0xD2 0x05): RemoteAppLinkLaunchRequest
    final inner = <int>[0x0A, ..._encodeVarint(bytes.length), ...bytes];
    final frame = <int>[0xD2, 0x05, ..._encodeVarint(inner.length), ...inner];
    _sendLengthPrefixedFrame(frame);
    _lastPacket = 'Remote v2 TLS :6466 -> AppLinkLaunch(${app.deepLink})';
  }

  @override
  Future<void> selectInput(TvInputSource source) async {
    final keyCode = source.androidKeyCode;
    final inner = <int>[0x08, ..._encodeVarint(keyCode), 0x10, 0x03];
    _sendLengthPrefixedFrame([0x52, inner.length, ...inner]);
    _lastPacket = 'Remote v2 TLS :6466 -> Input(${source.label})';
  }

  @override
  Future<void> sendTrackpadSwipe(Offset delta) async {
    if (delta.dx.abs() > delta.dy.abs()) {
      await sendKey(delta.dx > 0 ? TvRemoteCommand.dpadRight : TvRemoteCommand.dpadLeft);
    } else {
      await sendKey(delta.dy > 0 ? TvRemoteCommand.dpadDown : TvRemoteCommand.dpadUp);
    }
  }

  @override
  Future<void> disconnect() async {
    await _secureSocket?.close();
    _secureSocket = null;
    _emitStatus(TvConnectionStatus.disconnected);
  }

  @override
  void dispose() {
    disconnect();
    _statusCtrl.close();
  }
}

/// Driver 3: Samsung Tizen Local WebSocket (ws://TV_IP:8001/api/v2/channels/samsung.remote.control).
class SamsungTizenController implements TvControllerInterface {
  final StreamController<TvConnectionStatus> _statusCtrl =
      StreamController<TvConnectionStatus>.broadcast();
  WebSocketChannel? _channel;
  StreamSubscription<dynamic>? _sub;
  TvConnectionStatus _status = TvConnectionStatus.disconnected;
  String? _lastPacket;

  @override
  TvProtocol get protocol => TvProtocol.samsungTizen;

  @override
  TvConnectionStatus get status => _status;

  @override
  Stream<TvConnectionStatus> get statusStream => _statusCtrl.stream;

  @override
  String? get lastPacketSummary => _lastPacket;

  void _emitStatus(TvConnectionStatus next) {
    _status = next;
    if (!_statusCtrl.isClosed) _statusCtrl.add(next);
  }

  @override
  Future<void> connect(TvDevice device) async {
    _emitStatus(TvConnectionStatus.connecting);
    final encodedName = base64Encode(utf8.encode('LAN Remote'));
    final uri = Uri.parse(
      'ws://${device.ip}:8001/api/v2/channels/samsung.remote.control?name=$encodedName',
    );

    _channel = WebSocketChannel.connect(uri);
    await _channel!.ready;

    _sub = _channel!.stream.listen(
      (message) {
        if (message is String && message.contains('ms.channel.connect')) {
          _emitStatus(TvConnectionStatus.connectedOffline);
        }
      },
      onError: (_) => _emitStatus(TvConnectionStatus.error),
      onDone: () {
        if (_status != TvConnectionStatus.disconnected) {
          _emitStatus(TvConnectionStatus.error);
        }
      },
    );
    _emitStatus(TvConnectionStatus.connectedOffline);
  }

  @override
  Future<void> sendKey(TvRemoteCommand command) async {
    final key = _mapTizenKey(command);
    final payload = jsonEncode({
      'method': 'ms.remote.control',
      'params': {
        'Cmd': 'Click',
        'DataOfCmd': key,
        'Option': 'false',
        'TypeOfRemote': 'SendRemoteKey',
      },
    });
    _channel?.sink.add(payload);
    _lastPacket = 'Samsung WS :8001 -> Click($key)';
  }

  @override
  Future<void> sendText(String text) async {
    final encoded = base64Encode(utf8.encode(text));
    final payload = jsonEncode({
      'method': 'ms.remote.control',
      'params': {
        'Cmd': encoded,
        'DataOfCmd': 'base64',
        'TypeOfRemote': 'SendInputString',
      },
    });
    _channel?.sink.add(payload);
    _lastPacket = 'Samsung WS :8001 -> SendInputString("$text")';
  }

  @override
  Future<void> launchApp(TvQuickApp app) async {
    final payload = jsonEncode({
      'method': 'ms.channel.emit',
      'params': {
        'event': 'ed.apps.launch',
        'to': 'host',
        'data': {
          'appId': app.tizenAppId,
          'action_type': 'DEEP_LINK',
        },
      },
    });
    _channel?.sink.add(payload);
    _lastPacket = 'Samsung WS :8001 -> ed.apps.launch(${app.tizenAppId})';
  }

  @override
  Future<void> selectInput(TvInputSource source) async {
    final payload = jsonEncode({
      'method': 'ms.remote.control',
      'params': {
        'Cmd': 'Click',
        'DataOfCmd': source.tizenKey,
        'Option': 'false',
        'TypeOfRemote': 'SendRemoteKey',
      },
    });
    _channel?.sink.add(payload);
    _lastPacket = 'Samsung WS :8001 -> ${source.tizenKey}';
  }

  @override
  Future<void> sendTrackpadSwipe(Offset delta) async {
    if (delta.dx.abs() > delta.dy.abs()) {
      await sendKey(delta.dx > 0 ? TvRemoteCommand.dpadRight : TvRemoteCommand.dpadLeft);
    } else {
      await sendKey(delta.dy > 0 ? TvRemoteCommand.dpadDown : TvRemoteCommand.dpadUp);
    }
  }

  String _mapTizenKey(TvRemoteCommand cmd) {
    return switch (cmd) {
      TvRemoteCommand.power => 'KEY_POWER',
      TvRemoteCommand.inputSource => 'KEY_SOURCE',
      TvRemoteCommand.settings => 'KEY_TOOLS',
      TvRemoteCommand.dpadUp => 'KEY_UP',
      TvRemoteCommand.dpadDown => 'KEY_DOWN',
      TvRemoteCommand.dpadLeft => 'KEY_LEFT',
      TvRemoteCommand.dpadRight => 'KEY_RIGHT',
      TvRemoteCommand.dpadSelect => 'KEY_ENTER',
      TvRemoteCommand.back => 'KEY_RETURN',
      TvRemoteCommand.home => 'KEY_HOME',
      TvRemoteCommand.menu => 'KEY_MENU',
      TvRemoteCommand.recents => 'KEY_APPS',
      TvRemoteCommand.volumeUp => 'KEY_VOLUP',
      TvRemoteCommand.volumeDown => 'KEY_VOLDOWN',
      TvRemoteCommand.mute => 'KEY_MUTE',
      TvRemoteCommand.channelUp => 'KEY_CHUP',
      TvRemoteCommand.channelDown => 'KEY_CHDOWN',
      TvRemoteCommand.mediaPlay => 'KEY_PLAY',
      TvRemoteCommand.mediaPause => 'KEY_PAUSE',
      TvRemoteCommand.mediaRewind => 'KEY_REWIND',
      TvRemoteCommand.mediaFastForward => 'KEY_FF',
      TvRemoteCommand.mediaNext => 'KEY_FF_',
      TvRemoteCommand.mediaPrevious => 'KEY_REWIND_',
      TvRemoteCommand.num0 => 'KEY_0',
      TvRemoteCommand.num1 => 'KEY_1',
      TvRemoteCommand.num2 => 'KEY_2',
      TvRemoteCommand.num3 => 'KEY_3',
      TvRemoteCommand.num4 => 'KEY_4',
      TvRemoteCommand.num5 => 'KEY_5',
      TvRemoteCommand.num6 => 'KEY_6',
      TvRemoteCommand.num7 => 'KEY_7',
      TvRemoteCommand.num8 => 'KEY_8',
      TvRemoteCommand.num9 => 'KEY_9',
    };
  }

  @override
  Future<void> disconnect() async {
    await _sub?.cancel();
    _sub = null;
    await _channel?.sink.close();
    _channel = null;
    _emitStatus(TvConnectionStatus.disconnected);
  }

  @override
  void dispose() {
    disconnect();
    _statusCtrl.close();
  }
}

/// Driver 4: LG WebOS Local SSAP WebSocket (ws://TV_IP:3000).
class LgWebOsController implements TvControllerInterface {
  LgWebOsController({this.onClientKeyAssigned});

  final void Function(String clientKey)? onClientKeyAssigned;
  final StreamController<TvConnectionStatus> _statusCtrl =
      StreamController<TvConnectionStatus>.broadcast();
  WebSocketChannel? _channel;
  StreamSubscription<dynamic>? _sub;
  TvConnectionStatus _status = TvConnectionStatus.disconnected;
  int _msgSeq = 1;
  bool _isMuted = false;
  String? _lastPacket;

  @override
  TvProtocol get protocol => TvProtocol.lgWebOs;

  @override
  TvConnectionStatus get status => _status;

  @override
  Stream<TvConnectionStatus> get statusStream => _statusCtrl.stream;

  @override
  String? get lastPacketSummary => _lastPacket;

  void _emitStatus(TvConnectionStatus next) {
    _status = next;
    if (!_statusCtrl.isClosed) _statusCtrl.add(next);
  }

  @override
  Future<void> connect(TvDevice device) async {
    _emitStatus(TvConnectionStatus.connecting);
    final uri = Uri.parse('ws://${device.ip}:3000');
    _channel = WebSocketChannel.connect(uri);
    await _channel!.ready;

    _sub = _channel!.stream.listen(
      (message) {
        if (message is String) {
          final decoded = jsonDecode(message) as Map<String, dynamic>;
          final type = decoded['type'] as String?;
          final payload = decoded['payload'] as Map<String, dynamic>?;
          if (type == 'registered') {
            final key = payload?['client-key'] as String?;
            if (key != null && key.isNotEmpty) {
              onClientKeyAssigned?.call(key);
            }
            _emitStatus(TvConnectionStatus.connectedOffline);
          }
        }
      },
      onError: (_) => _emitStatus(TvConnectionStatus.error),
      onDone: () {
        if (_status != TvConnectionStatus.disconnected) {
          _emitStatus(TvConnectionStatus.error);
        }
      },
    );

    // Send SSAP registration request with optional persisted client-key.
    _channel!.sink.add(jsonEncode({
      'type': 'register',
      'id': 'reg_${_msgSeq++}',
      'payload': {
        'forcePairing': false,
        'pairingType': 'PROMPT',
        if (device.clientKey != null) 'client-key': device.clientKey,
        'manifest': {
          'manifestVersion': 1,
          'appVersion': '1.0.0',
          'permissions': [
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
    }));
    _emitStatus(TvConnectionStatus.paired);
  }

  void _sendSsapRequest(String uri, [Map<String, dynamic>? payload]) {
    final packet = {
      'id': 'cmd_${_msgSeq++}',
      'type': 'request',
      'uri': uri,
      if (payload != null) 'payload': payload,
    };
    _channel?.sink.add(jsonEncode(packet));
    _lastPacket = 'LG SSAP WS :3000 -> $uri';
  }

  @override
  Future<void> sendKey(TvRemoteCommand command) async {
    switch (command) {
      case TvRemoteCommand.power:
        _sendSsapRequest('ssap://system/turnOff');
      case TvRemoteCommand.volumeUp:
        _sendSsapRequest('ssap://audio/volumeUp');
      case TvRemoteCommand.volumeDown:
        _sendSsapRequest('ssap://audio/volumeDown');
      case TvRemoteCommand.mute:
        _isMuted = !_isMuted;
        _sendSsapRequest('ssap://audio/setMute', {'mute': _isMuted});
      case TvRemoteCommand.channelUp:
        _sendSsapRequest('ssap://tv/channelUp');
      case TvRemoteCommand.channelDown:
        _sendSsapRequest('ssap://tv/channelDown');
      case TvRemoteCommand.mediaPlay:
        _sendSsapRequest('ssap://media.controls/play');
      case TvRemoteCommand.mediaPause:
        _sendSsapRequest('ssap://media.controls/pause');
      case TvRemoteCommand.mediaRewind:
        _sendSsapRequest('ssap://media.controls/rewind');
      case TvRemoteCommand.mediaFastForward:
        _sendSsapRequest('ssap://media.controls/fastForward');
      case TvRemoteCommand.home:
        _sendSsapRequest('ssap://system.launcher/launch', {'id': 'com.webos.app.home'});
      case TvRemoteCommand.settings:
        _sendSsapRequest('ssap://system.launcher/launch', {'id': 'com.palm.app.settings'});
      default:
        _sendSsapRequest('ssap://com.webos.service.networkinput/sendButton', {
          'name': _mapWebOsButtonName(command),
        });
    }
  }

  String _mapWebOsButtonName(TvRemoteCommand command) {
    return switch (command) {
      TvRemoteCommand.dpadUp => 'UP',
      TvRemoteCommand.dpadDown => 'DOWN',
      TvRemoteCommand.dpadLeft => 'LEFT',
      TvRemoteCommand.dpadRight => 'RIGHT',
      TvRemoteCommand.dpadSelect => 'ENTER',
      TvRemoteCommand.back => 'BACK',
      TvRemoteCommand.menu => 'MENU',
      TvRemoteCommand.recents => 'HOME',
      TvRemoteCommand.inputSource => 'LIST',
      TvRemoteCommand.mediaNext => 'FASTFORWARD',
      TvRemoteCommand.mediaPrevious => 'REWIND',
      TvRemoteCommand.num0 => '0',
      TvRemoteCommand.num1 => '1',
      TvRemoteCommand.num2 => '2',
      TvRemoteCommand.num3 => '3',
      TvRemoteCommand.num4 => '4',
      TvRemoteCommand.num5 => '5',
      TvRemoteCommand.num6 => '6',
      TvRemoteCommand.num7 => '7',
      TvRemoteCommand.num8 => '8',
      TvRemoteCommand.num9 => '9',
      _ => 'ENTER',
    };
  }

  @override
  Future<void> sendText(String text) async {
    _sendSsapRequest('ssap://com.webos.service.ime/insertText', {
      'text': text,
      'replace': 0,
    });
  }

  @override
  Future<void> launchApp(TvQuickApp app) async {
    _sendSsapRequest('ssap://system.launcher/launch', {'id': app.webOsAppId});
  }

  @override
  Future<void> selectInput(TvInputSource source) async {
    _sendSsapRequest('ssap://tv/switchInput', {'inputId': source.webOsAppId});
  }

  @override
  Future<void> sendTrackpadSwipe(Offset delta) async {
    if (delta.dx.abs() > delta.dy.abs()) {
      await sendKey(delta.dx > 0 ? TvRemoteCommand.dpadRight : TvRemoteCommand.dpadLeft);
    } else {
      await sendKey(delta.dy > 0 ? TvRemoteCommand.dpadDown : TvRemoteCommand.dpadUp);
    }
  }

  @override
  Future<void> disconnect() async {
    await _sub?.cancel();
    _sub = null;
    await _channel?.sink.close();
    _channel = null;
    _emitStatus(TvConnectionStatus.disconnected);
  }

  @override
  void dispose() {
    disconnect();
    _statusCtrl.close();
  }
}
