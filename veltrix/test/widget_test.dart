import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:veltrix/app/app.dart';
import 'package:veltrix/state/app_services.dart';

/// Phone-sized logical viewport (430 x 932) so screens lay out like on device.
void _usePhoneViewport(WidgetTester tester) {
  tester.view.physicalSize = const Size(1290, 2796);
  tester.view.devicePixelRatio = 3.0;
  addTearDown(tester.view.reset);
}

/// Pumps the app through its launch overlay and the boot restore.
Future<void> _pumpBoot(WidgetTester tester, {AppServices? services}) async {
  await tester.pumpWidget(VeltrixApp(services: services));
  // Boot futures (theme + session + onboarding flag) need a microtask turn.
  await tester.pump(const Duration(milliseconds: 50));
  // Minimum splash hold (~1.05 s) elapses.
  await tester.pump(const Duration(milliseconds: 1200));
  // Launch overlay fades out.
  await tester.pump(const Duration(milliseconds: 500));
  await tester.pump(const Duration(milliseconds: 500));
}

/// Lets the gate's cross-fade and the next screen's entrance settle.
Future<void> _settleTransition(WidgetTester tester) async {
  for (var i = 0; i < 4; i++) {
    await tester.pump(const Duration(milliseconds: 350));
  }
}

void main() {
  testWidgets('first launch walks through onboarding into the welcome screen', (tester) async {
    _usePhoneViewport(tester);
    await _pumpBoot(tester);

    // Nothing stored yet -> onboarding is the first destination.
    expect(find.text('Scrape once,\npublish everywhere'), findsOneWidget);

    await tester.tap(find.text('Continue'));
    await _settleTransition(tester);
    expect(find.text('Your accounts,\nyour guardrails'), findsOneWidget);

    await tester.tap(find.text('Continue'));
    await _settleTransition(tester);
    expect(find.text('Bring your\nown keys'), findsOneWidget);

    // Final slide: the primary button becomes "Get started".
    await tester.tap(find.text('Get started'));
    await _settleTransition(tester);

    expect(find.text('Your content.'), findsOneWidget);
    expect(find.text('On autopilot.'), findsOneWidget);

    // Opening Sign in pushes the auth screen over the landing page.
    await tester.tap(find.text('Sign in'));
    await _settleTransition(tester);
    expect(find.text('Welcome back'), findsOneWidget);
    expect(find.text('Sign in to your VELTRIX workspace.'), findsOneWidget);
  });

  testWidgets('the landing page theme toggle flips the persisted mode', (tester) async {
    _usePhoneViewport(tester);
    // An empty Supabase config keeps the test hermetic (no network calls).
    final services = AppServices.create(url: '', anonKey: '');
    expect(services.isLive, isFalse);

    await _pumpBoot(tester, services: services);

    // Skip onboarding straight to the landing page.
    await tester.tap(find.text('Skip'));
    await _settleTransition(tester);
    expect(find.text('Your content.'), findsOneWidget);

    // Atlas -> Eclipse.
    expect(services.theme.isDark, isFalse);
    await tester.tap(find.byIcon(Icons.dark_mode_rounded));
    await tester.pump(const Duration(milliseconds: 500));
    expect(services.theme.isDark, isTrue);
  });
}
