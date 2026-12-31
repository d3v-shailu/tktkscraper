import 'dart:async';

import 'package:flutter/material.dart';

import '../app/routing.dart';
import '../config/env.dart';
import '../data/models.dart';
import '../data/queue_service.dart';
import '../data/schedule.dart';
import '../state/app_scope.dart';
import '../theme/app_theme.dart';
import '../widgets/animations.dart';
import '../widgets/common.dart';
import '../widgets/feedback.dart';
import '../widgets/forms.dart';
import '../widgets/headers.dart';
import '../widgets/surfaces.dart';
import 'video_detail_screen.dart';

class _EmptyCopy {
  const _EmptyCopy(this.title, this.hint);
  final String title;
  final String hint;
}

const Map<String, _EmptyCopy> _emptyCopy = {
  'all': _EmptyCopy('No videos yet', 'The worker fills this queue after the first scrape runs.'),
  'waiting': _EmptyCopy('Nothing waiting', 'Every video in the queue has been published already.'),
  'published': _EmptyCopy('Nothing published yet', 'Published videos appear here once a platform accepts them.'),
  'failed': _EmptyCopy('No failures', 'Uploads that fail on a platform show up here with the reason.'),
};

class QueueScreen extends StatefulWidget {
  const QueueScreen({super.key, required this.active});

  final bool active;

  @override
  State<QueueScreen> createState() => _QueueScreenState();
}

class _QueueScreenState extends State<QueueScreen> {
  List<QueueVideo>? _items;
  String _error = '';
  String _query = '';
  String _applied = '';
  String _filter = 'all';
  bool _loadingMore = false;
  bool _hasMore = true;
  bool _retrying = false;
  String? _retryingId;
  int _requestId = 0;
  Timer? _debounce;
  final ScrollController _scroll = ScrollController();

  @override
  void initState() {
    super.initState();
    _scroll.addListener(_onScroll);
    _load(reset: true);
  }

