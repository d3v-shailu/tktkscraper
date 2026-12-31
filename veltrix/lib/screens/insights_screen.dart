import 'package:flutter/material.dart';

import '../app/routing.dart';
import '../config/env.dart';
import '../data/analytics_service.dart';
import '../state/app_scope.dart';
import '../theme/app_theme.dart';
import '../widgets/animations.dart';
import '../widgets/common.dart';
import '../widgets/feedback.dart';
import '../widgets/forms.dart';
import '../widgets/headers.dart';
import '../widgets/surfaces.dart';
import 'video_detail_screen.dart';

/// Performance / Insights screen: totals, per-platform breakdown and top
/// videos from the worker-synced `video_metrics` snapshot.
class InsightsScreen extends StatefulWidget {
  const InsightsScreen({super.key});

  @override
  State<InsightsScreen> createState() => _InsightsScreenState();
}

class _InsightsScreenState extends State<InsightsScreen> {
  InsightsSummary? _summary;
  bool _loading = true;
  bool _refreshing = false;
  String _error = '';

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load({bool silent = false}) async {
    if (!silent && mounted) setState(() => _loading = true);
    try {
      final summary = await context.app.analytics.loadInsights();
      if (!mounted) return;
      setState(() {
        _summary = summary;
        _error = '';
        _loading = false;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _error = friendlyError(error, 'Could not load analytics.');
        _loading = false;
      });
    }
  }

  Future<void> _refresh() async {
    if (_refreshing) return;
    setState(() => _refreshing = true);
    await _load(silent: true);
    if (mounted) setState(() => _refreshing = false);
  }

  Future<void> _openVideo(String id) async {
    await pushScreen<void>(context, (_) => VideoDetailScreen(videoId: id));
    if (mounted) await _load(silent: true);
  }

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final isLive = context.app.isLive;
    final summary = _summary;

