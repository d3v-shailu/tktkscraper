import 'dart:math' as math;

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';

import '../theme/app_theme.dart';
import 'feedback.dart';

/// Animated launch overlay: a choreographed brand sequence that also reports
/// real boot progress (session restore, service warm-up) so the splash never
/// lingers artificially and never cuts a frame early.
///
/// Three layers run on one timeline:
///   1. *intro*  — the mark pops in, a trace ring sweeps around it, the
///      wordmark and tagline rise, then the footer fades up.
///   2. *breath* — a slow ambient glow pulse while boot is still working.
///   3. *exit*   — once [ready] flips true the whole layer zooms forward
///      (scale up + fade) so the first screen is revealed underneath.
class LaunchOverlay extends StatefulWidget {
  const LaunchOverlay({
    super.key,
    required this.progress,
    required this.ready,
    required this.onFinished,
  });

  /// Real boot progress in `0..1`, reported by the app while it restores the
  /// session and warms up services. Rendered as the trace ring + progress bar.
  final ValueListenable<double> progress;

  /// True once boot resolved — starts the exit transition.
  final bool ready;

  /// Called after the exit transition finished, so the overlay can be removed.
  final VoidCallback onFinished;

  @override
  State<LaunchOverlay> createState() => _LaunchOverlayState();
}

