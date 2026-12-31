import 'package:flutter/material.dart';

import '../app/routing.dart';
import '../config/env.dart';
import '../config/performance.dart';
import '../state/app_scope.dart';
import '../theme/app_theme.dart';
import '../widgets/animations.dart';
import '../widgets/common.dart';
import '../widgets/feedback.dart';
import '../widgets/forms.dart';
import '../widgets/headers.dart';
import '../widgets/sheets.dart';
import '../widgets/surfaces.dart';
import 'about_screen.dart';
import 'account_screen.dart';
import 'activity_screen.dart';
import 'alerts_screen.dart';
import 'clips_screen.dart';
import 'connections_screen.dart';
import 'insights_screen.dart';
import 'settings_screen.dart';

class MoreScreen extends StatefulWidget {
  const MoreScreen({super.key, required this.active});

  final bool active;

  @override
  State<MoreScreen> createState() => _MoreScreenState();
}

class _MoreScreenState extends State<MoreScreen> {
  Future<void> _setPerformance(String mode) async {
    await PerformancePolicy.setMode(context.app.store, mode);
    if (mounted) setState(() {});
  }

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final services = context.app;
    final session = context.session;

    return Scaffold(
      backgroundColor: c.bg,
      body: ListenableBuilder(
        listenable: Listenable.merge([services.theme, session]),
        builder: (context, _) {
          final isLive = services.isLive;
          final dark = services.theme.isDark;
          final followsSystem = services.theme.followsSystem;
          final selectedMode = followsSystem ? 'system' : dark ? 'dark' : 'light';
          final perfMode = PerformancePolicy.mode;
          final lowEnd = PerformancePolicy.lowEnd;
          return Column(
            children: [
              PageWidth(
                child: ScreenHero(
                  eyebrow: 'WORKSPACE',
                  title: 'More',
                  subtitle: 'Automation, appearance, account and support.',
                  padding: const EdgeInsets.fromLTRB(Sp.xl, 0, Sp.xl, Sp.l),
                  children: Row(
                    children: [
                      Expanded(
                        child: HeroStat(
                          label: 'Workspace',
                          value: isLive ? 'Live' : 'Not connected',
                          tone: isLive ? c.ok : c.warn,
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: HeroStat(
                          label: 'Appearance',
                          value: dark ? 'Dark' : 'Light',
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              Expanded(
                child: PageWidth(
                  child: ListView(
                    padding: const EdgeInsets.fromLTRB(Sp.l, Sp.l, Sp.l, Sp.xl),
                    children: [
                      // Status card.
                      AppCard(
                        padding: const EdgeInsets.all(14),
                        child: Row(
                          children: [
                            IconTile(
                              icon: isLive ? Icons.cloud_done_rounded : Icons.cloud_off_rounded,
                              color: isLive ? c.ok : c.warn,
                              size: 42,
                              radius: 13,
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    isLive
                                        ? 'Connected to your Supabase project'
                                        : 'Not connected - add your Supabase project',
                                    style: context.cardTitle.copyWith(fontSize: 14),
                                  ),
                                  const SizedBox(height: 2),
                                  Text(
                                    isLive
                                        ? 'Signed in as ${session.email ?? 'your account'}'
                                        : 'Writes are disabled until you connect a project.',
                                    maxLines: 2,
                                    overflow: TextOverflow.ellipsis,
                                    style: context.support.copyWith(color: c.muted, height: 1.4),
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(width: 8),
                            StatePill(
                              label: isLive ? 'Live' : 'Not connected',
                              color: isLive ? c.ok : c.warn,
                              dot: true,
                            ),
                          ],
                        ),
                      ),
                      // Automation.
                      const SectionTitle('Automation'),
                      AppCard(
                        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
                        child: Column(
                          children: [
                            _MoreRow(
                              icon: Icons.tune_rounded,
                              color: c.goldInk,
                              title: 'Automation control',
                              subtitle: 'Run now, scrape interval, worker health',
                              onTap: () => pushScreen<void>(
                                context,
                                (_) => const SettingsScreen(),
                              ),
                            ),
                            const Hairline(indent: 12, endIndent: 12),
                            _MoreRow(
                              icon: Icons.auto_awesome_rounded,
                              color: c.accentViolet,
                              title: 'AI studio',
                              subtitle: 'Provider, primary and fallback models',
                              onTap: () => pushScreen<void>(
                                context,
                                (_) => const SettingsScreen(focusAi: true),
                              ),
                            ),
                            const Hairline(indent: 12, endIndent: 12),
                            _MoreRow(
                              icon: Icons.content_cut_rounded,
                              color: c.goldInk,
                              title: 'Clip Studio',
                              subtitle: 'Turn long videos into 9:16 highlights',
                              onTap: () => pushScreen<void>(
                                context,
                                (_) => const ClipsScreen(),
                              ),
                            ),
                            const Hairline(indent: 12, endIndent: 12),
                            _MoreRow(
                              icon: Icons.insights_rounded,
                              color: c.goldInk,
                              title: 'Insights & analytics',
                              subtitle: 'Views, likes and engagement by platform',
                              onTap: () => pushScreen<void>(
                                context,
                                (_) => const InsightsScreen(),
                              ),
                            ),
                            const Hairline(indent: 12, endIndent: 12),
                            _MoreRow(
                              icon: Icons.link_rounded,
                              color: c.accentBlue,
                              title: 'Platform connections',
                              subtitle: 'YouTube, Meta, TikTok, Apify, AI keys',
                              onTap: () => pushScreen<void>(
                                context,
                                (_) => const ConnectionsScreen(),
                              ),
                            ),
                            const Hairline(indent: 12, endIndent: 12),
                            _MoreRow(
                              icon: Icons.notifications_active_rounded,
                              color: c.warn,
                              title: 'Alerts',
                              subtitle: 'Failures, warnings and connection health',
                              onTap: () => pushScreen<void>(
                                context,
                                (_) => const AlertsScreen(),
                              ),
                            ),
                            const Hairline(indent: 12, endIndent: 12),
                            _MoreRow(
                              icon: Icons.receipt_long_rounded,
                              color: c.accentCyan,
                              title: 'Activity log',
                              subtitle: 'Scraper, uploader and AI events',
                              onTap: () => pushScreen<void>(
                                context,
                                (_) => const ActivityScreen(),
                              ),
                            ),
                          ],
                        ),
                      ),
                      // Appearance.
                      const SectionTitle('Appearance'),
                      AppCard(
                        padding: const EdgeInsets.all(14),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Expanded(
                                  child: Text(
                                    'Theme',
                                    style: context.cardTitle.copyWith(fontSize: 14),
                                  ),
                                ),
                                Text(
                                  followsSystem
                                      ? 'System theme'
                                      : dark
                                          ? 'Dark theme'
                                          : 'Light theme',
                                  style: TextStyle(
                                    color: c.muted,
                                    fontSize: 11.5,
                                    fontWeight: FontWeight.w700,
                                    fontFamily: 'Manrope',
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 10),
                            Segmented<String>(
                              value: selectedMode,
                              onChanged: services.theme.setMode,
                              options: [
                                SegmentOption(
                                  id: 'light',
                                  label: 'Light',
                                  icon: Icon(
                                    Icons.light_mode_rounded,
                                    size: 16,
                                    color: selectedMode == 'light' ? c.text : c.muted,
                                  ),
                                ),
                                SegmentOption(
                                  id: 'dark',
                                  label: 'Dark',
                                  icon: Icon(
                                    Icons.dark_mode_rounded,
                                    size: 16,
                                    color: selectedMode == 'dark' ? c.text : c.muted,
                                  ),
                                ),
                                SegmentOption(
                                  id: 'system',
                                  label: 'System',
                                  icon: Icon(
                                    Icons.brightness_auto_rounded,
                                    size: 16,
                                    color: selectedMode == 'system' ? c.text : c.muted,
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 8),
                            Text(
                              'Light is the bright default palette; dark is built for low-light publishing sessions; System follows your device setting.',
                              style: context.support.copyWith(color: c.muted, height: 1.4),
                            ),
                            const SizedBox(height: Sp.l),
                            Row(
                              children: [
                                Expanded(
                                  child: Text(
                                    'Performance mode',
                                    style: context.cardTitle.copyWith(fontSize: 14),
                                  ),
                                ),
                                Text(
                                  lowEnd ? 'Lite effects' : 'Full effects',
                                  style: TextStyle(
                                    color: c.muted,
                                    fontSize: 11.5,
                                    fontWeight: FontWeight.w700,
                                    fontFamily: 'Manrope',
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 10),
                            Segmented<String>(
                              value: perfMode,
                              onChanged: _setPerformance,
                              options: [
                                SegmentOption(
                                  id: 'auto',
                                  label: 'Auto',
                                  icon: Icon(
                                    Icons.auto_awesome_rounded,
                                    size: 16,
                                    color: perfMode == 'auto' ? c.text : c.muted,
                                  ),
                                ),
                                SegmentOption(
                                  id: 'low',
                                  label: 'Lite',
                                  icon: Icon(
                                    Icons.battery_saver_rounded,
                                    size: 16,
                                    color: perfMode == 'low' ? c.text : c.muted,
                                  ),
                                ),
                                SegmentOption(
                                  id: 'high',
                                  label: 'Full',
                                  icon: Icon(
                                    Icons.speed_rounded,
                                    size: 16,
                                    color: perfMode == 'high' ? c.text : c.muted,
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 8),
                            Text(
                              lowEnd
                                  ? 'Lite mode skips live blur, soft shadows and motion, decodes images at screen size and caps the image cache — tuned for 4 GB RAM and 64 GB storage phones. Auto detects your device.'
                                  : 'Full effects use live blur, soft shadows and animations, with a 64 MiB image cache. Auto picks Lite automatically on 4 GB RAM / 64 GB devices.',
                              style: context.support.copyWith(color: c.muted, height: 1.4),
                            ),
                          ],
                        ),
                      ),
                      // Account.
                      const SectionTitle('Account'),
                      AppCard(
                        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
                        child: Column(
                          children: [
                            _MoreRow(
                              icon: Icons.person_rounded,
                              color: c.goldInk,
                              title: 'My profile',
                              subtitle: 'Email, password reset, security',
                              onTap: () => pushScreen<void>(
                                context,
                                (_) => const AccountScreen(),
                              ),
                            ),
                            const Hairline(indent: 12, endIndent: 12),
                            _MoreRow(
                              icon: Icons.vpn_key_rounded,
                              color: c.warn,
                              title: 'Credentials & keys',
                              subtitle: 'Manage on the VELTRIX dashboard',
                              onTap: () => openExternal(AppConfig.connectionsUrl),
                            ),
                            const Hairline(indent: 12, endIndent: 12),
                            _MoreRow(
                              icon: Icons.shield_rounded,
                              color: c.ok,
                              title: 'Security model',
                              subtitle: 'Row-level security, your own project',
                              onTap: () => _showSecurityModel(context),
                            ),
                          ],
                        ),
                      ),
                      // Support.
                      const SectionTitle('Support'),
                      AppCard(
                        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
                        child: Column(
                          children: [
                            _MoreRow(
                              icon: Icons.help_rounded,
                              color: c.accentBlue,
                              title: 'Help & documentation',
                              subtitle: 'Setup guides on the dashboard',
                              onTap: () => openExternal(AppConfig.docsUrl),
                            ),
                            const Hairline(indent: 12, endIndent: 12),
                            _MoreRow(
                              icon: Icons.info_rounded,
                              color: c.accentViolet,
                              title: 'About VELTRIX',
                              subtitle: 'Version ${AppConfig.appVersion}',
                              onTap: () => pushScreen<void>(
                                context,
                                (_) => const AboutScreen(),
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: Sp.l),
                      // Sign out.
                      AppCard(
                        onTap: () => _confirmSignOut(context),
                        color: c.err.withValues(alpha: 0.06),
                        borderColor: c.err.withValues(alpha: 0.25),
                        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
                        child: Row(
                          children: [
                            Icon(Icons.logout_rounded, size: 19, color: c.err),
                            const SizedBox(width: 10),
                            Expanded(
                              child: Text(
                                'Sign out',
                                style: TextStyle(
                                  color: c.err,
                                  fontSize: 14,
                                  fontWeight: FontWeight.w800,
                                  fontFamily: 'Manrope',
                                ),
                              ),
                            ),
                            Icon(Icons.chevron_right_rounded, size: 18, color: c.err.withValues(alpha: 0.7)),
                          ],
                        ),
                      ),
                      const SizedBox(height: Sp.l),
                      Text(
                        'Bring your own keys · v${AppConfig.appVersion}',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          color: c.faint,
                          fontSize: 11,
                          fontWeight: FontWeight.w600,
                          fontFamily: 'Manrope',
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          );
        },
      ),
    );
  }

  Future<void> _confirmSignOut(BuildContext context) async {
    final session = context.session;
    final ok = await showConfirmDialog(
      context: context,
      title: 'Sign out?',
      message: 'Your queue keeps publishing on the worker. You can sign back in any time.',
      confirmLabel: 'Sign out',
    );
    if (!ok) return;
    try {
      await session.signOut();
    } catch (_) {
      // Local session is cleared either way.
    }
  }

  Future<void> _showSecurityModel(BuildContext context) async {
    final c = context.c;
    await showGlassSheet<void>(
      context: context,
      title: 'Security model',
      subtitle: 'Bring-your-own-credentials, no shared pools',
      builder: (ctx) => Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _SecurityPoint(
            icon: Icons.storage_rounded,
            color: c.goldInk,
            title: 'Your own Supabase project',
            body: 'Data and credentials live in the project you configured — not on shared servers.',
          ),
          _SecurityPoint(
            icon: Icons.shield_rounded,
            color: c.ok,
            title: 'Row-level security',
            body: 'Every query runs under your signed-in JWT, so you only ever see rows that belong to your account.',
          ),
          _SecurityPoint(
            icon: Icons.vpn_key_rounded,
            color: c.warn,
            title: 'Publishable key only',
            body: 'The mobile client ships with the anon (publishable) key. Service-role operations stay on the web dashboard.',
          ),
          _SecurityPoint(
            icon: Icons.public_rounded,
            color: c.accentBlue,
            title: 'No shared pools',
            body: 'Apify, AI provider and platform tokens are yours — nothing is resold or shared between users.',
          ),
        ],
      ),
    );
  }
}

class _SecurityPoint extends StatelessWidget {
  const _SecurityPoint({
    required this.icon,
    required this.color,
    required this.title,
    required this.body,
  });

  final IconData icon;
  final Color color;
  final String title;
  final String body;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return Padding(
      padding: const EdgeInsets.only(bottom: 14),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          IconTile(icon: icon, color: color, size: 36, radius: 11),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title, style: context.cardTitle),
                const SizedBox(height: 2),
                Text(body, style: context.support.copyWith(color: c.muted, height: 1.45)),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _MoreRow extends StatelessWidget {
  const _MoreRow({
    required this.icon,
    required this.color,
    required this.title,
    required this.subtitle,
    required this.onTap,
  });

  final IconData icon;
  final Color color;
  final String title;
  final String subtitle;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return PressableScale(
      onTap: onTap,
      scale: 0.99,
      haptic: true,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 10),
        child: Row(
          children: [
            IconTile(icon: icon, color: color, size: 36, radius: 11),
            const SizedBox(width: 11),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: TextStyle(
                      color: c.text,
                      fontSize: 14,
                      fontWeight: FontWeight.w700,
                      fontFamily: 'Manrope',
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    subtitle,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      color: c.muted,
                      fontSize: 11.5,
                      fontWeight: FontWeight.w500,
                      fontFamily: 'Manrope',
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 4),
            Icon(Icons.chevron_right_rounded, size: 18, color: c.faint),
          ],
        ),
      ),
    );
  }
}
