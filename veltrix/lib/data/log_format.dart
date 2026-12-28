import 'models.dart';

/// Human-readable formatting for activity log rows, ported from the Expo app.

enum LogGroup { today, yesterday, earlier }

extension LogGroupLabel on LogGroup {
  String get label {
    switch (this) {
      case LogGroup.today:
        return 'Today';
      case LogGroup.yesterday:
        return 'Yesterday';
      case LogGroup.earlier:
        return 'Earlier';
    }
  }
}

final RegExp _uuid = RegExp(
  r'[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}',
  caseSensitive: false,
);

final RegExp _secrets = RegExp(
  r'(apify_api_[A-Za-z0-9_-]+|sk-or-[A-Za-z0-9_-]+|sk-[A-Za-z0-9_-]+|nvapi-[A-Za-z0-9_-]+|Bearer\s+[A-Za-z0-9._-]+)',
  caseSensitive: false,
);

/// Shorten a UUID to an 8-character hint so lists stay readable.
String shortenIds(String text) =>
    text.replaceAllMapped(_uuid, (m) => '${m.group(0)!.substring(0, 8)}…');

String redactSecrets(String text) =>
    text.replaceAll(_secrets, '[redacted]');

String? shortId(String? id) {
  if (id == null || id.isEmpty) return null;
  return '${id.substring(0, id.length < 8 ? id.length : 8)}…';
}

String eventTitle(LogEntry log) {
  final source = log.source;
  final level = log.level;
  if (source == 'ai' && level == 'error') return 'AI generation failed';
  if (source == 'ai') return 'Metadata generated';
  if (source == 'uploader' && level == 'error') return 'Upload failed';
  if (source == 'uploader' && level == 'warning') return 'Upload retrying';
  if (source == 'uploader') return 'Upload completed';
  if (source == 'scraper' && level == 'error') return 'Scrape failed';
  if (source == 'scraper' && level == 'warning') return 'Scraper warning';
  if (source == 'scraper') return 'Scrape completed';
  if (source == 'notifier') return 'Notification sent';
  if (source == 'web') return 'Dashboard action';
  if (source == 'system') return 'System event';
  return 'Automation event';
}

/// One-line human detail: raw message with ids shortened and secrets redacted.
String eventDetail(LogEntry log) {
  final text = redactSecrets(log.message);
  final single = text.replaceAll(RegExp(r'\s+'), ' ').trim();
  if (single.length > 140) {
    return '${single.substring(0, 140)}…';
  }
  return shortenIds(single);
}

/// Full technical text for the detail sheet: secrets redacted, ids kept.
String eventTechnical(LogEntry log) => redactSecrets(log.message);

LogGroup groupFor(String iso) {
  final d = DateTime.tryParse(iso)?.toLocal();
  if (d == null) return LogGroup.earlier;
  final now = DateTime.now();
  final startOfToday = DateTime(now.year, now.month, now.day);
  if (!d.isBefore(startOfToday)) return LogGroup.today;
  if (!d.isBefore(startOfToday.subtract(const Duration(days: 1)))) {
    return LogGroup.yesterday;
  }
  return LogGroup.earlier;
}
