import 'package:flutter/material.dart';

import '../theme/app_theme.dart';
import 'animations.dart';
import 'surfaces.dart';

/* ------------------------------------------------------------- status chip */

Color statusColor(String status, AppColors c) {
  switch (status) {
    case 'uploaded':
      return c.ok;
    case 'uploading':
      return c.accentBlue;
    case 'failed':
      return c.err;
    case 'skipped':
      return c.warn;
    default:
      return c.muted;
  }
}

class StatusChip extends StatelessWidget {
  const StatusChip({super.key, required this.status});
  final String status;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final color = statusColor(status, c);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3.5),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(Rd.pill),
        border: Border.all(color: color.withValues(alpha: 0.35)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 5,
            height: 5,
            decoration: BoxDecoration(color: color, shape: BoxShape.circle),
          ),
          const SizedBox(width: 5),
          Text(
            status,
            style: TextStyle(
              color: color,
              fontSize: 10.5,
              fontWeight: FontWeight.w700,
              fontFamily: 'Manrope',
              height: 1.2,
            ),
          ),
        ],
      ),
    );
  }
}

/* ------------------------------------------------------------------- badge */

enum BadgeTone { neutral, ok, warn, err, accent, violet }

class AppBadge extends StatelessWidget {
  const AppBadge(this.text, {super.key, this.tone = BadgeTone.neutral});
  final String text;
  final BadgeTone tone;

  Color _color(AppColors c) {
    switch (tone) {
      case BadgeTone.ok:
        return c.ok;
      case BadgeTone.warn:
        return c.warn;
      case BadgeTone.err:
        return c.err;
      case BadgeTone.accent:
        return c.goldInk;
      case BadgeTone.violet:
        return c.accentViolet;
      case BadgeTone.neutral:
        return c.muted;
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final color = _color(c);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.13),
        borderRadius: BorderRadius.circular(Rd.pill),
        border: Border.all(color: color.withValues(alpha: 0.35)),
      ),
      child: Text(
        text,
        style: TextStyle(
          color: color,
          fontSize: 10.5,
          fontWeight: FontWeight.w700,
          fontFamily: 'Manrope',
          height: 1.2,
          letterSpacing: 0.1,
        ),
      ),
    );
  }
}

/* ------------------------------------------------------------------ avatar */

/// Instagram-style avatar: initials inside a gradient story ring.
class Avatar extends StatelessWidget {
  const Avatar({
    super.key,
    required this.name,
    this.size = 44,
    this.ring = true,
  });

  final String name;
  final double size;
  final bool ring;

  String get _initials {
    final words = name.trim().split(RegExp(r'\s+')).where((w) => w.isNotEmpty);
    final letters = words
        .map((w) => w.characters.first)
        .take(2)
        .join()
        .toUpperCase();
    return letters.isEmpty ? 'R' : letters;
  }

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final inner = size - (ring ? 7 : 0);
    final core = Container(
      width: inner,
      height: inner,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: c.surface2,
        shape: BoxShape.circle,
        border: ring ? Border.all(color: c.bg, width: 2.5) : null,
      ),
      child: Text(
        _initials,
        style: TextStyle(
          color: c.text,
          fontSize: inner * 0.33,
          fontWeight: FontWeight.w800,
          fontFamily: 'Manrope',
        ),
      ),
    );
    if (!ring) return core;
    final colors = kRingGradients[name.length % kRingGradients.length];
    return Container(
      width: size,
      height: size,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        gradient: LinearGradient(
          colors: colors,
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
      ),
      child: core,
    );
  }
}

/* -------------------------------------------------------------------- logo */

