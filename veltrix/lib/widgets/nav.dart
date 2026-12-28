import 'package:flutter/material.dart';

import '../app/routing.dart';
import '../config/env.dart';
import '../screens/about_screen.dart';
import '../screens/account_screen.dart';
import '../screens/activity_screen.dart';
import '../screens/connections_screen.dart';
import '../screens/settings_screen.dart';
import '../state/app_scope.dart';
import '../theme/app_theme.dart';
import 'animations.dart';
import 'feedback.dart';
import 'forms.dart';
import 'headers.dart';
import 'sheets.dart';

class NavDestination {
  const NavDestination({
    required this.label,
    required this.icon,
    required this.activeIcon,
  });
  final String label;
  final IconData icon;
  final IconData activeIcon;
}

const List<NavDestination> kDestinations = [
  NavDestination(label: 'Home', icon: Icons.grid_view_rounded, activeIcon: Icons.grid_view_rounded),
  NavDestination(label: 'Content', icon: Icons.video_library_outlined, activeIcon: Icons.video_library_rounded),
  NavDestination(label: 'Calendar', icon: Icons.calendar_month_outlined, activeIcon: Icons.calendar_month_rounded),
  NavDestination(label: 'Brands', icon: Icons.storefront_outlined, activeIcon: Icons.storefront_rounded),
  NavDestination(label: 'More', icon: Icons.more_horiz_rounded, activeIcon: Icons.more_horiz_rounded),
];

/// Floating glass pill navigation bar with a single selection capsule that
/// glides between destinations, springy icons and animated labels.
class AppBottomNav extends StatelessWidget {
  const AppBottomNav({super.key, required this.index, required this.onSelect});

