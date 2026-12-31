// Pure Dart helper for Cloudinary delivery transforms (mirrors the web's
// `web/src/lib/cloudinary-url.ts`). Kept free of Flutter imports so it can be
// unit-tested with `dart test`.

/// Insert a Cloudinary delivery transformation into an upload URL.
///
/// * Non-Cloudinary URLs (Apify covers, Supabase Storage, any CDN) come back
///   unchanged, so callers can pass any URL.
/// * Idempotent: a URL that already carries a transformation is left alone.
/// * `f_auto,q_auto` makes Cloudinary serve WebP/AVIF at the right quality, so
///   a phone downloads a few KB per image instead of a full original.
String transformCloudinaryUrl(
  String? url, {
  int? width,
  int? height,
  String crop = 'fill',
}) {
  final raw = (url ?? '').trim();
  if (raw.isEmpty) return '';
  const marker = '/image/upload/';
  final at = raw.indexOf(marker);
  if (at < 0) return raw;
  final prefix = raw.substring(0, at);
  final rest = raw.substring(at + marker.length);
  final qAt = rest.indexOf('?');
  final pathPart = qAt >= 0 ? rest.substring(0, qAt) : rest;
  final query = qAt >= 0 ? rest.substring(qAt) : '';
  final slash = pathPart.indexOf('/');
  final first = slash >= 0 ? pathPart.substring(0, slash) : pathPart;
  bool isTransformSegment(String segment) {
    if (segment.isEmpty || (!segment.contains(',') && !segment.contains('_'))) {
      return false;
    }
    for (final part in segment.split(',')) {
      final i = part.indexOf('_');
      if (i <= 0) return false;
    }
    return true;
  }

  if (slash > 0 && isTransformSegment(first)) return raw;
  final parts = <String>['f_auto', 'q_auto'];
  if (width != null) parts.add('w_$width');
  if (height != null) {
    parts.add('h_$height');
    parts.add('c_$crop');
  } else if (width != null) {
    parts.add('c_limit');
  }
  if (parts.length <= 2) return raw;
  final transform = parts.join(',');
  final nextPath = (slash > 0 && RegExp(r'^v\d+$').hasMatch(first))
      ? '$transform/$first/${pathPart.substring(slash + 1)}'
      : '$transform/$pathPart';
  return '$prefix$marker$nextPath$query';
}
