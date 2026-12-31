import 'package:flutter/foundation.dart';

import '../config/env.dart';
import '../config/performance.dart';
import '../config/secure_store.dart';
import '../data/account_service.dart';
import '../data/alerts_controller.dart';
import '../data/analytics_service.dart';
import '../data/api.dart';
import '../data/backend.dart';
import '../data/brands_service.dart';
import '../data/calendar_service.dart';
import '../data/clips_service.dart';
import '../data/queue_service.dart';
import '../theme/theme_controller.dart';

/// Long-lived service graph shared through the widget tree.
class AppServices {
  AppServices._({
    required this.store,
    required this.backend,
    required this.api,
    required this.queue,
    required this.brands,
    required this.account,
    required this.calendar,
    required this.clips,
    required this.analytics,
    required this.alerts,
    required this.theme,
  });

  /// Builds the service graph. [url] and [anonKey] override the compiled-in
  /// Supabase credentials (used by tests to simulate an unconfigured build).
  factory AppServices.create({String? url, String? anonKey}) {
    final store = SecureStore();
    final backend = Backend(
      url: url ?? AppConfig.supabaseUrl,
      anonKey: anonKey ?? AppConfig.supabaseAnonKey,
      store: store,
    );
    final api = Api(backend);
    return AppServices._(
      store: store,
      backend: backend,
      api: api,
      queue: QueueService(backend),
      brands: BrandsService(backend),
      account: AccountService(backend),
      calendar: CalendarService(backend),
      clips: ClipsService(backend),
      analytics: AnalyticsService(backend),
      alerts: AlertsController(backend, store),
      theme: ThemeController(store),
    );
  }

  final SecureStore store;
  final Backend backend;
  final Api api;
  final QueueService queue;
  final BrandsService brands;
  final AccountService account;
  final CalendarService calendar;
  final ClipsService clips;
  final AnalyticsService analytics;
  final AlertsController alerts;
  final ThemeController theme;

  /// True when a real Supabase project is configured.
  bool get isLive => api.isLive;

  static const String _onboardedKey = 'veltrix.onboarded';

  Future<bool> hasSeenOnboarding() async {
    try {
      return (await store.read(_onboardedKey)) == '1';
    } catch (_) {
      return true;
    }
  }

  Future<void> markOnboarded() => store.write(_onboardedKey, '1');

  /// Restore persisted state (theme, live session) and prepare services.
  Future<void> boot() async {
    await Future.wait([
      theme.load(),
      backend.init(),
      // Device-tier detection + image-cache sizing: must finish before the
      // first screens build so low-RAM phones never decode oversized images.
      PerformancePolicy.init(store),
    ]);
  }
}

/// Session state for the signed-in user.
class SessionController extends ChangeNotifier {
  SessionController(this._services);

  final AppServices _services;

  String? _email;
  bool _restored = false;

  String? get email => _email;
  bool get isSignedIn => _email != null && _email!.isNotEmpty;
  bool get restored => _restored;

  Future<void> refresh() async {
    try {
      _email = await _services.api.getSessionEmail();
    } catch (_) {
      _email = null;
    }
    _restored = true;
    notifyListeners();
  }

  Future<void> signIn(String email, String password) async {
    await _services.api.signIn(email.trim(), password);
    await refresh();
  }

  /// Returns true when the account must confirm its email first.
  Future<bool> signUp(String email, String password) async {
    final needsConfirm = await _services.api.signUp(email.trim(), password);
    if (!needsConfirm) await refresh();
    return needsConfirm;
  }

  Future<void> signOut() async {
    await _services.api.signOut();
    await refresh();
  }
}
