import '../config/env.dart';
import 'backend.dart';
import 'models.dart';

class QueueFilterOption {
  const QueueFilterOption({required this.id, required this.label});
  final String id;
  final String label;
}

class _ColumnSet {
  const _ColumnSet(this.cols, {required this.thumb, required this.tiktok});
  final String cols;
  final bool thumb;
  final bool tiktok;
}

/// Video queue service — the mobile mirror of the dashboard queue.
///
/// Live mode reads `public.queue_view` (security_invoker, RLS-scoped) and can
/// edit captions and delete videos. Per-platform status rows are read-only to
/// the client; toggling platforms and retrying failed uploads needs the
/// service role, so those actions live in the web dashboard.
///
/// Schema tolerance: `queue_view` may or may not expose `thumbnail_url` and
/// `tiktok`; we probe the column sets once and reuse whichever the server
/// accepts instead of failing the whole screen with "column does not exist".
class QueueService {
  QueueService(this.backend);

  final Backend backend;

  static const int pageSize = 20;

  static const List<QueueFilterOption> filters = [
    QueueFilterOption(id: 'all', label: 'All'),
    QueueFilterOption(id: 'waiting', label: 'Waiting'),
    QueueFilterOption(id: 'published', label: 'Published'),
    QueueFilterOption(id: 'failed', label: 'Failed'),
  ];

  static const List<_ColumnSet> _columnSets = [
    _ColumnSet(
      'id,thumbnail_url,title,description,video_url,queue_rank,created_at,youtube,instagram,facebook,tiktok,fully_done',
      thumb: true,
      tiktok: true,
    ),
    _ColumnSet(
      'id,thumbnail_url,title,description,video_url,queue_rank,created_at,youtube,instagram,facebook,fully_done',
      thumb: true,
      tiktok: false,
    ),
    _ColumnSet(
      'id,title,description,video_url,queue_rank,created_at,youtube,instagram,facebook,tiktok,fully_done',
      thumb: false,
      tiktok: true,
    ),
    _ColumnSet(
      'id,title,description,video_url,queue_rank,created_at,youtube,instagram,facebook,fully_done',
      thumb: false,
      tiktok: false,
    ),
  ];

  int? _activeSet;

  Future<List<QueueVideo>> listVideos({
    String filter = 'all',
    String search = '',
    int from = 0,
    int? to,
  }) async {
    final end = to ?? from + pageSize - 1;

    if (_activeSet != null) {
      try {
        return await _liveList(_activeSet!, filter, search, from, end);
      } on BackendException catch (e) {
        if (!_isMissingColumn(e)) {
          throw BackendException(
            readError(e.message, 'Could not load the queue.'),
            code: e.code,
            status: e.status,
          );
        }
        _activeSet = null;
      }
    }

    BackendException? lastError;
    for (var i = 0; i < _columnSets.length; i++) {
      try {
        final rows = await _liveList(i, filter, search, from, end);
        _activeSet = i;
        return rows;
      } on BackendException catch (e) {
        lastError = e;
        if (!_isMissingColumn(e)) break;
      }
    }
    throw BackendException(
      readError(lastError?.message, 'Could not load the queue.'),
      code: lastError?.code,
    );
  }

  Future<List<QueueVideo>> _liveList(
    int setIndex,
    String filter,
    String search,
    int from,
    int to,
  ) async {
    final spec = _columnSets[setIndex];
    final params = <String, String>{};
    if (filter == 'waiting') params['fully_done'] = 'eq.false';
    if (filter == 'published') params['fully_done'] = 'eq.true';
    String? or;
    if (filter == 'failed') {
      final parts = [
        'youtube.eq.failed',
        'instagram.eq.failed',
        'facebook.eq.failed',
        if (spec.tiktok) 'tiktok.eq.failed',
      ];
      or = parts.join(',');
    }

    final rows = await backend.select(
      'queue_view',
      columns: spec.cols,
      filters: params,
      orderColumn: 'queue_rank',
      ascending: true,
      from: from,
      to: to,
      or: or,
      ilikeColumn: 'title',
      ilikeTerm: search,
    );

    return rows.map((r) {
      return QueueVideo(
        id: '${r['id'] ?? ''}',
        title: r['title'] as String?,
        description: r['description'] as String?,
        videoUrl: r['video_url'] as String?,
        thumbnailUrl: spec.thumb ? r['thumbnail_url'] as String? : null,
        queueRank: (r['queue_rank'] as num?)?.toInt() ?? 0,
        createdAt: '${r['created_at'] ?? ''}',
        youtube: r['youtube'] as String?,
        instagram: r['instagram'] as String?,
        facebook: r['facebook'] as String?,
        tiktok: spec.tiktok ? r['tiktok'] as String? : null,
        fullyDone: r['fully_done'] == true,
      );
    }).toList();
  }

  bool _isMissingColumn(Object error) {
    final message = error is BackendException
        ? '${error.code ?? ''} ${error.message}'
        : '$error';
    return RegExp(
      r'42703|PGRST204|does not exist|Could not find the .* column',
      caseSensitive: false,
    ).hasMatch(message);
  }

