import 'package:test/test.dart';
import 'package:veltrix/data/caption_studio.dart';

void main() {
  group('generateCaptionVariants', () {
    test('returns empty list for blank input', () {
      expect(
        generateCaptionVariants(title: '  ', description: ''),
        isEmpty,
      );
    });

    test('builds three distinct variants with hooks and hashtags', () {
      final drafts = generateCaptionVariants(
        title: 'Morning skincare routine',
        description:
            'Three simple steps for brighter skin before coffee. #skincare #morning',
        tone: CaptionTone.punchy,
      );
      expect(drafts, hasLength(3));
      expect(drafts.map((d) => d.title).toSet().length, greaterThan(1));
      for (final d in drafts) {
        expect(d.title, isNotEmpty);
        expect(d.title.length, lessThanOrEqualTo(120));
        expect(d.description, contains('#skincare'));
      }
      expect(
        drafts.any((d) => d.description.contains('Follow for more')),
        isTrue,
      );
    });

    test('tone changes the structure and hashtags/CTA can be disabled', () {
      final howto = generateCaptionVariants(
        title: 'Edit faster in CapCut',
        description: 'Cut dead air and add captions.',
        tone: CaptionTone.howto,
        includeHashtags: false,
        includeCta: false,
      );
      expect(howto, hasLength(3));
      expect(howto.any((d) => d.description.contains('Step')), isTrue);
      for (final d in howto) {
        expect(d.description, isNot(contains('#')));
        expect(d.description, isNot(contains('Follow for more')));
      }
    });

    test('falls back to description title when title is missing', () {
      final drafts = generateCaptionVariants(
        title: '',
        description: 'This one lighting setup changed my whole studio.',
        tone: CaptionTone.minimal,
      );
      expect(drafts, isNotEmpty);
      expect(drafts.first.title.toLowerCase(), contains('lighting'));
    });

    test('builds a copyable prompt with the tone label', () {
      final prompt = buildCaptionPrompt(
        title: 'Hook',
        description: 'Body',
        tone: CaptionTone.story,
      );
      expect(prompt, contains('Story'));
      expect(prompt, contains('Hook'));
      expect(prompt, contains('Body'));
      expect(prompt, contains('3 short-form video caption variants'));
    });
  });
}
