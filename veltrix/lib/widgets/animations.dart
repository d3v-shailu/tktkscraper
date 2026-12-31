import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../config/performance.dart';
import '../theme/app_theme.dart';

/* ------------------------------------------------------------------ reveal */

/// Fade + slide + optional scale entrance animation with an optional delay.
/// Respects the OS reduced-motion setting.
class Reveal extends StatefulWidget {
  const Reveal({
    super.key,
    required this.child,
    this.delay = Duration.zero,
    this.duration = const Duration(milliseconds: 540),
    this.offsetY = 18,
    this.offsetX = 0,
    this.scaleFrom = 1.0,
  });

  final Widget child;
  final Duration delay;
  final Duration duration;
  final double offsetY;
  final double offsetX;
  final double scaleFrom;

  @override
  State<Reveal> createState() => _RevealState();
}

class _RevealState extends State<Reveal> with SingleTickerProviderStateMixin {
  late final AnimationController _controller;
  late final Animation<double> _curve;
  bool _started = false;

  @override
  void initState() {
    super.initState();
    final total = widget.duration + widget.delay;
    final begin = total.inMicroseconds == 0
        ? 0.0
        : widget.delay.inMicroseconds / total.inMicroseconds;
    _controller = AnimationController(vsync: this, duration: total);
    _curve = CurvedAnimation(
      parent: _controller,
      curve: Interval(begin.clamp(0.0, 0.95), 1.0, curve: Curves.easeOutCubic),
    );
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_started) return;
    _started = true;
    final reduce =
        MediaQuery.of(context).disableAnimations || PerformancePolicy.lowEnd;
    if (reduce) {
      _controller.value = 1;
    } else {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) _controller.forward();
      });
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (MediaQuery.of(context).disableAnimations || PerformancePolicy.lowEnd) {
      return widget.child;
    }
    return AnimatedBuilder(
      animation: _curve,
      child: widget.child,
      builder: (context, child) {
        final v = _curve.value;
        final scale = widget.scaleFrom + (1 - widget.scaleFrom) * v;
        return Opacity(
          opacity: v.clamp(0.0, 1.0),
          child: Transform.translate(
            offset: Offset(widget.offsetX * (1 - v), widget.offsetY * (1 - v)),
            child: Transform.scale(scale: scale, child: child),
          ),
        );
      },
    );
  }
}

/// Staggered list item: item [index] starts after `index * step` ms.
class RevealItem extends StatelessWidget {
  const RevealItem({
    super.key,
    required this.index,
    required this.child,
    this.step = const Duration(milliseconds: 45),
    this.maxDelayIndex = 8,
  });

  final int index;
  final Widget child;
  final Duration step;
  final int maxDelayIndex;

  @override
  Widget build(BuildContext context) {
    final capped = math.min(index, maxDelayIndex);
    return Reveal(
      delay: Duration(milliseconds: step.inMilliseconds * capped),
      child: child,
    );
  }
}

/* ----------------------------------------------------------- press scaling */

/// Tap-to-scale wrapper that works on every tap target (buttons, cards).
class PressableScale extends StatefulWidget {
  const PressableScale({
    super.key,
    required this.child,
    this.onTap,
    this.onLongPress,
    this.scale = 0.97,
    this.haptic = false,
    this.enabled = true,
  });

  final Widget child;
  final VoidCallback? onTap;
  final VoidCallback? onLongPress;
  final double scale;
  final bool haptic;
  final bool enabled;

  @override
  State<PressableScale> createState() => _PressableScaleState();
}

class _PressableScaleState extends State<PressableScale> {
  bool _down = false;

  void _setDown(bool value) {
    if (_down == value) return;
    setState(() => _down = value);
  }

  @override
  Widget build(BuildContext context) {
    final reduce =
        MediaQuery.of(context).disableAnimations || PerformancePolicy.lowEnd;
    final active = widget.enabled && widget.onTap != null;
    return MouseRegion(
      cursor: active ? SystemMouseCursors.click : MouseCursor.defer,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTapDown: active ? (_) => _setDown(true) : null,
        onTapUp: active ? (_) => _setDown(false) : null,
        onTapCancel: active ? () => _setDown(false) : null,
        onTap: active
            ? () {
                if (widget.haptic) HapticFeedback.selectionClick();
                widget.onTap?.call();
              }
            : null,
        onLongPress: widget.enabled ? widget.onLongPress : null,
        child: AnimatedScale(
          scale: (_down && !reduce) ? widget.scale : 1,
          duration: (_down && !reduce)
              ? const Duration(milliseconds: 90)
              : const Duration(milliseconds: 260),
          curve: (_down && !reduce) ? Curves.easeOut : Curves.easeOutBack,
          child: AnimatedOpacity(
            opacity: (_down && active) ? 0.94 : 1,
            duration: const Duration(milliseconds: 90),
            child: widget.child,
          ),
        ),
      ),
    );
  }
}

