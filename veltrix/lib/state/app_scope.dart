import 'package:flutter/widgets.dart';

import 'app_services.dart';

/// Provides the long-lived service graph, the session controller and the
/// onboarding flag to every screen.
class AppScope extends InheritedWidget {
  const AppScope({
    super.key,
    required this.services,
    required this.session,
    required this.seenOnboarding,
    required super.child,
  });

  final AppServices services;
  final SessionController session;
  final ValueNotifier<bool> seenOnboarding;

  static AppScope of(BuildContext context) {
    final scope = context.dependOnInheritedWidgetOfExactType<AppScope>();
    assert(scope != null, 'AppScope missing above this context');
    return scope!;
  }

  /// Non-subscribing read for callbacks and event handlers.
  static AppScope read(BuildContext context) {
    final scope = context.getInheritedWidgetOfExactType<AppScope>();
    assert(scope != null, 'AppScope missing above this context');
    return scope!;
  }

  @override
  bool updateShouldNotify(AppScope oldWidget) =>
      services != oldWidget.services ||
      session != oldWidget.session ||
      seenOnboarding != oldWidget.seenOnboarding;
}

extension AppScopeX on BuildContext {
  AppServices get app => AppScope.read(this).services;
  SessionController get session => AppScope.read(this).session;
  ValueNotifier<bool> get seenOnboardingNotifier =>
      AppScope.read(this).seenOnboarding;
}
