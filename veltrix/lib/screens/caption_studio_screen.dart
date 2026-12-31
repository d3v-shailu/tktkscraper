import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../data/caption_studio.dart';
import '../theme/app_theme.dart';
import '../widgets/common.dart';
import '../widgets/feedback.dart';
import '../widgets/forms.dart';
import '../widgets/headers.dart';
import '../widgets/surfaces.dart';

/// On-device caption drafting: rewrites a video's title/description into a
/// few platform-friendly variants (hook, body, CTA, hashtags). Returns the
/// chosen [CaptionDraft] to the video detail screen; nothing is persisted
/// until the creator taps "Save caption" there.
class CaptionStudioScreen extends StatefulWidget {
  const CaptionStudioScreen({
    super.key,
    required this.title,
    required this.description,
  });

  final String title;
  final String description;

  @override
  State<CaptionStudioScreen> createState() => _CaptionStudioScreenState();
}

class _CaptionStudioScreenState extends State<CaptionStudioScreen> {
  late String _title;
  late String _description;
  CaptionTone _tone = CaptionTone.punchy;
  bool _includeHashtags = true;
  bool _includeCta = true;
  List<CaptionDraft> _variants = const [];

  @override
  void initState() {
    super.initState();
    _title = widget.title;
    _description = widget.description;
    _generate();
  }

  void _generate() {
    final next = generateCaptionVariants(
      title: _title,
      description: _description,
      tone: _tone,
      includeHashtags: _includeHashtags,
      includeCta: _includeCta,
    );
    setState(() => _variants = next);
  }

  void _setTone(CaptionTone tone) {
    if (tone == _tone) return;
    setState(() => _tone = tone);
    _generate();
  }

  Future<void> _copyPrompt() async {
    final prompt = buildCaptionPrompt(
      title: _title,
      description: _description,
      tone: _tone,
    );
    try {
      await Clipboard.setData(ClipboardData(text: prompt));
      if (!mounted) return;
      AppToast.show(context, 'AI prompt copied to clipboard.', tone: ToastTone.success);
    } catch (_) {
      if (!mounted) return;
      AppToast.show(context, 'Could not copy the prompt.', tone: ToastTone.error);
    }
  }

  Future<void> _copyDraft(CaptionDraft draft) async {
    final text = draft.description.trim().isEmpty
        ? draft.title
        : '${draft.title}\n\n${draft.description}';
    try {
      await Clipboard.setData(ClipboardData(text: text));
      if (!mounted) return;
      AppToast.show(context, 'Variant copied to clipboard.', tone: ToastTone.success);
    } catch (_) {
      if (!mounted) return;
      AppToast.show(context, 'Could not copy this variant.', tone: ToastTone.error);
    }
  }

