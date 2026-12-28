import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../app/routing.dart';
import '../config/env.dart';
import '../state/app_scope.dart';
import '../theme/app_theme.dart';
import '../widgets/animations.dart';
import '../widgets/common.dart';
import '../widgets/feedback.dart';
import '../widgets/forms.dart';
import '../widgets/headers.dart';
import '../widgets/surfaces.dart';
import 'about_screen.dart';
import 'auth_screen.dart';

class _Feature {
  const _Feature(this.n, this.title, this.body, this.icon);
  final String n;
  final String title;
  final String body;
  final IconData icon;
}

const List<_Feature> _features = [
  _Feature(
    '01',
    'Intelligent content collection',
    'Collects the videos you already own from your TikTok profiles on the interval you set.',
    Icons.movie_filter_rounded,
  ),
  _Feature(
    '02',
    'AI-powered metadata',
    'Titles, descriptions and hashtags are written by your own OpenRouter or NVIDIA model.',
    Icons.auto_awesome_rounded,
  ),
  _Feature(
    '03',
    'Smart scheduling',
    'Each brand publishes on its own posting times, timezone and daily limit.',
    Icons.event_available_rounded,
  ),
  _Feature(
    '04',
    'Multi-platform publishing',
    'One queue, four destinations — YouTube, Instagram, Facebook and TikTok.',
    Icons.send_rounded,
  ),
  _Feature(
    '05',
    'Automation control',
    'Run the pipeline on demand, watch the worker heartbeat and read every event.',
    Icons.tune_rounded,
  ),
  _Feature(
    '06',
    'Analytics & insights',
    'Real publishing history, success rate and per-platform outcomes — no invented numbers.',
    Icons.insights_rounded,
  ),
];

const List<String> _steps = [
  'Connect your TikTok sources.',
  'Configure your brand — schedule, platforms, queue order.',
  'Generate metadata with your AI provider.',
  'Review the publishing queue.',
  'Publish and monitor from the calendar.',
];

class WelcomeScreen extends StatefulWidget {
  const WelcomeScreen({super.key});

  @override
  State<WelcomeScreen> createState() => _WelcomeScreenState();
}

class _WelcomeScreenState extends State<WelcomeScreen> {
  final GlobalKey _featuresKey = GlobalKey();

  void _explore() {
    final ctx = _featuresKey.currentContext;
    if (ctx == null) return;
    Scrollable.ensureVisible(
      ctx,
      duration: const Duration(milliseconds: 520),
      curve: Curves.easeOutCubic,
      alignment: 0.02,
    );
  }

