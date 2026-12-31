import 'dart:async';

import 'package:flutter/material.dart';

import '../config/env.dart';
import '../config/performance.dart';
import '../data/clips_service.dart';
import '../data/models.dart';
import '../data/schedule.dart';
import '../state/app_scope.dart';
import '../theme/app_theme.dart';
import '../widgets/animations.dart';
import '../widgets/common.dart';
import '../widgets/feedback.dart';
import '../widgets/forms.dart';
import '../widgets/headers.dart';
import '../widgets/sheets.dart';
import '../widgets/surfaces.dart';

/// Clip Studio — turn a long source video into short 9:16 highlights.
///
/// Rendering happens entirely on the worker (ffmpeg + speech-to-text + AI);
/// the phone only submits a URL, lists finished clips and approves them into
/// the publish queue, so 4 GB devices stay light and never decode video.
class ClipsScreen extends StatefulWidget {
  const ClipsScreen({super.key});

  @override
  State<ClipsScreen> createState() => _ClipsScreenState();
}

class _ClipsScreenState extends State<ClipsScreen> {
  bool _loading = true;
  String _error = '';
  ClipBundle _bundle = const ClipBundle(jobs: [], clips: []);
  List<Brand> _brands = const [];
  String? _accountId;
  String _sourceUrl = '';
  String _sourceTitle = '';
  String _captionStyle = 'bold';
  String _mode = 'standard';
  bool _hookTitle = false;
  int _clipCount = 3;
  bool _submitting = false;
  final Set<String> _busyClips = {};
  Timer? _poll;
  bool _fetching = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _poll?.cancel();
    super.dispose();
  }

  Future<void> _load({bool silent = false}) async {
    if (_fetching) return;
    _fetching = true;
    if (!silent && mounted) {
      setState(() {
        _loading = true;
        _error = '';
      });
    }
    final services = context.app;
    if (!services.isLive) {
      if (mounted) {
        setState(() {
          _loading = false;
          _bundle = const ClipBundle(jobs: [], clips: []);
          _brands = const [];
        });
      }
      _fetching = false;
      return;
    }
    try {
      final results = await Future.wait([
        services.clips.listClips(accountId: _accountId),
        services.brands.listBrands(),
      ]);
      if (!mounted) {
        _fetching = false;
        return;
      }
      final bundle = results[0] as ClipBundle;
      final brands = results[1] as List<Brand>;
      setState(() {
        _bundle = bundle;
        _brands = brands;
        if (_accountId == null ||
            !brands.any((b) => b.id == _accountId)) {
          _accountId = brands.isEmpty ? null : brands.first.id;
        }
        _loading = false;
        _error = '';
      });
      _syncPolling();
    } catch (error) {
      if (!mounted) {
        _fetching = false;
        return;
      }
      setState(() {
        _loading = false;
        _error = friendlyError(error, 'Could not load Clip Studio.');
      });
    } finally {
      _fetching = false;
    }
  }

  void _syncPolling() {
    if (_bundle.hasPendingWork) {
      _poll ??= Timer.periodic(
        Duration(seconds: PerformancePolicy.lowEnd ? 15 : 8),
        (_) => _load(silent: true),
      );
    } else {
      _poll?.cancel();
      _poll = null;
    }
  }

  Future<void> _submit() async {
    if (_submitting) return;
    FocusScope.of(context).unfocus();
    final accountId = _accountId;
    if (accountId == null) {
      AppToast.show(context, 'Create a brand first.', tone: ToastTone.error);
      return;
    }
    if (_sourceUrl.trim().isEmpty) {
      AppToast.show(context, 'Paste a video URL first.', tone: ToastTone.error);
      return;
    }
    setState(() => _submitting = true);
    try {
      await context.app.clips.createJob(
        accountId: accountId,
        sourceUrl: _sourceUrl,
        sourceTitle: _sourceTitle,
        captionStyle: _captionStyle,
        mode: _mode,
        hookTitle: _hookTitle,
        clipCount: _clipCount,
      );
      if (!mounted) return;
      setState(() {
        _sourceUrl = '';
        _sourceTitle = '';
      });
      AppToast.show(context, 'Clip job queued. The worker will render it.', tone: ToastTone.success);
      await _load(silent: true);
    } catch (error) {
      if (!mounted) return;
      AppToast.show(
        context,
        friendlyError(error, 'Could not queue the clip job.'),
        tone: ToastTone.error,
      );
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  Future<void> _approve(ClipItem clip) async {
    if (_busyClips.contains(clip.id)) return;
    setState(() => _busyClips.add(clip.id));
    try {
      await context.app.clips.approveClip(clip.id);
      if (!mounted) return;
      AppToast.show(context, 'Clip added to the publish queue.', tone: ToastTone.success);
    } catch (error) {
      if (!mounted) return;
      AppToast.show(
        context,
        friendlyError(error, 'Could not approve this clip.'),
        tone: ToastTone.error,
      );
    } finally {
      if (mounted) setState(() => _busyClips.remove(clip.id));
      if (mounted) await _load(silent: true);
    }
  }

  Future<void> _deleteClip(ClipItem clip) async {
    final ok = await showConfirmDialog(
      context: context,
      title: 'Delete this clip?',
      message: 'The rendered highlight is removed from Clip Studio. Videos already queued for publishing stay.',
      confirmLabel: 'Delete',
    );
    if (!ok || !mounted) return;
    setState(() => _busyClips.add(clip.id));
    try {
      await context.app.clips.deleteClip(clip.id);
      if (!mounted) return;
      setState(() {
        _bundle = ClipBundle(
          jobs: _bundle.jobs,
          clips: _bundle.clips.where((c) => c.id != clip.id).toList(),
        );
      });
      AppToast.show(context, 'Clip deleted.', tone: ToastTone.success);
    } catch (error) {
      if (!mounted) return;
      AppToast.show(
        context,
        friendlyError(error, 'Could not delete this clip.'),
        tone: ToastTone.error,
      );
    } finally {
      if (mounted) setState(() => _busyClips.remove(clip.id));
    }
  }

  String _brandName(String accountId) {
    for (final b in _brands) {
      if (b.id == accountId) return b.name;
    }
    return '';
  }

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final isLive = context.app.isLive;
    final clips = _bundle.clips;
    final jobs = _bundle.jobs;
    final pending = jobs.where((j) => j.isPending).length;
    final subtitle = !isLive
        ? 'Not connected'
        : _loading
            ? 'Loading…'
            : '${clips.length} clip${clips.length == 1 ? '' : 's'}'
                '${pending > 0 ? ' · $pending rendering' : ''}';

    return Scaffold(
      backgroundColor: c.bg,
      body: Column(
        children: [
          PageWidth(
            child: DetailHero(
              title: 'Clip Studio',
              subtitle: subtitle,
              onBack: () => Navigator.of(context).maybePop(),
              right: HeroAction(
                label: 'Refresh',
                onPressed: () {
                  if (isLive) _load();
                },
                child: Icon(
                  Icons.refresh_rounded,
                  size: 18,
                  color: isLive ? Colors.white : Colors.white.withValues(alpha: 0.45),
                ),
              ),
            ),
          ),
          Expanded(
            child: PageWidth(
              child: RefreshIndicator(
                onRefresh: () => _load(),
                color: c.goldInk,
                backgroundColor: c.surface,
                child: _body(context, c, isLive, jobs, clips),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _body(
    BuildContext context,
    AppColors c,
    bool isLive,
    List<ClipJob> jobs,
    List<ClipItem> clips,
  ) {
    if (!isLive) {
      return ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(Sp.l, Sp.l, Sp.l, Sp.xxl),
        children: const [
          InlineBanner(message: AppConfig.notConfiguredMessage, warning: true),
          SizedBox(height: Sp.xl),
          EmptyState(
            title: 'Not connected',
            hint: 'Connect your Supabase project to render AI clips.',
            icon: Icons.cloud_off_rounded,
          ),
        ],
      );
    }

    if (_loading) {
      return ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(Sp.l, Sp.s, Sp.l, Sp.xxl),
        children: [
          for (var i = 0; i < 4; i++)
            Padding(
              padding: const EdgeInsets.only(bottom: Sp.s),
              child: AppCard(
                padding: const EdgeInsets.all(12),
                child: Row(
                  children: [
                    const ShimmerBox(width: 78, height: 132, radius: 12),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          ShimmerBox(height: 13, width: 160 + (i % 3) * 20),
                          const SizedBox(height: 8),
                          const ShimmerBox(height: 10),
                          const SizedBox(height: 6),
                          const ShimmerBox(height: 10, width: 120),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
        ],
      );
    }

    return ListView(
      physics: const AlwaysScrollableScrollPhysics(parent: BouncingScrollPhysics()),
      padding: const EdgeInsets.fromLTRB(Sp.l, Sp.m, Sp.l, Sp.xxl),
      children: [
        if (_error.isNotEmpty) ...[
          InlineBanner(message: _error, error: true),
          const SizedBox(height: Sp.m),
        ],
        _submitCard(context, c),
        const SizedBox(height: Sp.m),
        if (jobs.isNotEmpty) ...[
          const SectionTitle('Jobs', top: Sp.s, bottom: Sp.s),
          for (var i = 0; i < jobs.length; i++)
            Padding(
              padding: const EdgeInsets.only(bottom: Sp.s),
              child: _JobCard(
                job: jobs[i],
                brandName: _brandName(jobs[i].accountId),
              ),
            ),
          const SizedBox(height: Sp.s),
        ],
        const SectionTitle('Clips', top: Sp.s, bottom: Sp.s),
        if (clips.isEmpty)
          EmptyState(
            title: jobs.isEmpty ? 'No clips yet' : 'Rendering your clips',
            hint: jobs.isEmpty
                ? 'Paste a long video URL above. The worker finds the strongest moments, adds captions and renders 9:16 highlights.'
                : 'The worker is cutting highlights on the server. This screen refreshes automatically.',
            icon: Icons.content_cut_rounded,
          )
        else
          for (var i = 0; i < clips.length; i++)
            Padding(
              padding: const EdgeInsets.only(bottom: Sp.s),
              child: RevealItem(
                index: i,
                maxDelayIndex: 8,
                step: const Duration(milliseconds: 24),
                child: _ClipCard(
                  clip: clips[i],
                  brandName: _brandName(clips[i].accountId),
                  busy: _busyClips.contains(clips[i].id),
                  onApprove: () => _approve(clips[i]),
                  onDelete: () => _deleteClip(clips[i]),
                ),
              ),
            ),
      ],
    );
  }

  Widget _submitCard(BuildContext context, AppColors c) {
    return AppCard(
      padding: const EdgeInsets.all(Sp.l),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              IconTile(
                icon: Icons.content_cut_rounded,
                color: c.goldInk,
                size: 32,
                radius: 10,
              ),
              const SizedBox(width: 9),
              Expanded(
                child: Text(
                  'New clip job',
                  style: context.tt.titleMedium?.copyWith(
                    fontSize: 15,
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: Sp.m),
          if (_brands.isEmpty)
            Text(
              'Create a brand in the Brands tab first — clips join its publish queue.',
              style: context.support.copyWith(color: c.muted, height: 1.4),
            )
          else ...[
            const LabelText('Brand'),
            const SizedBox(height: 8),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                for (final brand in _brands)
                  _BrandChip(
                    brand: brand,
                    selected: brand.id == _accountId,
                    onTap: () => setState(() => _accountId = brand.id),
                  ),
              ],
            ),
            const SizedBox(height: Sp.m),
            AppField(
              label: 'Source video URL',
              hint: 'A long video (URL must be reachable by the worker).',
              child: AppTextField(
                value: _sourceUrl,
                onChanged: (v) => setState(() => _sourceUrl = v),
                placeholder: 'https://example.com/long-video.mp4',
                prefixIcon: Icons.link_rounded,
                keyboardType: TextInputType.url,
              ),
            ),
            const SizedBox(height: Sp.l),
            AppField(
              label: 'Title (optional)',
              child: AppTextField(
                value: _sourceTitle,
                onChanged: (v) => setState(() => _sourceTitle = v),
                placeholder: 'Episode 12 — Street food secrets',
              ),
            ),
            const SizedBox(height: Sp.l),
            const LabelText('Caption style'),
            const SizedBox(height: 8),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                for (final style in const [
                  ('bold', 'Bold'),
                  ('karaoke', 'Karaoke'),
                  ('clean', 'Clean'),
                  ('minimal', 'Minimal'),
                  ('box', 'Box'),
                  ('comic', 'Comic'),
                ])
                  _OptionChip(
                    label: style.$2,
                    selected: _captionStyle == style.$1,
                    onTap: () => setState(() => _captionStyle = style.$1),
                  ),
              ],
            ),
            const SizedBox(height: Sp.l),
            const LabelText('Mode'),
            const SizedBox(height: 8),
            Segmented<String>(
              value: _mode,
              onChanged: (v) => setState(() => _mode = v),
              options: const [
                SegmentOption(id: 'quick', label: 'Quick'),
                SegmentOption(id: 'standard', label: 'Standard'),
                SegmentOption(id: 'deep', label: 'Deep'),
              ],
            ),
            const SizedBox(height: 6),
            Text(
              switch (_mode) {
                'quick' => 'Fastest: shorter clips, lighter transcript read.',
                'deep' => 'Longer reads for podcasts and interviews.',
                _ => 'Balanced: the best default for most videos.',
              },
              style: context.support.copyWith(color: c.faint, height: 1.35),
            ),
            const SizedBox(height: Sp.s),
            ToggleRow(
              label: 'Hook title',
              hint: 'Show a big title over the first few seconds of each clip.',
              value: _hookTitle,
              onChanged: (v) => setState(() => _hookTitle = v),
            ),
            const SizedBox(height: Sp.m),
            Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Clips to render',
                        style: TextStyle(
                          color: c.text,
                          fontSize: 14,
                          fontWeight: FontWeight.w700,
                          fontFamily: 'Manrope',
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        '1–8 highlights, rendered on the server.',
                        style: TextStyle(
                          color: c.muted,
                          fontSize: 12,
                          fontWeight: FontWeight.w500,
                          fontFamily: 'Manrope',
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: Sp.m),
                SizedBox(
                  width: 138,
                  child: AppStepper(
                    value: _clipCount,
                    min: 1,
                    max: 8,
                    onChanged: (v) => setState(() => _clipCount = v),
                  ),
                ),
              ],
            ),
            const SizedBox(height: Sp.l),
            PrimaryButton(
              label: 'Render clips',
              busy: _submitting,
              disabled: _submitting || _brands.isEmpty,
              onPressed: _submit,
              icon: Icon(Icons.auto_awesome_rounded, size: 18, color: c.onGold),
            ),
          ],
        ],
      ),
    );
  }
}

String _modeLabel(String mode) {
  switch (mode) {
    case 'quick':
      return 'Quick';
    case 'deep':
      return 'Deep';
    default:
      return 'Standard';
  }
}

class _OptionChip extends StatelessWidget {
  const _OptionChip({
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return PressableScale(
      onTap: onTap,
      scale: 0.96,
      haptic: true,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 13, vertical: 9),
        decoration: BoxDecoration(
          color: selected ? c.goldSoft : c.surface2,
          borderRadius: BorderRadius.circular(Rd.pill),
          border: Border.all(
            color: selected ? c.gold.withValues(alpha: 0.55) : c.border,
          ),
        ),
        child: Text(
          label,
          style: TextStyle(
            color: selected ? c.goldInk : c.muted,
            fontSize: 12.5,
            fontWeight: selected ? FontWeight.w700 : FontWeight.w600,
            fontFamily: 'Manrope',
          ),
        ),
      ),
    );
  }
}

class _BrandChip extends StatelessWidget {
  const _BrandChip({
    required this.brand,
    required this.selected,
    required this.onTap,
  });

  final Brand brand;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return PressableScale(
      onTap: onTap,
      scale: 0.96,
      haptic: true,
      child: Container(
        padding: const EdgeInsets.only(left: 4, right: 11, top: 4, bottom: 4),
        decoration: BoxDecoration(
          color: selected ? c.goldSoft : c.surface2,
          borderRadius: BorderRadius.circular(Rd.pill),
          border: Border.all(
            color: selected ? c.gold.withValues(alpha: 0.55) : c.border,
          ),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            LetterTile(
              name: brand.name,
              size: 26,
              radius: 13,
              fontSize: 11,
              imageUrl: brand.logoUrl,
            ),
            const SizedBox(width: 7),
            ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 150),
              child: Text(
                brand.name,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  color: c.text,
                  fontSize: 12.5,
                  fontWeight: FontWeight.w700,
                  fontFamily: 'Manrope',
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _JobCard extends StatelessWidget {
  const _JobCard({required this.job, required this.brandName});

  final ClipJob job;
  final String brandName;

  Color _tone(AppColors c) {
    if (job.isFailed) return c.err;
    if (job.isReady) return c.ok;
    return c.goldInk;
  }

  String _statusLabel() {
    if (job.isFailed) return 'Failed';
    if (job.isReady) return 'Ready';
    if (job.status == 'processing') return 'Rendering';
    return 'Queued';
  }

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final tone = _tone(c);
    return AppCard(
      padding: const EdgeInsets.all(12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  job.sourceTitle.isNotEmpty ? job.sourceTitle : job.sourceUrl,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: context.cardTitle.copyWith(fontSize: 13.5),
                ),
              ),
              const SizedBox(width: 8),
              StatePill(label: _statusLabel(), color: tone, dot: job.isPending),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            [
              if (brandName.isNotEmpty) brandName,
              '${job.clipCount} clips · ${_modeLabel(job.mode)} mode · '
                  '${job.captionStyle} captions',
              if (job.hookTitle) 'hook title',
              if (job.createdAt.isNotEmpty) formatShortDate(job.createdAt),
            ].join(' · '),
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: context.support.copyWith(color: c.muted, height: 1.35),
          ),
          if (job.isFailed && (job.error ?? '').isNotEmpty) ...[
            const SizedBox(height: 8),
            InlineBanner(message: job.error!, error: true),
          ],
        ],
      ),
    );
  }
}

class _ClipCard extends StatelessWidget {
  const _ClipCard({
    required this.clip,
    required this.brandName,
    required this.busy,
    required this.onApprove,
    required this.onDelete,
  });

  final ClipItem clip;
  final String brandName;
  final bool busy;
  final VoidCallback onApprove;
  final VoidCallback onDelete;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final meta = [
      clip.durationLabel,
      clip.rangeLabel,
      if (clip.score > 0) 'score ${clip.score}',
    ].join(' · ');
    return AppCard(
      padding: const EdgeInsets.all(12),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          AppThumb(
            url: clip.thumbnailUrl.isNotEmpty ? clip.thumbnailUrl : null,
            width: 78,
            height: 132,
            radius: 12,
            fallbackIcon: Icons.play_circle_outline_rounded,
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(
                      child: Text(
                        clip.title.isNotEmpty ? clip.title : 'Highlight',
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: context.cardTitle.copyWith(fontSize: 13.5),
                      ),
                    ),
                    if (clip.isApproved) ...[
                      const SizedBox(width: 6),
                      StatePill(label: 'Queued', color: c.ok, dot: true),
                    ],
                  ],
                ),
                if (clip.hook.trim().isNotEmpty) ...[
                  const SizedBox(height: 3),
                  Text(
                    '“${clip.hook.trim()}”',
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: context.support.copyWith(
                      color: c.goldInk,
                      height: 1.35,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ],
                const SizedBox(height: 4),
                Text(
                  meta,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: context.support.copyWith(color: c.muted),
                ),
                if (brandName.isNotEmpty) ...[
                  const SizedBox(height: 2),
                  Text(
                    brandName,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: context.support.copyWith(color: c.faint),
                  ),
                ],
                const SizedBox(height: 8),
                Wrap(
                  spacing: 8,
                  runSpacing: 6,
                  children: [
                    if (!clip.isApproved)
                      GhostButton(
                        label: busy ? 'Working…' : 'Approve & queue',
                        icon: Icons.check_circle_outline_rounded,
                        dense: true,
                        color: c.goldInk,
                        filled: clip.hasMedia,
                        onPressed: busy || !clip.hasMedia ? null : onApprove,
                      ),
                    GhostButton(
                      label: 'Delete',
                      icon: Icons.delete_outline_rounded,
                      dense: true,
                      color: c.err,
                      onPressed: busy ? null : onDelete,
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
