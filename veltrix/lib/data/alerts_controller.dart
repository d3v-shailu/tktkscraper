import 'package:flutter/foundation.dart';

import '../config/env.dart';
import '../config/secure_store.dart';
import 'backend.dart';
import 'log_format.dart';
import 'models.dart';

enum AlertSeverity { error, warning }

enum AlertKind { failedUpload, skippedUpload, connection, worker, log }

/// One entry in the notification / alert center. Alerts are derived from
/// live project state (failed or skipped uploads, connection health, worker
/// heartbeat, warning/error activity logs) — nothing is fabricated.
class AlertItem {
  const AlertItem({
    required this.id,
    required this.severity,
    required this.kind,
    required this.title,
    required this.body,
    required this.source,
    this.createdAt,
    this.videoId,
    this.platform,
  });

  final String id;
  final AlertSeverity severity;
  final AlertKind kind;
  final String title;
  final String body;
  final String source;
  final DateTime? createdAt;
  final String? videoId;
  final String? platform;
}

/// Loads alerts from Supabase and tracks the locally persisted "last read"
/// timestamp so the home bell can show an unread badge. Read state is local to
/// this device (stored in secure storage), not written back to the project.
class AlertsController extends ChangeNotifier {
  AlertsController(this.backend, this._store);

  final Backend backend;
  final SecureStore _store;

  static const _seenKey = 'veltrix.alerts.seen';

  List<AlertItem>? _items;
  bool _loading = false;
  String _error = '';
  DateTime? _lastSeen;
  bool _seenLoaded = false;
  int _generation = 0;

  List<AlertItem>? get items => _items;
  bool get loading => _loading;
  String get error => _error;
  bool get isLive => backend.isLive;
  DateTime? get lastSeen => _lastSeen;

  bool isUnread(AlertItem item) {
    final at = item.createdAt;
    if (at == null) return false;
    final seen = _lastSeen;
    return seen == null || at.isAfter(seen);
  }

  int get unread {
    final list = _items;
    if (list == null) return 0;
    return list.where(isUnread).length;
  }

  int get errorCount =>
      _items?.where((a) => a.severity == AlertSeverity.error).length ?? 0;

  Future<void> refresh() async {
    final gen = ++_generation;
    if (!backend.isLive) {
      _items = const [];
      _error = '';
      _loading = false;
      notifyListeners();
      return;
    }
    if (_items == null && !_loading) {
      _loading = true;
      notifyListeners();
    }
    if (!_seenLoaded) {
      try {
        final raw = await _store.read(_seenKey);
        if (raw != null && raw.isNotEmpty) {
          _lastSeen = DateTime.tryParse(raw)?.toLocal();
        }
      } catch (_) {
        // Treat storage failures as "nothing read yet".
      }
      _seenLoaded = true;
    }

    final results = await Future.wait<_SourceResult>([
      _guard(_loadUploads),
      _guard(_loadWorker),
      _guard(_loadConnections),
      _guard(_loadLogs),
    ]);
    if (gen != _generation) return;

    final all = <AlertItem>[
      for (final r in results) ...r.items,
    ]..sort((a, b) {
        final at = a.createdAt;
        final bt = b.createdAt;
        if (at == null && bt == null) return 0;
        if (at == null) return 1;
        if (bt == null) return -1;
        return bt.compareTo(at);
      });

    final errors = results
        .map((r) => r.error)
        .whereType<String>()
        .where((e) => e.isNotEmpty)
        .toList();

    _items = all;
    _error = all.isEmpty && errors.isNotEmpty ? errors.first : '';
    _loading = false;
    notifyListeners();
  }

  Future<void> markAllRead() async {
    final now = DateTime.now();
    _lastSeen = now;
    notifyListeners();
    try {
      await _store.write(_seenKey, now.toUtc().toIso8601String());
    } catch (_) {
      // In-memory state still reflects the read receipt for this session.
    }
  }

  Future<_SourceResult> _guard(
    Future<List<AlertItem>> Function() loader,
  ) async {
    try {
      return _SourceResult(await loader(), null);
    } catch (error) {
      return _SourceResult(
        const [],
        friendlyError(error, 'Could not refresh alerts.'),
      );
    }
  }

  /* ------------------------------------------------------------- uploads */

  Future<List<AlertItem>> _loadUploads() async {
    final rows = await backend.select(
      'video_platform_status',
      columns: 'video_id,platform,status,last_error,updated_at',
      filters: {'status': 'in.(failed,skipped)'},
      orderColumn: 'updated_at',
      ascending: false,
      limit: 40,
    );
    if (rows.isEmpty) return const [];

    final titles = <String, String>{};
    try {
      final videos = await backend.select(
        'videos',
        columns: 'id,title',
        limit: 500,
      );
      for (final v in videos) {
        final id = '${v['id'] ?? ''}';
        final title = '${v['title'] ?? ''}'.trim();
        if (id.isNotEmpty && title.isNotEmpty) titles[id] = title;
      }
    } catch (_) {
      // Titles are nice-to-have; the alert still works without them.
    }

    final out = <AlertItem>[];
    for (final row in rows) {
      final videoId = '${row['video_id'] ?? ''}';
      final platform = '${row['platform'] ?? ''}';
      final status = '${row['status'] ?? ''}';
      if (videoId.isEmpty || platform.isEmpty) continue;
      if (status != 'failed' && status != 'skipped') continue;
      final platformName = kPlatformLabel[platform] ?? platform;
      final title = titles[videoId] ?? 'Untitled video';
      final error = _oneLine(redactSecrets('${row['last_error'] ?? ''}'));
      final failed = status == 'failed';
      final body = failed
          ? '$title — ${error.isEmpty ? 'The platform rejected the upload.' : error}'
          : '$title — skipped because the platform was not connected at upload time. Connect it, then retry.';
      out.add(
        AlertItem(
          id: 'upload-$videoId-$platform-$status',
          severity: failed ? AlertSeverity.error : AlertSeverity.warning,
          kind: failed ? AlertKind.failedUpload : AlertKind.skippedUpload,
          title: failed
              ? '$platformName upload failed'
              : '$platformName upload skipped',
          body: _truncate(body, 190),
          source: 'uploader',
          createdAt: DateTime.tryParse('${row['updated_at'] ?? ''}')?.toLocal(),
          videoId: videoId,
          platform: platform,
        ),
      );
    }
    return out;
  }