  void _useDraft(CaptionDraft draft) {
    Navigator.of(context).pop(draft);
  }

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return Scaffold(
      backgroundColor: c.bg,
      body: Column(
        children: [
          PageWidth(
            child: DetailHero(
              title: 'Caption studio',
              subtitle: '${_tone.label} tone · drafts stay on this device',
              onBack: () => Navigator.of(context).maybePop(),
              right: HeroAction(
                label: 'Copy AI prompt',
                onPressed: _copyPrompt,
                child: const Icon(Icons.copy_all_rounded, size: 17, color: Colors.white),
              ),
            ),
          ),
          Expanded(
            child: PageWidth(
              child: ListView(
                padding: const EdgeInsets.fromLTRB(Sp.l, Sp.l, Sp.l, Sp.xxl),
                children: [
                  AppCard(
                    padding: const EdgeInsets.all(12),
                    color: c.goldSoft.withValues(alpha: c.dark ? 0.7 : 1),
                    borderColor: c.gold.withValues(alpha: 0.3),
                    shadow: false,
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        IconTile(
                          icon: Icons.auto_awesome_rounded,
                          color: c.goldInk,
                          size: 34,
                          radius: 10,
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Text(
                            'Variants are built from your own caption with hooks, CTAs and hashtags. '
                            'Review and edit before saving — nothing leaves your device.',
                            style: context.support.copyWith(color: c.muted, height: 1.45),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: Sp.m),
                  AppCard(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        AppField(
                          label: 'Title',
                          hint: 'The idea or hook you want to promote',
                          child: AppTextField(
                            value: _title,
                            onChanged: (val) => setState(() => _title = val),
                            placeholder: 'e.g. Morning skincare routine',
                            maxLength: 120,
                            textInputAction: TextInputAction.next,
                          ),
                        ),
                        const SizedBox(height: Sp.l),
                        AppField(
                          label: 'Description',
                          hint: 'Key points, hashtags or a rough draft',
                          child: AppTextField(
                            value: _description,
                            onChanged: (val) => setState(() => _description = val),
                            placeholder: 'Paste your current caption here',
                            maxLines: 5,
                            minLines: 3,
                            maxLength: 2200,
                            textCapitalization: TextCapitalization.sentences,
                          ),
                        ),
                        const SizedBox(height: Sp.m),
                        const LabelText('Tone'),
                        const SizedBox(height: 8),
                        Segmented<CaptionTone>(
                          value: _tone,
                          onChanged: _setTone,
                          options: [
                            for (final t in CaptionTone.values)
                              SegmentOption(id: t, label: t.label),
                          ],
                        ),
                        const SizedBox(height: 6),
                        Text(
                          _tone.hint,
                          style: context.support.copyWith(color: c.muted, height: 1.4),
                        ),
                        const SizedBox(height: Sp.s),
                        ToggleRow(
                          label: 'Add hashtags',
                          hint: 'Keep your tags and add keyword tags',
                          value: _includeHashtags,
                          onChanged: (v) {
                            setState(() => _includeHashtags = v);
                            _generate();
                          },
                        ),
                        ToggleRow(
                          label: 'Add call to action',
                          hint: 'End with a follow, save or comment nudge',
                          value: _includeCta,
                          onChanged: (v) {
                            setState(() => _includeCta = v);
                            _generate();
                          },
                        ),
                        const SizedBox(height: Sp.s),
                        PrimaryButton(
                          label: 'Generate ${_tone.label.toLowerCase()} variants',
                          icon: Icon(Icons.auto_awesome_rounded, size: 17, color: c.onGold),
                          onPressed: _generate,
                          height: 48,
                        ),
                      ],
                    ),
                  ),
                  SectionTitle(
                    'Variants',
                    trailing: Text(
                      _variants.isEmpty ? 'No drafts yet' : '${_variants.length} drafts',
                      style: TextStyle(
                        color: c.faint,
                        fontSize: 11.5,
                        fontWeight: FontWeight.w700,
                        fontFamily: 'Manrope',
                      ),
                    ),
                  ),
                  if (_variants.isEmpty)
                    const EmptyState(
                      title: 'Add a caption first',
                      hint: 'Type a title or description above, then generate variants.',
                      icon: Icons.auto_awesome_rounded,
                    )
                  else
                    for (var i = 0; i < _variants.length; i++) ...[
                      _VariantCard(
                        index: i,
                        tone: _tone,
                        draft: _variants[i],
                        onCopy: () => _copyDraft(_variants[i]),
                        onUse: () => _useDraft(_variants[i]),
                      ),
                      if (i < _variants.length - 1) const SizedBox(height: Sp.s),
                    ],
                  const SizedBox(height: Sp.l),
                  Text(
                    'Tip: copy the AI prompt from the top-right icon if you want a second opinion '
                    'from an external assistant.',
                    textAlign: TextAlign.center,
                    style: context.support.copyWith(color: c.faint, fontSize: 11.5, height: 1.45),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _VariantCard extends StatelessWidget {
  const _VariantCard({
    required this.index,
    required this.tone,
    required this.draft,
    required this.onCopy,
    required this.onUse,
  });

  final int index;
  final CaptionTone tone;
  final CaptionDraft draft;
  final VoidCallback onCopy;
  final VoidCallback onUse;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return AppCard(
      padding: const EdgeInsets.all(14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              AppBadge('${tone.label} · ${index + 1}', tone: BadgeTone.accent),
              const Spacer(),
              Text(
                '${draft.description.length} chars',
                style: TextStyle(
                  color: c.faint,
                  fontSize: 11,
                  fontWeight: FontWeight.w600,
                  fontFamily: 'Manrope',
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Text(
            draft.title,
            style: TextStyle(
              color: c.text,
              fontSize: 15.5,
              height: 1.3,
              fontWeight: FontWeight.w800,
              letterSpacing: -0.2,
              fontFamily: 'Manrope',
            ),
          ),
          const SizedBox(height: 6),
          Text(
            draft.description,
            style: TextStyle(
              color: c.muted,
              fontSize: 13,
              height: 1.5,
              fontWeight: FontWeight.w500,
              fontFamily: 'Manrope',
            ),
          ),
          const SizedBox(height: 12),
          Row(
            mainAxisAlignment: MainAxisAlignment.end,
            children: [
              GhostButton(
                label: 'Copy',
                icon: Icons.copy_rounded,
                dense: true,
                onPressed: onCopy,
              ),
              const SizedBox(width: 8),
              GhostButton(
                label: 'Use variant',
                icon: Icons.check_rounded,
                dense: true,
                filled: true,
                color: c.gold,
                onPressed: onUse,
              ),
            ],
          ),
        ],
      ),
    );
  }
}
