import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// Cross-platform secure-ish storage.
///
/// Native: flutter_secure_storage (Android Keystore / iOS Keychain) — used for
/// the Supabase session and lightweight app preferences. If the platform
/// plugin is unavailable (for example a fresh web preview) an in-memory
/// fallback keeps the app working for the current session.
class SecureStore {
  static const FlutterSecureStorage _storage = FlutterSecureStorage();
  final Map<String, String> _mem = {};

  Future<String?> read(String key) async {
    try {
      final value = await _storage.read(key: key);
      if (value != null) return value;
    } catch (_) {
      // fall through to memory store
    }
    return _mem[key];
  }

  Future<void> write(String key, String value) async {
    _mem[key] = value;
    try {
      await _storage.write(key: key, value: value);
    } catch (_) {
      // memory fallback already saved
    }
  }

  Future<void> remove(String key) async {
    _mem.remove(key);
    try {
      await _storage.delete(key: key);
    } catch (_) {
      // ignore
    }
  }
}
