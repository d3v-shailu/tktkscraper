import 'dart:ui' as ui;

import 'package:flutter/material.dart';

import '../config/performance.dart';
import '../theme/app_theme.dart';

/// Frosted-glass bottom sheet with a grabber, title, optional subtitle, a
/// scrollable body and an optional pinned footer. Slides up with a soft scrim
/// fade, and lifts above the keyboard when a text field inside is focused.
Future<T?> showGlassSheet<T>({
  required BuildContext context,
  String? title,
  String? subtitle,
  required WidgetBuilder builder,
  WidgetBuilder? footer,
}) {
  final reduce = MediaQuery.of(context).disableAnimations;
  return showGeneralDialog<T>(
    context: context,
    barrierDismissible: true,
    barrierLabel: 'Close',
    barrierColor: const Color(0xFF0A0A0B).withValues(alpha: 0.55),
    transitionDuration: Duration(milliseconds: reduce ? 0 : 300),
    pageBuilder: (ctx, _, __) => const SizedBox.shrink(),
    transitionBuilder: (ctx, animation, _, __) {
      final curved = CurvedAnimation(
        parent: animation,
        curve: Curves.easeOutCubic,
        reverseCurve: Curves.easeInCubic,
      );
      return _GlassSheetBody(
        animation: curved,
        title: title,
        subtitle: subtitle,
        builder: builder,
        footer: footer,
      );
    },
  );
}

class _GlassSheetBody extends StatelessWidget {
  const _GlassSheetBody({
    required this.animation,
    required this.title,
    required this.subtitle,
    required this.builder,
    required this.footer,
  });

