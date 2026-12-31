/// On-device caption drafting used by the Caption Studio screen.
///
/// There is no AI proxy endpoint in the project yet, so these helpers rewrite
/// the creator's own title/description into a few platform-friendly variants
/// (hooks, body, CTA and hashtags) without sending anything off the device.
/// The output is deterministic and pure Dart so it can be unit tested.
library;

enum CaptionTone { punchy, story, howto, minimal }

extension CaptionToneLabels on CaptionTone {
  String get label {
    switch (this) {
      case CaptionTone.punchy:
        return 'Punchy';
      case CaptionTone.story:
        return 'Story';
      case CaptionTone.howto:
        return 'How-to';
      case CaptionTone.minimal:
        return 'Minimal';
    }
  }

  String get hint {
    switch (this) {
      case CaptionTone.punchy:
        return 'Short hooks built to stop the scroll.';
      case CaptionTone.story:
        return 'First-person framing with a lesson.';
      case CaptionTone.howto:
        return 'Step-by-step structure with a checklist feel.';
      case CaptionTone.minimal:
        return 'Clean, understated copy with no fluff.';
    }
  }
}

class CaptionDraft {
  const CaptionDraft({required this.title, required this.description});
  final String title;
  final String description;
}

const Set<String> _stopwords = {
  'about', 'after', 'again', 'also', 'always', 'and', 'another', 'because',
  'been', 'before', 'being', 'best', 'better', 'between', 'both', 'but',
  'can', 'could', 'does', 'doing', 'done', 'down', 'each', 'even', 'ever',
  'every', 'from', 'getting', 'give', 'good', 'great', 'have', 'having',
  'here', 'how', 'into', 'just', 'know', 'like', 'make', 'many', 'more',
  'most', 'much', 'must', 'need', 'never', 'not', 'now', 'off', 'once',
  'only', 'other', 'our', 'out', 'over', 'own', 'really', 'same', 'should',
  'some', 'still', 'such', 'take', 'than', 'that', 'their', 'them', 'then',
  'there', 'these', 'they', 'thing', 'things', 'this', 'those', 'through',
  'time', 'too', 'under', 'until', 'very', 'want', 'well', 'were', 'what',
  'when', 'where', 'which', 'while', 'who', 'why', 'will', 'with', 'without',
  'would', 'your', 'you', 'yours', 'using', 'used', 'use', 'video', 'videos',
  'post', 'posts', 'content', 'creator', 'creators', 'today', 'week',
};

final RegExp _hashtagPattern = RegExp(r'#[A-Za-z0-9_]+');
final RegExp _wordPattern = RegExp(r"[A-Za-z][A-Za-z0-9']*");
final RegExp _spacePattern = RegExp(r'\s+');

