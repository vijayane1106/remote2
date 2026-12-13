import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../services/tv_controller.dart';

/// Tactile swipe-gesture trackpad surface alternative to the 4-way D-Pad.
/// Supports directional swipes, single-tap OK/Select, and double-tap Back.
class TouchpadWidget extends StatefulWidget {
  const TouchpadWidget({
    super.key,
    required this.onCommand,
    required this.onSwipeDelta,
  });

  final Future<void> Function(TvRemoteCommand command) onCommand;
  final Future<void> Function(Offset delta) onSwipeDelta;

  @override
  State<TouchpadWidget> createState() => _TouchpadWidgetState();
}

class _TouchpadWidgetState extends State<TouchpadWidget> {
  static const double _swipeThreshold = 34.0;
  Offset _accumulatedDelta = Offset.zero;
  Offset? _touchPoint;
  String _gestureHint = 'Swipe to move · Tap OK · Double-tap Back';

  void _onPanStart(DragStartDetails details) {
    _accumulatedDelta = Offset.zero;
    setState(() {
      _touchPoint = details.localPosition;
    });
  }

  void _onPanUpdate(DragUpdateDetails details) {
    _accumulatedDelta += details.delta;
    setState(() {
      _touchPoint = details.localPosition;
    });

    if (_accumulatedDelta.distance >= _swipeThreshold) {
      final dx = _accumulatedDelta.dx;
      final dy = _accumulatedDelta.dy;
      late final String dirLabel;

      if (dx.abs() > dy.abs()) {
        dirLabel = dx > 0 ? 'Swipe Right' : 'Swipe Left';
      } else {
        dirLabel = dy > 0 ? 'Swipe Down' : 'Swipe Up';
      }

      HapticFeedback.selectionClick();
      widget.onSwipeDelta(_accumulatedDelta);
      _accumulatedDelta = Offset.zero;
      setState(() {
        _gestureHint = dirLabel;
      });
    }
  }

  void _onPanEnd(DragEndDetails _) {
    setState(() {
      _touchPoint = null;
      _gestureHint = 'Swipe to move · Tap OK · Double-tap Back';
    });
  }

  void _onTap() {
    HapticFeedback.mediumImpact();
    widget.onCommand(TvRemoteCommand.dpadSelect);
    setState(() {
      _gestureHint = 'OK / Select sent';
    });
  }

  void _onDoubleTap() {
    HapticFeedback.lightImpact();
    widget.onCommand(TvRemoteCommand.back);
    setState(() {
      _gestureHint = 'Back sent';
    });
  }

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onPanStart: _onPanStart,
      onPanUpdate: _onPanUpdate,
      onPanEnd: _onPanEnd,
      onTap: _onTap,
      onDoubleTap: _onDoubleTap,
      child: Container(
        height: 224,
        width: double.infinity,
        decoration: BoxDecoration(
          color: const Color(0xFF141923),
          borderRadius: BorderRadius.circular(28),
          border: Border.all(
            color: _touchPoint != null
                ? const Color(0xFF10B981).withOpacity(0.6)
                : Colors.white.withOpacity(0.08),
            width: 1.5,
          ),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withOpacity(0.45),
              blurRadius: 18,
              offset: const Offset(0, 8),
            ),
          ],
        ),
        child: Stack(
          alignment: Alignment.center,
          children: [
            // Subtle tactile grid dots
            CustomPaint(
              size: const Size(double.infinity, 224),
              painter: _TouchpadDotPainter(),
            ),
            if (_touchPoint != null)
              Positioned(
                left: _touchPoint!.dx - 28,
                top: _touchPoint!.dy - 28,
                child: Container(
                  width: 56,
                  height: 56,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: const Color(0xFF10B981).withOpacity(0.22),
                    border: Border.all(
                      color: const Color(0xFF10B981).withOpacity(0.75),
                      width: 1.5,
                    ),
                  ),
                ),
              ),
            Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(
                  Icons.touch_app_rounded,
                  size: 32,
                  color: _touchPoint != null
                      ? const Color(0xFF10B981)
                      : Colors.white38,
                ),
                const SizedBox(height: 10),
                Text(
                  _gestureHint,
                  style: TextStyle(
                    color: _touchPoint != null ? Colors.white : Colors.white54,
                    fontSize: 12.5,
                    fontWeight: FontWeight.w500,
                    letterSpacing: 0.2,
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _TouchpadDotPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = Colors.white.withOpacity(0.06)
      ..style = PaintingStyle.fill;
    const spacing = 22.0;
    for (double x = 24; x < size.width - 16; x += spacing) {
      for (double y = 24; y < size.height - 16; y += spacing) {
        canvas.drawCircle(Offset(x, y), 1.4, paint);
      }
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
