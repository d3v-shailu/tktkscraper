import '../config/env.dart';
import 'backend.dart';
import 'models.dart';
import 'schedule.dart';

/// Publishing history grouped by day — powers the Calendar tab.
///
/// Only real rows from `video_platform_status` are used: `uploaded_at` for
/// successful publishes and `updated_at` for failures. The schema has no
/// future-scheduling column (each brand's posting times are the schedule), so
/// the calendar never invents upcoming entries.
class CalendarService {
  CalendarService(this.backend);

  final Backend backend;

  Future<List<DayBucket>> getPublishingHistory({int days = 120}) async {
    if (!backend.isLive) return const [];

    final cutoff = DateTime.now()
        .subtract(Duration(days: days))
        .toUtc()
        .toIso8601String();
    try {
      final rows = await backend.select(
        'video_platform_status',
        columns: 'platform,status,uploaded_at,updated_at',
        filters: {'updated_at': 'gte.$cutoff'},
        limit: 2000,
      );

      final buckets = <String, DayBucket>{};
      for (final row in rows) {
        final status = '${row['status'] ?? ''}';
        final platform = '${row['platform'] ?? ''}';
        final uploadedAt = row['uploaded_at'] as String?;
        final updatedAt = row['updated_at'] as String?;

        final publishedKey = status == 'uploaded' ? _dayKey(uploadedAt) : null;
        final failedKey = status == 'failed' ? _dayKey(updatedAt) : null;
        final key = publishedKey ?? failedKey;
        if (key == null) continue;

        final bucket = buckets.putIfAbsent(key, () => DayBucket(day: key));
        if (publishedKey != null) {
          bucket.published += 1;
          bucket.platforms[platform] = (bucket.platforms[platform] ?? 0) + 1;
        } else if (failedKey != null) {
          bucket.failed += 1;
        }
      }

      final out = buckets.values.toList()
        ..sort((a, b) => b.day.compareTo(a.day));
      return out;
    } on BackendException catch (e) {
      throw BackendException(
        readError(e.message, 'Could not load publishing history.'),
        code: e.code,
        status: e.status,
      );
    }
  }

  String? _dayKey(String? iso) {
    if (iso == null || iso.isEmpty) return null;
    final parsed = DateTime.tryParse(iso);
    if (parsed == null) return null;
    return dayKey(parsed.toLocal());
  }
}