  Future<VideoDetail> getVideo(String id) async {
    const baseCols =
        'id,account_id,title,description,video_url,queue_rank,created_at';
    List<Map<String, dynamic>> rows;
    try {
      rows = await backend.select(
        'videos',
        columns: '$baseCols,thumbnail_url',
        filters: {'id': 'eq.$id'},
      );
    } on BackendException {
      try {
        rows = await backend.select(
          'videos',
          columns: baseCols,
          filters: {'id': 'eq.$id'},
        );
      } on BackendException catch (e) {
        throw BackendException(
          readError(e.message, 'Could not load this video.'),
          code: e.code,
          status: e.status,
        );
      }
    }
    if (rows.isEmpty) {
      throw BackendException('This video no longer exists.');
    }
    final data = rows.first;

    List<Map<String, dynamic>> statusRows = const [];
    try {
      statusRows = await backend.select(
        'video_platform_status',
        columns: 'platform,status,attempts,last_error,external_url,uploaded_at',
        filters: {'video_id': 'eq.$id'},
      );
    } on BackendException {
      statusRows = const [];
    }

    final states = statusRows.map(PlatformState.fromJson).toList();
    final byPlatform = {for (final s in states) s.platform: s};
    final platforms = kPlatforms
        .map((p) => byPlatform[p] ?? PlatformState(platform: p, status: 'pending'))
        .toList();

    return VideoDetail(
      id: '${data['id'] ?? ''}',
      accountId: data['account_id'] as String?,
      title: data['title'] as String?,
      description: data['description'] as String?,
      videoUrl: data['video_url'] as String?,
      thumbnailUrl: data['thumbnail_url'] as String?,
      queueRank: (data['queue_rank'] as num?)?.toInt() ?? 0,
      createdAt: '${data['created_at'] ?? ''}',
      youtube: byPlatform['youtube']?.status,
      instagram: byPlatform['instagram']?.status,
      facebook: byPlatform['facebook']?.status,
      tiktok: byPlatform['tiktok']?.status,
      fullyDone: platforms.every(
        (p) => p.status == 'uploaded' || p.status == 'skipped',
      ),
      platforms: platforms,
    );
  }

  Future<void> saveCaption(String id, String title, String description) async {
    assertWritable(backend.isLive);
    try {
      await backend.update(
        'videos',
        {
          'title': title.trim().isEmpty ? null : title.trim(),
          'description': description.trim().isEmpty ? null : description.trim(),
        },
        {'id': 'eq.$id'},
      );
    } on BackendException catch (e) {
      throw BackendException(
        readError(e.message, 'Could not save the caption.'),
        code: e.code,
        status: e.status,
      );
    }
  }

  Future<void> deleteVideo(String id) async {
    assertWritable(backend.isLive);
    try {
      await backend.delete('videos', {'id': 'eq.$id'});
    } on BackendException catch (e) {
      throw BackendException(
        readError(e.message, 'Could not delete this video.'),
        code: e.code,
        status: e.status,
      );
    }
  }

  /* ------------------------------------------------------------------ retry */

  /// Revives failed + skipped platform rows for one video via the
  /// authenticated `retry_failed_uploads_for_user` RPC. Returns rows revived.
  Future<int> retryVideo(String videoId) async {
    assertWritable(backend.isLive);
    String accountId;
    try {
      final rows = await backend.select(
        'videos',
        columns: 'id,account_id',
        filters: {'id': 'eq.$videoId'},
      );
      if (rows.isEmpty) {
        throw BackendException('This video no longer exists.');
      }
      accountId = '${rows.first['account_id'] ?? ''}';
      if (accountId.isEmpty) {
        throw BackendException('Could not find the brand for this video.');
      }
    } on BackendException catch (e) {
      if (e.code == null && e.status == null) rethrow;
      throw BackendException(
        readError(e.message, 'Could not find this video.'),
        code: e.code,
        status: e.status,
      );
    }
    return retryAccount(accountId, videoId: videoId);
  }

  /// Revives failed + skipped platform rows for a brand (optionally only one
  /// video). Returns the number of platform rows returned to `pending`.
  Future<int> retryAccount(String accountId, {String? videoId}) async {
    assertWritable(backend.isLive);
    try {
      final result = await backend.rpc('retry_failed_uploads_for_user', {
        'p_account_id': accountId,
        'p_video_id': videoId,
      });
      if (result is num) return result.toInt();
      return int.tryParse('${result ?? ''}') ?? 0;
    } on BackendException catch (e) {
      throw _retryError(e);
    }
  }

  /// Revives failed + skipped platform rows across every brand in the
  /// workspace. Returns the total number of platform rows queued for retry.
  Future<int> retryAllFailed() async {
    assertWritable(backend.isLive);
    List<Map<String, dynamic>> accounts;
    try {
      accounts = await backend.select('accounts', columns: 'id');
    } on BackendException catch (e) {
      throw BackendException(
        readError(e.message, 'Could not load your brands.'),
        code: e.code,
        status: e.status,
      );
    }
    var total = 0;
    for (final row in accounts) {
      final id = '${row['id'] ?? ''}';
      if (id.isEmpty) continue;
      total += await retryAccount(id);
    }
    return total;
  }

  /// Translates the most common retry failures into actionable copy, notably
  /// the case where migration 0021 has not been applied to the project yet.
  BackendException _retryError(BackendException e) {
    final raw = '${e.code ?? ''} ${e.message}';
    if (raw.contains('PGRST202') ||
        raw.contains('retry_failed_uploads_for_user') ||
        raw.contains('schema cache')) {
      return BackendException(
        'Retry needs the latest database migration '
        '(0021_mobile_retry_rpc.sql). Apply it in Supabase, then try again.',
        code: e.code,
        status: e.status,
      );
    }
    if (e.code == '42501' || raw.contains('permission denied')) {
      return BackendException(
        'Your account cannot retry uploads right now. Check the migration '
        'grants in Supabase.',
        code: e.code,
        status: e.status,
      );
    }
    return BackendException(
      readError(e.message, 'Could not queue the retry.'),
      code: e.code,
      status: e.status,
    );
  }
}
