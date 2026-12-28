import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../theme/app_theme.dart';
import 'animations.dart';

/// Deep navy gradient band used for hero headers and landing sections.
LinearGradient navyHeroGradient(AppColors c) => LinearGradient(
      colors: [c.navy, c.navy2],
      begin: Alignment.topLeft,
      end: Alignment.bottomRight,
    );

/// Large gradient hero used at the top of top-level screens.
class ScreenHero extends StatelessWidget {
  const ScreenHero({
    super.key,
    required this.title,
    this.subtitle,
    this.eyebrow,
    this.right,
    this.children,
    this.padding = const EdgeInsets.fromLTRB(Sp.xl, 0, Sp.xl, Sp.l),
  });

  final String title;
  final String? subtitle;
  final String? eyebrow;
  final Widget? right;
  final Widget? children;
  final EdgeInsetsGeometry padding;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final top = MediaQuery.paddingOf(context).top;
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.light,
      child: ClipRRect(
      borderRadius: const BorderRadius.vertical(bottom: Radius.circular(Rd.xl + 4)),
      child: Stack(
        children: [
          Positioned.fill(child: DecoratedBox(decoration: BoxDecoration(gradient: navyHeroGradient(c)))),
          Positioned(
            top: -70,
            right: -60,
            child: Container(
              width: 220,
              height: 220,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                gradient: RadialGradient(
                  colors: [
                    (c.dark ? c.accent : c.accentCyan).withValues(alpha: 0.42),
                    (c.dark ? c.accent : c.accentCyan).withValues(alpha: 0),
                  ],
                ),
              ),
            ),
          ),
          Positioned(
            bottom: -60,
            left: -40,
            child: Container(
              width: 170,
              height: 170,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                gradient: RadialGradient(
                  colors: [
                    (c.dark ? c.accentBlue : c.accentCyan).withValues(alpha: 0.32),
                    (c.dark ? c.accentBlue : c.accentCyan).withValues(alpha: 0),
                  ],
                ),
              ),
            ),
          ),
          Padding(
            padding: padding.add(EdgeInsets.only(top: top + Sp.m)),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          if (eyebrow != null)
                            Padding(
                              padding: const EdgeInsets.only(bottom: 5),
                              child: Text(
                                eyebrow!.toUpperCase(),
                                style: TextStyle(
                                  color: Colors.white.withValues(alpha: 0.72),
                                  fontSize: 10.5,
                                  fontWeight: FontWeight.w700,
                                  letterSpacing: 1.4,
                                  fontFamily: 'Manrope',
                                ),
                              ),
                            ),
                          Text(
                            title,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              color: Colors.white,
                              fontSize: 25,
                              height: 1.2,
                              fontWeight: FontWeight.w800,
                              letterSpacing: -0.5,
                              fontFamily: 'Manrope',
                            ),
                          ),
                          if (subtitle != null) ...[
                            const SizedBox(height: 4),
                            Text(
                              subtitle!,
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(
                                color: Colors.white.withValues(alpha: 0.82),
                                fontSize: 12.5,
                                height: 1.45,
                                fontWeight: FontWeight.w500,
                                fontFamily: 'Manrope',
                              ),
                            ),
                          ],
                        ],
                      ),
                    ),
                    if (right != null) ...[
                      const SizedBox(width: Sp.m),
                      Padding(padding: const EdgeInsets.only(top: 2), child: right),
                    ],
                  ],
                ),
                if (children != null) ...[
                  const SizedBox(height: Sp.l),
                  children!,
                ],
              ],
            ),
          ),
        ],
      ),
      ),
    );
  }
}

/// Frosted round icon/action button sized for the hero band.
class HeroAction extends StatelessWidget {
  const HeroAction({
    super.key,
    required this.child,
    required this.onPressed,
    this.label,
  });

  final Widget child;
  final VoidCallback onPressed;
  final String? label;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      label: label,
      child: PressableScale(
        onTap: onPressed,
        scale: 0.9,
        haptic: true,
        child: Container(
          width: 38,
          height: 38,
          alignment: Alignment.center,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            color: Colors.white.withValues(alpha: 0.16),
            border: Border.all(color: Colors.white.withValues(alpha: 0.24)),
          ),
          child: child,
        ),
      ),
    );
  }
}

/// White pill CTA for gradient hero bands.
class HeroPill extends StatelessWidget {
  const HeroPill({
    super.key,
    required this.label,
    required this.onPressed,
    this.icon,
  });

