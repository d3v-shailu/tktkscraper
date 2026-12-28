import 'package:flutter/material.dart';

import '../config/secure_store.dart';

/// Appearance preference: light, dark, or follow the system.
enum AppThemeMode { system, light, dark }

/// Holds the active theme preference and persists it. MaterialApp's
/// AnimatedTheme cross-fades every colour whenever the palette changes, so
/// switching feels like one continuous, calm transition.
class ThemeController extends ChangeNotifier {
  ThemeController(this._store);

  final SecureStore _store;
  static const _key = 'veltrix.theme.mode';

  AppThemeMode _mode = AppThemeMode.light;
  bool _systemDark = false;

  AppThemeMode get mode => _mode;
  bool get isDark => _mode == AppThemeMode.dark || (_mode == AppThemeMode.system && _systemDark);
  bool get followsSystem => _mode == AppThemeMode.system;

  /// "light" | "dark" — a resolved snapshot for legacy call sites.
  String get modeId => isDark ? 'dark' : 'light';

  ThemeMode get themeMode {
    switch (_mode) {
      case AppThemeMode.system:
        return ThemeMode.system;
      case AppThemeMode.dark:
        return ThemeMode.dark;
      case AppThemeMode.light:
        return ThemeMode.light;
    }
  }

  Future<void> load() async {
    try {
      final value = await _store.read(_key);
      switch (value) {
        case 'system':
          _mode = AppThemeMode.system;
        case 'dark' || 'eclipse' || 'lunar':
          _mode = AppThemeMode.dark;
        case 'light' || 'atlas' || 'solar':
          _mode = AppThemeMode.light;
        default:
          _mode = AppThemeMode.light;
      }
      notifyListeners();
    } catch (_) {
      // keep default
    }
  }

  /// Called from the root widget whenever the platform brightness changes.
  void syncSystemBrightness(Brightness brightness) {
    final dark = brightness == Brightness.dark;
    if (dark == _systemDark) return;
    _systemDark = dark;
    if (_mode == AppThemeMode.system) notifyListeners();
  }

  void setMode(String id) {
    final next = switch (id) {
      'system' => AppThemeMode.system,
      'dark' || 'eclipse' => AppThemeMode.dark,
      _ => AppThemeMode.light,
    };
    if (next == _mode) return;
    _mode = next;
    notifyListeners();
    _store.write(_key, switch (next) {
      AppThemeMode.system => 'system',
      AppThemeMode.dark => 'dark',
      AppThemeMode.light => 'light',
    });
  }

  void toggle() => setMode(isDark ? 'light' : 'dark');
}
