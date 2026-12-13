import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'screens/remote_screen.dart';
import 'services/discovery_service.dart';
import 'services/tv_controller.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  SystemChrome.setPreferredOrientations([
    DeviceOrientation.portraitUp,
  ]);
  SystemChrome.setSystemUIOverlayStyle(
    const SystemUiOverlayStyle(
      statusBarColor: Colors.transparent,
      statusBarIconBrightness: Brightness.light,
      systemNavigationBarColor: Color(0xFF0B0E14),
      systemNavigationBarIconBrightness: Brightness.light,
    ),
  );
  runApp(const OfflineTvRemoteApp());
}

class OfflineTvRemoteApp extends StatefulWidget {
  const OfflineTvRemoteApp({super.key});

  @override
  State<OfflineTvRemoteApp> createState() => _OfflineTvRemoteAppState();
}

class _OfflineTvRemoteAppState extends State<OfflineTvRemoteApp> {
  late final DiscoveryService _discoveryService;
  late final TvSessionController _sessionController;

  @override
  void initState() {
    super.initState();
    _discoveryService = DiscoveryService();
    _sessionController = TvSessionController(discoveryService: _discoveryService);
  }

  @override
  void dispose() {
    _sessionController.dispose();
    _discoveryService.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'LAN TV Remote',
      debugShowCheckedModeBanner: false,
      themeMode: ThemeMode.dark,
      darkTheme: ThemeData(
        useMaterial3: true,
        brightness: Brightness.dark,
        scaffoldBackgroundColor: const Color(0xFF0B0E14),
        colorScheme: ColorScheme.fromSeed(
          seedColor: const Color(0xFF10B981),
          brightness: Brightness.dark,
          surface: const Color(0xFF141923),
        ),
      ),
      home: RemoteScreen(
        discoveryService: _discoveryService,
        sessionController: _sessionController,
      ),
    );
  }
}
