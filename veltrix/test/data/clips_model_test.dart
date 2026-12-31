import 'package:test/test.dart';
import 'package:veltrix/data/models.dart';

void main() {
  group('ClipJob', () {
    test('parses a queued job', () {
      final job = ClipJob.fromJson({
        'id': 'j1',
        'account_id': 'a1',
        'source_url': 'https://example.com/long.mp4',
        'source_title': 'Episode 1',
        'caption_style': 'karaoke',
        'clip_count': 4,
        'status': 'queued',
        'created_at': '2026-01-01T00:00:00Z',
      });
      expect(job.id, 'j1');
      expect(job.captionStyle, 'karaoke');
      expect(job.mode, 'standard');
      expect(job.hookTitle, isFalse);
      expect(job.clipCount, 4);
      expect(job.isPending, isTrue);
      expect(job.isReady, isFalse);
      expect(job.isFailed, isFalse);
      expect(job.error, isNull);
    });

    test('status helpers and error trimming', () {
      final processing = ClipJob.fromJson({'status': 'processing'});
      expect(processing.isPending, isTrue);
      final ready = ClipJob.fromJson({'status': 'ready'});
      expect(ready.isReady, isTrue);
      expect(ready.isPending, isFalse);
      final failed = ClipJob.fromJson({
        'status': 'failed',
        'error': '  ffmpeg missing  ',
      });
      expect(failed.isFailed, isTrue);
      expect(failed.error, 'ffmpeg missing');
      expect(ClipJob.fromJson({'status': 'failed', 'error': '  '}).error, isNull);
      expect(ClipJob.fromJson({}).captionStyle, 'bold');
      expect(ClipJob.fromJson({}).clipCount, 3);
      expect(ClipJob.fromJson({}).mode, 'standard');
      expect(ClipJob.fromJson({}).hookTitle, isFalse);
    });

    test('parses ClipKaro-style mode, hook title and new caption looks', () {
      final job = ClipJob.fromJson({
        'mode': 'deep',
        'hook_title': true,
        'caption_style': 'comic',
      });
      expect(job.mode, 'deep');
      expect(job.hookTitle, isTrue);
      expect(job.captionStyle, 'comic');
      expect(ClipJob.fromJson({'mode': 'turbo'}).mode, 'standard');
      expect(ClipJob.fromJson({'hook_title': 'true'}).hookTitle, isTrue);
      expect(ClipJob.fromJson({'hook_title': 'false'}).hookTitle, isFalse);
      final box = ClipJob.fromJson({'caption_style': 'box'});
      expect(box.captionStyle, 'box');
    });
  });

  group('ClipItem', () {
    test('parses rendered clip and formats labels', () {
      final clip = ClipItem.fromJson({
        'id': 'c1',
        'account_id': 'a1',
        'job_id': 'j1',
        'title': 'Best moment',
        'description': 'Description',
        'hook': 'Wait for it',
        'start_seconds': 65.4,
        'end_seconds': 125.6,
        'duration_seconds': 60.2,
        'score': 91,
        'clip_url': 'https://cdn/clip.mp4',
        'thumbnail_url': 'https://cdn/thumb.jpg',
        'caption_style': 'bold',
        'created_at': '2026-01-01T00:00:00Z',
      });
      expect(clip.id, 'c1');
      expect(clip.jobId, 'j1');
      expect(clip.score, 91);
      expect(clip.isApproved, isFalse);
      expect(clip.hasMedia, isTrue);
      expect(clip.durationLabel, '1:00');
      expect(clip.rangeLabel, '1:05–2:06');
    });

    test('approved state and empty media', () {
      final approved = ClipItem.fromJson({
        'id': 'c2',
        'video_id': 'v9',
        'clip_url': '',
      });
      expect(approved.isApproved, isTrue);
      expect(approved.hasMedia, isFalse);
      expect(approved.durationLabel, '0:00');
      expect(ClipItem.fromJson({'video_id': ' '}).isApproved, isFalse);
      expect(ClipItem.fromJson({}).isApproved, isFalse);
      expect(ClipItem.fromJson({}).captionStyle, 'bold');
    });
  });
}
