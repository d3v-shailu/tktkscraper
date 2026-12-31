import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../config/performance.dart';
import '../data/cloudinary_url.dart';
import '../data/models.dart';
import '../theme/app_theme.dart';

/// Open an external URL (web dashboard, docs, legal pages). Fails quietly.
Future<void> openExternal(String url) async {
  try {
    await launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication);
  } catch (_) {
    // No browser available (or unsupported platform) — nothing to do.
  }
}

IconData platformIcon(String platform) {
  switch (platform) {
    case 'youtube':
      return Icons.smart_display_rounded;
    case 'instagram':
      return Icons.camera_alt_rounded;
    case 'facebook':
      return Icons.public_rounded;
    case 'tiktok':
      return Icons.music_note_rounded;
    default:
      return Icons.language_rounded;
  }
}

Color platformColor(String platform, AppColors c) {
  switch (platform) {
    case 'youtube':
      return c.dark ? const Color(0xFFFF7A72) : const Color(0xFFC0392B);
    case 'instagram':
      return c.dark ? const Color(0xFFE39ACB) : const Color(0xFFA83A80);
    case 'facebook':
      return c.dark ? const Color(0xFF86AFEE) : const Color(0xFF2D62C4);
    case 'tiktok':
      return c.dark ? const Color(0xFFB8D5CF) : const Color(0xFF102A2A);
    default:
      return c.muted;
  }
}

/// Small coloured squircle with the platform's glyph.
class PlatformDot extends StatelessWidget {
  const PlatformDot({super.key, required this.platform, this.size = 22});

  final String platform;
  final double size;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final color = platformColor(platform, c);
    return Container(
      width: size,
      height: size,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.14),
        borderRadius: BorderRadius.circular(size * 0.32),
        border: Border.all(color: color.withValues(alpha: 0.28)),
      ),
      child: Icon(platformIcon(platform), size: size * 0.56, color: color),
    );
  }
}

/// Memory-safe remote image with Cloudinary resizing, graceful fallback and a
/// bounded decode size.
///
/// * `cacheWidth/cacheHeight` cap the decoded bitmap (the killer on 4 GB
///   phones — a full-size 4K cover costs ~33 MB of RAM; a 240 px thumb ~0.2 MB).
/// * Cloudinary URLs are rewritten to request the exact size + WebP/AVIF, so
///   the download itself shrinks too.
/// * Decoding scale follows [PerformancePolicy.imageScale] (1x on low-end).
class AppThumb extends StatelessWidget {
  const AppThumb({
    super.key,
    required this.url,
    this.width,
    this.height,
    this.fit = BoxFit.cover,
    this.radius = 12,
    this.placeholder,
    this.fallbackIcon = Icons.movie_outlined,
  });

  final String? url;
  final double? width;
  final double? height;
  final BoxFit fit;
  final double radius;
  final Widget? placeholder;
  final IconData fallbackIcon;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final scale = PerformancePolicy.imageScale;
    final cw = width == null || !width!.isFinite
        ? null
        : (width! * scale).round().clamp(16, 1080);
    final ch = height == null || !height!.isFinite
        ? null
        : (height! * scale).round().clamp(16, 1920);
    final src = transformCloudinaryUrl(url, width: cw, height: ch);

    Widget fallback() =>
        placeholder ??
        Container(
          width: width,
          height: height,
          color: c.surface2,
          alignment: Alignment.center,
          child: Icon(fallbackIcon, size: 18, color: c.faint),
        );

    final Widget image;
    if (src.isEmpty) {
      image = fallback();
    } else {
      image = Image.network(
        src,
        width: width,
        height: height,
        fit: fit,
        cacheWidth: cw,
        cacheHeight: ch,
        gaplessPlayback: true,
        filterQuality: FilterQuality.low,
        errorBuilder: (_, __, ___) => fallback(),
        frameBuilder: (context, child, frame, wasSync) {
          if (PerformancePolicy.lowEnd || wasSync) return child;
          final opacity = frame == null ? 0.0 : 1.0;
          return AnimatedOpacity(
            opacity: opacity,
            duration: const Duration(milliseconds: 180),
            child: child,
          );
        },
      );
    }
    return ClipRRect(
      borderRadius: BorderRadius.circular(radius),
      child: SizedBox(width: width, height: height, child: image),
    );
  }
}

/// Letter tile used for brands in lists — now shows the brand logo or a
/// profile avatar when one is set, with the letter as fallback.
class LetterTile extends StatelessWidget {
  const LetterTile({
    super.key,
    required this.name,
    this.size = 40,
    this.gradient,
    this.radius,
    this.fontSize,
    this.imageUrl,
    this.circle = false,
  });

  final String name;
  final double size;
  final Gradient? gradient;
  final double? radius;
  final double? fontSize;

