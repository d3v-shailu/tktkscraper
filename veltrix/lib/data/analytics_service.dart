import '../config/env.dart';
import 'backend.dart';
import 'models.dart';

/// Aggregated stats for one platform across every synced video.
class PlatformTotals {
  const PlatformTotals({
    required this.platform,
    required this.posts,
    required this.views,
    required this.likes,
    required this.comments,
    required this.shares,
  });

  final String platform;
  final int posts;
  final int views;
  final int likes;
  final int comments;
  final int shares;

  int get engagements => likes + comments + shares;
}

/// One video with its metrics folded across platforms.
class VideoInsight {
  const VideoInsight({
    required this.videoId,
    required this.title,
    this.thumbnailUrl,
    required this.views,
    required this.likes,
    required this.comments,
    required this.shares,
    required this.platforms,
  });

  final String videoId;
  final String title;
  final String? thumbnailUrl;
  final int views;
  final int likes;
  final int comments;
  final int shares;
  final Map<String, VideoMetric> platforms;

  int get engagements => likes + comments + shares;

  /// Platform with the most views (falls back to the first synced platform).
  String? get topPlatform {
    String? best;
    var bestViews = -1;
    for (final p in kPlatforms) {
      final m = platforms[p];
      if (m != null && m.views > bestViews) {
        best = p;
        bestViews = m.views;
      }
    }
    return best;
  }

  List<String> get syncedPlatforms => [
        for (final p in kPlatforms)
          if (platforms.containsKey(p)) p,
      ];
}

/// Everything the Insights screen needs in one immutable snapshot.
class InsightsSummary {
  const InsightsSummary({
    required this.platforms,
    required this.topVideos,
    required this.trackedVideos,
    required this.metricRows,
    this.lastSyncedAt,
  });

  const InsightsSummary.empty()
      : platforms = const [],
        topVideos = const [],
        trackedVideos = 0,
        metricRows = 0,
        lastSyncedAt = null;

  final List<PlatformTotals> platforms;
  final List<VideoInsight> topVideos;

  /// Distinct videos with at least one metric row.
  final int trackedVideos;
  final int metricRows;
  final DateTime? lastSyncedAt;

  bool get isEmpty => platforms.isEmpty;

  int get views => platforms.fold<int>(0, (sum, p) => sum + p.views);
  int get likes => platforms.fold<int>(0, (sum, p) => sum + p.likes);
  int get comments => platforms.fold<int>(0, (sum, p) => sum + p.comments);
  int get shares => platforms.fold<int>(0, (sum, p) => sum + p.shares);
  int get engagements => likes + comments + shares;

  /// (likes + comments + shares) / views as a fraction, or null without views.
  double? get engagementRate => views > 0 ? engagements / views : null;

  /// True when at least one platform reports views (some only expose likes).
  bool get hasViewData => views > 0;
}

/// Reads `public.video_metrics` (populated by the worker's analytics cycle)
/// and folds the latest snapshot into totals, platform breakdown and top
/// videos. RLS restricts rows to the signed-in user's accessible data; the
/// client only ever selects.
class AnalyticsService {
  AnalyticsService(this.backend);

  final Backend backend;

  bool get isLive => backend.isLive;

  /// Full analytics snapshot for the Insights screen.
  Future<InsightsSummary> loadInsights() async {
    if (!backend.isLive) return const InsightsSummary.empty();
    try {
      final results = await Future.wait<dynamic>([
        backend.select(
          'video_metrics',
          columns: 'video_id,platform,views,likes,comments,shares,fetched_at',
          orderColumn: 'fetched_at',
          ascending: false,
          limit: 1000,
        ),
        _videoDirectory(),
      ]);
      final metricRows = results[0] as List<Map<String, dynamic>>;
      final videoRows = results[1] as List<Map<String, dynamic>>;
      return _fold(metricRows, videoRows);
    } on BackendException catch (e) {
      throw BackendException(
        readError(e.message, 'Could not load analytics.'),
        code: e.code,
        status: e.status,
      );
    }
  }

  /// Metrics for a single video, ordered by the app's platform order.
  Future<List<VideoMetric>> metricsForVideo(String videoId) async {
    if (!backend.isLive) return const [];
    try {
      final rows = await backend.select(
        'video_metrics',
        columns: 'video_id,platform,views,likes,comments,shares,fetched_at',
        filters: {'video_id': 'eq.$videoId'},
      );
      final metrics = rows.map(VideoMetric.fromJson).toList();
      metrics.sort((a, b) {
        final ai = kPlatforms.indexOf(a.platform);
        final bi = kPlatforms.indexOf(b.platform);
        return (ai < 0 ? 99 : ai).compareTo(bi < 0 ? 99 : bi);
      });
      return metrics;
    } on BackendException catch (e) {
      throw BackendException(
        readError(e.message, 'Could not load metrics.'),
        code: e.code,
        status: e.status,
      );
    }
  }