  void _openAuth(AuthMode mode) {
    pushScreen<void>(context, (_) => AuthScreen(initialMode: mode));
  }

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final services = context.app;
    final bottom = MediaQuery.paddingOf(context).bottom;
    final top = MediaQuery.paddingOf(context).top;
    return Scaffold(
      backgroundColor: c.bg,
      body: Stack(
        children: [
          SingleChildScrollView(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            _Hero(onExplore: _explore, onGetStarted: () => _openAuth(AuthMode.signUp), onSignIn: () => _openAuth(AuthMode.signIn)),
            PageWidth(
              child: Padding(
                padding: EdgeInsets.fromLTRB(Sp.l, Sp.l, Sp.l, bottom + Sp.xl),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    // Mode card.
                    AppCard(
                      padding: const EdgeInsets.all(14),
                      child: Row(
                        children: [
                          IconTile(
                            icon: services.isLive ? Icons.cloud_done_rounded : Icons.cloud_off_rounded,
                            color: services.isLive ? c.ok : c.warn,
                            size: 38,
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  services.isLive ? 'Live workspace' : 'Not connected',
                                  style: context.cardTitle,
                                ),
                                const SizedBox(height: 2),
                                Text(
                                  services.isLive
                                      ? 'Connected to your Supabase project with real data.'
                                      : 'Add your Supabase project at build time to connect.',
                                  style: context.support.copyWith(color: c.muted, height: 1.4),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: Sp.xl),
                    Row(
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text('Product capabilities', style: context.tt.headlineSmall?.copyWith(fontSize: 21)),
                              const SizedBox(height: 3),
                              Text(
                                'Everything you need to run a hands-free content engine.',
                                style: context.support.copyWith(color: c.muted),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: Sp.m),
                    AppCard(
                      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
                      child: Column(
                        children: [
                          for (var i = 0; i < _features.length; i++) ...[
                            if (i > 0) const Hairline(indent: 12, endIndent: 12),
                            RevealItem(
                              index: i,
                              child: _FeatureRow(feature: _features[i]),
                            ),
                          ],
                        ],
                      ),
                    ),
                    const SizedBox(height: Sp.xl),
                    Text('How it works', style: context.tt.headlineSmall?.copyWith(fontSize: 21)),
                    const SizedBox(height: Sp.m),
                    AppCard(
                      padding: const EdgeInsets.all(Sp.l),
                      child: Column(
                        children: [
                          for (var i = 0; i < _steps.length; i++)
                            _StepRow(index: i, text: _steps[i], last: i == _steps.length - 1),
                        ],
                      ),
                    ),
                    const SizedBox(height: Sp.xl),
                    // CTA banner.
                    AppCard(
                      gradient: navyHeroGradient(c),
                      borderColor: Colors.white.withValues(alpha: 0.12),
                      padding: const EdgeInsets.all(Sp.l),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'READY WHEN YOU ARE',
                            style: context.overline.copyWith(
                              color: Colors.white.withValues(alpha: 0.7),
                              letterSpacing: 1.6,
                            ),
                          ),
                          const SizedBox(height: 6),
                          const Text(
                            'Put your content\non autopilot.',
                            style: TextStyle(
                              color: Colors.white,
                              fontSize: 23,
                              height: 1.18,
                              fontWeight: FontWeight.w800,
                              letterSpacing: -0.5,
                              fontFamily: 'Manrope',
                            ),
                          ),
                          const SizedBox(height: 14),
                          HeroPill(
                            label: 'Get started',
                            icon: Icon(Icons.arrow_forward_rounded, size: 15, color: c.navy),
                            onPressed: () => _openAuth(AuthMode.signUp),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: Sp.xl),
                    Text(
                      'Bring your own keys · v${AppConfig.appVersion}',
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        color: c.faint,
                        fontSize: 11.5,
                        fontWeight: FontWeight.w600,
                        fontFamily: 'Manrope',
                      ),
                    ),
                    const SizedBox(height: 8),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        _FooterLink(
                          label: 'About',
                          onTap: () => pushScreen<void>(context, (_) => const AboutScreen()),
                        ),
                        const SizedBox(width: 16),
                        _FooterLink(label: 'Privacy', onTap: () => openExternal(AppConfig.privacyUrl)),
                        const SizedBox(width: 16),
                        _FooterLink(label: 'Terms', onTap: () => openExternal(AppConfig.termsUrl)),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
          ),
          // Fixed navy strip behind the status bar so scrolled content never
          // collides with the light status icons.
          if (top > 0)
            Positioned(
              top: 0,
              left: 0,
              right: 0,
              height: top,
              child: IgnorePointer(
                child: AnnotatedRegion<SystemUiOverlayStyle>(
                  value: SystemUiOverlayStyle.light,
                  child: ColoredBox(
                    color: c.navy,
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

class _Hero extends StatelessWidget {
  const _Hero({required this.onExplore, required this.onGetStarted, required this.onSignIn});

  final VoidCallback onExplore;
  final VoidCallback onGetStarted;
  final VoidCallback onSignIn;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final services = AppScope.read(context).services;
    final top = MediaQuery.paddingOf(context).top;
    return ClipRRect(
      borderRadius: const BorderRadius.vertical(bottom: Radius.circular(32)),
      child: Stack(
        children: [
          Positioned.fill(child: DecoratedBox(decoration: BoxDecoration(gradient: navyHeroGradient(c)))),
          Positioned(
            top: -80,
            right: -70,
            child: DriftOrb(size: 260, color: c.dark ? c.accent : c.accentCyan, opacity: 0.42, drift: 14),
          ),
          Positioned(
            top: 160,
            left: -90,
            child: DriftOrb(size: 240, color: c.accentBlue, opacity: 0.34, drift: 12),
          ),
          Positioned(
            bottom: -60,
            right: 30,
            child: DriftOrb(size: 200, color: c.accentCyan, opacity: 0.24, drift: 10),
          ),
          Padding(
            padding: EdgeInsets.fromLTRB(Sp.xl, top + Sp.m, Sp.xl, Sp.xl),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Image.asset(
                      'assets/images/veltrix-logo.png',
                      height: 28,
                      errorBuilder: (_, __, ___) => const Logo(size: 28),
                    ),
                    const Spacer(),
                    ListenableBuilder(
                      listenable: services.theme,
                      builder: (context, _) {
                        final dark = services.theme.isDark;
                        return Semantics(
                          button: true,
                          label: 'Switch theme',
                          child: PressableScale(
                            onTap: services.theme.toggle,
                            scale: 0.9,
                            haptic: true,
                            child: Container(
                              width: 38,
                              height: 38,
                              alignment: Alignment.center,
                              decoration: BoxDecoration(
                                shape: BoxShape.circle,
                                color: Colors.white.withValues(alpha: 0.12),
                                border: Border.all(color: Colors.white.withValues(alpha: 0.22)),
                              ),
                              child: AnimatedSwitcher(
                                duration: const Duration(milliseconds: 240),
                                transitionBuilder: (child, anim) => RotationTransition(
                                  turns: Tween<double>(begin: 0.6, end: 1).animate(anim),
                                  child: FadeTransition(opacity: anim, child: child),
                                ),
                                child: Icon(
                                  dark ? Icons.light_mode_rounded : Icons.dark_mode_rounded,
                                  key: ValueKey(dark),
                                  size: 17,
                                  color: Colors.white,
                                ),
                              ),
                            ),
                          ),
                        );
                      },
                    ),
                  ],
                ),
                const SizedBox(height: 34),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                  decoration: BoxDecoration(
                    color: Colors.white.withValues(alpha: 0.1),
                    borderRadius: BorderRadius.circular(Rd.pill),
                    border: Border.all(color: Colors.white.withValues(alpha: 0.2)),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const PulseDot(color: Colors.white, size: 6),
                      const SizedBox(width: 6),
                      Text(
                        'INTELLIGENT CONTENT AUTOMATION',
                        style: TextStyle(
                          color: Colors.white.withValues(alpha: 0.86),
                          fontSize: 9.5,
                          fontWeight: FontWeight.w800,
                          letterSpacing: 1.3,
                          fontFamily: 'Manrope',
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: Sp.l),
                const Text(
                  'Your content.',
                  style: TextStyle(
                    color: Colors.white,
                    fontSize: 40,
                    height: 1.06,
                    fontWeight: FontWeight.w800,
                    letterSpacing: -1.4,
                    fontFamily: 'Manrope',
                  ),
                ),
                ShaderMask(
                  shaderCallback: (bounds) => const LinearGradient(
                    colors: [Color(0xFFFFFFFF), Color(0xFFD4D4D8), Color(0xFFA1A1AA)],
                  ).createShader(bounds),
                  child: const Text(
                    'On autopilot.',
                    style: TextStyle(
                      color: Colors.white,
                      fontSize: 40,
                      height: 1.08,
                      fontWeight: FontWeight.w800,
                      letterSpacing: -1.4,
                      fontFamily: 'Manrope',
                    ),
                  ),
                ),
                const SizedBox(height: Sp.m),
                Text(
                  'Manage content, generate intelligent metadata, schedule publishing and automate your entire content workflow from one powerful platform.',
                  style: TextStyle(
                    color: Colors.white.withValues(alpha: 0.78),
                    fontSize: 14,
                    height: 1.58,
                    fontWeight: FontWeight.w500,
                    fontFamily: 'Manrope',
                  ),
                ),
                const SizedBox(height: Sp.xl),
                Row(
                  children: [
                    Expanded(
                      child: PrimaryButton(
                        label: 'Get started',
                        onPressed: onGetStarted,
                        icon: Icon(Icons.rocket_launch_rounded, size: 16, color: c.onAccent),
                      ),
                    ),
                    const SizedBox(width: Sp.m),
                    _GlassAction(label: 'Sign in', icon: Icons.login_rounded, onPressed: onSignIn),
                  ],
                ),
                const SizedBox(height: Sp.m),
                Center(
                  child: TextButton(
                    onPressed: onExplore,
                    style: TextButton.styleFrom(
                      foregroundColor: Colors.white,
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                      minimumSize: Size.zero,
                      tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          'Explore features',
                          style: TextStyle(
                            color: Colors.white.withValues(alpha: 0.88),
                            fontSize: 12.5,
                            fontWeight: FontWeight.w700,
                            fontFamily: 'Manrope',
                          ),
                        ),
                        const SizedBox(width: 4),
                        Icon(Icons.keyboard_arrow_down_rounded, size: 16, color: Colors.white.withValues(alpha: 0.88)),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: Sp.m),
                // Workflow strip.
                ClipRRect(
                  borderRadius: BorderRadius.circular(Rd.l),
                  child: BackdropFilter(
                    filter: const ColorFilter.mode(Colors.transparent, BlendMode.srcOver),
                    child: Container(
                      padding: const EdgeInsets.fromLTRB(14, 14, 14, 14),
                      decoration: BoxDecoration(
                        color: Colors.white.withValues(alpha: 0.08),
                        borderRadius: BorderRadius.circular(Rd.l),
                        border: Border.all(color: Colors.white.withValues(alpha: 0.16)),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'FROM VIDEO TO PUBLISHED',
                            style: TextStyle(
                              color: Colors.white.withValues(alpha: 0.62),
                              fontSize: 9.5,
                              fontWeight: FontWeight.w800,
                              letterSpacing: 1.3,
                              fontFamily: 'Manrope',
                            ),
                          ),
                          const SizedBox(height: 12),
                          Row(
                            children: [
                              const _PipelineStage(icon: Icons.movie_filter_rounded, label: 'Content'),
                              _PipelineArrow(),
                              const _PipelineStage(icon: Icons.auto_awesome_rounded, label: 'AI'),
                              _PipelineArrow(),
                              const _PipelineStage(icon: Icons.event_available_rounded, label: 'Schedule'),
                              _PipelineArrow(),
                              const _PipelineStage(icon: Icons.send_rounded, label: 'Publish'),
                            ],
                          ),
                        ],
                      ),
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
}

class _GlassAction extends StatelessWidget {
  const _GlassAction({required this.label, required this.icon, required this.onPressed});
  final String label;
  final IconData icon;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    return PressableScale(
      onTap: onPressed,
      scale: 0.975,
      haptic: true,
      child: Container(
        height: 52,
        padding: const EdgeInsets.symmetric(horizontal: 18),
        decoration: BoxDecoration(
          color: Colors.white.withValues(alpha: 0.14),
          borderRadius: BorderRadius.circular(Rd.m - 2),
          border: Border.all(color: Colors.white.withValues(alpha: 0.26)),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 16, color: Colors.white),
            const SizedBox(width: 8),
            Text(
              label,
              style: const TextStyle(
                color: Colors.white,
                fontSize: 15,
                fontWeight: FontWeight.w700,
                fontFamily: 'Manrope',
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _PipelineStage extends StatelessWidget {
  const _PipelineStage({required this.icon, required this.label});
  final IconData icon;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 36,
            height: 36,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              gradient: LinearGradient(
                colors: [
                  Colors.white.withValues(alpha: 0.24),
                  Colors.white.withValues(alpha: 0.1),
                ],
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
              ),
              border: Border.all(color: Colors.white.withValues(alpha: 0.22)),
            ),
            child: Icon(icon, size: 16, color: Colors.white),
          ),
          const SizedBox(height: 6),
          Text(
            label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              color: Colors.white.withValues(alpha: 0.88),
              fontSize: 10.5,
              fontWeight: FontWeight.w700,
              fontFamily: 'Manrope',
            ),
          ),
        ],
      ),
    );
  }
}

class _PipelineArrow extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 18),
      child: Icon(
        Icons.arrow_forward_rounded,
        size: 13,
        color: Colors.white.withValues(alpha: 0.4),
      ),
    );
  }
}

class _FeatureRow extends StatelessWidget {
  const _FeatureRow({required this.feature});
  final _Feature feature;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 12),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          IconTile(icon: feature.icon, color: c.accent, size: 38, radius: 12),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Text(
                      feature.n,
                      style: TextStyle(
                        color: c.accent,
                        fontSize: 11,
                        fontWeight: FontWeight.w800,
                        fontFamily: 'Manrope',
                        letterSpacing: 0.6,
                      ),
                    ),
                    const SizedBox(width: 6),
                    Expanded(
                      child: Text(
                        feature.title,
                        style: context.cardTitle.copyWith(fontSize: 14),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 3),
                Text(
                  feature.body,
                  style: context.support.copyWith(color: c.muted, height: 1.45),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _StepRow extends StatelessWidget {
  const _StepRow({required this.index, required this.text, required this.last});
  final int index;
  final String text;
  final bool last;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Column(
            children: [
              Container(
                width: 28,
                height: 28,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  gradient: c.ctaLinear,
                  boxShadow: [
                    BoxShadow(
                      color: c.accent.withValues(alpha: 0.3),
                      blurRadius: 10,
                      offset: const Offset(0, 4),
                    ),
                  ],
                ),
                child: Text(
                  '${index + 1}',
                  style: TextStyle(
                    color: c.onAccent,
                    fontSize: 12,
                    fontWeight: FontWeight.w800,
                    fontFamily: 'Manrope',
                  ),
                ),
              ),
              if (!last)
                Expanded(
                  child: Container(
                    width: 2,
                    margin: const EdgeInsets.symmetric(vertical: 4),
                    decoration: BoxDecoration(
                      color: c.border,
                      borderRadius: BorderRadius.circular(1),
                    ),
                  ),
                ),
            ],
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Padding(
              padding: EdgeInsets.only(top: 4, bottom: last ? 0 : 16),
              child: Text(
                text,
                style: TextStyle(
                  color: c.text,
                  fontSize: 13.5,
                  height: 1.45,
                  fontWeight: FontWeight.w600,
                  fontFamily: 'Manrope',
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _FooterLink extends StatelessWidget {
  const _FooterLink({required this.label, required this.onTap});
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return PressableScale(
      onTap: onTap,
      scale: 0.95,
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 4, horizontal: 2),
        child: Text(
          label,
          style: TextStyle(
            color: c.muted,
            fontSize: 12,
            fontWeight: FontWeight.w700,
            fontFamily: 'Manrope',
          ),
        ),
      ),
    );
  }
}
