// Data models mirroring the VELTRIX Supabase schema / Expo app services.

const List<String> kPlatforms = ['youtube', 'instagram', 'facebook', 'tiktok'];

const Map<String, String> kPlatformLabel = {
  'youtube': 'YouTube',
  'instagram': 'Instagram',
  'facebook': 'Facebook',
  'tiktok': 'TikTok',
};

const Map<String, String> kPlatformShort = {
  'youtube': 'YT',
  'instagram': 'IG',
  'facebook': 'FB',
  'tiktok': 'TT',
};

/// "07:30:00" -> "07:30" for display and form input.
String shortTime(String value) =>
    value.length >= 5 ? value.substring(0, 5) : value;

int _asInt(dynamic v, [int fallback = 0]) {
  if (v is num) return v.toInt();
  if (v is String) return int.tryParse(v) ?? fallback;
  return fallback;
}

List<String> _asStringList(dynamic v) {
  if (v is List) return v.map((e) => '$e').toList();
  return const [];
}

/* ------------------------------------------------------------------ overview */

class Overview {
  const Overview({
    required this.queued,
    required this.uploadedToday,
    required this.uploadedAllTime,
    required this.failed,
    required this.successRate,
    required this.brands,
    required this.paused,
  });

  final int queued;
  final int uploadedToday;
  final int uploadedAllTime;
  final int failed;
  final double? successRate;
  final int brands;
  final int paused;
}

class WorkerStatus {
  const WorkerStatus({required this.seenSeconds, required this.schemaVersion});
  final int? seenSeconds;
  final String? schemaVersion;
}

/* -------------------------------------------------------------------- brand */

class Brand {
  const Brand({
    required this.id,
    required this.name,
    this.slug,
    required this.timezone,
    required this.videosPerDay,
    required this.postingTimes,
    required this.enabledPlatforms,
    required this.queueMode,
    required this.paused,
  });

  final String id;
  final String name;
  final String? slug;
  final String timezone;
  final int videosPerDay;
  final List<String> postingTimes;
  final List<String> enabledPlatforms;
  final String queueMode;
  final bool paused;

  factory Brand.fromJson(Map<String, dynamic> j, {bool withSlug = false}) {
    return Brand(
      id: '${j['id'] ?? ''}',
      name: '${j['name'] ?? ''}',
      slug: withSlug ? (j['slug'] as String?) : null,
      timezone: '${j['timezone'] ?? 'UTC'}',
      videosPerDay: _asInt(j['videos_per_day'], 1),
      postingTimes: _asStringList(j['posting_times']).map(shortTime).toList(),
      enabledPlatforms: _asStringList(j['enabled_platforms']),
      queueMode: '${j['queue_mode'] ?? 'newest_first'}',
      paused: j['paused'] == true,
    );
  }

  Brand copyWith({bool? paused}) => Brand(
        id: id,
        name: name,
        slug: slug,
        timezone: timezone,
        videosPerDay: videosPerDay,
        postingTimes: postingTimes,
        enabledPlatforms: enabledPlatforms,
        queueMode: queueMode,
        paused: paused ?? this.paused,
      );
}

class BrandProfile {
  const BrandProfile({
    required this.id,
    required this.accountId,
    required this.username,
    this.theme,
    required this.videoLimit,
    required this.active,
    this.lastScrapedAt,
  });

  final String id;
  final String accountId;
  final String username;
  final String? theme;
  final int videoLimit;
  final bool active;
  final String? lastScrapedAt;

  factory BrandProfile.fromJson(Map<String, dynamic> j) => BrandProfile(
        id: '${j['id'] ?? ''}',
        accountId: '${j['account_id'] ?? ''}',
        username: '${j['username'] ?? ''}',
        theme: j['theme'] as String?,
        videoLimit: _asInt(j['video_limit'], 500),
        active: j['active'] == true,
        lastScrapedAt: j['last_scraped_at'] as String?,
      );