    return Scaffold(
      backgroundColor: c.bg,
      body: Column(
        children: [
          PageWidth(
            child: DetailHero(
              title: 'Insights',
              subtitle: 'Views, likes and engagement from synced metrics',
              onBack: () => Navigator.of(context).maybePop(),
              right: HeroAction(
                label: 'Refresh insights',
                onPressed: _refresh,
                child: _refreshing
                    ? const SizedBox(
                        width: 15,
                        height: 15,
                        child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                      )
                    : const Icon(Icons.refresh_rounded, size: 18, color: Colors.white),
              ),
            ),
          ),
          Expanded(
            child: PageWidth(
              child: RefreshIndicator(
                onRefresh: _refresh,
                color: c.goldInk,
                backgroundColor: c.surface,
                child: _content(c, isLive, summary),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _content(AppColors c, bool isLive, InsightsSummary? summary) {
    if (_loading && summary == null) {
      return ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(Sp.l, Sp.l, Sp.l, Sp.xxl),
        children: const [
          _InsightsSkeleton(),
          SizedBox(height: Sp.m),
          _InsightsSkeleton(),
          SizedBox(height: Sp.m),
          _InsightsSkeleton(),
        ],
      );
    }

    if (_error.isNotEmpty && summary == null) {
      return ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(Sp.l, Sp.xl, Sp.l, Sp.xxl),
        children: [
          ErrorRetry(message: _error, onRetry: () => _load()),
        ],
      );
    }

    if (!isLive) {
      return ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(Sp.l, Sp.l, Sp.l, Sp.xxl),
        children: const [
          InlineBanner(message: AppConfig.notConfiguredMessage, warning: true),
          SizedBox(height: Sp.xl),
          EmptyState(
            title: 'Not connected',
            hint: 'Connect your Supabase project to see real performance metrics.',
            icon: Icons.cloud_off_rounded,
          ),
        ],
      );
    }

    if (summary == null || summary.isEmpty) {
      return ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(Sp.l, Sp.l, Sp.l, Sp.xxl),
        children: [
          if (_error.isNotEmpty) ...[
            InlineBanner(message: _error, error: true),
            const SizedBox(height: Sp.m),
          ],
          const EmptyState(
            title: 'No metrics yet',
            hint:
                'The worker syncs YouTube, TikTok, Instagram and Facebook stats after uploads publish. '
                'Published videos appear here once the metrics cycle runs.',
            icon: Icons.insights_rounded,
          ),
        ],
      );
    }

    final totalViews = summary.views;
    return ListView(
      physics: const AlwaysScrollableScrollPhysics(parent: BouncingScrollPhysics()),
      padding: const EdgeInsets.fromLTRB(Sp.l, Sp.l, Sp.l, Sp.xxl),
      children: [
        if (_error.isNotEmpty) ...[
          InlineBanner(message: _error, error: true),
          const SizedBox(height: Sp.m),
        ],
        _SummaryCard(summary: summary),
        const SectionTitle('Platform breakdown'),
        AppCard(
          padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
          child: Column(
            children: [
              for (var i = 0; i < summary.platforms.length; i++) ...[
                if (i > 0) const Hairline(indent: 8, endIndent: 8),
                _PlatformRow(
                  totals: summary.platforms[i],
                  share: _share(summary, summary.platforms[i], totalViews),
                ),
              ],
            ],
          ),
        ),
        SectionTitle(
          'Top videos',
          trailing: Text(
            '${summary.trackedVideos} tracked',
            style: TextStyle(
              color: c.faint,
              fontSize: 11.5,
              fontWeight: FontWeight.w700,
              fontFamily: 'Manrope',
            ),
          ),
        ),
        AppCard(
          padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
          child: summary.topVideos.isEmpty
              ? Padding(
                  padding: const EdgeInsets.all(14),
                  child: Text(
                    'No per-video metrics yet.',
                    style: context.support.copyWith(color: c.muted),
                  ),
                )
              : Column(
                  children: [
                    for (var i = 0; i < summary.topVideos.length; i++) ...[
                      if (i > 0) const Hairline(indent: 8, endIndent: 8),
                      _TopVideoRow(
                        insight: summary.topVideos[i],
                        onTap: () => _openVideo(summary.topVideos[i].videoId),
                      ),
                    ],
                  ],
                ),
        ),
        const SizedBox(height: Sp.m),
        AppCard(
          padding: const EdgeInsets.all(12),
          shadow: false,
          color: c.surface2,
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(Icons.info_outline_rounded, size: 15, color: c.faint),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  'Engagement rate is likes, comments and shares divided by views. '
                  'Stats refresh on the worker\'s metrics schedule; some platforms do not report views.',
                  style: context.support.copyWith(color: c.muted, fontSize: 11.5, height: 1.45),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  double _share(InsightsSummary summary, PlatformTotals totals, int totalViews) {
    if (totalViews > 0) return (totals.views / totalViews).clamp(0.0, 1.0);
    final totalEng = summary.engagements;
    if (totalEng > 0) return (totals.engagements / totalEng).clamp(0.0, 1.0);
    return 0;
  }
}

class _SummaryCard extends StatelessWidget {
  const _SummaryCard({required this.summary});
  final InsightsSummary summary;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return AppCard(
      padding: const EdgeInsets.all(16),
      gradient: LinearGradient(
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
        colors: [
          c.goldSoft.withValues(alpha: c.dark ? 0.85 : 1),
          c.surface,
        ],
      ),
      borderColor: c.gold.withValues(alpha: 0.3),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              IconTile(
                icon: Icons.visibility_rounded,
                color: c.goldInk,
                size: 34,
                radius: 10,
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Total views',
                      style: TextStyle(
                        color: c.text,
                        fontSize: 13.5,
                        fontWeight: FontWeight.w800,
                        fontFamily: 'Manrope',
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      '${summary.trackedVideos} tracked video${summary.trackedVideos == 1 ? '' : 's'} '
                      '· ${summary.platforms.length} platform${summary.platforms.length == 1 ? '' : 's'}',
                      style: TextStyle(
                        color: c.muted,
                        fontSize: 11.5,
                        fontWeight: FontWeight.w600,
                        fontFamily: 'Manrope',
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          Row(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Flexible(
                child: Text(
                  summary.hasViewData ? formatCompactCount(summary.views) : 'N/A',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    color: c.text,
                    fontSize: 36,
                    height: 1.0,
                    fontWeight: FontWeight.w800,
                    letterSpacing: -1.2,
                    fontFamily: 'Manrope',
                    fontFeatures: const [FontFeature.tabularFigures()],
                  ),
                ),
              ),
              const SizedBox(width: 8),
              Padding(
                padding: const EdgeInsets.only(bottom: 4),
                child: Text(
                  summary.hasViewData ? 'views' : 'no view data',
                  style: TextStyle(
                    color: c.muted,
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                    fontFamily: 'Manrope',
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: _MiniStat(label: 'Likes', value: formatCompactCount(summary.likes)),
              ),
              Expanded(
                child: _MiniStat(label: 'Comments', value: formatCompactCount(summary.comments)),
              ),
              Expanded(
                child: _MiniStat(label: 'Shares', value: formatCompactCount(summary.shares)),
              ),
              Expanded(
                child: _MiniStat(
                  label: 'Eng. rate',
                  value: formatEngagementRate(summary.engagementRate),
                  accent: true,
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Text(
            'Last synced ${_syncLabel(summary.lastSyncedAt)}',
            style: TextStyle(
              color: c.faint,
              fontSize: 11,
              fontWeight: FontWeight.w600,
              fontFamily: 'Manrope',
            ),
          ),
        ],
      ),
    );
  }
}

class _MiniStat extends StatelessWidget {
  const _MiniStat({required this.label, required this.value, this.accent = false});
  final String label;
  final String value;
  final bool accent;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          value,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: TextStyle(
            color: accent ? c.goldInk : c.text,
            fontSize: 16,
            fontWeight: FontWeight.w800,
            fontFamily: 'Manrope',
            fontFeatures: const [FontFeature.tabularFigures()],
          ),
        ),
        const SizedBox(height: 2),
        Text(
          label,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: TextStyle(
            color: c.muted,
            fontSize: 10.5,
            fontWeight: FontWeight.w600,
            fontFamily: 'Manrope',
          ),
        ),
      ],
    );
  }
}

class _PlatformRow extends StatelessWidget {
  const _PlatformRow({required this.totals, required this.share});
  final PlatformTotals totals;
  final double share;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final label = platformLabel(totals.platform);
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 11),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          PlatformDot(platform: totals.platform, size: 32),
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
                          fontSize: 14,
                          fontWeight: FontWeight.w700,
                          fontFamily: 'Manrope',
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Text(
                      '${formatCompactCount(totals.views)} views',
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
                const SizedBox(height: 7),
                MeterBar(
                  value: share,
                  color: c.gold,
                  height: 5,
                  track: c.chartTrack,
                ),
                const SizedBox(height: 7),
                Text(
                  '${totals.posts} post${totals.posts == 1 ? '' : 's'} · '
                  '${formatCompactCount(totals.likes)} likes · '
                  '${formatCompactCount(totals.comments)} comments · '
                  '${formatCompactCount(totals.shares)} shares',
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

class _TopVideoRow extends StatelessWidget {
  const _TopVideoRow({required this.insight, required this.onTap});
  final VideoInsight insight;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final top = insight.topPlatform;
    return PressableScale(
      onTap: onTap,
      scale: 0.99,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 10),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            AppThumb(
              url: insight.thumbnailUrl,
              width: 46,
              height: 56,
              radius: 10,
              placeholder: _thumbFallback(c),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    insight.title,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      color: c.text,
                      fontSize: 13.5,
                      height: 1.3,
                      fontWeight: FontWeight.w700,
                      fontFamily: 'Manrope',
                    ),
                  ),
                  const SizedBox(height: 5),
                  Wrap(
                    spacing: 6,
                    runSpacing: 4,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    children: [
                      if (top != null) PlatformTag(platform: top, showLabel: true),
                      if (insight.syncedPlatforms.length > 1)
                        Text(
                          '+${insight.syncedPlatforms.length - 1} more',
                          style: TextStyle(
                            color: c.faint,
                            fontSize: 10.5,
                            fontWeight: FontWeight.w700,
                            fontFamily: 'Manrope',
                          ),
                        ),
                    ],
                  ),
                ],
              ),
            ),
            const SizedBox(width: 8),
            Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Text(
                  formatCompactCount(insight.views),
                  style: TextStyle(
                    color: c.goldInk,
                    fontSize: 14,
                    fontWeight: FontWeight.w800,
                    fontFamily: 'Manrope',
                    fontFeatures: const [FontFeature.tabularFigures()],
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  'views',
                  style: TextStyle(
                    color: c.faint,
                    fontSize: 10,
                    fontWeight: FontWeight.w600,
                    fontFamily: 'Manrope',
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  '${formatCompactCount(insight.engagements)} eng.',
                  style: TextStyle(
                    color: c.muted,
                    fontSize: 10.5,
                    fontWeight: FontWeight.w700,
                    fontFamily: 'Manrope',
                  ),
                ),
              ],
            ),
          ],
        ),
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
      child: Icon(Icons.movie_creation_outlined, size: 18, color: c.goldInk),
    );
  }
}

class _InsightsSkeleton extends StatelessWidget {
  const _InsightsSkeleton();

  @override
  Widget build(BuildContext context) {
    return const AppCard(
      padding: EdgeInsets.all(14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              ShimmerBox(width: 34, height: 34, radius: 10),
              SizedBox(width: 10),
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  ShimmerBox(height: 12, width: 120),
                  SizedBox(height: 7),
                  ShimmerBox(height: 10, width: 170),
                ],
              ),
            ],
          ),
          SizedBox(height: 16),
          ShimmerBox(height: 28, width: 140),
          SizedBox(height: 14),
          Row(
            children: [
              Expanded(child: ShimmerBox(height: 28)),
              SizedBox(width: 12),
              Expanded(child: ShimmerBox(height: 28)),
              SizedBox(width: 12),
              Expanded(child: ShimmerBox(height: 28)),
            ],
          ),
        ],
      ),
    );
  }
}

const List<String> _months = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

String _syncLabel(DateTime? value) {
  if (value == null) return 'unknown';
  final d = value.toLocal();
  final hh = d.hour.toString().padLeft(2, '0');
  final mm = d.minute.toString().padLeft(2, '0');
  return '${_months[d.month - 1]} ${d.day}, $hh:$mm';
}