  /// Optional logo/avatar URL; wins over the letter when set.
  final String? imageUrl;
  final bool circle;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final letter = name.trim().isEmpty ? '?' : name.trim().characters.first.toUpperCase();
    final r = radius ?? size * 0.3;
    final g = gradient ??
        LinearGradient(
          colors: [
            c.gold.withValues(alpha: 0.22),
            c.gold2.withValues(alpha: 0.16),
          ],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        );
    final hasImage = (imageUrl ?? '').trim().isNotEmpty;
    return Container(
      width: size,
      height: size,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        gradient: g,
        borderRadius:
            circle ? BorderRadius.circular(size / 2) : BorderRadius.circular(r),
        border: Border.all(color: c.gold.withValues(alpha: 0.3)),
      ),
      clipBehavior: hasImage ? Clip.antiAlias : Clip.none,
      child: hasImage
          ? AppThumb(
              url: imageUrl,
              width: size,
              height: size,
              radius: 0,
              placeholder: Text(
                letter,
                style: TextStyle(
                  color: gradient == null ? c.goldInk : Colors.white,
                  fontSize: fontSize ?? size * 0.4,
                  fontWeight: FontWeight.w800,
                  fontFamily: 'Manrope',
                ),
              ),
            )
          : Text(
              letter,
              style: TextStyle(
                color: gradient == null ? c.goldInk : Colors.white,
                fontSize: fontSize ?? size * 0.4,
                fontWeight: FontWeight.w800,
                fontFamily: 'Manrope',
              ),
            ),
    );
  }
}

/// Tiny rounded platform label (YT · IG · FB · TT).
class PlatformTag extends StatelessWidget {
  const PlatformTag({super.key, required this.platform, this.showLabel = false});

  final String platform;
  final bool showLabel;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final color = platformColor(platform, c);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 3.5),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(7),
        border: Border.all(color: color.withValues(alpha: 0.22)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(platformIcon(platform), size: 11, color: color),
          const SizedBox(width: 4),
          Text(
            showLabel ? (kPlatformLabel[platform] ?? platform) : (kPlatformShort[platform] ?? platform.toUpperCase()),
            style: TextStyle(
              color: color,
              fontSize: 10,
              fontWeight: FontWeight.w800,
              letterSpacing: 0.3,
              fontFamily: 'Manrope',
            ),
          ),
        ],
      ),
    );
  }
}

/// Rounded pill used for Live / Paused states and similar statuses.
class StatePill extends StatelessWidget {
  const StatePill({
    super.key,
    required this.label,
    required this.color,
    this.dot = false,
  });

  final String label;
  final Color color;
  final bool dot;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4.5),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(Rd.pill),
        border: Border.all(color: color.withValues(alpha: 0.35)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (dot) ...[
            Container(
              width: 6,
              height: 6,
              decoration: BoxDecoration(color: color, shape: BoxShape.circle),
            ),
            const SizedBox(width: 4),
          ],
          Text(
            label,
            style: TextStyle(
              color: color,
              fontSize: 10.5,
              fontWeight: FontWeight.w800,
              letterSpacing: 0.2,
              fontFamily: 'Manrope',
            ),
          ),
        ],
      ),
    );
  }
}

/// Section title with optional trailing action.
class SectionTitle extends StatelessWidget {
  const SectionTitle(this.title, {super.key, this.trailing, this.top = Sp.l, this.bottom = Sp.s});

  final String title;
  final Widget? trailing;
  final double top;
  final double bottom;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.only(left: 2, right: 2, top: top, bottom: bottom),
      child: Row(
        children: [
          Expanded(
            child: Text(
              title,
              style: context.tt.titleMedium?.copyWith(fontSize: 16, fontWeight: FontWeight.w800, letterSpacing: -0.2),
            ),
          ),
          if (trailing != null) trailing!,
        ],
      ),
    );
  }
}

/// Thin gradient line used at the bottom of headers/cards for flair.
class GradientRule extends StatelessWidget {
  const GradientRule({super.key, this.height = 3, this.radius = 2});
  final double height;
  final double radius;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return Container(
      height: height,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(radius),
        gradient: LinearGradient(
          colors: [c.gold, c.gold2, c.accentViolet],
        ),
      ),
    );
  }
}

/// Decorative soft blobs placed behind headers/hero sections.
class SoftBlob extends StatelessWidget {
  const SoftBlob({
    super.key,
    required this.color,
    required this.size,
    this.opacity = 0.28,
    this.top,
    this.right,
    this.left,
    this.bottom,
  });

  final Color color;
  final double size;
  final double opacity;
  final double? top;
  final double? right;
  final double? left;
  final double? bottom;

  @override
  Widget build(BuildContext context) {
    return Positioned(
      top: top,
      right: right,
      left: left,
      bottom: bottom,
      child: IgnorePointer(
        child: Container(
          width: size,
          height: size,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            gradient: RadialGradient(
              colors: [color.withValues(alpha: opacity), color.withValues(alpha: 0)],
            ),
          ),
        ),
      ),
    );
  }
}

/// Fallback page shown when something cannot be rendered.
class ErrorRetry extends StatelessWidget {
  const ErrorRetry({super.key, required this.message, required this.onRetry});
  final String message;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return Padding(
      padding: const EdgeInsets.all(Sp.xl),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(Icons.cloud_off_rounded, size: 34, color: c.faint),
          const SizedBox(height: 10),
          Text(
            message,
            textAlign: TextAlign.center,
            style: TextStyle(color: c.muted, fontSize: 13, height: 1.45, fontFamily: 'Manrope'),
          ),
          const SizedBox(height: 12),
          OutlinedButton(onPressed: onRetry, child: const Text('Try again')),
        ],
      ),
    );
  }
}