  final int index;
  final ValueChanged<int> onSelect;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final bottom = MediaQuery.paddingOf(context).bottom;
    final reduce = MediaQuery.of(context).disableAnimations;
    final count = kDestinations.length;
    return Padding(
      padding: EdgeInsets.fromLTRB(Sp.m, 4, Sp.m, bottom > 0 ? bottom + 4 : Sp.s),
      child: DecoratedBox(
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(Rd.xl),
          boxShadow: [
            BoxShadow(
              color: c.shadow.withValues(alpha: c.dark ? 0.45 : 0.12),
              blurRadius: 26,
              offset: const Offset(0, 10),
            ),
            BoxShadow(
              color: c.shadow.withValues(alpha: c.dark ? 0.25 : 0.04),
              blurRadius: 6,
              offset: const Offset(0, 2),
            ),
          ],
        ),
        child: Container(
          height: 64,
          decoration: BoxDecoration(
            color: c.surface,
            borderRadius: BorderRadius.circular(Rd.xl),
            border: Border.all(color: c.border),
          ),
          child: Stack(
            children: [
              // Sliding selection capsule.
              AnimatedAlign(
                duration: reduce ? Duration.zero : const Duration(milliseconds: 340),
                curve: Curves.easeOutCubic,
                alignment: Alignment(
                  count == 1 ? 0 : -1 + 2 * index / (count - 1),
                  0,
                ),
                child: FractionallySizedBox(
                  widthFactor: 1 / count,
                  heightFactor: 1,
                  child: Padding(
                    padding: const EdgeInsets.all(6),
                    child: DecoratedBox(
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(Rd.l),
                        gradient: LinearGradient(
                          begin: Alignment.topLeft,
                          end: Alignment.bottomRight,
                          colors: [
                            c.accent.withValues(alpha: c.dark ? 0.22 : 0.13),
                            c.accentViolet.withValues(alpha: c.dark ? 0.20 : 0.12),
                          ],
                        ),
                        border: Border.all(
                          color: c.accent.withValues(alpha: c.dark ? 0.32 : 0.20),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
              Row(
                children: [
                  for (var i = 0; i < count; i++)
                    Expanded(
                      child: _NavItem(
                        destination: kDestinations[i],
                        selected: i == index,
                        onTap: () => onSelect(i),
                      ),
                    ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _NavItem extends StatelessWidget {
  const _NavItem({required this.destination, required this.selected, required this.onTap});

  final NavDestination destination;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final reduce = MediaQuery.of(context).disableAnimations;
    return Semantics(
      button: true,
      selected: selected,
      label: destination.label,
      child: PressableScale(
        onTap: onTap,
        scale: 0.9,
        haptic: true,
        child: SizedBox(
          height: 64,
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              AnimatedScale(
                scale: selected ? 1.08 : 1.0,
                duration: reduce ? Duration.zero : const Duration(milliseconds: 260),
                curve: Curves.easeOutBack,
                child: AnimatedSwitcher(
                  duration: reduce ? Duration.zero : const Duration(milliseconds: 200),
                  switchInCurve: Curves.easeOutCubic,
                  transitionBuilder: (child, anim) => FadeTransition(
                    opacity: anim,
                    child: ScaleTransition(
                      scale: Tween<double>(begin: 0.78, end: 1).animate(anim),
                      child: child,
                    ),
                  ),
                  child: Icon(
                    selected ? destination.activeIcon : destination.icon,
                    key: ValueKey(selected),
                    size: 22,
                    color: selected ? c.accent : c.muted,
                  ),
                ),
              ),
              const SizedBox(height: 4),
              AnimatedDefaultTextStyle(
                duration: reduce ? Duration.zero : const Duration(milliseconds: 220),
                curve: Curves.easeOutCubic,
                style: TextStyle(
                  color: selected ? c.accent : c.muted,
                  fontSize: 10.5,
                  fontWeight: selected ? FontWeight.w800 : FontWeight.w600,
                  letterSpacing: selected ? 0.1 : 0,
                  height: 1.1,
                  fontFamily: 'Manrope',
                ),
                child: Text(destination.label, maxLines: 1),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Navigation drawer shown on the Dashboard tab.
class AppDrawer extends StatelessWidget {
  const AppDrawer({super.key, required this.onSelectTab});

  /// Called after the drawer closes with the tab index to focus.
  final ValueChanged<int> onSelectTab;

  Future<void> _afterClose(BuildContext context, VoidCallback action) async {
    Navigator.of(context).pop();
    await Future<void>.delayed(const Duration(milliseconds: 180));
    action();
  }

  Future<void> _confirmSignOut(BuildContext context) async {
    final session = AppScope.read(context).session;
    final ok = await showConfirmDialog(
      context: context,
      title: 'Sign out?',
      message: 'You will need to sign in again to manage your queue and brands.',
      confirmLabel: 'Sign out',
    );
    if (!ok || !context.mounted) return;
    Navigator.of(context).pop();
    await Future<void>.delayed(const Duration(milliseconds: 180));
    try {
      await session.signOut();
    } catch (_) {
      // Session is cleared locally even if the network call fails.
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final scope = AppScope.read(context);
    final width = MediaQuery.sizeOf(context).width;
    final panelWidth = width * 0.86 > 320 ? 320.0 : width * 0.86;
    final email = scope.session.email;
    final displayName = email != null && email.contains('@')
        ? email.split('@').first
        : (email ?? 'Not signed in');

    return Drawer(
      width: panelWidth,
      backgroundColor: c.surface,
      surfaceTintColor: Colors.transparent,
      elevation: 0,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.horizontal(right: Radius.circular(Rd.xl)),
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        children: [
          // Header band.
          ClipRRect(
            borderRadius: const BorderRadius.vertical(bottom: Radius.circular(Rd.xl)),
            child: Stack(
              children: [
                Positioned.fill(child: DecoratedBox(decoration: BoxDecoration(gradient: navyHeroGradient(c)))),
                Positioned(
                  top: -70,
                  right: -50,
                  child: DriftOrb(size: 190, color: c.accentCyan, opacity: 0.45, drift: 8),
                ),
                Positioned(
                  bottom: -80,
                  left: -50,
                  child: DriftOrb(size: 170, color: c.accentBlue, opacity: 0.4, drift: 8),
                ),
                SafeArea(
                  bottom: false,
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(Sp.l, Sp.m, Sp.s, Sp.l),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            const Logo(size: 40),
                            const SizedBox(width: 10),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  const Text(
                                    'VELTRIX',
                                    style: TextStyle(
                                      color: Colors.white,
                                      fontSize: 15,
                                      fontWeight: FontWeight.w800,
                                      letterSpacing: 2.4,
                                      fontFamily: 'Manrope',
                                    ),
                                  ),
                                  Text(
                                    AppConfig.tagline,
                                    style: TextStyle(
                                      color: Colors.white.withValues(alpha: 0.72),
                                      fontSize: 11,
                                      fontWeight: FontWeight.w600,
                                      fontFamily: 'Manrope',
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            HeaderIconButton(
                              icon: Icons.close_rounded,
                              label: 'Close navigation',
                              color: Colors.white,
                              onPressed: () => Navigator.of(context).pop(),
                            ),
                          ],
                        ),
                        const SizedBox(height: Sp.l),
                        Container(
                          padding: const EdgeInsets.all(10),
                          decoration: BoxDecoration(
                            color: Colors.white.withValues(alpha: 0.1),
                            borderRadius: BorderRadius.circular(Rd.m),
                            border: Border.all(color: Colors.white.withValues(alpha: 0.16)),
                          ),
                          child: Row(
                            children: [
                              Avatar(name: displayName, size: 38, ring: false),
                              const SizedBox(width: 10),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      displayName,
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: const TextStyle(
                                        color: Colors.white,
                                        fontSize: 13.5,
                                        fontWeight: FontWeight.w700,
                                        fontFamily: 'Manrope',
                                      ),
                                    ),
                                    Text(
                                      email ?? 'Not signed in',
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: TextStyle(
                                        color: Colors.white.withValues(alpha: 0.72),
                                        fontSize: 11,
                                        fontWeight: FontWeight.w500,
                                        fontFamily: 'Manrope',
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              if (!scope.services.isLive)
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 3),
                                  decoration: BoxDecoration(
                                    color: Colors.white.withValues(alpha: 0.16),
                                    borderRadius: BorderRadius.circular(Rd.pill),
                                  ),
                                  child: const Text(
                                    'OFFLINE',
                                    style: TextStyle(
                                      color: Colors.white,
                                      fontSize: 9,
                                      fontWeight: FontWeight.w800,
                                      letterSpacing: 0.8,
                                      fontFamily: 'Manrope',
                                    ),
                                  ),
                                ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
          Expanded(
            child: ListView(
              padding: const EdgeInsets.fromLTRB(Sp.m, Sp.m, Sp.m, Sp.l),
              children: [
                _group(context, 'CONTENT', [
                  _DrawerLink(
                    icon: Icons.grid_view_rounded,
                    label: 'Dashboard',
                    onTap: () => _afterClose(context, () => onSelectTab(0)),
                  ),
                  _DrawerLink(
                    icon: Icons.video_library_rounded,
                    label: 'Content Library',
                    onTap: () => _afterClose(context, () => onSelectTab(1)),
                  ),
                  _DrawerLink(
                    icon: Icons.calendar_month_rounded,
                    label: 'Calendar',
                    onTap: () => _afterClose(context, () => onSelectTab(2)),
                  ),
                  _DrawerLink(
                    icon: Icons.storefront_rounded,
                    label: 'Brands',
                    onTap: () => _afterClose(context, () => onSelectTab(3)),
                  ),
                ]),
                _group(context, 'AUTOMATION', [
                  _DrawerLink(
                    icon: Icons.tune_rounded,
                    label: 'Automation Control',
                    onTap: () => _afterClose(
                      context,
                      () => pushScreen<void>(context, (_) => const SettingsScreen()),
                    ),
                  ),
                  _DrawerLink(
                    icon: Icons.auto_awesome_rounded,
                    label: 'AI Studio',
                    onTap: () => _afterClose(
                      context,
                      () => pushScreen<void>(context, (_) => const SettingsScreen(focusAi: true)),
                    ),
                  ),
                  _DrawerLink(
                    icon: Icons.link_rounded,
                    label: 'Platform Connections',
                    onTap: () => _afterClose(
                      context,
                      () => pushScreen<void>(context, (_) => const ConnectionsScreen()),
                    ),
                  ),
                  _DrawerLink(
                    icon: Icons.receipt_long_rounded,
                    label: 'Activity Logs',
                    onTap: () => _afterClose(
                      context,
                      () => pushScreen<void>(context, (_) => const ActivityScreen()),
                    ),
                  ),
                ]),
                _group(context, 'INSIGHTS', [
                  _DrawerLink(
                    icon: Icons.notifications_rounded,
                    label: 'Notifications',
                    onTap: () => _afterClose(
                      context,
                      () => pushScreen<void>(context, (_) => const ActivityScreen()),
                    ),
                  ),
                  _DrawerLink(
                    icon: Icons.insights_rounded,
                    label: 'Analytics',
                    onTap: () => _afterClose(context, () => onSelectTab(2)),
                  ),
                ]),
                _group(context, 'ACCOUNT', [
                  _DrawerLink(
                    icon: Icons.person_rounded,
                    label: 'My Profile',
                    onTap: () => _afterClose(
                      context,
                      () => pushScreen<void>(context, (_) => const AccountScreen()),
                    ),
                  ),
                  _DrawerLink(
                    icon: Icons.settings_rounded,
                    label: 'Settings',
                    onTap: () => _afterClose(
                      context,
                      () => pushScreen<void>(context, (_) => const SettingsScreen()),
                    ),
                  ),
                  _DrawerLink(
                    icon: Icons.help_rounded,
                    label: 'Help & Support',
                    onTap: () => _afterClose(
                      context,
                      () => pushScreen<void>(context, (_) => const AboutScreen()),
                    ),
                  ),
                  _DrawerLink(
                    icon: Icons.info_rounded,
                    label: 'About VELTRIX',
                    onTap: () => _afterClose(
                      context,
                      () => pushScreen<void>(context, (_) => const AboutScreen()),
                    ),
                  ),
                ]),
                const SizedBox(height: 6),
                _DrawerLink(
                  icon: Icons.logout_rounded,
                  label: 'Sign Out',
                  color: c.err,
                  onTap: () => _confirmSignOut(context),
                ),
                Padding(
                  padding: const EdgeInsets.fromLTRB(12, Sp.l, 12, 0),
                  child: Text(
                    'Bring your own keys · v${AppConfig.appVersion}',
                    style: TextStyle(
                      color: c.faint,
                      fontSize: 11,
                      fontWeight: FontWeight.w600,
                      fontFamily: 'Manrope',
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _group(BuildContext context, String title, List<Widget> children) {
    final c = context.c;
    return Padding(
      padding: const EdgeInsets.only(bottom: Sp.m),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(12, 6, 12, 6),
            child: Text(
              title,
              style: TextStyle(
                color: c.faint,
                fontSize: 10,
                fontWeight: FontWeight.w800,
                letterSpacing: 1.4,
                fontFamily: 'Manrope',
              ),
            ),
          ),
          ...children,
        ],
      ),
    );
  }
}

class _DrawerLink extends StatelessWidget {
  const _DrawerLink({
    required this.icon,
    required this.label,
    required this.onTap,
    this.color,
  });

  final IconData icon;
  final String label;
  final VoidCallback onTap;
  final Color? color;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final tint = color ?? c.text;
    return PressableScale(
      onTap: onTap,
      scale: 0.985,
      haptic: true,
      child: SizedBox(
        height: 44,
        child: Row(
          children: [
            SizedBox(
              width: 34,
              child: Icon(icon, size: 18, color: color ?? c.muted),
            ),
            Expanded(
              child: Text(
                label,
                style: TextStyle(
                  color: tint,
                  fontSize: 13.5,
                  fontWeight: FontWeight.w600,
                  fontFamily: 'Manrope',
                ),
              ),
            ),
            Icon(Icons.chevron_right_rounded, size: 16, color: color ?? c.faint),
          ],
        ),
      ),
    );
  }
}
