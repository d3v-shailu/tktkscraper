import 'package:test/test.dart';
import 'package:veltrix/data/schedule.dart';
import 'package:veltrix/data/timezones.dart';

void main() {
  group('formatPostingTimes', () {
    test('renders 24h times as 12h labels', () {
      expect(formatPostingTimes(['09:00', '18:30']), '9:00 AM, 6:30 PM');
      expect(formatPostingTimes(['00:00', '12:05']), '12:00 AM, 12:05 PM');
    });

    test('falls back to a dash when empty', () {
      expect(formatPostingTimes(const []), '—');
    });
  });

  group('autoPostingTimes', () {
    test('spreads picks evenly from midnight', () {
      expect(autoPostingTimes(1), ['00:00']);
      expect(autoPostingTimes(2), ['00:00', '12:00']);
      expect(autoPostingTimes(3), ['00:00', '08:00', '16:00']);
      expect(autoPostingTimes(4), ['00:00', '06:00', '12:00', '18:00']);
    });

    test('clamps between 1 and 6 posts per day', () {
      expect(autoPostingTimes(0).length, 1);
      expect(autoPostingTimes(24).length, 6);
    });
  });

  group('suggestTimes', () {
    test('returns one suggestion per requested slot', () {
      for (var i = 1; i <= 6; i++) {
        expect(suggestTimes(i).length, i);
      }
    });

    test('falls back for unknown plans', () {
      expect(suggestTimes(99), ['09:00']);
    });
  });

  group('slugify', () {
    test('lowercases and hyphenates', () {
      expect(slugify('Street Food India'), 'street-food-india');
      expect(slugify('  Crème Brûlée!! '), 'creme-brulee');
    });

    test('trims stray dashes and caps length at 60', () {
      expect(slugify('---'), '');
      expect(slugify('a' * 80).length, 60);
    });
  });

  group('normalizeTime', () {
    test('accepts common shorthand inputs', () {
      expect(normalizeTime('7:30'), '07:30');
      expect(normalizeTime('730'), '07:30');
      expect(normalizeTime('18:45'), '18:45');
      expect(normalizeTime(' 09:05 '), '09:05');
    });

    test('rejects invalid clock values', () {
      expect(normalizeTime(''), isNull);
      expect(normalizeTime('25:00'), isNull);
      expect(normalizeTime('12:60'), isNull);
      expect(normalizeTime('abc'), isNull);
      expect(normalizeTime('7'), isNull);
    });
  });

  group('timezones', () {
    test('accepts IANA zones plus UTC/GMT', () {
      expect(isValidTimezone('UTC'), isTrue);
      expect(isValidTimezone('GMT'), isTrue);
      expect(isValidTimezone('Asia/Kolkata'), isTrue);
      expect(isValidTimezone('Asia/Calcutta'), isTrue);
      expect(isValidTimezone('America/New_York'), isTrue);
      expect(isValidTimezone('Europe/Kyiv'), isTrue);
      expect(isValidTimezone('Mars/Olympus'), isFalse);
      expect(validTimezone('Europe/London'), isTrue);
    });
  });

  group('date formatting', () {
    test('dayKey pads month and day', () {
      expect(dayKey(DateTime(2026, 3, 7)), '2026-03-07');
      expect(dayKey(DateTime(2026, 12, 27)), '2026-12-27');
    });

    test('formatClock handles midnight and noon', () {
      expect(formatClock(DateTime(2026, 1, 1, 0, 5)), '12:05 AM');
      expect(formatClock(DateTime(2026, 1, 1, 12, 0)), '12:00 PM');
      expect(formatClock(DateTime(2026, 1, 1, 21, 30)), '9:30 PM');
    });

    test('formatShortDate and monthYearLabel', () {
      expect(formatShortDate('2026-12-27T10:00:00'), 'Dec 27, 2026');
      expect(formatShortDate(null), '—');
      expect(monthYearLabel(2026, 12), 'December 2026');
    });

    test('formatTimeWithSeconds appends seconds', () {
      expect(formatTimeWithSeconds(DateTime(2026, 1, 1, 9, 5, 7)), '9:05 AM:07');
    });
  });
}
