import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../screens/main_shell.dart';
import '../screens/onboarding_screen.dart';
import '../screens/welcome_screen.dart';
import '../state/app_scope.dart';
import '../state/app_services.dart';
import '../theme/app_theme.dart';
import '../widgets/launch_overlay.dart';

/// Root widget: owns the long-lived service graph, follows the theme
/// controller so MaterialApp's AnimatedTheme can cross-fade palettes, and
/// plays the launch overlay until persisted state has been restored.
class VeltrixApp extends StatefulWidget {
  const VeltrixApp({super.key, this.services});

  /// Optional pre-built service graph (used by tests).
  final AppServices? services;

  @override
  State<VeltrixApp> createState() => _VeltrixAppState();
}

class _VeltrixAppState extends State<VeltrixApp> {
  late final AppServices _services;
  late final SessionController _session;
  final ValueNotifier<bool> _seenOnboarding = ValueNotifier<bool>(true);

  /// Real boot progress (0..1) painted by the launch overlay's trace ring and bar.
  final ValueNotifier<double> _bootProgress = ValueNotifier<double>(0);

  bool _ready = false;
  bool _overlayRemoved = false;

  @override
  void initState() {
    super.initState();
    _services = widget.services ?? AppServices.create();
    _session = SessionController(_services);
    _boot();
  }

  @override
  void dispose() {
    _bootProgress.dispose();
    _seenOnboarding.dispose();
    _session.dispose();
    super.dispose();
  }

  Future<void> _boot() async {
    final watch = Stopwatch()..start();
    _bootProgress.value = 0.12;
    try {
      await Future.wait<void>([
        _services.boot(),
        _services.hasSeenOnboarding().then((seen) {
          _seenOnboarding.value = seen;
        }),
      ]);
    } catch (_) {
      // Boot issues fall back to defaults (fresh install / welcome screen).
    }
    // Theme + backend are restored; next comes the real session from Supabase.
    if (!mounted) return;
    _bootProgress.value = 0.58;
    // The session can only be read once the backend has restored it.
    await _session.refresh();
    if (!mounted) return;
    _bootProgress.value = 0.9;
    // Hold until the intro sequence has read as a complete animation, but
    // never past real boot: a slow boot simply keeps the ring spinning.
    const minSplash = Duration(milliseconds: 1000);
    final remaining = minSplash - watch.elapsed;
    if (remaining > Duration.zero) {
      await Future<void>.delayed(remaining);
    }
    if (!mounted) return;
    _bootProgress.value = 1.0;
    setState(() => _ready = true);
  }

  @override
  Widget build(BuildContext context) {
    // AppScope must sit ABOVE MaterialApp so that pushed routes (which live
    // under the Navigator, not under `home`) can still read it.
    return AppScope(
      services: _services,
      session: _session,
      seenOnboarding: _seenOnboarding,
      child: ListenableBuilder(
      listenable: _services.theme,
      builder: (context, _) {
        return MaterialApp(
          title: 'VELTRIX',
          debugShowCheckedModeBanner: false,
          theme: buildAppTheme(AppColors.porcelain),
          darkTheme: buildAppTheme(AppColors.midnight),
          themeMode: _services.theme.themeMode,
          themeAnimationDuration: const Duration(milliseconds: 320),
          themeAnimationCurve: Motion.standard,
          builder: (context, child) {
            final isDark = Theme.of(context).brightness == Brightness.dark;
            final bg = Theme.of(context).scaffoldBackgroundColor;
            // Keep the "follow system" preference in sync with the OS.
            _services.theme.syncSystemBrightness(
              MediaQuery.platformBrightnessOf(context),
            );
            return AnnotatedRegion<SystemUiOverlayStyle>(
              value: SystemUiOverlayStyle(
                statusBarColor: Colors.transparent,
                statusBarIconBrightness: isDark ? Brightness.light : Brightness.dark,
                statusBarBrightness: isDark ? Brightness.dark : Brightness.light,
                systemNavigationBarColor: bg,
                systemNavigationBarIconBrightness:
                    isDark ? Brightness.light : Brightness.dark,
                systemNavigationBarDividerColor: Colors.transparent,
              ),
              child: child ?? const SizedBox.shrink(),
            );
          },
          home: Builder(builder: _buildRoot),
        );
      },
      ),
    );
  }

  Widget _buildRoot(BuildContext context) {
    final showOverlay = !_overlayRemoved;
    return Stack(
      fit: StackFit.expand,
      children: [
        if (_ready) const _ContentEntrance(child: _Gate()),
        if (showOverlay)
          IgnorePointer(
            ignoring: _ready,
            child: LaunchOverlay(
              progress: _bootProgress,
              ready: _ready,
              onFinished: () {
                if (mounted && !_overlayRemoved) {
                  setState(() => _overlayRemoved = true);
                }
              },
            ),
          ),
      ],
    );
  }
}

/// Fades and lifts the first screen in behind the launch overlay's exit zoom,
/// so the hand-off reads as one continuous motion rather than a cut.
class _ContentEntrance extends StatefulWidget {
  const _ContentEntrance({required this.child});

  final Widget child;

  @override
  State<_ContentEntrance> createState() => _ContentEntranceState();
}

class _ContentEntranceState extends State<_ContentEntrance>
    with SingleTickerProviderStateMixin {
  late final AnimationController _c;

  @override
  void initState() {
    super.initState();
    _c = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 680),
    )..forward();
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final reduce = MediaQuery.maybeOf(context)?.disableAnimations ?? false;
    if (reduce) return widget.child;
    return AnimatedBuilder(
      animation: _c,
      builder: (context, child) {
        final t = Curves.easeOutCubic.transform(_c.value);
        return Opacity(
          opacity: t.clamp(0.0, 1.0),
          child: Transform.translate(
            offset: Offset(0, (1 - t) * 14),
            child: Transform.scale(
              scale: 0.985 + 0.015 * t,
              child: child,
            ),
          ),
        );
      },
      child: widget.child,
    );
  }
}

/// Chooses the destination for the current auth + onboarding state and
/// cross-fades between them.
class _Gate extends StatelessWidget {
  const _Gate();

  @override
  Widget build(BuildContext context) {
    final scope = AppScope.read(context);
    return ListenableBuilder(
      listenable: Listenable.merge([scope.session, scope.seenOnboarding]),
      builder: (context, _) {
        final Widget child;
        if (scope.session.isSignedIn) {
          child = const MainShell(key: ValueKey('shell'));
        } else if (!scope.seenOnboarding.value) {
          child = const OnboardingScreen(key: ValueKey('onboarding'));
        } else {
          child = const WelcomeScreen(key: ValueKey('welcome'));
        }
        final reduce = MediaQuery.maybeOf(context)?.disableAnimations ?? false;
        return AnimatedSwitcher(
          duration: Duration(milliseconds: reduce ? 0 : 420),
          reverseDuration: Duration(milliseconds: reduce ? 0 : 300),
          switchInCurve: Curves.easeOutCubic,
          switchOutCurve: Curves.easeInCubic,
          transitionBuilder: (child, animation) {
            if (reduce) return child;
            return FadeTransition(
              opacity: animation,
              child: SlideTransition(
                position: Tween<Offset>(
                  begin: const Offset(0, 0.018),
                  end: Offset.zero,
                ).animate(animation),
                child: child,
              ),
            );
          },
          layoutBuilder: (currentChild, previousChildren) {
            return Stack(
              fit: StackFit.expand,
              children: [
                ...previousChildren,
                if (currentChild != null) currentChild,
              ],
            );
          },
          child: child,
        );
      },
    );
  }
}
