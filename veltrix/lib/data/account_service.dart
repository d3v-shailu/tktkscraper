import '../config/env.dart';
import 'backend.dart';
import 'models.dart';

/// Account-scoped services: automation settings, platform connections,
/// activity log and "run now" requests.
///
/// All of these are readable by the signed-in user through RLS. Writes are
/// limited to `user_settings` (select + update) and inserting a `run_requests`
/// row; connection secrets and OAuth flows stay in the web dashboard.
class AccountService {
  AccountService(this.backend);

  final Backend backend;

  static const List<String> logSources = [
    'scraper',
    'uploader',
    'ai',
    'notifier',
    'system',
    'web',
  ];

  /* ------------------------------------------------------------- settings */

  Future<UserSettings> getSettings() async {
    if (!backend.isLive) return UserSettings.defaults;
    try {
      final rows = await backend.select(
        'user_settings',
        columns:
            'ai_provider,ai_primary_model,ai_fallback_model,ai_requests_per_minute,apify_actor_id,scrape_interval_hours,timezone,notify_on_success,notify_on_failure,notify_summary',
        limit: 1,
      );
      return UserSettings.fromJson(rows.firstOrNull);
    } on BackendException catch (e) {
      throw BackendException(
        readError(e.message, 'Could not load your settings.'),
        code: e.code,
        status: e.status,
      );
    }
  }

  Future<void> saveSettings({
    required String aiProvider,
    required String? aiPrimaryModel,
    required String? aiFallbackModel,
    required int scrapeIntervalHours,
  }) async {
    assertWritable(backend.isLive);
    final userId = backend.userId;
    if (userId == null || userId.isEmpty) {
      throw BackendException('Your session expired — sign in again.');
    }
    try {
      await backend.upsert(
        'user_settings',
        {
          'user_id': userId,
          'ai_provider': aiProvider,
          'ai_primary_model': aiPrimaryModel,
          'ai_fallback_model': aiFallbackModel,
          'scrape_interval_hours': scrapeIntervalHours,
        },
        onConflict: 'user_id',
      );
    } on BackendException catch (e) {
      throw BackendException(
        readError(e.message, 'Could not save your settings.'),
        code: e.code,
        status: e.status,
      );
    }
  }

  /* ---------------------------------------------------------- connections */

  Future<List<Connection>> getConnections() async {
    if (!backend.isLive) return const [];
    try {
      final rows = await backend.select(
        'connections',
        columns:
            'id,kind,label,status,status_message,expires_at,last_checked_at,account_id',
        orderColumn: 'kind',
      );
      return rows.map(Connection.fromJson).toList();
    } on BackendException catch (e) {
      throw BackendException(
        readError(e.message, 'Could not load your connections.'),
        code: e.code,
        status: e.status,
      );
    }
  }

  /* ------------------------------------------------------------- activity */

  Future<List<LogEntry>> listLogs({
    String level = 'all',
    String search = '',
    int from = 0,
    int? to,
  }) async {
    if (!backend.isLive) return const [];
    final end = to ?? from + 29;
    try {
      final rows = await backend.select(
        'activity_logs',
        columns: 'id,level,source,message,created_at',
        filters: (level.isNotEmpty && level != 'all') ? {'level': 'eq.$level'} : null,
        orderColumn: 'created_at',
        ascending: false,
        from: from,
        to: end,
        ilikeColumn: 'message',
        ilikeTerm: search,
      );
      return rows.map(LogEntry.fromJson).toList();
    } on BackendException catch (e) {
      throw BackendException(
        readError(e.message, 'Could not load the activity log.'),
        code: e.code,
        status: e.status,
      );
    }
  }

  /* -------------------------------------------------------------- run now */

  Future<void> requestRun() async {
    assertWritable(backend.isLive);
    final userId = backend.userId;
    if (userId == null || userId.isEmpty) {
      throw BackendException('Your session expired — sign in again.');
    }
    try {
      await backend.insert(
        'run_requests',
        {'requested_by': userId},
        returning: false,
      );
    } on BackendException catch (e) {
      throw BackendException(
        readError(e.message, 'Could not request a run.'),
        code: e.code,
        status: e.status,
      );
    }
  }

  /* ------------------------------------------------------------- password */

  Future<void> sendPasswordReset(String email) async {
    assertWritable(backend.isLive);
    try {
      await backend.resetPassword(email.trim());
    } on BackendException catch (e) {
      throw BackendException(
        readError(e.message, 'Could not send the reset email.'),
        code: e.code,
        status: e.status,
      );
    }
  }
}
