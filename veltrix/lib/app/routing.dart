import 'package:flutter/material.dart';

/// Shared page transition for pushed screens: a soft fade combined with a
/// short horizontal + upward glide. Respects the OS reduced-motion setting.
Route<T> appRoute<T>(WidgetBuilder builder, {bool fullscreenDialog = false}) {
  return PageRouteBuilder<T>(
    fullscreenDialog: fullscreenDialog,
    transitionDuration: const Duration(milliseconds: 380),
    reverseTransitionDuration: const Duration(milliseconds: 280),
    pageBuilder: (context, animation, secondaryAnimation) => builder(context),
    transitionsBuilder: (context, animation, secondaryAnimation, child) {
      final reduce = MediaQuery.of(context).disableAnimations;
      if (reduce) return child;
      final curved = CurvedAnimation(
        parent: animation,
        curve: Curves.easeOutCubic,
        reverseCurve: Curves.easeInCubic,
      );
      final slide = Tween<Offset>(
        begin: const Offset(0.075, 0.02),
        end: Offset.zero,
      ).animate(curved);
      final fade = Tween<double>(begin: 0, end: 1).animate(
        CurvedAnimation(
          parent: animation,
          curve: const Interval(0.0, 0.68, curve: Curves.easeOut),
        ),
      );
      final scale = Tween<double>(begin: 0.985, end: 1).animate(
        CurvedAnimation(
          parent: animation,
          curve: const Interval(0.0, 0.9, curve: Curves.easeOutCubic),
        ),
      );
      // The screen underneath recedes slightly and dims as the new one lands,
      // which reads as depth rather than a flat horizontal swap.
      final exit = CurvedAnimation(
        parent: secondaryAnimation,
        curve: Curves.easeOutCubic,
      );
      final exitScale = Tween<double>(begin: 1, end: 0.985).animate(exit);
      final exitDim = Tween<double>(begin: 1, end: 0.92).animate(exit);
      return FadeTransition(
        opacity: fade,
        child: SlideTransition(
          position: slide,
          child: SlideTransition(
            position: Tween<Offset>(
              begin: Offset.zero,
              end: const Offset(-0.035, 0),
            ).animate(exit),
            child: ScaleTransition(
              scale: exitScale,
              child: FadeTransition(
                opacity: exitDim,
                child: ScaleTransition(scale: scale, child: child),
              ),
            ),
          ),
        ),
      );
    },
  );
}

Future<T?> pushScreen<T>(BuildContext context, WidgetBuilder builder) {
  return Navigator.of(context).push<T>(appRoute<T>(builder));
}

/// Returns to the very first route (the session gate), which then shows the
/// right destination for the new auth state.
void popToRoot(BuildContext context) {
  Navigator.of(context).popUntil((route) => route.isFirst);
}