  final String label;
  final VoidCallback onPressed;
  final Widget? icon;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return PressableScale(
      onTap: onPressed,
      scale: 0.95,
      haptic: true,
      child: Container(
        height: 36,
        padding: const EdgeInsets.symmetric(horizontal: 14),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(Rd.pill),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: 0.18),
              blurRadius: 12,
              offset: const Offset(0, 4),
            ),
          ],
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (icon != null) ...[icon!, const SizedBox(width: 6)],
            Text(
              label,
              style: TextStyle(
                color: c.navy,
                fontSize: 12.5,
                fontWeight: FontWeight.w800,
                fontFamily: 'Manrope',
                letterSpacing: 0.1,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Translucent stat tile designed to sit on a gradient hero.
class HeroStat extends StatelessWidget {
  const HeroStat({super.key, required this.label, required this.value, this.tone});
  final String label;
  final String value;
  final Color? tone;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 12),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(Rd.s),
        color: Colors.white.withValues(alpha: 0.1),
        border: Border.all(color: Colors.white.withValues(alpha: 0.16)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(
            value,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              color: tone ?? Colors.white,
              fontSize: 19,
              fontWeight: FontWeight.w800,
              letterSpacing: -0.3,
              fontFamily: 'Manrope',
            ),
          ),
          const SizedBox(height: 2),
          Text(
            label.toUpperCase(),
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              color: Colors.white.withValues(alpha: 0.74),
              fontSize: 9.5,
              fontWeight: FontWeight.w700,
              letterSpacing: 0.6,
              fontFamily: 'Manrope',
            ),
          ),
        ],
      ),
    );
  }
}

/// Compact gradient bar for pushed screens (back arrow + title + optional right).
class DetailHero extends StatelessWidget {
  const DetailHero({
    super.key,
    required this.title,
    this.subtitle,
    this.onBack,
    this.right,
    this.showBack = true,
  });

  final String title;
  final String? subtitle;
  final VoidCallback? onBack;
  final Widget? right;
  final bool showBack;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final top = MediaQuery.paddingOf(context).top;
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.light,
      child: ClipRRect(
      borderRadius: const BorderRadius.vertical(bottom: Radius.circular(Rd.l + 2)),
      child: Stack(
        children: [
          Positioned.fill(child: DecoratedBox(decoration: BoxDecoration(gradient: navyHeroGradient(c)))),
          Positioned(
            top: -70,
            right: -40,
            child: Container(
              width: 190,
              height: 190,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                gradient: RadialGradient(
                  colors: [
                    (c.dark ? c.accent : c.accentCyan).withValues(alpha: 0.4),
                    (c.dark ? c.accent : c.accentCyan).withValues(alpha: 0),
                  ],
                ),
              ),
            ),
          ),
          Padding(
            padding: EdgeInsets.fromLTRB(Sp.l, top + Sp.s, Sp.l, Sp.m),
            child: Row(
              children: [
                if (showBack) ...[
                  Semantics(
                    button: true,
                    label: 'Go back',
                    child: PressableScale(
                      onTap: onBack ?? () => Navigator.of(context).maybePop(),
                      scale: 0.88,
                      haptic: true,
                      child: Container(
                        width: 38,
                        height: 38,
                        alignment: Alignment.center,
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          color: Colors.white.withValues(alpha: 0.16),
                          border: Border.all(color: Colors.white.withValues(alpha: 0.24)),
                        ),
                        child:
                            const Icon(Icons.arrow_back_rounded, size: 18, color: Colors.white),
                      ),
                    ),
                  ),
                  const SizedBox(width: Sp.m),
                ],
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        title,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 17.5,
                          fontWeight: FontWeight.w800,
                          letterSpacing: -0.3,
                          fontFamily: 'Manrope',
                        ),
                      ),
                      if (subtitle != null) ...[
                        const SizedBox(height: 2),
                        Text(
                          subtitle!,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            color: Colors.white.withValues(alpha: 0.82),
                            fontSize: 11.5,
                            fontWeight: FontWeight.w500,
                            fontFamily: 'Manrope',
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
                if (right != null) ...[const SizedBox(width: Sp.s), right!],
              ],
            ),
          ),
        ],
      ),
      ),
    );
  }
}

/// Compact screen header for tab screens: title, subtitle and actions on the
/// surface colour with a hairline divider.
class CompactHeader extends StatelessWidget {
  const CompactHeader({
    super.key,
    required this.title,
    this.subtitle,
    this.actions,
    this.below,
  });

  final String title;
  final String? subtitle;
  final List<Widget>? actions;
  final Widget? below;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final top = MediaQuery.paddingOf(context).top;
    return Container(
      padding: EdgeInsets.fromLTRB(Sp.l, top + Sp.s, Sp.l, Sp.s),
      decoration: BoxDecoration(
        color: c.surface,
        border: Border(bottom: BorderSide(color: c.border)),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      title,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        color: c.text,
                        fontSize: 21,
                        fontWeight: FontWeight.w800,
                        letterSpacing: -0.5,
                        fontFamily: 'Manrope',
                      ),
                    ),
                    if (subtitle != null) ...[
                      const SizedBox(height: 2),
                      Text(
                        subtitle!,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          color: c.muted,
                          fontSize: 11.5,
                          fontWeight: FontWeight.w500,
                          fontFamily: 'Manrope',
                        ),
                      ),
                    ],
                  ],
                ),
              ),
              if (actions != null && actions!.isNotEmpty) ...[
                const SizedBox(width: Sp.s),
                Row(mainAxisSize: MainAxisSize.min, children: actions!),
              ],
            ],
          ),
          if (below != null) ...[const SizedBox(height: Sp.m), below!],
        ],
      ),
    );
  }
}

/// Haptic helper that never throws on platforms without a vibrator.
void tapHaptic() {
  HapticFeedback.selectionClick();
}