/// Builds up to [count] caption variants from the supplied source text.
/// Returns an empty list when both title and description are blank.
List<CaptionDraft> generateCaptionVariants({
  required String title,
  required String description,
  CaptionTone tone = CaptionTone.punchy,
  bool includeHashtags = true,
  bool includeCta = true,
  int count = 3,
}) {
  if (count <= 0) return const [];

  final rawTitle = title.trim();
  final rawDescription = description.trim();
  if (rawTitle.isEmpty && rawDescription.isEmpty) return const [];

  final existingTags = <String>[];
  final seenTagKeys = <String>{};
  for (final match in _hashtagPattern.allMatches('$rawTitle $rawDescription')) {
    final tag = match.group(0)!;
    final key = tag.toLowerCase();
    if (seenTagKeys.add(key)) existingTags.add(tag);
  }

  String stripTags(String value) => value
      .replaceAll(_hashtagPattern, ' ')
      .replaceAll(_spacePattern, ' ')
      .trim();

  final cleanTitle = stripTags(rawTitle).replaceAll(RegExp(r'^[\s\-–—:]+'), '').trim();
  final cleanBody = stripTags(rawDescription);
  final sourceForKeywords = '$cleanTitle $cleanBody';

  final keywords = <String>[];
  final seenWords = <String>{};
  for (final match in _wordPattern.allMatches(sourceForKeywords)) {
    final raw = match.group(0)!.replaceAll("'", '').toLowerCase();
    if (raw.length < 4) continue;
    if (_stopwords.contains(raw)) continue;
    if (RegExp(r'^\d+$').hasMatch(raw)) continue;
    if (seenWords.add(raw)) keywords.add(raw);
    if (keywords.length >= 5) break;
  }

  final key1 = keywords.isNotEmpty ? keywords.first : 'this';
  final key2 = keywords.length > 1 ? keywords[1] : 'the process';
  final keyPhrase = keywords.length > 1 ? '$key1 and $key2' : key1;

  final fallbackCore = cleanBody.isNotEmpty
      ? _firstSentence(cleanBody)
      : 'A quick idea worth sharing';
  var core = cleanTitle.isNotEmpty ? cleanTitle : fallbackCore;
  core = _stripTrailingPunctuation(core);
  if (core.isEmpty) core = 'A quick idea worth sharing';

  final summary = _summaryLine(cleanBody.isNotEmpty ? cleanBody : core);
  final lowerCore = _lowerFirst(core);
  final lowerSummary = _lowerFirst(summary);
  final capSummary = _capitalize(lowerSummary);
  final capKey = _capitalize(key1);

  final List<String> hooks;
  final List<String> bodies;
  final List<String> ctas;

  switch (tone) {
    case CaptionTone.punchy:
      hooks = [
        'Stop scrolling: $lowerCore',
        '$capKey changes everything — here is why',
        'The $key1 trick nobody told you about',
      ];
      bodies = [
        '$capSummary.\n\n$capKey is the part most people skip. Try it on your next post and watch the difference.',
        'Here is the short version: $lowerSummary.\n\nSave this so you do not have to scroll back for it.',
        'Most creators overcomplicate $keyPhrase. The fix is simpler:\n- Keep the hook focused\n- Explain one idea well\n- Repeat what works',
      ];
      ctas = [
        'Follow for more like this.',
        'Save this before you forget.',
        'Share this with someone who needs it.',
      ];
    case CaptionTone.story:
      hooks = [
        'I tried $lowerCore for a week — here is what happened',
        'What nobody tells you about $lowerCore',
        'The moment $key1 finally clicked for me',
      ];
      bodies = [
        'A week ago I was stuck at square one.\n\nThen I changed one thing: $lowerSummary.\n\nThe result? Everything clicked.',
        'I used to think $key1 was just luck.\n\nIt is not. It is a repeatable process — and it starts with this: $lowerSummary.',
        'Real talk: $lowerSummary.\n\nHere is what I learned the hard way:\n- Start before you feel ready\n- Keep the hook tight\n- Double down on $keyPhrase',
      ];
      ctas = [
        'Follow along for the next chapter.',
        'Save this if you have been there too.',
        'Tell me your version in the comments.',
      ];
    case CaptionTone.howto:
      hooks = [
        'How to $lowerCore (step by step)',
        '$capKey in 3 simple steps',
        'A 60-second guide to $lowerCore',
      ];
      bodies = [
        'Here is the exact process:\n1. Start with $lowerSummary\n2. Focus on $key1 before anything else\n3. Publish, review, and repeat',
        'Step 1: get clear on $key1.\nStep 2: apply it to $lowerSummary.\nStep 3: check the result and refine.',
        'Save this checklist:\n- $capSummary\n- Double-check $key1\n- Post at your best time\n- Reply to every comment',
      ];
      ctas = [
        'Follow for more step-by-step guides.',
        'Bookmark this for your next post.',
        'Ask a question in the comments.',
      ];
    case CaptionTone.minimal:
      hooks = [
        core,
        '$capKey. That is it.',
        '$core — in one take',
      ];
      bodies = [
        '$capSummary.',
        '$capSummary.\n\n$capKey is the whole game.',
        'Less noise, more $key1.\n\n$capSummary.',
      ];
      ctas = [
        'Follow for more.',
        'Save this.',
        'Share it.',
      ];
  }

  final tags = <String>[];
  final tagKeys = <String>{};
  void addTag(String tag) {
    final cleaned = tag.trim().replaceAll(RegExp(r'[^A-Za-z0-9_#]'), '');
    if (cleaned.length < 2) return;
    final normalized = cleaned.startsWith('#') ? cleaned : '#$cleaned';
    final key = normalized.toLowerCase();
    if (tagKeys.add(key)) tags.add(normalized);
  }

  for (final tag in existingTags) {
    addTag(tag);
  }
  for (final kw in keywords) {
    addTag(kw);
    if (tags.length >= 5) break;
  }
  if (tags.isEmpty) {
    addTag('shorts');
    addTag('creator');
    addTag('content');
  }
  final tagLine = tags.take(5).join(' ');

  final drafts = <CaptionDraft>[];
  for (var i = 0; i < count; i++) {
    final idx = i % 3;
    final hook = _truncateTitle(hooks[idx]);
    var body = bodies[idx];
    if (includeCta && ctas.isNotEmpty) {
      body = '$body\n\n${ctas[idx]}';
    }
    if (includeHashtags && tagLine.isNotEmpty) {
      body = '$body\n\n$tagLine';
    }
    if (body.length > 2000) body = body.substring(0, 2000);
    drafts.add(CaptionDraft(title: hook, description: body));
  }
  return drafts;
}

