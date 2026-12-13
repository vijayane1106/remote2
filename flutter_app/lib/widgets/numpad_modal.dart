import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

/// Modal bottom sheet numeric keypad (0-9) for direct TV channel tuning.
class NumpadModal extends StatefulWidget {
  const NumpadModal({
    super.key,
    required this.onSubmitChannel,
  });

  final Future<void> Function(String channelDigits) onSubmitChannel;

  static Future<void> show(
    BuildContext context, {
    required Future<void> Function(String channelDigits) onSubmitChannel,
  }) {
    return showModalBottomSheet<void>(
      context: context,
      backgroundColor: const Color(0xFF111620),
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
      ),
      builder: (_) => NumpadModal(onSubmitChannel: onSubmitChannel),
    );
  }

  @override
  State<NumpadModal> createState() => _NumpadModalState();
}

class _NumpadModalState extends State<NumpadModal> {
  String _channelBuffer = '';
  bool _isSending = false;

  void _appendDigit(String digit) {
    if (_channelBuffer.length >= 4) return;
    HapticFeedback.lightImpact();
    setState(() {
      _channelBuffer += digit;
    });
  }

  void _backspace() {
    if (_channelBuffer.isEmpty) return;
    HapticFeedback.lightImpact();
    setState(() {
      _channelBuffer = _channelBuffer.substring(0, _channelBuffer.length - 1);
    });
  }

  void _clear() {
    HapticFeedback.lightImpact();
    setState(() {
      _channelBuffer = '';
    });
  }

  Future<void> _submit() async {
    if (_channelBuffer.isEmpty || _isSending) return;
    HapticFeedback.mediumImpact();
    setState(() => _isSending = true);
    await widget.onSubmitChannel(_channelBuffer);
    if (mounted) {
      Navigator.of(context).pop();
    }
  }

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(20, 12, 20, 24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 40,
              height: 4,
              decoration: BoxDecoration(
                color: Colors.white24,
                borderRadius: BorderRadius.circular(2),
              ),
            ),
            const SizedBox(height: 18),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text(
                  'Direct Channel Keypad',
                  style: TextStyle(
                    color: Colors.white,
                    fontSize: 16,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                IconButton(
                  onPressed: () => Navigator.of(context).pop(),
                  icon: const Icon(Icons.close_rounded, color: Colors.white60),
                  tooltip: 'Close keypad',
                ),
              ],
            ),
            const SizedBox(height: 12),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
              decoration: BoxDecoration(
                color: const Color(0xFF0A0D13),
                borderRadius: BorderRadius.circular(18),
                border: Border.all(color: Colors.white12),
              ),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text(
                    'CH',
                    style: TextStyle(
                      color: Color(0xFF10B981),
                      fontSize: 13,
                      fontWeight: FontWeight.w700,
                      letterSpacing: 1.4,
                    ),
                  ),
                  Text(
                    _channelBuffer.isEmpty ? '---' : _channelBuffer,
                    style: const TextStyle(
                      color: Colors.white,
                      fontSize: 28,
                      fontWeight: FontWeight.w700,
                      letterSpacing: 4,
                      fontFeatures: [FontFeature.tabularFigures()],
                    ),
                  ),
                  IconButton(
                    onPressed: _channelBuffer.isEmpty ? null : _backspace,
                    icon: const Icon(Icons.backspace_outlined, size: 20),
                    color: Colors.white70,
                    disabledColor: Colors.white24,
                  ),
                ],
              ),
            ),
            const SizedBox(height: 18),
            GridView.count(
              crossAxisCount: 3,
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              mainAxisSpacing: 10,
              crossAxisSpacing: 10,
              childAspectRatio: 1.65,
              children: [
                for (final digit in ['1', '2', '3', '4', '5', '6', '7', '8', '9'])
                  _NumpadKey(
                    label: digit,
                    onPressed: () => _appendDigit(digit),
                  ),
                _NumpadKey(
                  label: 'CLR',
                  isSecondary: true,
                  onPressed: _clear,
                ),
                _NumpadKey(
                  label: '0',
                  onPressed: () => _appendDigit('0'),
                ),
                _NumpadKey(
                  label: _isSending ? '...' : 'GO',
                  isPrimary: true,
                  onPressed: _submit,
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _NumpadKey extends StatelessWidget {
  const _NumpadKey({
    required this.label,
    required this.onPressed,
    this.isPrimary = false,
    this.isSecondary = false,
  });

  final String label;
  final VoidCallback onPressed;
  final bool isPrimary;
  final bool isSecondary;

  @override
  Widget build(BuildContext context) {
    final bgColor = isPrimary
        ? const Color(0xFF10B981)
        : isSecondary
            ? const Color(0xFF1D2432)
            : const Color(0xFF171D29);
    final textColor = isPrimary ? const Color(0xFF062016) : Colors.white;

    return Material(
      color: bgColor,
      borderRadius: BorderRadius.circular(16),
      child: InkWell(
        borderRadius: BorderRadius.circular(16),
        onTap: onPressed,
        child: Center(
          child: Text(
            label,
            style: TextStyle(
              color: textColor,
              fontSize: isPrimary || isSecondary ? 15 : 22,
              fontWeight: FontWeight.w700,
            ),
          ),
        ),
      ),
    );
  }
}
