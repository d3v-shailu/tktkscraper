import 'dart:ui' as ui;

import 'package:flutter/material.dart';

import '../config/performance.dart';
import '../theme/app_theme.dart';
import 'animations.dart';

/// Standard surface card: one background, one hairline border, soft shadow.
class AppCard extends StatelessWidget {
  const AppCard({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(Sp.l),
    this.gradient,
    this.color,
    this.borderColor,
    this.radius = Rd.l,
    this.shadow = true,
    this.onTap,
    this.shadowColor,
  });

  final Widget child;
  final EdgeInsetsGeometry padding;
  final Gradient? gradient;
  final Color? color;
  final Color? borderColor;
  final double radius;
  final bool shadow;
  final VoidCallback? onTap;
  final Color? shadowColor;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final isGradient = gradient != null;
    final box = Container(
      padding: padding,
      decoration: BoxDecoration(
        color: isGradient ? null : (color ?? c.surface),
        gradient: gradient,
        borderRadius: BorderRadius.circular(radius),
        border: Border.all(
          color: borderColor ??
              (isGradient
                  ? Colors.white.withValues(alpha: 0.12)
                  : c.border),
        ),
        boxShadow: shadow && !PerformancePolicy.lowEnd
            ? [
                BoxShadow(
                  color: (shadowColor ?? c.shadow)
                      .withValues(alpha: c.dark ? 0.38 : 0.07),
                  blurRadius: 24,
                  offset: const Offset(0, 10),
                ),
                BoxShadow(
                  color: (shadowColor ?? c.shadow)
                      .withValues(alpha: c.dark ? 0.22 : 0.03),
                  blurRadius: 4,
                  offset: const Offset(0, 2),
                ),
              ]
            : null,
      ),
      child: child,
    );
    if (onTap == null) return box;
    return PressableScale(onTap: onTap, scale: 0.985, child: box);
  }
}

/// Frosted glass card for use over gradient backgrounds.
class GlassCard extends StatelessWidget {
  const GlassCard({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(Sp.l),
    this.radius = Rd.l,
    this.opacity = 0.1,
  });

  final Widget child;
  final EdgeInsetsGeometry padding;
  final double radius;
  final double opacity;

  @override
  Widget build(BuildContext context) {
    final body = Container(
      padding: padding,
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: PerformancePolicy.lowEnd ? opacity + 0.06 : opacity),
        borderRadius: BorderRadius.circular(radius),
        border: Border.all(
          color: Colors.white.withValues(alpha: 0.18),
        ),
      ),
      child: child,
    );
    return ClipRRect(
      borderRadius: BorderRadius.circular(radius),
      // A live backdrop blur re-rasterises everything behind the card every
      // frame; on low-RAM phones the translucent fill alone reads the same.
      child: PerformancePolicy.lowEnd
          ? body
          : BackdropFilter(
              filter: ui.ImageFilter.blur(sigmaX: 18, sigmaY: 18),
              child: body,
            ),
    );
  }
}

/// Section heading with optional trailing widget.
class SectionHead extends StatelessWidget {
  const SectionHead({
    super.key,
    required this.title,
    this.right,
    this.bottom = Sp.s,
    this.top = Sp.l,
  });

  final String title;
  final Widget? right;
  final double top;
  final double bottom;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.only(left: 2, right: 2, top: top, bottom: bottom),
      child: Row(
        children: [
          Expanded(child: Text(title, style: context.section)),
          if (right != null) right!,
        ],
      ),
    );
  }
}

/// A hairline divider.
class Hairline extends StatelessWidget {
  const Hairline({super.key, this.indent = 0, this.endIndent = 0});
  final double indent;
  final double endIndent;

  @override
  Widget build(BuildContext context) {
    return Container(
      height: 1,
      margin: EdgeInsets.only(left: indent, right: endIndent),
      color: context.c.border,
    );
  }
}

/// Centres content and caps its width on tablets/web.
class PageWidth extends StatelessWidget {
  const PageWidth({super.key, required this.child, this.maxWidth = 560});
  final Widget child;
  final double maxWidth;

  @override
  Widget build(BuildContext context) {
    return Align(
      alignment: Alignment.topCenter,
      child: ConstrainedBox(
        constraints: BoxConstraints(maxWidth: maxWidth),
        child: child,
      ),
    );
  }
}

/// Small uppercase caption used for field groups and calendar labels.
class LabelText extends StatelessWidget {
  const LabelText(this.text, {super.key, this.color});
  final String text;
  final Color? color;

  @override
  Widget build(BuildContext context) {
    return Text(
      text.toUpperCase(),
      style: context.overline.copyWith(
        color: color ?? context.c.muted,
        letterSpacing: 1.25,
      ),
    );
  }
}