  BrandProfile copyWith({bool? active}) => BrandProfile(
        id: id,
        accountId: accountId,
        username: username,
        theme: theme,
        videoLimit: videoLimit,
        active: active ?? this.active,
        lastScrapedAt: lastScrapedAt,
      );
}

/* -------------------------------------------------------------------- queue */

/// Compact, list-friendly queue row (`public.queue_view`).
class QueueVideo {
  const QueueVideo({
    required this.id,
    this.title,
    this.description,
    this.videoUrl,
    this.thumbnailUrl,
    required this.queueRank,
    required this.createdAt,
    this.youtube,
    this.instagram,
    this.facebook,
    this.tiktok,
    required this.fullyDone,
  });

  final String id;
  final String? title;
  final String? description;
  final String? videoUrl;
  final String? thumbnailUrl;
  final int queueRank;
  final String createdAt;
  final String? youtube;
  final String? instagram;
  final String? facebook;
  final String? tiktok;
  final bool fullyDone;

  String? statusOf(String platform) {
    switch (platform) {
      case 'youtube':
        return youtube;
      case 'instagram':
        return instagram;
      case 'facebook':
        return facebook;
      case 'tiktok':
        return tiktok;
      default:
        return null;
    }
  }

  bool get isFailed => kPlatforms.any((p) => statusOf(p) == 'failed');
}

class PlatformState {
  const PlatformState({
    required this.platform,
    required this.status,
    this.attempts = 0,
    this.lastError,
    this.externalUrl,
    this.uploadedAt,
  });

  final String platform;
  final String status;
  final int attempts;
  final String? lastError;
  final String? externalUrl;
  final String? uploadedAt;

  factory PlatformState.fromJson(Map<String, dynamic> j) => PlatformState(
        platform: '${j['platform'] ?? ''}',
        status: '${j['status'] ?? 'pending'}',
        attempts: _asInt(j['attempts']),
        lastError: j['last_error'] as String?,
        externalUrl: j['external_url'] as String?,
        uploadedAt: j['uploaded_at'] as String?,
      );
}

class VideoDetail extends QueueVideo {
  const VideoDetail({
    required super.id,
    super.title,
    super.description,
    super.videoUrl,
    super.thumbnailUrl,
    required super.queueRank,
    required super.createdAt,
    super.youtube,
    super.instagram,
    super.facebook,
    super.tiktok,
    required super.fullyDone,
    required this.platforms,
  });

  final List<PlatformState> platforms;
}

/* ------------------------------------------------------------------ account */

class UserSettings {
  const UserSettings({
    required this.aiProvider,
    this.aiPrimaryModel,
    this.aiFallbackModel,
    required this.aiRequestsPerMinute,
    required this.apifyActorId,
    required this.scrapeIntervalHours,
    required this.timezone,
    required this.notifyOnSuccess,
    required this.notifyOnFailure,
    required this.notifySummary,
  });

  final String aiProvider;
  final String? aiPrimaryModel;
  final String? aiFallbackModel;
  final int aiRequestsPerMinute;
  final String apifyActorId;
  final int scrapeIntervalHours;
  final String timezone;
  final bool notifyOnSuccess;
  final bool notifyOnFailure;
  final bool notifySummary;

  static const UserSettings defaults = UserSettings(
    aiProvider: 'openrouter',
    aiPrimaryModel: null,
    aiFallbackModel: null,
    aiRequestsPerMinute: 20,
    apifyActorId: 'clockworks~tiktok-scraper',
    scrapeIntervalHours: 24,
    timezone: 'UTC',
    notifyOnSuccess: true,
    notifyOnFailure: true,
    notifySummary: true,
  );

