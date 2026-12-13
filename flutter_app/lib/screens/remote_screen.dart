import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../services/discovery_service.dart';
import '../services/tv_controller.dart';
import '../widgets/numpad_modal.dart';
import '../widgets/touchpad_widget.dart';

/// Single-handed ergonomic dark-mode Smart TV Remote Control screen.
class RemoteScreen extends StatefulWidget {
  const RemoteScreen({
    super.key,
    required this.discoveryService,
    required this.sessionController,
  });

  final DiscoveryService discoveryService;
  final TvSessionController sessionController;

  @override
  State<RemoteScreen> createState() => _RemoteScreenState();
}

class _RemoteScreenState extends State<RemoteScreen> {
  bool _isTouchpadMode = false;

  @override
  void initState() {
    super.initState();
    widget.discoveryService.addListener(_onServiceChanged);
    widget.sessionController.addListener(_onServiceChanged);
    _bootstrapLocalNetwork();
  }

  Future<void> _bootstrapLocalNetwork() async {
    await widget.discoveryService.initialize();
    await widget.discoveryService.startScan();

    // Auto-reconnect to the most recently paired TV if available locally.
    final saved = widget.discoveryService.savedDevices;
    if (saved.isNotEmpty && !widget.sessionController.isConnected) {
      await widget.sessionController.connect(saved.first);
    }
  }

  void _onServiceChanged() {
    if (mounted) setState(() {});
  }

  @override
  void dispose() {
    widget.discoveryService.removeListener(_onServiceChanged);
    widget.sessionController.removeListener(_onServiceChanged);
    super.dispose();
  }

  Future<void> _send(TvRemoteCommand cmd, {bool heavy = false}) async {
    if (heavy) {
      HapticFeedback.mediumImpact();
    } else {
      HapticFeedback.lightImpact();
    }
    if (!widget.sessionController.isConnected &&
        widget.sessionController.activeDevice == null) {
      _openDiscoverySheet();
      return;
    }
    await widget.sessionController.sendCommand(cmd);
  }

