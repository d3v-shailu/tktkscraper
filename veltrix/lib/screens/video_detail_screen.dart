import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../app/routing.dart';
import '../config/env.dart';
import '../data/analytics_service.dart';
import '../data/caption_studio.dart';
import '../data/models.dart';
import '../state/app_scope.dart';
import '../theme/app_theme.dart';
import '../widgets/animations.dart';
import '../widgets/common.dart';
import '../widgets/feedback.dart';
import '../widgets/forms.dart';
import '../widgets/headers.dart';
import '../widgets/sheets.dart';
import '../widgets/surfaces.dart';
import 'caption_studio_screen.dart';

class VideoDetailScreen extends StatefulWidget {
  const VideoDetailScreen({super.key, required this.videoId});

  final String videoId;

  @override
  State<VideoDetailScreen> createState() => _VideoDetailScreenState();
}

class _VideoDetailScreenState extends State<VideoDetailScreen> {
  VideoDetail? _video;
  bool _loading = true;
  String _loadError = '';

  String _title = '';
  String _description = '';
  bool _saving = false;
  bool _deleting = false;
  bool _savedFlash = false;
  String _captionError = '';
  String _captionNote = '';

  List<VideoMetric> _metrics = const [];
  String _metricsError = '';
  bool _retrying = false;
  String _retryError = '';

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _loadError = '';
    });
    try {
      final videoFuture = context.app.queue.getVideo(widget.videoId);
      final metricsFuture = _loadMetrics();
      final video = await videoFuture;
      final metrics = await metricsFuture;
      if (!mounted) return;
      setState(() {
        _video = video;
        _title = video.title ?? '';
        _description = video.description ?? '';
        _metrics = metrics.$1;
        _metricsError = metrics.$2;
        _loading = false;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _loadError = friendlyError(error, 'Could not load this video.');
        _loading = false;
      });
    }
  }

  Future<(List<VideoMetric>, String)> _loadMetrics() async {
    try {
      final rows = await context.app.analytics.metricsForVideo(widget.videoId);
      return (rows, '');
    } catch (error) {
      return (const <VideoMetric>[], friendlyError(error, 'Could not load metrics.'));
    }
  }

  Future<void> _retryFailed() async {
    if (_retrying) return;
    setState(() {
      _retrying = true;
      _retryError = '';
    });
    try {
      final count = await context.app.queue.retryVideo(widget.videoId);
      if (!mounted) return;
      AppToast.show(
        context,
        count > 0
            ? '$count platform upload${count == 1 ? '' : 's'} queued for retry.'
            : 'Nothing to retry for this video.',
        tone: ToastTone.success,
      );
      await _load();
    } catch (error) {
      if (!mounted) return;
      final message = friendlyError(error, 'Could not retry failed uploads.');
      setState(() => _retryError = message);
      AppToast.show(context, message, tone: ToastTone.error);
    } finally {
      if (mounted) setState(() => _retrying = false);
    }
  }

  Future<void> _openCaptionStudio() async {
    final draft = await pushScreen<CaptionDraft>(
      context,
      (_) => CaptionStudioScreen(title: _title, description: _description),
    );
    if (draft == null || !mounted) return;
    setState(() {
      _title = draft.title;
      _description = draft.description;
      _captionNote = 'Caption studio variant applied — review and press Save caption.';
      _captionError = '';
    });
  }

  Future<void> _saveCaption() async {
    if (_saving) return;
    FocusScope.of(context).unfocus();
    setState(() {
      _saving = true;
      _captionError = '';
      _captionNote = '';
    });
    try {
      await context.app.queue.saveCaption(widget.videoId, _title, _description);
      if (!mounted) return;
      setState(() {
        _savedFlash = true;
        _captionNote = 'Caption saved. The worker uses it for the next upload.';
      });
      AppToast.show(
        context,
        'Caption saved. The worker uses it for the next upload.',
        tone: ToastTone.success,
      );
      await _load();
      if (mounted) setState(() => _savedFlash = false);
    } catch (error) {
      if (!mounted) return;
      setState(() => _captionError = friendlyError(error, 'Could not save the caption.'));
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _deleteVideo() async {
    if (_deleting) return;
    final ok = await showConfirmDialog(
      context: context,
      title: 'Delete this video?',
      message:
          'It is removed from the queue and its platform status rows. This cannot be undone.',
      confirmLabel: 'Delete',
    );
    if (!ok || !mounted) return;
    setState(() {
      _deleting = true;
      _captionError = '';
    });
    try {
      await context.app.queue.deleteVideo(widget.videoId);
      if (!mounted) return;
      AppToast.show(context, 'Video deleted.', tone: ToastTone.success);
      Navigator.of(context).pop(true);
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _deleting = false;
        _captionError = friendlyError(error, 'Could not delete this video.');
      });
      AppToast.show(
        context,
        friendlyError(error, 'Could not delete this video.'),
        tone: ToastTone.error,
      );
    }
  }

  Future<void> _share() async {
    final v = _video;
    if (v == null) return;
    final lines = <String>[
      if ((v.title ?? '').isNotEmpty) v.title!,
      if ((v.videoUrl ?? '').isNotEmpty) v.videoUrl!,
    ];
    final text = lines.isEmpty ? 'VELTRIX video ${v.id}' : lines.join('\n');
    try {
      await Clipboard.setData(ClipboardData(text: text));
      if (!mounted) return;
      AppToast.show(context, 'Video details copied to clipboard.', tone: ToastTone.success);
    } catch (_) {
      if (!mounted) return;
      AppToast.show(context, 'Could not copy to clipboard.', tone: ToastTone.error);
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final v = _video;
    final isLive = context.app.isLive;
    return Scaffold(
      backgroundColor: c.bg,
      body: Column(
        children: [
          DetailHero(
            title: v?.title?.isNotEmpty == true ? v!.title! : 'Video',
            subtitle: v == null
                ? 'Loading…'
                : 'Queue rank #${v.queueRank} · Queued ${_shortDate(v.createdAt)}',
            right: v == null
                ? null
                : HeroAction(
                    label: 'Share video',
                    onPressed: _share,
                    child: const Icon(Icons.ios_share_rounded, size: 17, color: Colors.white),
                  ),
          ),
          Expanded(child: _body(context, v, isLive)),
        ],
      ),
    );
  }

  Widget _body(BuildContext context, VideoDetail? v, bool isLive) {
    final c = context.c;
    if (_loading && v == null) {
      return Center(child: CircularProgressIndicator(color: c.goldInk));
    }
    if (v == null) {
      return Center(
        child: ErrorRetry(
          message: _loadError.isEmpty ? 'Could not load this video.' : _loadError,
          onRetry: _load,
        ),
      );
    }
    return PageWidth(
      child: ListView(
        padding: const EdgeInsets.fromLTRB(Sp.l, Sp.l, Sp.l, Sp.xl),
        children: [
          // Visual card.
          _VideoVisual(video: v),
          if (!isLive) ...[
            const SizedBox(height: Sp.m),
            const InlineBanner(message: AppConfig.notConfiguredMessage, warning: true),
          ],
          // Platform status.
          const SectionTitle('Platform status', top: Sp.l, bottom: Sp.s),
          AppCard(
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
            child: Column(
              children: [
                for (var i = 0; i < v.platforms.length; i++) ...[
                  if (i > 0) const Hairline(indent: 8, endIndent: 8),
                  _PlatformRow(state: v.platforms[i]),
                ],
              ],
            ),
          ),
          if (v.hasRetryablePlatforms) ...[
            const SizedBox(height: Sp.s),
            _RetryCard(
              busy: _retrying,
              error: _retryError,
              onRetry: _retryFailed,
            ),
          ],
          // Caption.
          const SectionTitle('Caption', top: Sp.l, bottom: Sp.s),
          AppCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                AppField(
                  label: 'Title',
                  hint: 'Empty title lets the AI writer generate one.',
                  child: AppTextField(
                    value: _title,
                    onChanged: (val) => setState(() {
                      _title = val;
                      _captionNote = '';
                      _captionError = '';
                    }),
                    placeholder: 'Untitled video',
                    maxLength: 120,
                    textInputAction: TextInputAction.next,
                  ),
                ),
                const SizedBox(height: Sp.l),
                AppField(
                  label: 'Description',
                  hint: 'Description used on every connected platform',
                  child: AppTextField(
                    value: _description,
                    onChanged: (val) => setState(() {
                      _description = val;
                      _captionNote = '';
                      _captionError = '';
                    }),
                    placeholder: 'Video description',
                    maxLines: 5,
                    minLines: 3,
                    maxLength: 2200,
                    textCapitalization: TextCapitalization.sentences,
                  ),
                ),
                const SizedBox(height: 6),
                Text(
                  '${_description.length} characters · hashtags kept as typed',
                  style: TextStyle(
                    color: c.faint,
                    fontSize: 11.5,
                    fontWeight: FontWeight.w600,
                    fontFamily: 'Manrope',
                  ),
                ),
                const SizedBox(height: Sp.s),
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        'Draft hooks, CTAs and hashtags from this caption.',
                        style: context.support.copyWith(
                          color: c.muted,
                          fontSize: 11.5,
                          height: 1.4,
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    GhostButton(
                      label: 'Studio',
                      icon: Icons.auto_awesome_rounded,
                      dense: true,
                      onPressed: _openCaptionStudio,
                    ),
                  ],
                ),
                const SizedBox(height: Sp.m),
                AnimatedSize(
                  duration: const Duration(milliseconds: 220),
                  alignment: Alignment.topCenter,
                  child: _captionError.isNotEmpty
                      ? Padding(
                          padding: const EdgeInsets.only(bottom: Sp.m),
                          child: InlineBanner(message: _captionError, error: true),
                        )
                      : _captionNote.isNotEmpty
                          ? Padding(
                              padding: const EdgeInsets.only(bottom: Sp.m),
                              child: InlineBanner(message: _captionNote, success: true),
                            )
                          : const SizedBox(width: double.infinity),
                ),
                PrimaryButton(
                  label: _savedFlash ? 'Saved' : 'Save caption',
                  busy: _saving,
                  onPressed: _saveCaption,
                  icon: Icon(
                    _savedFlash ? Icons.check_rounded : Icons.save_rounded,
                    size: 17,
                    color: c.onGold,
                  ),
                ),
              ],
            ),
          ),
          // Performance (worker-synced metrics).
          if (isLive) ...[
            const SectionTitle('Performance', top: Sp.l, bottom: Sp.s),
            if (_metricsError.isNotEmpty)
              AppCard(child: InlineBanner(message: _metricsError, error: true))
            else if (_metrics.isEmpty)
              AppCard(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'No synced metrics yet',
                      style: context.cardTitle.copyWith(fontSize: 14),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      'The worker refreshes views, likes, comments and shares on its metrics schedule after uploads publish.',
                      style: context.support.copyWith(color: c.muted, height: 1.45),
                    ),
                  ],
                ),
              )
            else
              AppCard(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                child: Column(
                  children: [
                    for (var i = 0; i < _metrics.length; i++) ...[
                      if (i > 0) const Hairline(indent: 8, endIndent: 8),
                      _MetricRow(metric: _metrics[i]),
                    ],
                  ],
                ),
              ),
          ],
          // Source video.
          const SectionTitle('Source video', top: Sp.l, bottom: Sp.s),
          AppCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Original file the worker downloads before uploading.',
                  style: context.support.copyWith(color: c.muted),
                ),
                const SizedBox(height: Sp.m),
                if (v.videoUrl != null && v.videoUrl!.isNotEmpty)
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: c.surface2,
                      borderRadius: BorderRadius.circular(Rd.s),
                      border: Border.all(color: c.border),
                    ),
                    child: Row(
                      children: [
                        IconTile(
                          icon: Icons.movie_creation_rounded,
                          color: c.goldInk,
                          size: 34,
                          radius: 10,
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Text(
                            v.videoUrl!,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              color: c.text,
                              fontSize: 12,
                              fontWeight: FontWeight.w600,
                              fontFamily: 'Manrope',
                            ),
                          ),
                        ),
                        const SizedBox(width: 8),
                        GhostButton(
                          label: 'Open',
                          icon: Icons.open_in_new_rounded,
                          dense: true,
                          onPressed: () => openExternal(v.videoUrl!),
                        ),
                      ],
                    ),
                  )
                else
                  Text(
                    'No source URL recorded for this video.',
                    style: context.support.copyWith(color: c.faint),
                  ),
              ],
            ),
          ),
          // Danger zone.
          const SectionTitle('Danger zone', top: Sp.l, bottom: Sp.s),
          AppCard(
            borderColor: c.err.withValues(alpha: 0.3),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    IconTile(
                      icon: Icons.delete_outline_rounded,
                      color: c.err,
                      size: 34,
                      radius: 10,
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text('Delete video', style: context.cardTitle.copyWith(color: c.err)),
                          const SizedBox(height: 2),
                          Text(
                            'It is removed from the queue and its platform status rows. This cannot be undone.',
                            style: context.support.copyWith(color: c.muted, height: 1.4),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: Sp.m),
                PrimaryButton(
                  label: 'Delete video',
                  tone: ButtonTone.danger,
                  busy: _deleting,
                  onPressed: _deleteVideo,
                  icon: const Icon(Icons.delete_rounded, size: 16, color: Colors.white),
                  height: 46,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  static String _shortDate(String iso) {
    final d = DateTime.tryParse(iso)?.toLocal();
    if (d == null) return '—';
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return '${months[d.month - 1]} ${d.day}, ${d.year}';
  }
}

class _VideoVisual extends StatelessWidget {
  const _VideoVisual({required this.video});
  final VideoDetail video;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final done = video.fullyDone;
    final failed = video.isFailed;
    final stateLabel = done ? 'Published' : failed ? 'Needs attention' : 'In pipeline';
    final stateColor = done ? c.ok : failed ? c.err : c.accentCyan;
    return ClipRRect(
      borderRadius: BorderRadius.circular(Rd.l),
      child: AspectRatio(
        aspectRatio: 16 / 9,
        child: Stack(
          fit: StackFit.expand,
          children: [
            DecoratedBox(decoration: BoxDecoration(gradient: c.navyLinear)),
            if (video.thumbnailUrl != null && video.thumbnailUrl!.isNotEmpty)
              AppThumb(
                url: video.thumbnailUrl,
                radius: 0,
                placeholder: const SizedBox.shrink(),
              ),
            DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: [
                    const Color(0xFF050A18).withValues(alpha: 0.15),
                    const Color(0xFF050A18).withValues(alpha: 0.82),
                  ],
                ),
              ),
            ),
            Positioned(
              top: 12,
              right: 12,
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                decoration: BoxDecoration(
                  color: stateColor.withValues(alpha: 0.2),
                  borderRadius: BorderRadius.circular(Rd.pill),
                  border: Border.all(color: stateColor.withValues(alpha: 0.55)),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Container(
                      width: 6,
                      height: 6,
                      decoration: BoxDecoration(color: stateColor, shape: BoxShape.circle),
                    ),
                    const SizedBox(width: 5),
                    Text(
                      stateLabel,
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 10.5,
                        fontWeight: FontWeight.w800,
                        fontFamily: 'Manrope',
                      ),
                    ),
                  ],
                ),
              ),
            ),
            Positioned(
              left: 16,
              right: 16,
              bottom: 14,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    'QUEUE RANK #${video.queueRank}',
                    style: TextStyle(
                      color: Colors.white.withValues(alpha: 0.65),
                      fontSize: 9.5,
                      fontWeight: FontWeight.w800,
                      letterSpacing: 1.2,
                      fontFamily: 'Manrope',
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    video.title?.isNotEmpty == true ? video.title! : 'Untitled video',
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      color: Colors.white,
                      fontSize: 18,
                      height: 1.25,
                      fontWeight: FontWeight.w800,
                      letterSpacing: -0.3,
                      fontFamily: 'Manrope',
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _PlatformRow extends StatelessWidget {
  const _PlatformRow({required this.state});
  final PlatformState state;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final p = state.platform;
    final label = kPlatformLabel[p] ?? p;
    final status = state.status;
    final url = state.externalUrl;
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 10),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          PlatformDot(platform: p, size: 34),
          const SizedBox(width: 11),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        label,
                        style: TextStyle(
                          color: c.text,
                          fontSize: 14,
                          fontWeight: FontWeight.w700,
                          fontFamily: 'Manrope',
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    StatusChip(status: status),
                  ],
                ),
                if (status == 'failed' && (state.lastError?.isNotEmpty ?? false)) ...[
                  const SizedBox(height: 5),
                  Text(
                    state.lastError!,
                    maxLines: 3,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      color: c.err,
                      fontSize: 12,
                      height: 1.4,
                      fontWeight: FontWeight.w500,
                      fontFamily: 'Manrope',
                    ),
                  ),
                ],
                if (state.attempts > 0 || (url?.isNotEmpty ?? false)) ...[
                  const SizedBox(height: 5),
                  Wrap(
                    spacing: 8,
                    runSpacing: 4,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    children: [
                      if (state.attempts > 0)
                        Text(
                          '${state.attempts} attempt${state.attempts == 1 ? '' : 's'}',
                          style: TextStyle(
                            color: c.faint,
                            fontSize: 11.5,
                            fontWeight: FontWeight.w600,
                            fontFamily: 'Manrope',
                          ),
                        ),
                      if (url != null && url.isNotEmpty)
                        PressableScale(
                          onTap: () => openExternal(url),
                          scale: 0.95,
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(Icons.open_in_new_rounded, size: 12, color: c.goldInk),
                              const SizedBox(width: 4),
                              Text(
                                'View post',
                                style: TextStyle(
                                  color: c.goldInk,
                                  fontSize: 11.5,
                                  fontWeight: FontWeight.w800,
                                  fontFamily: 'Manrope',
                                ),
                              ),
                            ],
                          ),
                        ),
                    ],
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _RetryCard extends StatelessWidget {
  const _RetryCard({
    required this.busy,
    required this.error,
    required this.onRetry,
  });

  final bool busy;
  final String error;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return AppCard(
      padding: const EdgeInsets.all(12),
      color: c.warn.withValues(alpha: 0.07),
      borderColor: c.warn.withValues(alpha: 0.3),
      shadow: false,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(Icons.replay_circle_filled_rounded, size: 18, color: c.warn),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  'Retry failed uploads',
                  style: context.cardTitle.copyWith(fontSize: 13.5),
                ),
              ),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            'Revives failed and skipped platforms for this video on the next worker run.',
            style: context.support.copyWith(color: c.muted, height: 1.4),
          ),
          if (error.isNotEmpty) ...[
            const SizedBox(height: Sp.s),
            InlineBanner(message: error, error: true),
          ],
          const SizedBox(height: Sp.s),
          PrimaryButton(
            label: busy ? 'Queuing retry…' : 'Retry uploads',
            busy: busy,
            onPressed: onRetry,
            height: 44,
            icon: Icon(Icons.replay_rounded, size: 16, color: c.onGold),
          ),
        ],
      ),
    );
  }
}

class _MetricRow extends StatelessWidget {
  const _MetricRow({required this.metric});
  final VideoMetric metric;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final label = kPlatformLabel[metric.platform] ?? metric.platform;
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 10),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          PlatformDot(platform: metric.platform, size: 32),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        label,
                        style: TextStyle(
                          color: c.text,
                          fontSize: 13.5,
                          fontWeight: FontWeight.w700,
                          fontFamily: 'Manrope',
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Text(
                      '${formatCompactCount(metric.views)} views',
                      style: TextStyle(
                        color: c.goldInk,
                        fontSize: 12.5,
                        fontWeight: FontWeight.w800,
                        fontFamily: 'Manrope',
                        fontFeatures: const [FontFeature.tabularFigures()],
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 4),
                Text(
                  '${formatCompactCount(metric.likes)} likes · '
                  '${formatCompactCount(metric.comments)} comments · '
                  '${formatCompactCount(metric.shares)} shares',
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    color: c.faint,
                    fontSize: 11,
                    height: 1.35,
                    fontWeight: FontWeight.w600,
                    fontFamily: 'Manrope',
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