  Future<List<Map<String, dynamic>>> _videoDirectory() async {
    try {
      return await backend.select(
        'videos',
        columns: 'id,title,thumbnail_url',
        limit: 500,
      );
    } on BackendException {
      // Older schemas may not have thumbnail_url yet (0015).
      try {
        return await backend.select('videos', columns: 'id,title', limit: 500);
      } on BackendException {
        return const [];
      }
    }
  }

  InsightsSummary _fold(
    List<Map<String, dynamic>> metricRows,
    List<Map<String, dynamic>> videoRows,
  ) {
    if (metricRows.isEmpty) return const InsightsSummary.empty();

    final titles = <String, String>{};
    final thumbs = <String, String>{};
    for (final row in videoRows) {
      final id = '${row['id'] ?? ''}';
      if (id.isEmpty) continue;
      final title = '${row['title'] ?? ''}'.trim();
      if (title.isNotEmpty) titles[id] = title;
      final thumb = '${row['thumbnail_url'] ?? ''}'.trim();
      if (thumb.isNotEmpty) thumbs[id] = thumb;
    }

    final platformAgg = <String, _PlatformAccumulator>{};
    final videoAgg = <String, _VideoAccumulator>{};
    DateTime? lastSynced;

    for (final row in metricRows) {
      final metric = VideoMetric.fromJson(row);
      if (metric.videoId.isEmpty || metric.platform.isEmpty) continue;
      if (!kPlatforms.contains(metric.platform)) continue;

      final parsed = metric.fetchedAt == null
          ? null
          : DateTime.tryParse(metric.fetchedAt!);
      if (parsed != null && (lastSynced == null || parsed.isAfter(lastSynced))) {
        lastSynced = parsed;
      }

      final p = platformAgg.putIfAbsent(
        metric.platform,
        () => _PlatformAccumulator(metric.platform),
      );
      p.add(metric);

      final v = videoAgg.putIfAbsent(
        metric.videoId,
        () => _VideoAccumulator(metric.videoId),
      );
      v.add(metric);
    }

    if (platformAgg.isEmpty) return const InsightsSummary.empty();

    final platforms = [
      for (final p in kPlatforms)
        if (platformAgg[p] != null) platformAgg[p]!.toTotals(),
    ];

    final videos = videoAgg.values.map((acc) {
      final id = acc.videoId;
      return VideoInsight(
        videoId: id,
        title: titles[id] ?? 'Untitled video',
        thumbnailUrl: thumbs[id],
        views: acc.views,
        likes: acc.likes,
        comments: acc.comments,
        shares: acc.shares,
        platforms: Map.unmodifiable(acc.platforms),
      );
    }).toList()
      ..sort((a, b) {
        final byViews = b.views.compareTo(a.views);
        if (byViews != 0) return byViews;
        final byEng = b.engagements.compareTo(a.engagements);
        if (byEng != 0) return byEng;
        return a.title.toLowerCase().compareTo(b.title.toLowerCase());
      });

    return InsightsSummary(
      platforms: List.unmodifiable(platforms),
      topVideos: List.unmodifiable(videos.take(5)),
      trackedVideos: videoAgg.length,
      metricRows: metricRows.length,
      lastSyncedAt: lastSynced,
    );
  }
}

class _PlatformAccumulator {
  _PlatformAccumulator(this.platform);
  final String platform;
  int posts = 0;
  int views = 0;
  int likes = 0;
  int comments = 0;
  int shares = 0;

  void add(VideoMetric m) {
    posts++;
    views += m.views;
    likes += m.likes;
    comments += m.comments;
    shares += m.shares;
  }

  PlatformTotals toTotals() => PlatformTotals(
        platform: platform,
        posts: posts,
        views: views,
        likes: likes,
        comments: comments,
        shares: shares,
      );
}

class _VideoAccumulator {
  _VideoAccumulator(this.videoId);
  final String videoId;
  int views = 0;
  int likes = 0;
  int comments = 0;
  int shares = 0;
  final Map<String, VideoMetric> platforms = {};

  void add(VideoMetric m) {
    views += m.views;
    likes += m.likes;
    comments += m.comments;
    shares += m.shares;
    platforms[m.platform] = m;
  }
}

/// 1234 -> "1.2K", 1500000 -> "1.5M". Small values stay exact.
String formatCompactCount(int value) {
  final n = value < 0 ? 0 : value;
  if (n < 1000) return '$n';
  if (n < 1000000) {
    final v = n / 1000;
    return '${v >= 100 ? v.round() : v.toStringAsFixed(1).replaceAll('.0', '')}K';
  }
  final v = n / 1000000;
  return '${v >= 100 ? v.round() : v.toStringAsFixed(1).replaceAll('.0', '')}M';
}

/// 0.0432 -> "4.3%"; null when there are no views to divide by.
String formatEngagementRate(double? rate) {
  if (rate == null || !rate.isFinite) return 'N/A';
  final pct = rate * 100;
  if (pct >= 10) return '${pct.round()}%';
  return '${pct.toStringAsFixed(1)}%';
}

/// Convenience status text shared by alerts and the overview UI.
String platformLabel(String platform) => kPlatformLabel[platform] ?? platform;