  Future<void> _openDiscoverySheet() async {
    HapticFeedback.lightImpact();
    await showModalBottomSheet<void>(
      context: context,
      backgroundColor: const Color(0xFF111620),
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
      ),
      builder: (ctx) => _TvDiscoverySheet(
        discoveryService: widget.discoveryService,
        sessionController: widget.sessionController,
      ),
    );
  }

  Future<void> _openKeyboardDialog() async {
    HapticFeedback.lightImpact();
    final textController = TextEditingController();
    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: const Color(0xFF141923),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(22)),
        title: const Text(
          'TV Remote Keyboard',
          style: TextStyle(color: Colors.white, fontSize: 17, fontWeight: FontWeight.w600),
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'Type a search query or URL to send directly to the focused TV input field.',
              style: TextStyle(color: Colors.white60, fontSize: 12.5),
            ),
            const SizedBox(height: 14),
            TextField(
              controller: textController,
              autofocus: true,
              style: const TextStyle(color: Colors.white),
              textInputAction: TextInputAction.send,
              onSubmitted: (value) async {
                if (value.trim().isEmpty) return;
                HapticFeedback.mediumImpact();
                await widget.sessionController.sendText(value.trim());
                await widget.sessionController.sendCommand(TvRemoteCommand.dpadSelect);
                if (ctx.mounted) Navigator.of(ctx).pop();
              },
              decoration: InputDecoration(
                hintText: 'e.g. 4K Nature Documentary',
                hintStyle: const TextStyle(color: Colors.white30),
                filled: true,
                fillColor: const Color(0xFF0B0E14),
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(14),
                  borderSide: const BorderSide(color: Colors.white12),
                ),
                focusedBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(14),
                  borderSide: const BorderSide(color: Color(0xFF10B981)),
                ),
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: const Text('Cancel', style: TextStyle(color: Colors.white54)),
          ),
          FilledButton(
            style: FilledButton.styleFrom(
              backgroundColor: const Color(0xFF10B981),
              foregroundColor: const Color(0xFF062016),
            ),
            onPressed: () async {
              final text = textController.text.trim();
              if (text.isEmpty) return;
              HapticFeedback.mediumImpact();
              await widget.sessionController.sendText(text);
              if (ctx.mounted) Navigator.of(ctx).pop();
            },
            child: const Text('Send Text'),
          ),
        ],
      ),
    );
  }

  Future<void> _openInputSourceSheet() async {
    HapticFeedback.lightImpact();
    await showModalBottomSheet<void>(
      context: context,
      backgroundColor: const Color(0xFF111620),
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
      ),
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 12, 20, 24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Center(
                child: Container(
                  width: 40,
                  height: 4,
                  decoration: BoxDecoration(
                    color: Colors.white24,
                    borderRadius: BorderRadius.circular(2),
                  ),
                ),
              ),
              const SizedBox(height: 18),
              const Text(
                'Select TV Input Source',
                style: TextStyle(color: Colors.white, fontSize: 16, fontWeight: FontWeight.w600),
              ),
              const SizedBox(height: 14),
              Wrap(
                spacing: 10,
                runSpacing: 10,
                children: [
                  for (final source in TvInputSource.values)
                    SizedBox(
                      width: (MediaQuery.of(ctx).size.width - 50) / 2,
                      child: Material(
                        color: const Color(0xFF18202C),
                        borderRadius: BorderRadius.circular(14),
                        child: InkWell(
                          borderRadius: BorderRadius.circular(14),
                          onTap: () async {
                            HapticFeedback.lightImpact();
                            await widget.sessionController.selectInput(source);
                            if (ctx.mounted) Navigator.of(ctx).pop();
                          },
                          child: Padding(
                            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
                            child: Row(
                              children: [
                                const Icon(Icons.settings_input_hdmi_rounded,
                                    size: 18, color: Color(0xFF10B981)),
                                const SizedBox(width: 10),
                                Text(
                                  source.label,
                                  style: const TextStyle(
                                    color: Colors.white,
                                    fontWeight: FontWeight.w500,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                    ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final session = widget.sessionController;
    final discovery = widget.discoveryService;
    final activeDevice = session.activeDevice;
    final status = discovery.isScanning && !session.isConnected
        ? TvConnectionStatus.scanning
        : session.status;

    return Scaffold(
      backgroundColor: const Color(0xFF0B0E14),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(18, 12, 18, 22),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // Top Bar: Device Selector + Connection Status Badge
              Row(
                children: [
                  Expanded(
                    child: GestureDetector(
                      onTap: _openDiscoverySheet,
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                        decoration: BoxDecoration(
                          color: const Color(0xFF141923),
                          borderRadius: BorderRadius.circular(16),
                          border: Border.all(color: Colors.white.withOpacity(0.08)),
                        ),
                        child: Row(
                          children: [
                            const Icon(Icons.tv_rounded, color: Colors.white70, size: 20),
                            const SizedBox(width: 10),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    activeDevice?.name ?? 'Select Smart TV',
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      color: Colors.white,
                                      fontSize: 14,
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                  Text(
                                    activeDevice != null
                                        ? '${activeDevice.ip} · ${activeDevice.protocol.label}'
                                        : 'Tap to scan local Wi-Fi or enter IP',
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      color: Colors.white54,
                                      fontSize: 11,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            const Icon(Icons.keyboard_arrow_down_rounded, color: Colors.white54),
                          ],
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(width: 10),
                  _StatusBadge(
                    status: status,
                    onTap: () {
                      HapticFeedback.lightImpact();
                      if (activeDevice != null && !session.isConnected) {
                        session.connect(activeDevice);
                      } else {
                        _openDiscoverySheet();
                      }
                    },
                  ),
                ],
              ),
              if (session.statusMessage != null) ...[
                const SizedBox(height: 8),
                Text(
                  session.statusMessage!,
                  textAlign: TextAlign.center,
                  style: const TextStyle(color: Color(0xFFF59E0B), fontSize: 11.5),
                ),
              ],
              const SizedBox(height: 16),

              // Row 1: Power, Input Source, Keyboard, Settings
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  _CircleActionButton(
                    icon: Icons.power_settings_new_rounded,
                    tooltip: 'Power Toggle',
                    accentColor: const Color(0xFFEF4444),
                    onTap: () => _send(TvRemoteCommand.power, heavy: true),
                  ),
                  _CircleActionButton(
                    icon: Icons.input_rounded,
                    tooltip: 'Input / Source',
                    onTap: _openInputSourceSheet,
                  ),
                  _CircleActionButton(
                    icon: Icons.keyboard_rounded,
                    tooltip: 'Remote Keyboard',
                    onTap: _openKeyboardDialog,
                  ),
                  _CircleActionButton(
                    icon: Icons.settings_outlined,
                    tooltip: 'TV Settings',
                    onTap: () => _send(TvRemoteCommand.settings),
                  ),
                ],
              ),
              const SizedBox(height: 16),

              // Navigation Mode Switch (D-Pad vs Touchpad) + Numeric Keypad trigger
              Row(
                children: [
                  Expanded(
                    child: Container(
                      padding: const EdgeInsets.all(4),
                      decoration: BoxDecoration(
                        color: const Color(0xFF141923),
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(color: Colors.white.withOpacity(0.06)),
                      ),
                      child: Row(
                        children: [
                          Expanded(
                            child: _ModeToggleButton(
                              label: 'D-Pad',
                              icon: Icons.gamepad_outlined,
                              selected: !_isTouchpadMode,
                              onTap: () {
                                HapticFeedback.selectionClick();
                                setState(() => _isTouchpadMode = false);
                              },
                            ),
                          ),
                          Expanded(
                            child: _ModeToggleButton(
                              label: 'Touchpad',
                              icon: Icons.touch_app_outlined,
                              selected: _isTouchpadMode,
                              onTap: () {
                                HapticFeedback.selectionClick();
                                setState(() => _isTouchpadMode = true);
                              },
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Material(
                    color: const Color(0xFF141923),
                    borderRadius: BorderRadius.circular(14),
                    child: InkWell(
                      borderRadius: BorderRadius.circular(14),
                      onTap: () {
                        HapticFeedback.lightImpact();
                        NumpadModal.show(
                          context,
                          onSubmitChannel: widget.sessionController.sendChannelNumber,
                        );
                      },
                      child: Container(
                        height: 46,
                        padding: const EdgeInsets.symmetric(horizontal: 14),
                        decoration: BoxDecoration(
                          borderRadius: BorderRadius.circular(14),
                          border: Border.all(color: Colors.white.withOpacity(0.08)),
                        ),
                        child: const Row(
                          children: [
                            Icon(Icons.dialpad_rounded, color: Colors.white70, size: 18),
                            SizedBox(width: 6),
                            Text(
                              '123',
                              style: TextStyle(
                                color: Colors.white,
                                fontSize: 13,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 16),

              // Primary Ergonomic Thumb Area: 4-Way D-Pad OR Trackpad
              AnimatedSwitcher(
                duration: const Duration(milliseconds: 180),
                child: _isTouchpadMode
                    ? TouchpadWidget(
                        key: const ValueKey('touchpad'),
                        onCommand: (cmd) => _send(cmd),
                        onSwipeDelta: widget.sessionController.sendTrackpadSwipe,
                      )
                    : _DpadCluster(
                        key: const ValueKey('dpad'),
                        onCommand: _send,
                      ),
              ),
              const SizedBox(height: 16),

              // System Navigation Row: Back, Home, Menu, Recents
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  _PillNavButton(
                    icon: Icons.arrow_back_rounded,
                    label: 'Back',
                    onTap: () => _send(TvRemoteCommand.back),
                  ),
                  _PillNavButton(
                    icon: Icons.home_rounded,
                    label: 'Home',
                    onTap: () => _send(TvRemoteCommand.home),
                  ),
                  _PillNavButton(
                    icon: Icons.menu_rounded,
                    label: 'Menu',
                    onTap: () => _send(TvRemoteCommand.menu),
                  ),
                  _PillNavButton(
                    icon: Icons.view_carousel_outlined,
                    label: 'Recents',
                    onTap: () => _send(TvRemoteCommand.recents),
                  ),
                ],
              ),
              const SizedBox(height: 16),

              // Audio & Channel Rockers + Mute (Bottom Thumb Reach Zone)
              Row(
                children: [
                  Expanded(
                    child: _RockerControl(
                      label: 'VOL',
                      topIcon: Icons.add_rounded,
                      bottomIcon: Icons.remove_rounded,
                      onTopPressed: () => _send(TvRemoteCommand.volumeUp),
                      onBottomPressed: () => _send(TvRemoteCommand.volumeDown),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Column(
                    children: [
                      _CenterUtilityButton(
                        icon: Icons.volume_off_rounded,
                        label: 'Mute',
                        onTap: () => _send(TvRemoteCommand.mute),
                      ),
                      const SizedBox(height: 10),
                      _CenterUtilityButton(
                        icon: Icons.play_arrow_rounded,
                        label: 'Play',
                        onTap: () => _send(TvRemoteCommand.mediaPlay),
                      ),
                    ],
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: _RockerControl(
                      label: 'CH',
                      topIcon: Icons.keyboard_arrow_up_rounded,
                      bottomIcon: Icons.keyboard_arrow_down_rounded,
                      onTopPressed: () => _send(TvRemoteCommand.channelUp),
                      onBottomPressed: () => _send(TvRemoteCommand.channelDown),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 16),

              // Media Playback Bar: Previous, Rewind, Pause, Fast-Forward, Next
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                decoration: BoxDecoration(
                  color: const Color(0xFF141923),
                  borderRadius: BorderRadius.circular(18),
                  border: Border.all(color: Colors.white.withOpacity(0.06)),
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceAround,
                  children: [
                    _MediaIconButton(
                      icon: Icons.skip_previous_rounded,
                      tooltip: 'Previous',
                      onTap: () => _send(TvRemoteCommand.mediaPrevious),
                    ),
                    _MediaIconButton(
                      icon: Icons.fast_rewind_rounded,
                      tooltip: 'Rewind',
                      onTap: () => _send(TvRemoteCommand.mediaRewind),
                    ),
                    _MediaIconButton(
                      icon: Icons.pause_rounded,
                      tooltip: 'Pause',
                      isAccent: true,
                      onTap: () => _send(TvRemoteCommand.mediaPause),
                    ),
                    _MediaIconButton(
                      icon: Icons.fast_forward_rounded,
                      tooltip: 'Fast Forward',
                      onTap: () => _send(TvRemoteCommand.mediaFastForward),
                    ),
                    _MediaIconButton(
                      icon: Icons.skip_next_rounded,
                      tooltip: 'Next',
                      onTap: () => _send(TvRemoteCommand.mediaNext),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 16),

              // Quick App Launchers
              const Text(
                'Quick App Launchers',
                style: TextStyle(
                  color: Colors.white60,
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                ),
              ),
              const SizedBox(height: 8),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (final app in TvQuickApp.values)
                    _QuickAppChip(
                      app: app,
                      onTap: () {
                        HapticFeedback.lightImpact();
                        widget.sessionController.launchApp(app);
                      },
                    ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _StatusBadge extends StatelessWidget {
  const _StatusBadge({required this.status, required this.onTap});

  final TvConnectionStatus status;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final (Color color, IconData icon) = switch (status) {
      TvConnectionStatus.connectedOffline => (const Color(0xFF10B981), Icons.wifi_tethering),
      TvConnectionStatus.paired => (const Color(0xFF38BDF8), Icons.link_rounded),
      TvConnectionStatus.scanning || TvConnectionStatus.connecting => (
          const Color(0xFFF59E0B),
          Icons.radar_rounded,
        ),
      TvConnectionStatus.error => (const Color(0xFFEF4444), Icons.wifi_off_rounded),
      TvConnectionStatus.disconnected => (Colors.white54, Icons.portable_wifi_off_rounded),
    };

    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 10),
        decoration: BoxDecoration(
          color: color.withOpacity(0.14),
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: color.withOpacity(0.4)),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 15, color: color),
            const SizedBox(width: 6),
            Text(
              status.label,
              style: TextStyle(
                color: color,
                fontSize: 11,
                fontWeight: FontWeight.w600,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _DpadCluster extends StatelessWidget {
  const _DpadCluster({super.key, required this.onCommand});

  final Future<void> Function(TvRemoteCommand cmd, {bool heavy}) onCommand;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Container(
        width: 224,
        height: 224,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: const Color(0xFF141923),
          border: Border.all(color: Colors.white.withOpacity(0.08), width: 1.5),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withOpacity(0.45),
              blurRadius: 20,
              offset: const Offset(0, 10),
            ),
          ],
        ),
        child: Stack(
          alignment: Alignment.center,
          children: [
            Positioned(
              top: 10,
              child: _DpadDirectionButton(
                icon: Icons.keyboard_arrow_up_rounded,
                onTap: () => onCommand(TvRemoteCommand.dpadUp),
              ),
            ),
            Positioned(
              bottom: 10,
              child: _DpadDirectionButton(
                icon: Icons.keyboard_arrow_down_rounded,
                onTap: () => onCommand(TvRemoteCommand.dpadDown),
              ),
            ),
            Positioned(
              left: 10,
              child: _DpadDirectionButton(
                icon: Icons.keyboard_arrow_left_rounded,
                onTap: () => onCommand(TvRemoteCommand.dpadLeft),
              ),
            ),
            Positioned(
              right: 10,
              child: _DpadDirectionButton(
                icon: Icons.keyboard_arrow_right_rounded,
                onTap: () => onCommand(TvRemoteCommand.dpadRight),
              ),
            ),
            Material(
              color: const Color(0xFF1F2736),
              shape: const CircleBorder(),
              child: InkWell(
                customBorder: const CircleBorder(),
                onTap: () => onCommand(TvRemoteCommand.dpadSelect, heavy: true),
                child: Container(
                  width: 82,
                  height: 82,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    border: Border.all(color: const Color(0xFF10B981).withOpacity(0.5), width: 1.5),
                  ),
                  alignment: Alignment.center,
                  child: const Text(
                    'OK',
                    style: TextStyle(
                      color: Colors.white,
                      fontSize: 16,
                      fontWeight: FontWeight.w700,
                      letterSpacing: 1,
                    ),
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _DpadDirectionButton extends StatelessWidget {
  const _DpadDirectionButton({required this.icon, required this.onTap});

  final IconData icon;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.transparent,
      shape: const CircleBorder(),
      child: InkWell(
        customBorder: const CircleBorder(),
        onTap: onTap,
        child: SizedBox(
          width: 56,
          height: 56,
          child: Icon(icon, color: Colors.white70, size: 32),
        ),
      ),
    );
  }
}

class _CircleActionButton extends StatelessWidget {
  const _CircleActionButton({
    required this.icon,
    required this.tooltip,
    required this.onTap,
    this.accentColor,
  });

  final IconData icon;
  final String tooltip;
  final VoidCallback onTap;
  final Color? accentColor;

  @override
  Widget build(BuildContext context) {
    return Tooltip(
      message: tooltip,
      child: Material(
        color: const Color(0xFF141923),
        shape: const CircleBorder(),
        child: InkWell(
          customBorder: const CircleBorder(),
          onTap: onTap,
          child: Container(
            width: 54,
            height: 54,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              border: Border.all(color: (accentColor ?? Colors.white).withOpacity(0.14)),
            ),
            child: Icon(icon, color: accentColor ?? Colors.white70, size: 22),
          ),
        ),
      ),
    );
  }
}

class _ModeToggleButton extends StatelessWidget {
  const _ModeToggleButton({
    required this.label,
    required this.icon,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final IconData icon;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        height: 38,
        decoration: BoxDecoration(
          color: selected ? const Color(0xFF222B3B) : Colors.transparent,
          borderRadius: BorderRadius.circular(10),
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(icon, size: 16, color: selected ? const Color(0xFF10B981) : Colors.white54),
            const SizedBox(width: 6),
            Text(
              label,
              style: TextStyle(
                color: selected ? Colors.white : Colors.white54,
                fontSize: 12.5,
                fontWeight: FontWeight.w600,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _PillNavButton extends StatelessWidget {
  const _PillNavButton({
    required this.icon,
    required this.label,
    required this.onTap,
  });

  final IconData icon;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: const Color(0xFF141923),
      borderRadius: BorderRadius.circular(16),
      child: InkWell(
        borderRadius: BorderRadius.circular(16),
        onTap: onTap,
        child: Container(
          width: 76,
          padding: const EdgeInsets.symmetric(vertical: 12),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: Colors.white.withOpacity(0.06)),
          ),
          child: Column(
            children: [
              Icon(icon, color: Colors.white70, size: 20),
              const SizedBox(height: 4),
              Text(
                label,
                style: const TextStyle(color: Colors.white60, fontSize: 11),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _RockerControl extends StatelessWidget {
  const _RockerControl({
    required this.label,
    required this.topIcon,
    required this.bottomIcon,
    required this.onTopPressed,
    required this.onBottomPressed,
  });

  final String label;
  final IconData topIcon;
  final IconData bottomIcon;
  final VoidCallback onTopPressed;
  final VoidCallback onBottomPressed;

  @override
  Widget build(BuildContext context) {
    return Container(
      height: 126,
      decoration: BoxDecoration(
        color: const Color(0xFF141923),
        borderRadius: BorderRadius.circular(24),
        border: Border.all(color: Colors.white.withOpacity(0.08)),
      ),
      child: Column(
        children: [
          Expanded(
            child: InkWell(
              borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
              onTap: onTopPressed,
              child: Center(child: Icon(topIcon, color: Colors.white, size: 24)),
            ),
          ),
          Text(
            label,
            style: const TextStyle(
              color: Colors.white38,
              fontSize: 10.5,
              fontWeight: FontWeight.w700,
              letterSpacing: 1.2,
            ),
          ),
          Expanded(
            child: InkWell(
              borderRadius: const BorderRadius.vertical(bottom: Radius.circular(24)),
              onTap: onBottomPressed,
              child: Center(child: Icon(bottomIcon, color: Colors.white, size: 24)),
            ),
          ),
        ],
      ),
    );
  }
}

class _CenterUtilityButton extends StatelessWidget {
  const _CenterUtilityButton({
    required this.icon,
    required this.label,
    required this.onTap,
  });

  final IconData icon;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: const Color(0xFF141923),
      borderRadius: BorderRadius.circular(18),
      child: InkWell(
        borderRadius: BorderRadius.circular(18),
        onTap: onTap,
        child: Container(
          width: 78,
          height: 58,
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(18),
            border: Border.all(color: Colors.white.withOpacity(0.08)),
          ),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(icon, color: Colors.white70, size: 20),
              const SizedBox(height: 2),
              Text(label, style: const TextStyle(color: Colors.white54, fontSize: 10.5)),
            ],
          ),
        ),
      ),
    );
  }
}

class _MediaIconButton extends StatelessWidget {
  const _MediaIconButton({
    required this.icon,
    required this.tooltip,
    required this.onTap,
    this.isAccent = false,
  });

  final IconData icon;
  final String tooltip;
  final VoidCallback onTap;
  final bool isAccent;

  @override
  Widget build(BuildContext context) {
    return Tooltip(
      message: tooltip,
      child: InkWell(
        borderRadius: BorderRadius.circular(12),
        onTap: onTap,
        child: Container(
          width: 48,
          height: 44,
          decoration: BoxDecoration(
            color: isAccent ? const Color(0xFF10B981).withOpacity(0.16) : Colors.transparent,
            borderRadius: BorderRadius.circular(12),
          ),
          child: Icon(
            icon,
            color: isAccent ? const Color(0xFF10B981) : Colors.white70,
            size: 22,
          ),
        ),
      ),
    );
  }
}

class _QuickAppChip extends StatelessWidget {
  const _QuickAppChip({required this.app, required this.onTap});

  final TvQuickApp app;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final (Color accent, IconData icon) = switch (app) {
      TvQuickApp.youtube => (const Color(0xFFEF4444), Icons.play_circle_fill_rounded),
      TvQuickApp.netflix => (const Color(0xFFE11D48), Icons.movie_creation_outlined),
      TvQuickApp.primeVideo => (const Color(0xFF38BDF8), Icons.ondemand_video_rounded),
      TvQuickApp.hotstar => (const Color(0xFF6366F1), Icons.live_tv_rounded),
      TvQuickApp.spotify => (const Color(0xFF10B981), Icons.graphic_eq_rounded),
    };

    return Material(
      color: const Color(0xFF141923),
      borderRadius: BorderRadius.circular(14),
      child: InkWell(
        borderRadius: BorderRadius.circular(14),
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: Colors.white.withOpacity(0.08)),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(icon, color: accent, size: 17),
              const SizedBox(width: 7),
              Text(
                app.label,
                style: const TextStyle(
                  color: Colors.white,
                  fontSize: 12.5,
                  fontWeight: FontWeight.w500,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Bottom Sheet for local Wi-Fi mDNS TV Discovery, Saved TVs, Manual IP, and Protocol Selection.
class _TvDiscoverySheet extends StatefulWidget {
  const _TvDiscoverySheet({
    required this.discoveryService,
    required this.sessionController,
  });

  final DiscoveryService discoveryService;
  final TvSessionController sessionController;

  @override
  State<_TvDiscoverySheet> createState() => _TvDiscoverySheetState();
}

class _TvDiscoverySheetState extends State<_TvDiscoverySheet> {
  late final TextEditingController _ipController;
  late final TextEditingController _nameController;
  late TvProtocol _selectedProtocol;
  String? _validationError;

  @override
  void initState() {
    super.initState();
    _selectedProtocol = widget.sessionController.selectedProtocol;
    _ipController = TextEditingController(text: widget.discoveryService.subnetPrefix);
    _nameController = TextEditingController(text: 'Living Room TV');
    widget.discoveryService.addListener(_refresh);
  }

  void _refresh() {
    if (mounted) setState(() {});
  }

  @override
  void dispose() {
    widget.discoveryService.removeListener(_refresh);
    _ipController.dispose();
    _nameController.dispose();
    super.dispose();
  }

  Future<void> _connectManualIp() async {
    final ip = _ipController.text.trim();
    if (!DiscoveryService.isValidIpv4(ip)) {
      setState(() => _validationError = 'Enter a valid local IPv4 address (e.g. 192.168.1.45)');
      return;
    }
    setState(() => _validationError = null);
    HapticFeedback.mediumImpact();

    final device = TvDevice(
      id: '$ip:${_selectedProtocol.defaultPort}',
      name: _nameController.text.trim().isEmpty ? 'TV ($ip)' : _nameController.text.trim(),
      ip: ip,
      port: _selectedProtocol.defaultPort,
      protocol: _selectedProtocol,
      serviceType: 'manual',
    );
    Navigator.of(context).pop();
    await widget.sessionController.connect(device);
  }

  @override
  Widget build(BuildContext context) {
    final discovery = widget.discoveryService;
    final discovered = discovery.discoveredDevices;
    final saved = discovery.savedDevices;

    return SafeArea(
      child: Padding(
        padding: EdgeInsets.fromLTRB(
          20,
          12,
          20,
          20 + MediaQuery.of(context).viewInsets.bottom,
        ),
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Center(
                child: Container(
                  width: 40,
                  height: 4,
                  decoration: BoxDecoration(
                    color: Colors.white24,
                    borderRadius: BorderRadius.circular(2),
                  ),
                ),
              ),
              const SizedBox(height: 16),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          'Same Wi-Fi Devices & TVs',
                          style: TextStyle(color: Colors.white, fontSize: 17, fontWeight: FontWeight.w700),
                        ),
                        Text(
                          discovery.localWifiIp != null
                              ? '${discovery.wifiSsid ?? 'Wi-Fi'} · IP ${discovery.localWifiIp} · GW ${discovery.gatewayIp ?? '--'}'
                              : '100% Offline LAN Discovery',
                          maxLines: 2,
                          style: const TextStyle(color: Colors.white54, fontSize: 11.5),
                        ),
                      ],
                    ),
                  ),
                  FilledButton.icon(
                    style: FilledButton.styleFrom(
                      backgroundColor: const Color(0xFF1A2230),
                      foregroundColor: const Color(0xFF10B981),
                    ),
                    onPressed: discovery.isScanning ? discovery.stopScan : discovery.startScan,
                    icon: Icon(discovery.isScanning ? Icons.stop_rounded : Icons.radar_rounded, size: 17),
                    label: Text(discovery.isScanning ? 'Stop' : 'Rescan'),
                  ),
                ],
              ),
              const SizedBox(height: 16),

              // Protocol Driver Selector
              const Text(
                'Control Protocol Driver',
                style: TextStyle(color: Colors.white70, fontSize: 12, fontWeight: FontWeight.w600),
              ),
              const SizedBox(height: 8),
              DropdownButtonFormField<TvProtocol>(
                value: _selectedProtocol,
                dropdownColor: const Color(0xFF18202C),
                style: const TextStyle(color: Colors.white, fontSize: 13),
                decoration: InputDecoration(
                  filled: true,
                  fillColor: const Color(0xFF0B0E14),
                  contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(14),
                    borderSide: const BorderSide(color: Colors.white12),
                  ),
                ),
                items: [
                  for (final p in TvProtocol.values)
                    DropdownMenuItem(value: p, child: Text(p.label)),
                ],
                onChanged: (next) {
                  if (next != null) {
                    setState(() => _selectedProtocol = next);
                    widget.sessionController.setProtocol(next);
                  }
                },
              ),
              const SizedBox(height: 16),

              // Remote-Ready TVs (Green Highlight)
              Text(
                discovery.isScanning
                    ? 'Scanning Wi-Fi for Smart TVs...'
                    : 'Remote-Ready TVs (${discovery.remoteReadyDevices.length})',
                style: const TextStyle(color: Color(0xFF34D399), fontSize: 12, fontWeight: FontWeight.w700),
              ),
              const SizedBox(height: 8),
              if (discovery.remoteReadyDevices.isEmpty)
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: const Color(0xFF0B0E14),
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: Colors.white10),
                  ),
                  child: Text(
                    discovery.isScanning
                        ? 'Scanning mDNS, SSDP, and ${discovery.subnetPrefix}0/24...'
                        : 'No remote-ready TVs responded yet. Ensure phone & TV share the same Wi-Fi or enter TV IP below.',
                    style: const TextStyle(color: Colors.white54, fontSize: 12),
                  ),
                )
              else
                for (final tv in discovery.remoteReadyDevices)
                  _TvDeviceTile(
                    device: tv,
                    onConnect: () async {
                      Navigator.of(context).pop();
                      await widget.sessionController.connect(tv);
                    },
                  ),

              if (discovery.otherWifiDevices.isNotEmpty) ...[
                const SizedBox(height: 14),
                Text(
                  'Other Same-Wi-Fi Devices (${discovery.otherWifiDevices.length})',
                  style: const TextStyle(color: Colors.white60, fontSize: 12, fontWeight: FontWeight.w600),
                ),
                const SizedBox(height: 8),
                for (final dev in discovery.otherWifiDevices)
                  _TvDeviceTile(
                    device: dev,
                    onConnect: () {
                      _ipController.text = dev.ip;
                    },
                  ),
              ],

              if (saved.isNotEmpty) ...[
                const SizedBox(height: 16),
                const Text(
                  'Previously Paired TVs (One-Tap Reconnect)',
                  style: TextStyle(color: Colors.white70, fontSize: 12, fontWeight: FontWeight.w600),
                ),
                const SizedBox(height: 8),
                for (final tv in saved)
                  _TvDeviceTile(
                    device: tv,
                    onConnect: () async {
                      Navigator.of(context).pop();
                      await widget.sessionController.connect(tv);
                    },
                    onDelete: () => discovery.removeSavedDevice(tv.ip),
                  ),
              ],

              const SizedBox(height: 16),
              const Text(
                'Manual Local IP Fallback',
                style: TextStyle(color: Colors.white70, fontSize: 12, fontWeight: FontWeight.w600),
              ),
              const SizedBox(height: 8),
              Row(
                children: [
                  Expanded(
                    flex: 3,
                    child: TextField(
                      controller: _ipController,
                      keyboardType: TextInputType.number,
                      style: const TextStyle(color: Colors.white, fontSize: 13.5),
                      decoration: InputDecoration(
                        hintText: '${discovery.subnetPrefix}45',
                        hintStyle: const TextStyle(color: Colors.white30),
                        filled: true,
                        fillColor: const Color(0xFF0B0E14),
                        contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(12),
                          borderSide: const BorderSide(color: Colors.white12),
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    flex: 2,
                    child: TextField(
                      controller: _nameController,
                      style: const TextStyle(color: Colors.white, fontSize: 13.5),
                      decoration: InputDecoration(
                        hintText: 'TV Name',
                        hintStyle: const TextStyle(color: Colors.white30),
                        filled: true,
                        fillColor: const Color(0xFF0B0E14),
                        contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(12),
                          borderSide: const BorderSide(color: Colors.white12),
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  FilledButton(
                    style: FilledButton.styleFrom(
                      backgroundColor: const Color(0xFF10B981),
                      foregroundColor: const Color(0xFF062016),
                      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                    ),
                    onPressed: _connectManualIp,
                    child: const Text('Connect', style: TextStyle(fontWeight: FontWeight.w700)),
                  ),
                ],
              ),
              if (_validationError != null) ...[
                const SizedBox(height: 6),
                Text(
                  _validationError!,
                  style: const TextStyle(color: Color(0xFFEF4444), fontSize: 11.5),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class _TvDeviceTile extends StatelessWidget {
  const _TvDeviceTile({
    required this.device,
    required this.onConnect,
    this.onDelete,
  });

  final TvDevice device;
  final VoidCallback onConnect;
  final VoidCallback? onDelete;

  @override
  Widget build(BuildContext context) {
    final isRemoteReady = device.isRemoteControllable;
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      decoration: BoxDecoration(
        color: isRemoteReady ? const Color(0xFF0E241C) : const Color(0xFF0B0E14),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(
          color: isRemoteReady ? const Color(0xFF10B981).withOpacity(0.55) : Colors.white10,
        ),
      ),
      child: ListTile(
        dense: true,
        onTap: onConnect,
        leading: Icon(
          isRemoteReady ? Icons.tv_rounded : Icons.devices_other_rounded,
          color: isRemoteReady ? const Color(0xFF10B981) : Colors.white54,
        ),
        title: Text(
          device.name,
          style: const TextStyle(color: Colors.white, fontSize: 13.5, fontWeight: FontWeight.w600),
        ),
        subtitle: Text(
          '${device.ip}:${device.port} · ${device.manufacturer}',
          style: TextStyle(
            color: isRemoteReady ? const Color(0xFF6EE7B7) : Colors.white54,
            fontSize: 11.5,
          ),
        ),
        trailing: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (onDelete != null)
              IconButton(
                icon: const Icon(Icons.delete_outline, color: Colors.white38, size: 18),
                onPressed: onDelete,
                tooltip: 'Forget TV',
              ),
            Icon(
              Icons.chevron_right_rounded,
              color: isRemoteReady ? const Color(0xFF10B981) : Colors.white54,
            ),
          ],
        ),
      ),
    );
  }
}
