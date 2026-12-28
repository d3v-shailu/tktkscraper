import 'package:flutter/material.dart';

import '../theme/app_theme.dart';
import '../widgets/nav.dart';
import 'brands_screen.dart';
import 'calendar_screen.dart';
import 'home_screen.dart';
import 'more_screen.dart';
import 'queue_screen.dart';

/// Root shell for the signed-in app: keeps all five tabs alive (so scroll
/// positions, searches and loaded pages survive switches) and animates the
/// newly selected tab in with a soft fade + rise while the bottom nav capsule
/// glides across.
class MainShell extends StatefulWidget {
  const MainShell({super.key});

  @override
  State<MainShell> createState() => _MainShellState();
}

class _MainShellState extends State<MainShell> {
  int _index = 0;
  int _direction = 1;

  void _select(int i) {
    if (i == _index || i < 0 || i >= kDestinations.length) return;
    FocusManager.instance.primaryFocus?.unfocus();
    setState(() {
      _direction = i > _index ? 1 : -1;
      _index = i;
    });
  }

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final pages = <Widget>[
      HomeScreen(active: _index == 0, onSelectTab: _select),
      QueueScreen(active: _index == 1),
      CalendarScreen(active: _index == 2),
      BrandsScreen(active: _index == 3),
      MoreScreen(active: _index == 4),
    ];

    return PopScope(
      canPop: _index == 0,
      onPopInvokedWithResult: (didPop, result) {
        if (!didPop && _index != 0) _select(0);
      },
      child: Scaffold(
        backgroundColor: c.bg,
        body: Stack(
          fit: StackFit.expand,
          children: [
            for (var i = 0; i < pages.length; i++)
              Offstage(
                offstage: i != _index,
                child: TickerMode(
                  enabled: i == _index,
                  child: _TabTransition(
                    active: i == _index,
                    direction: _direction,
                    child: pages[i],
                  ),
                ),
              ),
          ],
        ),
        bottomNavigationBar: AppBottomNav(index: _index, onSelect: _select),
      ),
    );
  }
}

class _TabTransition extends StatefulWidget {
  const _TabTransition({
    required this.active,
    required this.child,
    this.direction = 1,
  });

  final bool active;
  final int direction;
  final Widget child;

  @override
  State<_TabTransition> createState() => _TabTransitionState();
}

class _TabTransitionState extends State<_TabTransition>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;
  late final CurvedAnimation _curve;
  late final Animation<double> _fade;
  late final Animation<double> _scale;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 340),
      value: 1,
    );
    _curve = CurvedAnimation(parent: _controller, curve: Curves.easeOutCubic);
    _fade = Tween<double>(begin: 0, end: 1).animate(
      CurvedAnimation(
        parent: _controller,
        curve: const Interval(0.0, 0.72, curve: Curves.easeOut),
      ),
    );
    _scale = Tween<double>(begin: 0.985, end: 1).animate(
      CurvedAnimation(
        parent: _controller,
        curve: const Interval(0.0, 0.85, curve: Curves.easeOutCubic),
      ),
    );
  }

  @override
  void didUpdateWidget(covariant _TabTransition oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.active && !oldWidget.active) {
      final reduce = MediaQuery.maybeOf(context)?.disableAnimations ?? false;
      if (reduce) {
        _controller.value = 1;
      } else {
        _controller.forward(from: 0);
      }
    }
  }

  @override
  void dispose() {
    _curve.dispose();
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    // Slides in from the direction of travel: forward tabs rise from the right,
    // backward tabs from the left — reads as a horizontal pager motion.
    final slide = Tween<Offset>(
      begin: Offset(0.055 * widget.direction, 0.012),
      end: Offset.zero,
    ).animate(_curve);
    return FadeTransition(
      opacity: _fade,
      child: SlideTransition(
        position: slide,
        child: ScaleTransition(scale: _scale, child: widget.child),
      ),
    );
  }
}