  final Animation<double> animation;
  final String? title;
  final String? subtitle;
  final WidgetBuilder builder;
  final WidgetBuilder? footer;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final mq = MediaQuery.of(context);
    final slide = Tween<Offset>(begin: const Offset(0, 0.12), end: Offset.zero)
        .animate(CurvedAnimation(parent: animation, curve: Curves.easeOutCubic));
    return AnimatedBuilder(
      animation: animation,
      builder: (context, child) {
        return Opacity(
          opacity: animation.value.clamp(0.0, 1.0),
          child: Transform.translate(
            offset: Offset(0, (1 - animation.value) * 56),
            child: child,
          ),
        );
      },
      child: Align(
        alignment: Alignment.bottomCenter,
        child: Padding(
          padding: EdgeInsets.only(bottom: mq.viewInsets.bottom),
          child: ConstrainedBox(
            constraints: BoxConstraints(
              maxWidth: 560,
              maxHeight: mq.size.height * 0.88,
            ),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 8),
              child: SlideTransition(
                position: slide,
                child: ClipRRect(
                  borderRadius: const BorderRadius.vertical(top: Radius.circular(28)),
                  child: _maybeBlur(
                    child: Container(
                      decoration: BoxDecoration(
                        color: c.dark
                            ? c.surface.withValues(alpha: 0.94)
                            : Colors.white.withValues(alpha: 0.94),
                        borderRadius:
                            const BorderRadius.vertical(top: Radius.circular(28)),
                        border: Border.all(color: c.glassBorder, width: 1),
                      ),
                      child: Material(
                        color: Colors.transparent,
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Padding(
                              padding: const EdgeInsets.only(top: 10, bottom: 2),
                              child: Container(
                                width: 40,
                                height: 4,
                                decoration: BoxDecoration(
                                  color: c.faint.withValues(alpha: 0.5),
                                  borderRadius: BorderRadius.circular(2),
                                ),
                              ),
                            ),
                            Padding(
                              padding: const EdgeInsets.fromLTRB(20, 10, 14, 8),
                              child: Row(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        if (title != null)
                                          Text(
                                            title!,
                                            style: context.tt.titleLarge
                                                ?.copyWith(fontSize: 19, letterSpacing: -0.3),
                                          ),
                                        if (subtitle != null) ...[
                                          const SizedBox(height: 3),
                                          Text(
                                            subtitle!,
                                            style: TextStyle(
                                              color: c.muted,
                                              fontSize: 12.5,
                                              height: 1.4,
                                              fontWeight: FontWeight.w500,
                                              fontFamily: 'Manrope',
                                            ),
                                          ),
                                        ],
                                      ],
                                    ),
                                  ),
                                  const SizedBox(width: 12),
                                  Semantics(
                                    button: true,
                                    label: 'Close',
                                    child: GestureDetector(
                                      onTap: () => Navigator.of(context).maybePop(),
                                      child: Container(
                                        width: 34,
                                        height: 34,
                                        alignment: Alignment.center,
                                        decoration: BoxDecoration(
                                          color: c.surface2,
                                          shape: BoxShape.circle,
                                          border: Border.all(color: c.border),
                                        ),
                                        child: Icon(Icons.close_rounded, size: 17, color: c.muted),
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            Flexible(
                              child: SingleChildScrollView(
                                padding: const EdgeInsets.fromLTRB(20, 8, 20, 24),
                                keyboardDismissBehavior:
                                    ScrollViewKeyboardDismissBehavior.onDrag,
                                child: builder(context),
                              ),
                            ),
                            if (footer != null)
                              Container(
                                width: double.infinity,
                                padding: EdgeInsets.fromLTRB(
                                  20,
                                  12,
                                  20,
                                  12 + mq.viewPadding.bottom.clamp(0, 24),
                                ),
                                decoration: BoxDecoration(
                                  border: Border(top: BorderSide(color: c.border)),
                                ),
                                child: footer!(context),
                              ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Skips the live backdrop blur on low-end devices.
Widget _maybeBlur({required Widget child}) {
  if (PerformancePolicy.lowEnd) return child;
  return BackdropFilter(
    filter: ui.ImageFilter.blur(sigmaX: 26, sigmaY: 26),
    child: child,
  );
}

/// Destructive (or neutral) confirmation dialog. Resolves to `true` when the
/// confirm button is pressed.
Future<bool> showConfirmDialog({
  required BuildContext context,
  required String title,
  required String message,
  required String confirmLabel,
  String cancelLabel = 'Cancel',
  bool destructive = true,
}) async {
  final reduce = MediaQuery.of(context).disableAnimations;
  final result = await showGeneralDialog<bool>(
    context: context,
    barrierDismissible: true,
    barrierLabel: 'Cancel',
    barrierColor: const Color(0xFF0A0A0B).withValues(alpha: 0.6),
    transitionDuration: Duration(milliseconds: reduce ? 0 : 220),
    pageBuilder: (ctx, _, __) => const SizedBox.shrink(),
    transitionBuilder: (ctx, animation, _, __) {
      final curve = CurvedAnimation(parent: animation, curve: Curves.easeOutBack);
      return FadeTransition(
        opacity: animation,
        child: ScaleTransition(
          scale: Tween<double>(begin: 0.9, end: 1).animate(curve),
          child: _ConfirmBody(
            title: title,
            message: message,
            confirmLabel: confirmLabel,
            cancelLabel: cancelLabel,
            destructive: destructive,
          ),
        ),
      );
    },
  );
  return result ?? false;
}

class _ConfirmBody extends StatelessWidget {
  const _ConfirmBody({
    required this.title,
    required this.message,
    required this.confirmLabel,
    required this.cancelLabel,
    required this.destructive,
  });

  final String title;
  final String message;
  final String confirmLabel;
  final String cancelLabel;
  final bool destructive;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final accent = destructive ? c.err : c.gold;
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 380),
          child: Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              color: c.surface,
              borderRadius: BorderRadius.circular(Rd.l),
              border: Border.all(color: c.border),
              boxShadow: [
                BoxShadow(
                  color: c.shadow.withValues(alpha: c.dark ? 0.5 : 0.16),
                  blurRadius: 40,
                  offset: const Offset(0, 18),
                ),
              ],
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Container(
                      width: 38,
                      height: 38,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        color: accent.withValues(alpha: 0.12),
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: accent.withValues(alpha: 0.25)),
                      ),
                      child: Icon(
                        destructive
                            ? Icons.warning_amber_rounded
                            : Icons.help_outline_rounded,
                        size: 19,
                        color: accent,
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Text(
                        title,
                        style: context.tt.titleLarge?.copyWith(fontSize: 17.5),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Text(
                  message,
                  style: TextStyle(
                    color: c.muted,
                    fontSize: 13.5,
                    height: 1.5,
                    fontWeight: FontWeight.w500,
                    fontFamily: 'Manrope',
                  ),
                ),
                const SizedBox(height: 18),
                Row(
                  children: [
                    Expanded(
                      child: SizedBox(
                        height: 46,
                        child: TextButton(
                          onPressed: () => Navigator.of(context).pop(false),
                          style: TextButton.styleFrom(
                            backgroundColor: c.surface2,
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(Rd.s),
                              side: BorderSide(color: c.border),
                            ),
                          ),
                          child: Text(
                            cancelLabel,
                            style: TextStyle(
                              color: c.text,
                              fontWeight: FontWeight.w700,
                              fontFamily: 'Manrope',
                              fontSize: 14,
                            ),
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: SizedBox(
                        height: 46,
                        child: DecoratedBox(
                          decoration: BoxDecoration(
                            color: accent,
                            borderRadius: BorderRadius.circular(Rd.s),
                            boxShadow: [
                              BoxShadow(
                                color: accent.withValues(alpha: 0.32),
                                blurRadius: 14,
                                offset: const Offset(0, 6),
                              ),
                            ],
                          ),
                          child: TextButton(
                            onPressed: () => Navigator.of(context).pop(true),
                            style: TextButton.styleFrom(
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(Rd.s),
                              ),
                            ),
                            child: Text(
                              confirmLabel,
                              style: TextStyle(
                                color: accent == c.gold ? c.onGold : Colors.white,
                                fontWeight: FontWeight.w700,
                                fontFamily: 'Manrope',
                                fontSize: 14,
                              ),
                            ),
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