/* -------------------------------------------------------- animated counter */

/// Smoothly counts up (or across updates) to [value].
class AnimatedCounter extends StatelessWidget {
  const AnimatedCounter({
    super.key,
    required this.value,
    this.style,
    this.formatter,
    this.duration = const Duration(milliseconds: 900),
    this.textAlign,
  });

  final num value;
  final TextStyle? style;
  final String Function(double animated)? formatter;
  final Duration duration;
  final TextAlign? textAlign;

  @override
  Widget build(BuildContext context) {
    final reduce =
        MediaQuery.of(context).disableAnimations || PerformancePolicy.lowEnd;
    return TweenAnimationBuilder<double>(
      tween: Tween<double>(begin: 0, end: value.toDouble()),
      duration: reduce ? Duration.zero : duration,
      curve: Curves.easeOutCubic,
      builder: (context, animated, _) {
        final text = formatter != null
            ? formatter!(animated)
            : animated.round().toString();
        return Text(
          text,
          style: style,
          maxLines: 1,
          softWrap: false,
          overflow: TextOverflow.fade,
          textAlign: textAlign,
        );
      },
    );
  }
}

/* --------------------------------------------------------------- pulse dot */

/// Live status dot with an expanding sonar ring.
class PulseDot extends StatefulWidget {
  const PulseDot({super.key, required this.color, this.size = 8});

  final Color color;
  final double size;

  @override
  State<PulseDot> createState() => _PulseDotState();
}