class Logo extends StatelessWidget {
  const Logo({super.key, this.size = 40, this.glow = false, this.radius});
  final double size;
  final bool glow;
  final double? radius;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final r = radius ?? size * 0.26;
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(r),
        boxShadow: glow
            ? [
                BoxShadow(
                  color: c.gold.withValues(alpha: 0.42),
                  blurRadius: size * 0.5,
                  spreadRadius: 2,
                  offset: const Offset(0, 6),
                ),
              ]
            : null,
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(r),
        child: Stack(
          fit: StackFit.expand,
          children: [
            Image.asset(
              'assets/images/veltrix-mark.png',
              fit: BoxFit.cover,
              errorBuilder: (_, __, ___) => Container(
                color: c.navy,
                alignment: Alignment.center,
                child: Text(
                  'V',
                  style: TextStyle(
                    color: Colors.white,
                    fontSize: size * 0.5,
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ),
            ),
            DecoratedBox(
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(r),
                border: Border.all(color: Colors.white.withValues(alpha: 0.14)),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/* -------------------------------------------------------------- inline msg */

class InlineBanner extends StatelessWidget {
  const InlineBanner({
    super.key,
    required this.message,
    this.error = false,
    this.success = false,
    this.warning = false,
  });

  final String message;
  final bool error;
  final bool success;
  final bool warning;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    if (message.isEmpty) return const AnimatedMessage(child: null);
    final color = error
        ? c.err
        : success
            ? c.ok
            : warning
                ? c.warn
                : c.accentBlue;
    final icon = error
        ? Icons.error_outline_rounded
        : success
            ? Icons.check_circle_outline_rounded
            : warning
                ? Icons.warning_amber_rounded
                : Icons.info_outline_rounded;
    return AnimatedMessage(
      child: Container(
        key: ValueKey(message),
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 11),
        decoration: BoxDecoration(
          color: color.withValues(alpha: 0.1),
          borderRadius: BorderRadius.circular(Rd.s),
          border: Border.all(color: color.withValues(alpha: 0.32)),
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(icon, size: 16, color: color),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                message,
                style: TextStyle(
                  color: color,
                  fontSize: 12.5,
                  fontWeight: FontWeight.w600,
                  fontFamily: 'Manrope',
                  height: 1.4,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/* -------------------------------------------------------------- empty state */

class EmptyState extends StatelessWidget {
  const EmptyState({
    super.key,
    required this.title,
    this.hint,
    this.icon = Icons.inbox_rounded,
    this.margin = EdgeInsets.zero,
  });

  final String title;
  final String? hint;
  final IconData icon;
  final EdgeInsetsGeometry margin;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return Padding(
      padding: margin,
      child: AppCard(
        padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 30),
        child: Column(
          children: [
            Container(
              width: 54,
              height: 54,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                gradient: LinearGradient(
                  colors: [
                    c.gold.withValues(alpha: 0.2),
                    c.gold2.withValues(alpha: 0.14),
                  ],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                ),
                border: Border.all(color: c.gold.withValues(alpha: 0.3)),
              ),
              child: Icon(icon, color: c.goldInk, size: 24),
            ),
            const SizedBox(height: 12),
            Text(title, style: context.cardTitle, textAlign: TextAlign.center),
            if (hint != null) ...[
              const SizedBox(height: 5),
              Text(
                hint!,
                style: context.support.copyWith(color: c.muted, height: 1.45),
                textAlign: TextAlign.center,
              ),
            ],
          ],
        ),
      ),
    );
  }
}

/* --------------------------------------------------------------- icon tile */

class IconTile extends StatelessWidget {
  const IconTile({
    super.key,
    required this.icon,
    required this.color,
    this.size = 36,
    this.radius = 11,
    this.iconSize,
    this.filled = false,
  });

  final IconData icon;
  final Color color;
  final double size;
  final double radius;
  final double? iconSize;
  final bool filled;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return Container(
      width: size,
      height: size,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: filled ? color : color.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(radius),
        border: filled ? null : Border.all(color: color.withValues(alpha: 0.22)),
      ),
      child: Icon(
        icon,
        size: iconSize ?? size * 0.5,
        color: filled
            ? (color == c.accent
                ? c.onAccent
                : (color == c.gold || color == c.gold2 || color == c.goldInk)
                    ? c.onGold
                    : Colors.white)
            : color,
      ),
    );
  }
}

/* ------------------------------------------------------------------- toast */

enum ToastTone { info, success, error }

class AppToast {
  const AppToast._();

  static void show(
    BuildContext context,
    String message, {
    ToastTone tone = ToastTone.info,
  }) {
    final messenger = ScaffoldMessenger.maybeOf(context);
    if (messenger == null) return;
    final c = context.c;
    final icon = tone == ToastTone.success
        ? Icons.check_circle_rounded
        : tone == ToastTone.error
            ? Icons.error_rounded
            : Icons.info_rounded;
    final iconColor = tone == ToastTone.success
        ? c.ok
        : tone == ToastTone.error
            ? (c.dark ? c.err : const Color(0xFFFF8A8A))
            : c.gold;
    messenger.hideCurrentSnackBar();
    messenger.showSnackBar(
      SnackBar(
        behavior: SnackBarBehavior.floating,
        margin: const EdgeInsets.fromLTRB(16, 0, 16, 24),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        backgroundColor: c.dark ? c.surface3 : c.navy,
        elevation: 10,
        duration: const Duration(seconds: 3),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(14),
          side: BorderSide(color: Colors.white.withValues(alpha: 0.1)),
        ),
        content: Row(
          children: [
            Icon(icon, color: iconColor, size: 18),
            const SizedBox(width: 10),
            Expanded(
              child: Text(
                message,
                style: const TextStyle(
                  color: Colors.white,
                  fontFamily: 'Manrope',
                  fontSize: 12.5,
                  fontWeight: FontWeight.w600,
                  height: 1.35,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Icon + label pill for gradient headers (e.g. "Today").
class SoftPillButton extends StatelessWidget {
  const SoftPillButton({
    super.key,
    required this.label,
    required this.icon,
    required this.onTap,
  });

  final String label;
  final IconData icon;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return PressableScale(
      onTap: onTap,
      scale: 0.95,
      haptic: true,
      child: Container(
        height: 36,
        padding: const EdgeInsets.symmetric(horizontal: 12),
        decoration: BoxDecoration(
          color: c.gold.withValues(alpha: 0.18),
          borderRadius: BorderRadius.circular(Rd.pill),
          border: Border.all(color: c.gold.withValues(alpha: 0.45)),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 14, color: c.gold),
            const SizedBox(width: 6),
            Text(
              label,
              style: TextStyle(
                color: c.gold,
                fontFamily: 'Manrope',
                fontSize: 12,
                fontWeight: FontWeight.w700,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
