import '../config/env.dart';
import 'backend.dart';
import 'models.dart';

/// Brands (accounts) + TikTok profiles service.

class BrandDraft {
  const BrandDraft({
    required this.name,
    required this.slug,
    required this.timezone,
    required this.videosPerDay,
    required this.postingTimes,
    required this.enabledPlatforms,
    required this.queueMode,
    this.paused,
  });

  final String name;
  final String slug;
  final String timezone;
  final int videosPerDay;
  final List<String> postingTimes;
  final List<String> enabledPlatforms;
  final String queueMode;
  final bool? paused;

  Map<String, dynamic> toCreateJson() => {
        'name': name.trim(),
        'slug': slug,
        'timezone': timezone,
        'videos_per_day': videosPerDay,
        'posting_times': postingTimes.where((t) => t.isNotEmpty).toList(),
        'enabled_platforms': enabledPlatforms,
        'queue_mode': queueMode,
        'paused': paused ?? false,
      };

  Map<String, dynamic> toUpdateJson() => {
        'name': name.trim(),
        'slug': slug,
        'timezone': timezone,
        'videos_per_day': videosPerDay,
        'posting_times': postingTimes.where((t) => t.isNotEmpty).toList(),
        'enabled_platforms': enabledPlatforms,
        'queue_mode': queueMode,
      };
}

class BrandsService {
  BrandsService(this.backend);

  final Backend backend;

  static const String _cols =
      'id,name,slug,timezone,videos_per_day,posting_times,enabled_platforms,queue_mode,paused';

  Future<List<Brand>> listBrands() async {
    try {
      final rows = await backend.select(
        'accounts',
        columns: _cols,
        orderColumn: 'created_at',
      );
      return rows.map((r) => Brand.fromJson(r, withSlug: true)).toList();
    } on BackendException catch (e) {
      throw BackendException(
        readError(e.message, 'Could not load your brands.'),
        code: e.code,
        status: e.status,
      );
    }
  }

  Future<Brand> getBrand(String id) async {
    final rows = await listBrands();
    final found = rows.where((b) => b.id == id).firstOrNull;
    if (found == null) throw BackendException('That brand no longer exists.');
    return found;
  }

  Future<Brand> createBrand(BrandDraft draft) async {
    assertWritable(backend.isLive);
    try {
      final rows = await backend.insert('accounts', draft.toCreateJson());
      if (rows.isEmpty) {
        throw BackendException('Could not create the brand.');
      }
      return Brand.fromJson(rows.first, withSlug: true);
    } on BackendException catch (e) {
      if (e.code == '23505') {
        throw BackendException(
          'You already have a brand with that name. Pick another name.',
          code: e.code,
        );
      }
      throw BackendException(
        readError(e.message, 'Could not create the brand.'),
        code: e.code,
        status: e.status,
      );
    }
  }

  Future<void> updateBrand(String id, BrandDraft draft) async {
    assertWritable(backend.isLive);
    try {
      await backend.update('accounts', draft.toUpdateJson(), {'id': 'eq.$id'});
    } on BackendException catch (e) {
      throw BackendException(
        readError(e.message, 'Could not save this brand.'),
        code: e.code,
        status: e.status,
      );
    }
  }

  Future<void> setBrandPaused(String id, bool paused) async {
    assertWritable(backend.isLive);
    try {
      await backend.update('accounts', {'paused': paused}, {'id': 'eq.$id'});
    } on BackendException catch (e) {
      throw BackendException(
        readError(e.message, 'Could not change the brand state.'),
        code: e.code,
        status: e.status,
      );
    }
  }

  /// Deleting a brand cascades to its profiles, queued videos and platform
  /// status rows — the UI warns before calling this.
  Future<void> deleteBrand(String id) async {
    assertWritable(backend.isLive);
    try {
      await backend.delete('accounts', {'id': 'eq.$id'});
    } on BackendException catch (e) {
      throw BackendException(
        readError(e.message, 'Could not delete this brand.'),
        code: e.code,
        status: e.status,
      );
    }
  }

  Future<List<BrandProfile>> listProfiles([String? accountId]) async {
    if (!backend.isLive) return const [];
    try {
      final rows = await backend.select(
        'tiktok_profiles',
        columns:
            'id,account_id,username,theme,video_limit,active,last_scraped_at',
        filters: accountId == null ? null : {'account_id': 'eq.$accountId'},
        orderColumn: 'created_at',
      );
      return rows.map(BrandProfile.fromJson).toList();
    } on BackendException catch (e) {
      throw BackendException(
        readError(e.message, 'Could not load profiles.'),
        code: e.code,
        status: e.status,
      );
    }
  }

  Future<void> createProfile({
    required String accountId,
    required String username,
    int videoLimit = 500,
    String? theme,
  }) async {
    assertWritable(backend.isLive);
    final handle = username.trim().replaceFirst(RegExp(r'^@'), '').toLowerCase();
    if (!RegExp(r'^[a-z0-9._]{1,64}$').hasMatch(handle)) {
      throw BackendException(
        'Use a TikTok handle: letters, numbers, dots and underscores only.',
      );
    }
    final trimmedTheme = theme?.trim();
    try {
      await backend.insert(
        'tiktok_profiles',
        {
          'account_id': accountId,
          'username': handle,
          'video_limit': videoLimit,
          'theme': (trimmedTheme == null || trimmedTheme.isEmpty) ? null : trimmedTheme,
        },
        returning: false,
      );
    } on BackendException catch (e) {
      if (e.code == '23505') {
        throw BackendException('That profile is already added.', code: e.code);
      }
      throw BackendException(
        readError(e.message, 'Could not add the profile.'),
        code: e.code,
        status: e.status,
      );
    }
  }

  Future<void> updateProfile(
    String id, {
    bool? active,
    int? videoLimit,
    String? theme,
  }) async {
    assertWritable(backend.isLive);
    final patch = <String, dynamic>{
      if (active != null) 'active': active,
      if (videoLimit != null) 'video_limit': videoLimit,
      if (theme != null) 'theme': theme,
    };
    if (patch.isEmpty) return;
    try {
      await backend.update('tiktok_profiles', patch, {'id': 'eq.$id'});
    } on BackendException catch (e) {
      throw BackendException(
        readError(e.message, 'Could not update the profile.'),
        code: e.code,
        status: e.status,
      );
    }
  }

  Future<void> deleteProfile(String id) async {
    assertWritable(backend.isLive);
    try {
      await backend.delete('tiktok_profiles', {'id': 'eq.$id'});
    } on BackendException catch (e) {
      throw BackendException(
        readError(e.message, 'Could not remove the profile.'),
        code: e.code,
        status: e.status,
      );
    }
  }
}