class _PulseDotState extends State<PulseDot>
    with SingleTickerProviderStateMixin {
  late final AnimationController _c;

  @override
  void initState() {
    super.initState();
    _c = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1700),
    );
    if (!PerformancePolicy.lowEnd) _c.repeat();
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final reduce =
        MediaQuery.of(context).disableAnimations || PerformancePolicy.lowEnd;
    final s = widget.size;
    final box = s * 2.4;
    if (reduce) {
      return SizedBox(
        width: box,
        height: box,
        child: Center(
          child: Container(
            width: s,
            height: s,
            decoration: BoxDecoration(color: widget.color, shape: BoxShape.circle),
          ),
        ),
      );
    }
    return SizedBox(
      width: box,
      height: box,
      child: AnimatedBuilder(
        animation: _c,
        builder: (context, _) {
          final t = _c.value;
          final ringProgress = Curves.easeOut.transform(t);
          return Stack(
            alignment: Alignment.center,
            children: [
              Opacity(
                opacity: (1 - ringProgress) * 0.55,
                child: Transform.scale(
                  scale: 1 + ringProgress * 1.4,
                  child: Container(
                    width: s,
                    height: s,
                    decoration: BoxDecoration(
                      color: widget.color,
                      shape: BoxShape.circle,
                    ),
                  ),
                ),
              ),
              Container(
                width: s,
                height: s,
                decoration: BoxDecoration(
                  color: widget.color,
                  shape: BoxShape.circle,
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}

/* ----------------------------------------------------------------- shimmer */

/// Shimmering skeleton placeholder.
class ShimmerBox extends StatefulWidget {
  const ShimmerBox({
    super.key,
    this.width = double.infinity,
    this.height = 14,
    this.radius = 8,
  });

  final double width;
  final double height;
  final double radius;

  @override
  State<ShimmerBox> createState() => _ShimmerBoxState();
}

class _ShimmerBoxState extends State<ShimmerBox>
    with SingleTickerProviderStateMixin {
  late final AnimationController _c;

  @override
  void initState() {
    super.initState();
    _c = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1500),
    );
    if (!PerformancePolicy.lowEnd) _c.repeat();
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final base = c.surface2;
    final highlight = Color.lerp(c.surface2, c.surface, 0.85) ?? c.surface;
    if (MediaQuery.of(context).disableAnimations || PerformancePolicy.lowEnd) {
      return Container(
        width: widget.width,
        height: widget.height,
        decoration: BoxDecoration(
          color: base,
          borderRadius: BorderRadius.circular(widget.radius),
        ),
      );
    }
    return AnimatedBuilder(
      animation: _c,
      builder: (context, _) {
        final slide = _c.value * 2.6 - 0.8;
        return Container(
          width: widget.width,
          height: widget.height,
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(widget.radius),
            gradient: LinearGradient(
              begin: Alignment(-1.6 + slide * 2, 0),
              end: Alignment(-0.4 + slide * 2, 0),
              colors: [base, highlight, base],
              stops: const [0.0, 0.5, 1.0],
            ),
          ),
        );
      },
    );
  }
}

/* ------------------------------------------------------------- glow / orbs */

/// Soft radial gradient orb used as decorative depth inside gradient headers.
class DriftOrb extends StatefulWidget {
  const DriftOrb({
    super.key,
    required this.size,
    required this.color,
    this.opacity = 0.4,
    this.top,
    this.right,
    this.bottom,
    this.left,
    this.drift = 10,
  });

  final double size;
  final Color color;
  final double opacity;
  final double? top;
  final double? right;
  final double? bottom;
  final double? left;
  final double drift;

  @override
  State<DriftOrb> createState() => _DriftOrbState();
}

class _DriftOrbState extends State<DriftOrb>
    with SingleTickerProviderStateMixin {
  late final AnimationController _c;

  @override
  void initState() {
    super.initState();
    _c = AnimationController(
      vsync: this,
      duration: const Duration(seconds: 7),
    );
    if (!PerformancePolicy.lowEnd) _c.repeat(reverse: true);
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final reduce =
        MediaQuery.of(context).disableAnimations || PerformancePolicy.lowEnd;
    final orb = Container(
      width: widget.size,
      height: widget.size,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        gradient: RadialGradient(
          colors: [
            widget.color.withValues(alpha: widget.opacity),
            widget.color.withValues(alpha: 0),
          ],
        ),
      ),
    );
    final positioned = Positioned(
      top: widget.top,
      right: widget.right,
      bottom: widget.bottom,
      left: widget.left,
      child: IgnorePointer(
        child: reduce
            ? orb
            : AnimatedBuilder(
                animation: _c,
                child: orb,
                builder: (context, child) {
                  final v = Curves.easeInOut.transform(_c.value);
                  return Transform.translate(
                    offset: Offset(0, (v - 0.5) * widget.drift * 2),
                    child: Transform.scale(scale: 0.92 + v * 0.16, child: child),
                  );
                },
              ),
      ),
    );
    return positioned;
  }
}

/// Gradient-filled text (e.g. the landing-page headline highlight).
class GradientText extends StatelessWidget {
  const GradientText(
    this.text, {
    super.key,
    required this.style,
    required this.colors,
    this.textAlign,
  });

  final String text;
  final TextStyle? style;
  final List<Color> colors;
  final TextAlign? textAlign;

  @override
  Widget build(BuildContext context) {
    return ShaderMask(
      shaderCallback: (bounds) => LinearGradient(
        colors: colors,
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
      ).createShader(bounds),
      blendMode: BlendMode.srcIn,
      child: Text(
        text,
        textAlign: textAlign,
        style: style?.copyWith(color: Colors.white),
      ),
    );
  }
}

/// An updated inline message that fades/slides in when it appears.
class AnimatedMessage extends StatelessWidget {
  const AnimatedMessage({super.key, required this.child, this.axis = Axis.vertical});

  final Widget? child;
  final Axis axis;

  @override
  Widget build(BuildContext context) {
    return AnimatedSize(
      duration: const Duration(milliseconds: 220),
      curve: Curves.easeOutCubic,
      alignment: Alignment.topCenter,
      child: AnimatedSwitcher(
        duration: const Duration(milliseconds: 220),
        switchInCurve: Curves.easeOutCubic,
        switchOutCurve: Curves.easeIn,
        transitionBuilder: (child, animation) => FadeTransition(
          opacity: animation,
          child: SlideTransition(
            position: Tween<Offset>(
              begin: axis == Axis.vertical
                  ? const Offset(0, -0.04)
                  : const Offset(0.04, 0),
              end: Offset.zero,
            ).animate(animation),
            child: child,
          ),
        ),
        child: child ?? const SizedBox.shrink(key: ValueKey('empty')),
      ),
    );
  }
}
