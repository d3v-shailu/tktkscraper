import '../config/env.dart';
import 'backend.dart';
import 'models.dart';

/// Core data layer for the VELTRIX mobile app.
///
/// Every query runs against the project's Supabase under the signed-in user's
/// JWT — row-level security scopes the results. When no Supabase project is
/// configured reads return empty structures and writes fail with a clear,
/// actionable error instead of inventing data.
class Api {
  Api(this.backend);

  final Backend backend;

  bool get isLive => backend.isLive;

  Future<String?> getSessionEmail() => Future<String?>.value(backend.sessionEmail);

  Future<void> signIn(String email, String password) =>
      backend.signIn(email, password);

  /// Returns `true` when the account must confirm its email before signing in.
  Future<bool> signUp(String email, String password) =>
      backend.signUp(email, password);

  Future<void> signOut() => backend.signOut();

  Future<Overview> getOverview() async {
    final results = await Future.wait([
      backend.select('accounts', columns: 'id,paused'),
      backend.select('videos', columns: 'id,created_at'),
      backend.select('video_platform_status',
          columns: 'video_id,status,uploaded_at'),
    ]);
    final accounts = results[0];
    final videos = results[1];
    final statuses = results[2];

    final dayAgo = DateTime.now().subtract(const Duration(hours: 24));
    var uploadedAll = 0;
    var uploadedToday = 0;
    var failed = 0;
    final activeVideoIds = <String>{};

    for (final row in statuses) {
      final status = '${row['status'] ?? ''}';
      final uploadedAt = row['uploaded_at'] as String?;
      if (status == 'uploaded') {
        uploadedAll++;
        final parsed = uploadedAt == null ? null : DateTime.tryParse(uploadedAt);
        if (parsed != null && parsed.isAfter(dayAgo)) uploadedToday++;
      }
      if (status == 'failed') failed++;
      if (status == 'uploaded' || status == 'uploading') {
        activeVideoIds.add('${row['video_id']}');
      }
    }

    return Overview(
      queued: videos.length - activeVideoIds.length,
      uploadedToday: uploadedToday,
      uploadedAllTime: uploadedAll,
      failed: failed,
      successRate: statuses.isNotEmpty ? uploadedAll / statuses.length : null,
      brands: accounts.length,
      paused: accounts.where((a) => a['paused'] == true).length,
    );
  }

  Future<List<Brand>> getBrands() async {
    try {
      final rows = await backend.select(
        'accounts',
        columns:
            'id,name,timezone,videos_per_day,posting_times,enabled_platforms,queue_mode,paused,'
            'logo_url,brand_image_url',
        orderColumn: 'created_at',
      );
      return rows.map(Brand.fromJson).toList();
    } on BackendException catch (e) {
      if (isMissingColumnError(e)) {
        // Database without the visuals migration yet.
        final rows = await backend.select(
          'accounts',
          columns:
              'id,name,timezone,videos_per_day,posting_times,enabled_platforms,queue_mode,paused',
          orderColumn: 'created_at',
        );
        return rows.map(Brand.fromJson).toList();
      }
      rethrow;
    }
  }

  Future<WorkerStatus> getWorkerStatus() async {
    try {
      final data = await backend.rpc('public_status');
      Map<String, dynamic>? row;
      if (data is List && data.isNotEmpty && data.first is Map) {
        row = (data.first as Map).cast<String, dynamic>();
      }
      final seen = row?['worker_seen_seconds'];
      return WorkerStatus(
        seenSeconds: seen is num ? seen.toInt() : null,
        schemaVersion: row?['schema_version']?.toString(),
      );
    } catch (_) {
      return const WorkerStatus(seenSeconds: null, schemaVersion: null);
    }
  }

  /// Re-exported for convenience in screens.
  static String errorText(Object error, [String fallback = 'Something went wrong.']) =>
      friendlyError(error, fallback);
}