/// Prompt text a creator can copy into any external AI chat if they want a
/// second opinion beyond the on-device variants.
String buildCaptionPrompt({
  required String title,
  required String description,
  CaptionTone tone = CaptionTone.punchy,
}) {
  final t = title.trim();
  final d = description.trim();
  return 'Write 3 short-form video caption variants.\n'
      'Tone: ${tone.label} (${tone.hint})\n'
      'Each variant needs:\n'
      '- a hook title, under 80 characters\n'
      '- a 1-3 sentence description with a clear call to action\n'
      '- 3 to 5 relevant hashtags\n\n'
      'Current title: ${t.isEmpty ? '(none)' : t}\n'
      'Current description: ${d.isEmpty ? '(none)' : d}\n';
}

String _firstSentence(String text) {
  final match = RegExp(r'^(.+?[.!?])(\s|$)').firstMatch(text);
  final sentence = match == null ? text : match.group(1)!;
  return sentence.trim();
}

String _summaryLine(String text) {
  final first = _firstSentence(text);
  final clean = _stripTrailingPunctuation(first.replaceAll(_spacePattern, ' '));
  if (clean.isEmpty) return 'a simple idea that works';
  if (clean.length <= 130) return clean;
  return '${clean.substring(0, 129).trimRight()}…';
}

String _stripTrailingPunctuation(String value) =>
    value.replaceAll(RegExp(r'[\s.!?,:;—–-]+$'), '').trim();

String _lowerFirst(String value) {
  if (value.isEmpty) return value;
  final firstWord = value.split(' ').first;
  // Keep acronyms and mixed-case names intact.
  final looksLikeAcronym =
      firstWord.length > 1 && firstWord == firstWord.toUpperCase() && RegExp(r'[A-Z]').hasMatch(firstWord);
  if (looksLikeAcronym) return value;
  return '${value[0].toLowerCase()}${value.substring(1)}';
}

String _capitalize(String value) {
  if (value.isEmpty) return value;
  final firstWord = value.split(' ').first;
  final looksLikeAcronym =
      firstWord.length > 1 && firstWord == firstWord.toUpperCase() && RegExp(r'[A-Z]').hasMatch(firstWord);
  if (looksLikeAcronym) return value;
  return '${value[0].toUpperCase()}${value.substring(1)}';
}

String _truncateTitle(String value) {
  final single = value.replaceAll(_spacePattern, ' ').trim();
  if (single.length <= 100) return single;
  return '${single.substring(0, 99).trimRight()}…';
}
