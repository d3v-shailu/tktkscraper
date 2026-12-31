import '../config/env.dart';
import 'backend.dart';
import 'models.dart';

/// Clip Studio — submit a long source video and read back the 9:16
/// highlights the worker rendered on the server.
///
/// The phone never downloads or processes the source video: it only lists
/// rows, submits a URL and approves finished clips into the publish queue
/// (through the `enqueue_clip_for_user` security-definer RPC, migration 0022).
/// This keeps memory and storage use on a 4 GB phone close to zero.
class ClipsService {
  ClipsService(this.backend);

  final Backend backend;

  static const Set<String> _captionStyles = {
    'bold',
    'clean',
    'minimal',
    'karaoke',
    'box',
    'comic',
  };
  static const Set<String> _modes = {'quick', 'standard', 'deep'};
  static const String _jobCols =
      'id,account_id,source_url,source_title,caption_style,mode,hook_title,'
      'clip_count,status,error,created_at';
  static const String _clipCols =
      'id,account_id,job_id,video_id,title,description,hook,start_seconds,'
      'end_seconds,duration_seconds,score,clip_url,thumbnail_url,caption_style,created_at';

  Future<ClipBundle> listClips({String? accountId}) async {
    if (!backend.isLive) return const ClipBundle(jobs: [], clips: []);
    final filters =
        accountId == null ? null : <String, String>{'account_id': 'eq.$accountId'};
    try {
      final results = await Future.wait([
        backend.select(
          'clip_jobs',
          columns: _jobCols,
          filters: filters,
          orderColumn: 'created_at',
          ascending: false,
          limit: 30,
        ),
        backend.select(
          'clips',
          columns: _clipCols,
          filters: filters,
          orderColumn: 'created_at',
          ascending: false,
          limit: 100,
        ),
      ]);
      return ClipBundle(
        jobs: results[0].map(ClipJob.fromJson).toList(),
        clips: results[1].map(ClipItem.fromJson).toList(),
      );
    } on BackendException catch (e) {
      if (isMissingColumnError(e) ||
          '${e.code} ${e.message}'.contains('42P01') ||
          e.message.contains('does not exist')) {
        // Migration 0022 not applied yet: show an empty studio, writes will
        // explain what to do.
        return const ClipBundle(jobs: [], clips: []);
      }
      throw BackendException(
        readError(e.message, 'Could not load your clips.'),
        code: e.code,
        status: e.status,
      );
    }
  }

  /// Queue one long source video for rendering.
  Future<ClipJob> createJob({
    required String accountId,
    required String sourceUrl,
    String sourceTitle = '',
    String captionStyle = 'bold',
    String mode = 'standard',
    bool hookTitle = false,
    int clipCount = 3,
  }) async {
    assertWritable(backend.isLive);
    final url = sourceUrl.trim();
    if (url.length < 8 || !(url.startsWith('http://') || url.startsWith('https://'))) {
      throw BackendException('Paste a full video URL starting with http(s)://');
    }
    final style = _captionStyles.contains(captionStyle) ? captionStyle : 'bold';
    final cleanMode = _modes.contains(mode) ? mode : 'standard';
    try {
      // Clip rows are owned by the brand's owner; RLS checks this user_id
      // against the signed-in account, so fetch it from the brand first.
      final owners = await backend.select(
        'accounts',
        columns: 'user_id',
        filters: {'id': 'eq.$accountId'},
        limit: 1,
      );
      final userId = owners.isEmpty ? '' : '${owners.first['user_id'] ?? ''}'.trim();
      if (userId.isEmpty) {
        throw BackendException('Brand not found for this account.');
      }
      final title = sourceTitle.trim();
      final rows = await backend.insert('clip_jobs', {
        'user_id': userId,
        'account_id': accountId,
        'source_url': url,
        'source_title': title.substring(0, title.length.clamp(0, 300)),
        'caption_style': style,
        'mode': cleanMode,
        'hook_title': hookTitle,
        'clip_count': clipCount.clamp(1, 8),
      });
      if (rows.isEmpty) {
        throw BackendException('Could not create the clip job.');
      }
      return ClipJob.fromJson(rows.first);
    } on BackendException catch (e) {
      if (isMissingColumnError(e) || '${e.code}'.contains('42P01')) {
        throw BackendException(
          'Clip Studio needs the latest database update '
          '(apply supabase/migrations/0022_visuals_and_clips.sql).',
          code: e.code,
        );
      }
      throw BackendException(
        readError(e.message, 'Could not create the clip job.'),
        code: e.code,
        status: e.status,
      );
    }
  }

  /// Approve a rendered clip: the worker-side RPC copies it into `videos`
  /// with the same enqueue rules as scraped videos. Returns the queue row id.
  Future<String> approveClip(String clipId) async {
    assertWritable(backend.isLive);
    try {
      final data = await backend.rpc('enqueue_clip_for_user', {'p_clip_id': clipId});
      if (data is List && data.isNotEmpty && data.first is Map) {
        final row = (data.first as Map).cast<String, dynamic>();
        final videoId = '${row['video_id'] ?? ''}';
        if (videoId.isNotEmpty) return videoId;
      }
      if (data is Map) {
        final videoId = '${data['video_id'] ?? ''}';
        if (videoId.isNotEmpty) return videoId;
      }
      throw BackendException('This clip has no rendered file yet.');
    } on BackendException catch (e) {
      if (e.message.contains('28000')) {
        throw BackendException('Sign in again to approve clips.');
      }
      if (e.message.contains('22023')) {
        throw BackendException('This clip has no rendered file yet.');
      }
      if (e.message.contains('PGRST202') || e.message.contains('enqueue_clip_for_user')) {
        throw BackendException(
          'Approving clips needs the latest database update '
          '(apply supabase/migrations/0022_visuals_and_clips.sql).',
          code: e.code,
        );
      }
      throw BackendException(
        readError(e.message, 'Could not approve this clip.'),
        code: e.code,
        status: e.status,
      );
    }
  }

  Future<void> deleteClip(String clipId) async {
    assertWritable(backend.isLive);
    try {
      await backend.delete('clips', {'id': 'eq.$clipId'});
    } on BackendException catch (e) {
      throw BackendException(
        readError(e.message, 'Could not delete this clip.'),
        code: e.code,
        status: e.status,
      );
    }
  }
}

/// Result of [ClipsService.listClips].
class ClipBundle {
  const ClipBundle({required this.jobs, required this.clips});

  final List<ClipJob> jobs;
  final List<ClipItem> clips;

  bool get hasPendingWork => jobs.any((j) => j.isPending);
}