class _LaunchOverlayState extends State<LaunchOverlay>
    with TickerProviderStateMixin {
  late final AnimationController _intro;
  late final AnimationController _exit;
  late final AnimationController _breath;

  late final Animation<double> _markScale;
  late final Animation<double> _markOpacity;
  late final Animation<double> _ring;
  late final Animation<double> _word;
  late final Animation<double> _tag;
  late final Animation<double> _footer;
  late final Animation<double> _glow;

  bool _leaving = false;

  bool get _reduceMotion =>
      WidgetsBinding.instance.platformDispatcher.accessibilityFeatures.disableAnimations;

  @override
  void initState() {
    super.initState();
    final fast = _reduceMotion;
    _intro = AnimationController(
      vsync: this,
      duration: fast ? const Duration(milliseconds: 1) : const Duration(milliseconds: 1250),
    );
    _exit = AnimationController(
      vsync: this,
      duration: fast ? const Duration(milliseconds: 1) : const Duration(milliseconds: 560),
    );
    _breath = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 2200),
    );

    _markScale = Tween<double>(begin: 0.82, end: 1.0).animate(
      CurvedAnimation(
        parent: _intro,
        curve: const Interval(0.04, 0.66, curve: Curves.easeOutBack),
      ),
    );
    _markOpacity = CurvedAnimation(
      parent: _intro,
      curve: const Interval(0.0, 0.34, curve: Curves.easeOut),
    );
    _ring = CurvedAnimation(
      parent: _intro,
      curve: const Interval(0.06, 0.88, curve: Curves.easeOutCubic),
    );
    _word = CurvedAnimation(
      parent: _intro,
      curve: const Interval(0.30, 0.84, curve: Curves.easeOutCubic),
    );
    _tag = CurvedAnimation(
      parent: _intro,
      curve: const Interval(0.44, 0.94, curve: Curves.easeOutCubic),
    );
    _footer = CurvedAnimation(
      parent: _intro,
      curve: const Interval(0.60, 1.0, curve: Curves.easeOutCubic),
    );
    _glow = CurvedAnimation(
      parent: _intro,
      curve: const Interval(0.0, 0.55, curve: Curves.easeOutCubic),
    );

    _intro.forward();
    if (!fast) _breath.repeat(reverse: true);

    if (widget.ready) {
      WidgetsBinding.instance.addPostFrameCallback((_) => _runExit());
    }
  }

  @override
  void didUpdateWidget(covariant LaunchOverlay oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.ready && !oldWidget.ready) _runExit();
  }

  @override
  void dispose() {
    _intro.dispose();
    _exit.dispose();
    _breath.dispose();
    super.dispose();
  }

  /// Waits for the intro to finish (so the mark never gets cut mid-pop), then
  /// plays the exit and reports completion once.
  Future<void> _runExit() async {
    if (_leaving) return;
    _leaving = true;
    if (!_intro.isCompleted) {
      await _intro.forward(from: _intro.value);
    }
    if (!mounted) return;
    _breath.stop();
    await _exit.forward();
    if (!mounted) return;
    widget.onFinished();
  }

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final media = MediaQuery.of(context);
    final markSize = (media.size.width * 0.26).clamp(88.0, 112.0);
    final ringSize = markSize * 1.72;
    // Starts on the exact colour the native launch window paints, so there is
    // no flash between the OS splash and the first Flutter frame.
    final bg = [c.bg, c.surface, c.bg];

    return Material(
      type: MaterialType.transparency,
      child: AnimatedBuilder(
        animation: Listenable.merge([_intro, _exit, _breath]),
        builder: (context, _) {
          final exitRaw = _exit.value;
          final bgOpacity = 1 - Curves.easeOutCubic.transform(
                (exitRaw / 0.85).clamp(0.0, 1.0),
              );
          final contentOut = Curves.easeInCubic.transform(
            (exitRaw / 0.72).clamp(0.0, 1.0),
          );
          final contentOpacity = (1 - contentOut).clamp(0.0, 1.0);
          final contentScale = 1 + contentOut * 0.075;
          final contentShift = contentOut * 22;
          final pulse = 0.86 + 0.14 * _breath.value;
          final wordV = _word.value;
          final tagV = _tag.value;
          final footerV = _footer.value;

          return Opacity(
            opacity: bgOpacity,
            child: DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: bg,
                  stops: const [0, 0.48, 1],
                ),
              ),
              child: Stack(
                fit: StackFit.expand,
                children: [
                  // Ambient glow behind the mark (breathes while booting).
                  Center(
                    child: Transform.translate(
                      offset: Offset(0, -contentShift),
                      child: Transform.scale(
                        scale: contentScale,
                        child: Opacity(
                          opacity: (_glow.value * 0.62 * pulse * contentOpacity).clamp(0.0, 1.0),
                          child: Container(
                            width: markSize * 3.1,
                            height: markSize * 3.1,
                            decoration: BoxDecoration(
                              shape: BoxShape.circle,
                              gradient: RadialGradient(
                                colors: [
                                  (c.dark ? c.accent : c.accentCyan).withValues(alpha: 0.42),
                                  c.accentBlue.withValues(alpha: 0.16),
                                  (c.dark ? c.accent : c.accentCyan).withValues(alpha: 0),
                                ],
                                stops: const [0, 0.45, 1],
                              ),
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
                  // Trace ring + mark + wordmark, all lifting away on exit.
                  Center(
                    child: Transform.translate(
                      offset: Offset(0, -contentShift),
                      child: Transform.scale(
                        scale: contentScale,
                        child: Opacity(
                          opacity: contentOpacity,
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              SizedBox(
                                width: ringSize,
                                height: ringSize,
                                child: Stack(
                                  alignment: Alignment.center,
                                  children: [
                                    Opacity(
                                      opacity: _ring.value * 0.9,
                                      child: CustomPaint(
                                        size: Size.square(ringSize),
                                        painter: _TraceRingPainter(
                                          progress: _ring.value,
                                          track: c.border.withValues(alpha: 0.9),
                                          start: c.accent,
                                          end: c.accentViolet,
                                          dot: c.accent,
                                          dark: c.dark,
                                        ),
                                      ),
                                    ),
                                    Opacity(
                                      opacity: _markOpacity.value,
                                      child: Transform.scale(
                                        scale: _markScale.value,
                                        child: Logo(size: markSize, glow: true),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              const SizedBox(height: Sp.xl),
                              Opacity(
                                opacity: wordV,
                                child: Transform.translate(
                                  offset: Offset(0, (1 - wordV) * 16),
                                  child: Text(
                                    'VELTRIX',
                                    style: TextStyle(
                                      color: c.text,
                                      fontSize: 32,
                                      fontWeight: FontWeight.w800,
                                      letterSpacing: 4.5,
                                      fontFamily: 'Manrope',
                                    ),
                                  ),
                                ),
                              ),
                              const SizedBox(height: 8),
                              Opacity(
                                opacity: tagV,
                                child: Transform.translate(
                                  offset: Offset(0, (1 - tagV) * 10),
                                  child: Text(
                                    'Automate. Publish. Amplify.',
                                    style: TextStyle(
                                      color: c.muted,
                                      fontSize: 13.5,
                                      fontWeight: FontWeight.w600,
                                      letterSpacing: 0.3,
                                      fontFamily: 'Manrope',
                                    ),
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),
                  // Footer: live boot bar + platform caption.
                  Positioned(
                    left: 0,
                    right: 0,
                    bottom: 52 + media.padding.bottom,
                    child: Opacity(
                      opacity: footerV * contentOpacity,
                      child: Column(
                        children: [
                          _BootBar(progress: widget.progress, colors: c),
                          const SizedBox(height: 18),
                          Text(
                            'TikTok → YouTube · Instagram · Facebook',
                            style: TextStyle(
                              color: c.faint,
                              fontSize: 11.5,
                              fontWeight: FontWeight.w600,
                              letterSpacing: 0.6,
                              fontFamily: 'Manrope',
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }
}

/// Thin determinate bar that animates smoothly between reported boot steps.
class _BootBar extends StatelessWidget {
  const _BootBar({required this.progress, required this.colors});

  final ValueListenable<double> progress;
  final AppColors colors;

  @override
  Widget build(BuildContext context) {
    const width = 132.0;
    return SizedBox(
      width: width,
      height: 3.5,
      child: ValueListenableBuilder<double>(
        valueListenable: progress,
        builder: (context, value, _) {
          return TweenAnimationBuilder<double>(
            tween: Tween<double>(end: value.clamp(0.0, 1.0)),
            duration: const Duration(milliseconds: 420),
            curve: Curves.easeOutCubic,
            builder: (context, v, _) {
              return DecoratedBox(
                decoration: BoxDecoration(
                  color: colors.border,
                  borderRadius: BorderRadius.circular(Rd.pill),
                ),
                child: Align(
                  alignment: Alignment.centerLeft,
                  child: FractionallySizedBox(
                    widthFactor: v.clamp(0.02, 1.0),
                    child: Container(
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(Rd.pill),
                        gradient: LinearGradient(
                          colors: [colors.accent, colors.accentViolet],
                        ),
                        boxShadow: [
                          BoxShadow(
                            color: colors.accent.withValues(alpha: 0.45),
                            blurRadius: 8,
                            spreadRadius: 0.5,
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              );
            },
          );
        },
      ),
    );
  }
}

/// Sweeps a gradient arc around the mark and leaves a glowing head dot.
class _TraceRingPainter extends CustomPainter {
  const _TraceRingPainter({
    required this.progress,
    required this.track,
    required this.start,
    required this.end,
    required this.dot,
    required this.dark,
  });

  final double progress;
  final Color track;
  final Color start;
  final Color end;
  final Color dot;
  final bool dark;

  @override
  void paint(Canvas canvas, Size size) {
    final center = size.center(Offset.zero);
    final radius = size.shortestSide / 2 - 2;
    final rect = Rect.fromCircle(center: center, radius: radius);

    canvas.drawCircle(
      center,
      radius,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.4
        ..color = track,
    );

    final sweep = 2 * math.pi * progress.clamp(0.0, 1.0);
    if (sweep <= 0.001) return;

    final shader = SweepGradient(
      startAngle: -math.pi / 2,
      endAngle: 3 * math.pi / 2,
      colors: [start, end, start],
      stops: const [0.0, 0.55, 1.0],
    ).createShader(rect);

    final glowPaint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 5
      ..strokeCap = StrokeCap.round
      ..color = start.withValues(alpha: dark ? 0.55 : 0.35)
      ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 7);
    final arcPaint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2.6
      ..strokeCap = StrokeCap.round
      ..shader = shader;

    canvas.drawArc(rect, -math.pi / 2, sweep, false, glowPaint);
    canvas.drawArc(rect, -math.pi / 2, sweep, false, arcPaint);

    // Glowing head dot at the leading edge of the trace.
    final angle = -math.pi / 2 + sweep;
    final head = center + Offset(math.cos(angle), math.sin(angle)) * radius;
    canvas.drawCircle(
      head,
      7,
      Paint()
        ..color = dot.withValues(alpha: 0.35)
        ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 6),
    );
    canvas.drawCircle(head, 3.1, Paint()..color = dot);
    canvas.drawCircle(head, 1.4, Paint()..color = Colors.white.withValues(alpha: 0.85));
  }

  @override
  bool shouldRepaint(covariant _TraceRingPainter old) =>
      old.progress != progress || old.dark != dark || old.track != track;
}