  /* -------------------------------------------------------------- worker */

  Future<List<AlertItem>> _loadWorker() async {
    final data = await backend.rpc('public_status');
    Map<String, dynamic>? row;
    if (data is List && data.isNotEmpty && data.first is Map) {
      row = (data.first as Map).cast<String, dynamic>();
    } else if (data is Map) {
      row = data.cast<String, dynamic>();
    }
    if (row == null) return const [];
    final seen = row['worker_seen_seconds'];
    final seconds = seen is num ? seen.toInt() : null;
    if (seconds != null && seconds <= 900) return const [];

    final now = DateTime.now();
    final reference = seconds != null ? now.subtract(Duration(seconds: seconds)) : now.subtract(const Duration(hours: 1));
    final minutes = seconds == null ? null : (seconds / 60).floor();
    final body = seconds == null
        ? 'No heartbeat recorded yet. Start the worker so scraping, captions and uploads resume.'
        : 'Last heartbeat ${minutes! < 1 ? 'just now' : minutes < 60 ? '${minutes}m ago' : '${(minutes / 60).floor()}h ago'}. Scraping and publishing pause while the worker is offline.';
    return [
      AlertItem(
        id: 'worker-offline',
        severity: AlertSeverity.warning,
        kind: AlertKind.worker,
        title: 'Worker offline',
        body: body,
        source: 'system',
        createdAt: reference,
      ),
    ];
  }

  /* --------------------------------------------------------- connections */

  Future<List<AlertItem>> _loadConnections() async {
    final rows = await backend.select(
      'connections',
      columns: 'id,kind,label,status,status_message,last_checked_at',
    );
    final out = <AlertItem>[];
    for (final row in rows) {
      final id = '${row['id'] ?? ''}';
      final status = '${row['status'] ?? ''}'.trim().toLowerCase();
      if (id.isEmpty || status.isEmpty || status == 'connected') continue;
      final kind = '${row['kind'] ?? ''}'.trim();
      final label = '${row['label'] ?? ''}'.trim();
      final name = label.isNotEmpty ? label : _titleCase(kind.isEmpty ? 'Connection' : kind);
      final message = _oneLine(redactSecrets('${row['status_message'] ?? ''}'));
      final severe = status == 'expired' ||
          status == 'error' ||
          status == 'revoked' ||
          status == 'disconnected';
      out.add(
        AlertItem(
          id: 'connection-$id',
          severity: severe ? AlertSeverity.error : AlertSeverity.warning,
          kind: AlertKind.connection,
          title: '$name needs attention',
          body: message.isNotEmpty
              ? _truncate(message, 190)
              : 'Connection status is "$status". Reconnect it in the dashboard so uploads keep publishing.',
          source: 'connections',
          createdAt: DateTime.tryParse('${row['last_checked_at'] ?? ''}')?.toLocal(),
        ),
      );
    }
    return out;
  }

  /* --------------------------------------------------------------- logs */

  Future<List<AlertItem>> _loadLogs() async {
    final rows = await backend.select(
      'activity_logs',
      columns: 'id,level,source,message,created_at',
      filters: {'level': 'in.(error,warning)'},
      orderColumn: 'created_at',
      ascending: false,
      limit: 30,
    );
    final out = <AlertItem>[];
    for (final row in rows) {
      final log = LogEntry.fromJson(row);
      if (log.level != 'error' && log.level != 'warning') continue;
      out.add(
        AlertItem(
          id: 'log-${log.id}',
          severity: log.level == 'error' ? AlertSeverity.error : AlertSeverity.warning,
          kind: AlertKind.log,
          title: eventTitle(log),
          body: eventDetail(log),
          source: log.source,
          createdAt: DateTime.tryParse(log.createdAt)?.toLocal(),
        ),
      );
    }
    return out;
  }

  static String _oneLine(String text) =>
      text.replaceAll(RegExp(r'\s+'), ' ').trim();

  static String _truncate(String text, int max) =>
      text.length <= max ? text : '${text.substring(0, max - 1).trimRight()}…';

  static String _titleCase(String value) {
    if (value.isEmpty) return value;
    return '${value[0].toUpperCase()}${value.substring(1)}';
  }
}

class _SourceResult {
  const _SourceResult(this.items, this.error);
  final List<AlertItem> items;
  final String? error;
}
