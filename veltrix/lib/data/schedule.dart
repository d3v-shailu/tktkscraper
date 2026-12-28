import 'timezones.dart';

/// Posting-time helpers, ported from the Expo app / web dashboard.

/// "HH:MM" 24h -> "9:00 AM, 6:30 PM" for display.
String formatPostingTimes(List<String> times) {
  if (times.isEmpty) return '—';
  return times.map((t) {
    final parts = t.split(':');
    final h = parts.isNotEmpty ? int.tryParse(parts[0]) ?? 0 : 0;
    final m = parts.length > 1 ? int.tryParse(parts[1]) ?? 0 : 0;
    final suffix = h < 12 ? 'AM' : 'PM';
    final hour = h % 12 == 0 ? 12 : h % 12;
    return '$hour:${m.toString().padLeft(2, '0')} $suffix';
  }).join(', ');
}

/// Auto schedule: evenly spread `perDay` posts across 24h starting at 00:00.
List<String> autoPostingTimes(int perDay) {
  final n = perDay.round().clamp(1, 6);
  return List<String>.generate(n, (i) {
    final minutes = (i * 24 * 60 / n).round();
    final h = (minutes ~/ 60) % 24;
    final m = minutes % 60;
    return '${h.toString().padLeft(2, '0')}:${m.toString().padLeft(2, '0')}';
  });
}

/// Suggested posting times for a given videos-per-day plan.
List<String> suggestTimes(int perDay) {
  const spreads = <int, List<String>>{
    1: ['09:00'],
    2: ['09:00', '18:00'],
    3: ['08:00', '13:00', '19:00'],
    4: ['07:00', '11:00', '15:00', '20:00'],
    5: ['07:00', '10:00', '13:00', '17:00', '21:00'],
    6: ['06:00', '09:00', '12:00', '15:00', '18:00', '21:00'],
  };
  return List<String>.from(spreads[perDay] ?? const ['09:00']);
}

const Map<String, String> _diacritics = {
  'à': 'a', 'á': 'a', 'â': 'a', 'ã': 'a', 'ä': 'a', 'å': 'a', 'ā': 'a',
  'ç': 'c', 'ć': 'c', 'č': 'c',
  'è': 'e', 'é': 'e', 'ê': 'e', 'ë': 'e', 'ē': 'e',
  'ì': 'i', 'í': 'i', 'î': 'i', 'ï': 'i',
  'ñ': 'n', 'ò': 'o', 'ó': 'o', 'ô': 'o', 'õ': 'o', 'ö': 'o', 'ø': 'o',
  'ù': 'u', 'ú': 'u', 'û': 'u', 'ü': 'u',
  'ý': 'y', 'ÿ': 'y', 'ž': 'z', 'š': 's', 'ł': 'l', 'đ': 'd', 'ß': 'ss',
};

/// "Street Food India" -> "street-food-india" (matches the DB slug check).
String slugify(String name) {
  final buffer = StringBuffer();
  for (final rune in name.toLowerCase().runes) {
    final ch = String.fromCharCode(rune);
    buffer.write(_diacritics[ch] ?? ch);
  }
  final slug = buffer
      .toString()
      .replaceAll(RegExp(r'[^a-z0-9]+'), '-')
      .replaceAll(RegExp(r'^-+|-+$'), '');
  return slug.length > 60 ? slug.substring(0, 60) : slug;
}

/// Accepts 7:5, 07:5, 0730, 07:30 -> "07:30"; null when invalid.
String? normalizeTime(String input) {
  final raw = input.trim().replaceAll(RegExp(r'[^0-9:]'), '');
  if (raw.isEmpty) return null;
  final digits = raw.replaceAll(':', '');
  if (digits.length < 3 || digits.length > 4) return null;
  final padded = digits.padLeft(4, '0');
  final hours = int.tryParse(padded.substring(0, 2));
  final minutes = int.tryParse(padded.substring(2));
  if (hours == null || minutes == null || hours > 23 || minutes > 59) {
    return null;
  }
  return '${hours.toString().padLeft(2, '0')}:${minutes.toString().padLeft(2, '0')}';
}

bool validTimezone(String value) => isValidTimezone(value);

/* ------------------------------------------------------------- date helpers */

const List<String> _months = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const List<String> _monthsLong = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

DateTime? _parse(String? iso) {
  if (iso == null || iso.isEmpty) return null;
  return DateTime.tryParse(iso)?.toLocal();
}

/// Local YYYY-MM-DD key.
String dayKey(DateTime local) =>
    '${local.year}-${local.month.toString().padLeft(2, '0')}-${local.day.toString().padLeft(2, '0')}';

/// "Dec 27, 2026"
String formatShortDate(String? iso) {
  final d = _parse(iso);
  if (d == null) return '—';
  return '${_months[d.month - 1]} ${d.day}, ${d.year}';
}

String formatDate(DateTime d) =>
    '${_months[d.month - 1]} ${d.day}, ${d.year}';

String monthYearLabel(int year, int month) => '${_monthsLong[month - 1]} $year';

/// "9:05 PM"
String formatClock(DateTime d) {
  final h = d.hour;
  final suffix = h < 12 ? 'AM' : 'PM';
  final hour = h % 12 == 0 ? 12 : h % 12;
  return '$hour:${d.minute.toString().padLeft(2, '0')} $suffix';
}

/// "9:05 PM" from ISO timestamp (local time).
String formatTime(String iso) {
  final d = _parse(iso);
  if (d == null) return '';
  return formatClock(d);
}

/// "Dec 27, 2026, 9:05 PM"
String formatDateTime(String? iso) {
  final d = _parse(iso);
  if (d == null) return '—';
  return '${formatDate(d)}, ${formatClock(d)}';
}

String formatTimeWithSeconds(DateTime d) =>
    '${formatClock(d)}:${d.second.toString().padLeft(2, '0')}';
