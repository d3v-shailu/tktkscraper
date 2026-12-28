import 'package:test/test.dart';
import 'package:veltrix/data/log_format.dart';
import 'package:veltrix/data/models.dart';

LogEntry _log(String source, String level, [String message = '']) =>
    LogEntry(
      id: 1,
      level: level,
      source: source,
      message: message,
      createdAt: '2026-12-27T10:00:00Z',
    );

void main() {
  group('eventTitle', () {
    test('maps source + level to a human headline', () {
      expect(eventTitle(_log('ai', 'error')), 'AI generation failed');
      expect(eventTitle(_log('ai', 'info')), 'Metadata generated');
      expect(eventTitle(_log('uploader', 'error')), 'Upload failed');
      expect(eventTitle(_log('uploader', 'warning')), 'Upload retrying');
      expect(eventTitle(_log('uploader', 'info')), 'Upload completed');
      expect(eventTitle(_log('scraper', 'error')), 'Scrape failed');
      expect(eventTitle(_log('scraper', 'warning')), 'Scraper warning');
      expect(eventTitle(_log('scraper', 'info')), 'Scrape completed');
      expect(eventTitle(_log('notifier', 'info')), 'Notification sent');
      expect(eventTitle(_log('web', 'info')), 'Dashboard action');
      expect(eventTitle(_log('system', 'info')), 'System event');
      expect(eventTitle(_log('mystery', 'info')), 'Automation event');
    });
  });

  group('redactSecrets', () {
    test('hides provider keys and bearer tokens', () {
      const raw = 'Using apify_api_abc123 and sk-or-v1-xyz789 with nvapi-abc '
          'and Bearer eyJhbGciOi.abc-def_1';
      final clean = redactSecrets(raw);
      expect(clean, isNot(contains('apify_api_abc123')));
      expect(clean, isNot(contains('sk-or-v1-xyz789')));
      expect(clean, isNot(contains('nvapi-abc')));
      expect(clean, isNot(contains('eyJhbGciOi')));
      expect('[redacted]'.allMatches(clean).length, 4);
    });

    test('leaves ordinary messages alone', () {
      expect(redactSecrets('Uploaded 3 videos'), 'Uploaded 3 videos');
    });
  });

  group('ids', () {
    test('shortId truncates long ids', () {
      expect(shortId('1234567890abcdef'), '12345678…');
      expect(shortId('abc'), 'abc…');
      expect(shortId(''), isNull);
      expect(shortId(null), isNull);
    });

    test('shortenIds replaces UUIDs with an 8-character hint', () {
      const uuid = '12345678-1234-5678-1234-567812345678';
      expect(shortenIds('video $uuid ready'), 'video 12345678… ready');
    });
  });

  group('eventDetail', () {
    test('collapses whitespace and truncates long messages', () {
      expect(eventDetail(_log('scraper', 'info', '  done\n  scraping  ')), 'done scraping');
      final long = eventDetail(_log('scraper', 'info', 'x' * 200));
      expect(long.length, 141);
      expect(long.endsWith('…'), isTrue);
    });

    test('eventTechnical keeps full text but redacts secrets', () {
      final text = eventTechnical(_log('ai', 'error', 'sk-or-v1-secret ' 'y' * 200));
      expect(text, startsWith('[redacted] '));
      expect(text.length, greaterThan(200));
    });
  });

  group('groupFor', () {
    test('buckets events into Today / Yesterday / Earlier', () {
      final now = DateTime.now();
      final today = DateTime(now.year, now.month, now.day, 12).toIso8601String();
      final yesterday = DateTime(now.year, now.month, now.day - 1, 12).toIso8601String();
      final earlier = DateTime(now.year, now.month, now.day - 3, 12).toIso8601String();
      expect(groupFor(today), LogGroup.today);
      expect(groupFor(yesterday), LogGroup.yesterday);
      expect(groupFor(earlier), LogGroup.earlier);
      expect(groupFor('not a date'), LogGroup.earlier);
      expect(LogGroup.today.label, 'Today');
      expect(LogGroup.yesterday.label, 'Yesterday');
      expect(LogGroup.earlier.label, 'Earlier');
    });
  });
}
