import 'package:flutter/foundation.dart';
import 'package:flutter/painting.dart';
import 'package:flutter/services.dart';

import 'secure_store.dart';

/// Device capability policy: keeps the app smooth on a 4 GB RAM / 64 GB
/// storage phone without visual downgrades on a 16 GB / 512 GB one.
///
/// * Image cache is capped far below Flutter's defaults (default: 1000 entries
///   / 100 MiB) so long scrolling sessions never balloon memory.
/// * `lowEnd` gates the expensive effects (backdrop blur, soft shadows,
///   shimmer animation, high-DPI image decoding). Detection asks Android for
///   the device's real RAM and free storage through a tiny platform channel
///   (low RAM or less than 1.5 GiB free storage => lite) and falls back to
///   "not low-end" when unavailable, so nothing regresses on other platforms.
/// * The user can force either mode from More → Appearance; the choice is
///   persisted and wins over detection.
class PerformancePolicy {
  PerformancePolicy._();

  static const String _channelName = 'veltrix/device';
  static const String _prefKey = 'veltrix.performance';
  static const MethodChannel _channel = MethodChannel(_channelName);

  static bool _detectedLowEnd = false;
  static bool _lowEnd = false;
  static String _mode = 'auto'; // auto | low | high

  /// True when expensive effects should be skipped.
  static bool get lowEnd => _lowEnd;
  static bool get detectedLowEnd => _detectedLowEnd;
  static String get mode => _mode;

  /// Restore the saved preference and detect the device, then size the
  /// global image cache. Safe to call on any platform; failures are ignored.
  static Future<void> init(SecureStore store) async {
    _mode = (await store.read(_prefKey))?.trim() ?? 'auto';
    if (_mode != 'low' && _mode != 'high') _mode = 'auto';
    _detectedLowEnd = kIsWeb ? false : await _detectLowEndDevice();
    _lowEnd = switch (_mode) {
      'low' => true,
      'high' => false,
      _ => _detectedLowEnd,
    };
    applyImageCache();
  }

  /// Persist a new mode ('auto' | 'low' | 'high') and apply it immediately.
  static Future<void> setMode(SecureStore store, String value) async {
    _mode = value;
    await store.write(_prefKey, value);
    _lowEnd = switch (value) {
      'low' => true,
      'high' => false,
      _ => _detectedLowEnd,
    };
    applyImageCache();
  }

  /// Memory budget for decoded images, tuned per device class.
  static void applyImageCache() {
    try {
      final cache = PaintingBinding.instance.imageCache;
      if (_lowEnd) {
        // ~50 full-width images; 24 MiB is well inside a small heap.
        cache.maximumSize = 50;
        cache.maximumSizeBytes = 24 * 1024 * 1024;
      } else {
        cache.maximumSize = 160;
        cache.maximumSizeBytes = 64 * 1024 * 1024;
      }
    } catch (_) {
      // Binding not initialised (e.g. pure Dart tests) — nothing to size.
    }
  }

  /// Decode images at logical resolution on low-end devices (halves the
  /// bytes per image) and at most 2x elsewhere, never the full 3x+ source.
  static double get imageScale => _lowEnd ? 1.0 : 2.0;

  static Future<bool> _detectLowEndDevice() async {
    try {
      final info = await _channel.invokeMethod<Map>('memoryInfo');
      if (info == null) return false;
      final totalMem = (info['totalMem'] as num?)?.toDouble() ?? 0;
      final freeBytes = (info['freeBytes'] as num?)?.toDouble() ?? 0;
      final isLowRam = info['isLowRamDevice'] == true;
      final lowStorage = freeBytes > 0 && freeBytes < 1.5 * 1024 * 1024 * 1024;
      if (isLowRam || lowStorage) return true;
      if (totalMem > 0) return totalMem < 5.5 * 1024 * 1024 * 1024;
      return false;
    } catch (_) {
      // Channel unavailable (iOS, web, tests): assume a capable device — the
      // effects are progressive enhancements, not requirements.
      return false;
    }
  }
}
