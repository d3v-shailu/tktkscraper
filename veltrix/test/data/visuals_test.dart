import 'package:test/test.dart';
import 'package:veltrix/data/cloudinary_url.dart';
import 'package:veltrix/data/models.dart';

void main() {
  group('transformCloudinaryUrl', () {
    const base = 'https://res.cloudinary.com/demo/image/upload/v1700000000/folder/cover.jpg';

    test('returns input for empty and non-Cloudinary URLs', () {
      expect(transformCloudinaryUrl(null), '');
      expect(transformCloudinaryUrl('   '), '');
      const supabase = 'https://x.supabase.co/storage/v1/object/public/videos/a.jpg';
      expect(transformCloudinaryUrl(supabase, width: 120), supabase);
    });

    test('injects auto format/quality and dimensions with version kept', () {
      final out = transformCloudinaryUrl(base, width: 240, height: 320);
      expect(
        out,
        'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_240,h_320,c_fill/'
        'v1700000000/folder/cover.jpg',
      );
    });

    test('width-only uses c_limit and keeps query string', () {
      final out = transformCloudinaryUrl('$base?x=1', width: 120);
      expect(
        out,
        'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_120,c_limit/'
        'v1700000000/folder/cover.jpg?x=1',
      );
    });

    test('is idempotent once a transform is present', () {
      final once = transformCloudinaryUrl(base, width: 240, height: 320);
      expect(transformCloudinaryUrl(once, width: 100), once);
    });

    test('no dimensions leaves the URL untouched', () {
      expect(transformCloudinaryUrl(base), base);
    });
  });

  group('visual fields parse from JSON', () {
    test('Brand reads logo_url and brand_image_url', () {
      final brand = Brand.fromJson({
        'id': 'a1',
        'name': 'Street Food',
        'timezone': 'Asia/Kolkata',
        'videos_per_day': 2,
        'posting_times': ['09:00:00'],
        'enabled_platforms': ['youtube', 'tiktok'],
        'queue_mode': 'newest_first',
        'paused': false,
        'logo_url': 'https://res.cloudinary.com/demo/image/upload/logo.png',
        'brand_image_url': 'https://res.cloudinary.com/demo/image/upload/banner.jpg',
      }, withSlug: true);
      expect(brand.logoUrl, 'https://res.cloudinary.com/demo/image/upload/logo.png');
      expect(brand.brandImageUrl, 'https://res.cloudinary.com/demo/image/upload/banner.jpg');
      expect(brand.postingTimes, ['09:00']);

      final copy = brand.copyWith(logoUrl: '');
      expect(copy.logoUrl, '');
      expect(copy.brandImageUrl, brand.brandImageUrl);
      expect(copy.paused, isFalse);
    });

    test('Brand tolerates missing visual columns', () {
      final brand = Brand.fromJson({
        'id': 'a1',
        'name': 'Legacy',
      });
      expect(brand.logoUrl, '');
      expect(brand.brandImageUrl, '');
    });

    test('BrandProfile reads avatar_url and preserves it on copyWith', () {
      final profile = BrandProfile.fromJson({
        'id': 'p1',
        'account_id': 'a1',
        'username': 'creator',
        'video_limit': 100,
        'active': true,
        'avatar_url': 'https://res.cloudinary.com/demo/image/upload/avatar.jpg',
      });
      expect(profile.avatarUrl, 'https://res.cloudinary.com/demo/image/upload/avatar.jpg');
      expect(profile.copyWith(active: false).avatarUrl, profile.avatarUrl);
      expect(profile.copyWith(avatarUrl: '').avatarUrl, '');
      expect(
        BrandProfile.fromJson({'id': 'p2', 'username': 'x'}).avatarUrl,
        '',
      );
    });
  });
}