  @override
  void didUpdateWidget(covariant QueueScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.active && !oldWidget.active && _items != null) {
      _load(reset: true);
    }
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _scroll.removeListener(_onScroll);
    _scroll.dispose();
    super.dispose();
  }

  void _onScroll() {
    if (!_scroll.hasClients) return;
    final position = _scroll.position;
    if (position.pixels >= position.maxScrollExtent - 260) {
      _loadMore();
    }
  }

  Future<void> _load({required bool reset}) async {
    final ticket = ++_requestId;
    final from = reset ? 0 : (_items?.length ?? 0);
    final services = context.app;
    try {
      final rows = await services.queue.listVideos(
        filter: _filter,
        search: _applied,
        from: from,
        to: from + QueueService.pageSize - 1,
      );
      if (!mounted || ticket != _requestId) return;
      setState(() {
        _hasMore = rows.length == QueueService.pageSize;
        _items = reset ? rows : [...?_items, ...rows];
        _error = '';
      });
    } catch (error) {
      if (!mounted || ticket != _requestId) return;
      setState(() {
        _error = friendlyError(error, 'Could not load the queue.');
        if (reset) _items = [];
      });
    }
  }

  void _reload() {
    setState(() {
      _items = null;
      _error = '';
      _hasMore = true;
    });
    _load(reset: true);
  }

  Future<void> _refresh() => _load(reset: true);

  Future<void> _loadMore() async {
    if (_loadingMore || !_hasMore || (_items?.isEmpty ?? true)) return;
    setState(() => _loadingMore = true);
    await _load(reset: false);
    if (mounted) setState(() => _loadingMore = false);
  }

  void _onQueryChanged(String value) {
    setState(() => _query = value);
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 320), () {
      final next = _query.trim();
      if (!mounted || next == _applied) return;
      _applied = next;
      _reload();
    });
  }

  void _clearQuery() {
    _debounce?.cancel();
    _applied = '';
    setState(() => _query = '');
    _reload();
  }

  void _selectFilter(String filter) {
    if (filter == _filter) return;
    setState(() => _filter = filter);
    _reload();
  }

  Future<void> _openVideo(String id) async {
    await pushScreen<void>(context, (_) => VideoDetailScreen(videoId: id));
    if (mounted) _load(reset: true);
  }

  Future<void> _retryVideo(String id) async {
    if (_retrying || _retryingId != null) return;
    setState(() => _retryingId = id);
    try {
      final count = await context.app.queue.retryVideo(id);
      if (!mounted) return;
      AppToast.show(
        context,
        count > 0
            ? '$count platform upload${count == 1 ? '' : 's'} queued for retry.'
            : 'Nothing to retry for this video.',
        tone: count > 0 ? ToastTone.success : ToastTone.info,
      );
      await _load(reset: true);
    } catch (error) {
      if (!mounted) return;
      AppToast.show(
        context,
        friendlyError(error, 'Could not queue the retry.'),
        tone: ToastTone.error,
      );
    } finally {
      if (mounted) setState(() => _retryingId = null);
    }
  }

  Future<void> _retryAll() async {
    if (_retrying || _retryingId != null) return;
    setState(() => _retrying = true);
    try {
      final count = await context.app.queue.retryAllFailed();
      if (!mounted) return;
      AppToast.show(
        context,
        count > 0
            ? '$count upload${count == 1 ? '' : 's'} queued for retry.'
            : 'Nothing to retry right now.',
        tone: count > 0 ? ToastTone.success : ToastTone.info,
      );
      await _load(reset: true);
    } catch (error) {
      if (!mounted) return;
      AppToast.show(
        context,
        friendlyError(error, 'Could not queue retries.'),
        tone: ToastTone.error,
      );
    } finally {
      if (mounted) setState(() => _retrying = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final isLive = context.app.isLive;
    final items = _items;
    final published = (items ?? const <QueueVideo>[]).where((i) => i.fullyDone).length;

    return Scaffold(
      backgroundColor: c.bg,
      body: Column(
        children: [
          PageWidth(
            child: CompactHeader(
              title: 'Content library',
              subtitle: items != null
                  ? '$published published · ${items.length} loaded'
                  : 'Loading your pipeline',
              actions: [
                HeaderIconButton(
                  icon: Icons.refresh_rounded,
                  label: 'Refresh content',
                  onPressed: _refresh,
                ),
              ],
            ),
          ),
          Expanded(
            child: PageWidth(
              child: Column(
                children: [
                  Padding(
                    padding: const EdgeInsets.fromLTRB(Sp.l, Sp.m, Sp.l, Sp.s),
                    child: AppTextField(
                      value: _query,
                      onChanged: _onQueryChanged,
                      placeholder: 'Search captions',
                      prefixIcon: Icons.search_rounded,
                      textInputAction: TextInputAction.search,
                      semanticLabel: 'Search queue',
                      suffix: _query.isEmpty
                          ? null
                          : Semantics(
                              button: true,
                              label: 'Clear search',
                              child: PressableScale(
                                onTap: _clearQuery,
                                scale: 0.86,
                                child: Padding(
                                  padding: const EdgeInsets.all(6),
                                  child: Icon(Icons.close_rounded, size: 16, color: c.muted),
                                ),
                              ),
                            ),
                    ),
                  ),
                  SizedBox(
                    height: 38,
                    child: ListView.separated(
                      scrollDirection: Axis.horizontal,
                      padding: const EdgeInsets.symmetric(horizontal: Sp.l),
                      itemCount: QueueService.filters.length,
                      separatorBuilder: (_, __) => const SizedBox(width: 8),
                      itemBuilder: (context, i) {
                        final f = QueueService.filters[i];
                        final active = f.id == _filter;
                        return PressableScale(
                          onTap: () => _selectFilter(f.id),
                          scale: 0.94,
                          haptic: true,
                          child: AnimatedContainer(
                            duration: const Duration(milliseconds: 260),
                            curve: Curves.easeOutCubic,
                            padding: const EdgeInsets.symmetric(horizontal: 15),
                            alignment: Alignment.center,
                            decoration: BoxDecoration(
                              // Both states use a gradient so the fill crossfades
                              // smoothly instead of snapping between empty and filled.
                              gradient: active
                                  ? c.ctaLinear
                                  : LinearGradient(
                                      colors: [c.surface, c.surface],
                                    ),
                              borderRadius: BorderRadius.circular(Rd.pill),
                              border: Border.all(
                                color: active
                                    ? Colors.transparent
                                    : c.border,
                              ),
                              boxShadow: [
                                BoxShadow(
                                  color: c.gold.withValues(
                                    alpha: active ? 0.34 : 0.0,
                                  ),
                                  blurRadius: active ? 14 : 0,
                                  offset: Offset(0, active ? 5 : 0),
                                ),
                              ],
                            ),
                            child: AnimatedDefaultTextStyle(
                              duration: const Duration(milliseconds: 220),
                              curve: Curves.easeOutCubic,
                              style: TextStyle(
                                color: active ? c.onGold : c.muted,
                                fontSize: 12.5,
                                fontWeight:
                                    active ? FontWeight.w800 : FontWeight.w700,
                                fontFamily: 'Manrope',
                              ),
                              child: Text(f.label),
                            ),
                          ),
                        );
                      },
                    ),
                  ),
                  if (_error.isNotEmpty)
                    Padding(
                      padding: const EdgeInsets.fromLTRB(Sp.l, Sp.m, Sp.l, 0),
                      child: InlineBanner(message: _error, error: true),
                    ),
                  if (_filter == 'failed' &&
                      isLive &&
                      items != null &&
                      items.isNotEmpty)
                    Padding(
                      padding: const EdgeInsets.fromLTRB(Sp.l, Sp.m, Sp.l, 0),
                      child: _RetryBanner(
                        busy: _retrying,
                        onRetry: _retryAll,
                      ),
                    ),
                  if (!isLive && items != null)
                    Padding(
                      padding: const EdgeInsets.fromLTRB(Sp.l, Sp.m, Sp.l, 0),
                      child: Row(
                        children: [
                          Icon(Icons.cloud_off_rounded, size: 13, color: c.warn),
                          const SizedBox(width: 6),
                          Expanded(
                            child: Text(
                              AppConfig.notConfiguredMessage,
                              style: TextStyle(
                                color: c.muted,
                                fontSize: 11.5,
                                fontWeight: FontWeight.w600,
                                fontFamily: 'Manrope',
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  Expanded(
                    child: items == null
                        ? _skeletonList(c)
                        : RefreshIndicator(
                            onRefresh: _refresh,
                            color: c.goldInk,
                            backgroundColor: c.surface,
                            child: items.isEmpty && _error.isEmpty
                                ? ListView(
                                    physics: const AlwaysScrollableScrollPhysics(),
                                    padding: const EdgeInsets.fromLTRB(Sp.l, Sp.xl, Sp.l, Sp.xl),
                                    children: [
                                      EmptyState(
                                        title: _emptyCopy[_filter]!.title,
                                        hint: _applied.isNotEmpty
                                            ? 'No results for "$_applied". Try a different search or filter.'
                                            : _emptyCopy[_filter]!.hint,
                                        icon: Icons.video_library_rounded,
                                      ),
                                    ],
                                  )
                                : ListView.separated(
                                    controller: _scroll,
                                    physics: const AlwaysScrollableScrollPhysics(
                                      parent: BouncingScrollPhysics(),
                                    ),
                                    padding: const EdgeInsets.fromLTRB(Sp.l, Sp.m, Sp.l, Sp.xl),
                                    itemCount: items.length + 1,
                                    separatorBuilder: (_, __) => const SizedBox(height: Sp.s),
                                    itemBuilder: (context, i) {
                                      if (i == items.length) return _footer(c, items);
                                      return RevealItem(
                                        key: ValueKey('${_filter}_${items[i].id}'),
                                        index: i,
                                        child: _QueueCard(
                                          video: items[i],
                                          onTap: () => _openVideo(items[i].id),
                                          retrying: _retryingId == items[i].id,
                                          onRetry: isLive && items[i].isRetryable
                                              ? () => _retryVideo(items[i].id)
                                              : null,
                                        ),
                                      );
                                    },
                                  ),
                          ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _skeletonList(AppColors c) {
    return ListView.separated(
      padding: const EdgeInsets.fromLTRB(Sp.l, Sp.m, Sp.l, Sp.xl),
      itemCount: 5,
      separatorBuilder: (_, __) => const SizedBox(height: Sp.s),
      itemBuilder: (_, __) => const AppCard(
        padding: EdgeInsets.all(12),
        child: Row(
          children: [
            ShimmerBox(width: 54, height: 68, radius: 12),
            SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  ShimmerBox(height: 13, width: 200),
                  SizedBox(height: 8),
                  ShimmerBox(height: 11, width: 110),
                  SizedBox(height: 10),
                  ShimmerBox(height: 18, width: 150, radius: 9),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _footer(AppColors c, List<QueueVideo> items) {
    if (_loadingMore) {
      return Padding(
        padding: const EdgeInsets.symmetric(vertical: Sp.l),
        child: Center(
          child: SizedBox(
            width: 20,
            height: 20,
            child: CircularProgressIndicator(strokeWidth: 2.2, color: c.goldInk),
          ),
        ),
      );
    }
    if (items.isEmpty) return const SizedBox(height: Sp.xl);
    if (!_hasMore) {
      return Padding(
        padding: const EdgeInsets.symmetric(vertical: Sp.l),
        child: Center(
          child: Text(
            'End of queue',
            style: TextStyle(
              color: c.faint,
              fontSize: 11.5,
              fontWeight: FontWeight.w700,
              letterSpacing: 0.4,
              fontFamily: 'Manrope',
            ),
          ),
        ),
      );
    }
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: Sp.m),
      child: Center(
        child: GhostButton(
          label: 'Load more',
          icon: Icons.expand_more_rounded,
          onPressed: _loadMore,
        ),
      ),
    );
  }
}

class _QueueCard extends StatelessWidget {
  const _QueueCard({
    required this.video,
    required this.onTap,
    this.retrying = false,
    this.onRetry,
  });
  final QueueVideo video;
  final VoidCallback onTap;
  final bool retrying;
  final VoidCallback? onRetry;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final statuses = [
      for (final p in kPlatforms)
        if (video.statusOf(p) != null && video.statusOf(p) != 'pending') MapEntry(p, video.statusOf(p)!),
    ];
    return AppCard(
      onTap: onTap,
      padding: const EdgeInsets.all(11),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          AppThumb(
            url: video.thumbnailUrl,
            width: 54,
            height: 68,
            radius: 12,
            placeholder: _thumbFallback(c),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  video.title?.isNotEmpty == true ? video.title! : 'Untitled video',
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    color: c.text,
                    fontSize: 14,
                    height: 1.32,
                    fontWeight: FontWeight.w700,
                    fontFamily: 'Manrope',
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  '#${video.queueRank} · ${formatShortDate(video.createdAt)}',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    color: c.faint,
                    fontSize: 11.5,
                    fontWeight: FontWeight.w600,
                    fontFamily: 'Manrope',
                  ),
                ),
                if (statuses.isNotEmpty) ...[
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 5,
                    runSpacing: 5,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    children: [
                      for (final entry in statuses)
                        StatusChip(status: entry.value),
                      if (onRetry != null)
                        _RetryPill(
                          busy: retrying,
                          onTap: retrying ? null : onRetry,
                        ),
                    ],
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(width: 4),
          Padding(
            padding: const EdgeInsets.only(top: 24),
            child: Icon(Icons.chevron_right_rounded, size: 18, color: c.faint),
          ),
        ],
      ),
    );
  }

  Widget _thumbFallback(AppColors c) {
    return Container(
      decoration: BoxDecoration(
        gradient: LinearGradient(
          colors: [
            c.gold.withValues(alpha: 0.24),
            c.gold2.withValues(alpha: 0.16),
          ],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
      ),
      alignment: Alignment.center,
      child: Icon(Icons.movie_creation_outlined, size: 20, color: c.goldInk),
    );
  }
}

class _RetryPill extends StatelessWidget {
  const _RetryPill({required this.busy, required this.onTap});
  final bool busy;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return PressableScale(
      onTap: onTap,
      scale: 0.93,
      haptic: true,
      child: Container(
        height: 24,
        padding: const EdgeInsets.symmetric(horizontal: 9),
        decoration: BoxDecoration(
          color: c.gold.withValues(alpha: c.dark ? 0.16 : 0.12),
          borderRadius: BorderRadius.circular(Rd.pill),
          border: Border.all(color: c.gold.withValues(alpha: 0.4)),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (busy)
              SizedBox(
                width: 11,
                height: 11,
                child: CircularProgressIndicator(strokeWidth: 1.8, color: c.goldInk),
              )
            else
              Icon(Icons.replay_rounded, size: 12, color: c.goldInk),
            const SizedBox(width: 4),
            Text(
              busy ? 'Queuing' : 'Retry',
              style: TextStyle(
                color: c.goldInk,
                fontSize: 10.5,
                fontWeight: FontWeight.w800,
                letterSpacing: 0.2,
                fontFamily: 'Manrope',
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _RetryBanner extends StatelessWidget {
  const _RetryBanner({required this.busy, required this.onRetry});
  final bool busy;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return AppCard(
      padding: const EdgeInsets.all(12),
      color: c.warn.withValues(alpha: 0.07),
      borderColor: c.warn.withValues(alpha: 0.28),
      shadow: false,
      child: Row(
        children: [
          Icon(Icons.replay_circle_filled_rounded, size: 20, color: c.warn),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Revive failed uploads',
                  style: context.cardTitle.copyWith(fontSize: 13),
                ),
                const SizedBox(height: 2),
                Text(
                  'Queues failed and skipped platforms for the next worker run.',
                  style: context.support.copyWith(color: c.muted, height: 1.35),
                ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          GhostButton(
            label: busy ? 'Queuing…' : 'Retry all',
            icon: Icons.replay_rounded,
            dense: true,
            onPressed: busy ? null : onRetry,
          ),
        ],
      ),
    );
  }
}