  factory UserSettings.fromJson(
    Map<String, dynamic>? j, {
    UserSettings fallback = defaults,
  }) {
    if (j == null) return fallback;
    return UserSettings(
      aiProvider: (j['ai_provider'] as String?) ?? fallback.aiProvider,
      aiPrimaryModel: j.containsKey('ai_primary_model')
          ? j['ai_primary_model'] as String?
          : fallback.aiPrimaryModel,
      aiFallbackModel: j.containsKey('ai_fallback_model')
          ? j['ai_fallback_model'] as String?
          : fallback.aiFallbackModel,
      aiRequestsPerMinute:
          _asInt(j['ai_requests_per_minute'], fallback.aiRequestsPerMinute),
      apifyActorId:
          (j['apify_actor_id'] as String?) ?? fallback.apifyActorId,
      scrapeIntervalHours:
          _asInt(j['scrape_interval_hours'], fallback.scrapeIntervalHours),
      timezone: (j['timezone'] as String?) ?? fallback.timezone,
      notifyOnSuccess: j['notify_on_success'] is bool
          ? j['notify_on_success'] as bool
          : fallback.notifyOnSuccess,
      notifyOnFailure: j['notify_on_failure'] is bool
          ? j['notify_on_failure'] as bool
          : fallback.notifyOnFailure,
      notifySummary: j['notify_summary'] is bool
          ? j['notify_summary'] as bool
          : fallback.notifySummary,
    );
  }

  UserSettings copyWith({
    String? aiProvider,
    String? aiPrimaryModel,
    String? aiFallbackModel,
    int? scrapeIntervalHours,
  }) =>
      UserSettings(
        aiProvider: aiProvider ?? this.aiProvider,
        aiPrimaryModel: aiPrimaryModel ?? this.aiPrimaryModel,
        aiFallbackModel: aiFallbackModel ?? this.aiFallbackModel,
        aiRequestsPerMinute: aiRequestsPerMinute,
        apifyActorId: apifyActorId,
        scrapeIntervalHours: scrapeIntervalHours ?? this.scrapeIntervalHours,
        timezone: timezone,
        notifyOnSuccess: notifyOnSuccess,
        notifyOnFailure: notifyOnFailure,
        notifySummary: notifySummary,
      );
}

class Connection {
  const Connection({
    required this.id,
    required this.kind,
    this.label,
    required this.status,
    this.statusMessage,
    this.expiresAt,
    this.lastCheckedAt,
    this.accountId,
  });

  final String id;
  final String kind;
  final String? label;
  final String status;
  final String? statusMessage;
  final String? expiresAt;
  final String? lastCheckedAt;
  final String? accountId;

  factory Connection.fromJson(Map<String, dynamic> j) => Connection(
        id: '${j['id'] ?? ''}',
        kind: '${j['kind'] ?? ''}',
        label: j['label'] as String?,
        status: '${j['status'] ?? 'unknown'}',
        statusMessage: j['status_message'] as String?,
        expiresAt: j['expires_at'] as String?,
        lastCheckedAt: j['last_checked_at'] as String?,
        accountId: j['account_id'] as String?,
      );
}

class LogEntry {
  const LogEntry({
    required this.id,
    required this.level,
    required this.source,
    required this.message,
    required this.createdAt,
  });

  final int id;
  final String level; // debug | info | warning | error
  final String source;
  final String message;
  final String createdAt;

  factory LogEntry.fromJson(Map<String, dynamic> j) => LogEntry(
        id: _asInt(j['id']),
        level: '${j['level'] ?? 'info'}',
        source: '${j['source'] ?? 'system'}',
        message: '${j['message'] ?? ''}',
        createdAt: '${j['created_at'] ?? ''}',
      );
}

/* ----------------------------------------------------------------- calendar */

class DayBucket {
  DayBucket({
    required this.day,
    this.published = 0,
    this.failed = 0,
    Map<String, int>? platforms,
  }) : platforms = platforms ?? {};

  /// Local YYYY-MM-DD key.
  final String day;
  int published;
  int failed;
  final Map<String, int> platforms;
}
