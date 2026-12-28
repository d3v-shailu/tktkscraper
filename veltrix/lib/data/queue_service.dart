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
    const baseCols = 'id,title,description,video_url,queue_rank,created_at';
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
}
