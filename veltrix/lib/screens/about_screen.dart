import 'package:flutter/material.dart';

import '../config/env.dart';
import '../state/app_scope.dart';
import '../theme/app_theme.dart';
import '../widgets/animations.dart';
import '../widgets/common.dart';
import '../widgets/feedback.dart';
import '../widgets/forms.dart';
import '../widgets/headers.dart';
import '../widgets/surfaces.dart';

class AboutScreen extends StatelessWidget {
  const AboutScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final isLive = context.app.isLive;

    return Scaffold(
      backgroundColor: c.bg,
      body: Column(
        children: [
          PageWidth(
            child: DetailHero(
              title: 'About',
              subtitle: 'Version ${AppConfig.appVersion}',
              onBack: () => Navigator.of(context).maybePop(),
            ),
          ),
          Expanded(
            child: PageWidth(
              child: ListView(
                physics: const BouncingScrollPhysics(),
                padding: const EdgeInsets.fromLTRB(Sp.l, Sp.l, Sp.l, Sp.xxl),
                children: [
                  // Brand card.
                  ClipRRect(
                    borderRadius: BorderRadius.circular(Rd.l),
                    child: Stack(
                      children: [
                        Positioned.fill(
                          child: DecoratedBox(
                            decoration: BoxDecoration(gradient: navyHeroGradient(c)),
                          ),
                        ),
                        Positioned(
                          top: -60,
                          right: -50,
                          child: DriftOrb(size: 190, color: c.accentCyan, opacity: 0.42, drift: 8),
                        ),
                        Positioned(
                          bottom: -70,
                          left: -40,
                          child: DriftOrb(size: 170, color: c.accentBlue, opacity: 0.4, drift: 8),
                        ),
                        Padding(
                          padding: const EdgeInsets.all(Sp.l),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                children: [
                                  const Logo(size: 56, glow: true),
                                  const SizedBox(width: Sp.m),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        const Text(
                                          'VELTRIX',
                                          style: TextStyle(
                                            color: Colors.white,
                                            fontSize: 23,
                                            fontWeight: FontWeight.w800,
                                            letterSpacing: 3.2,
                                            fontFamily: 'Manrope',
                                          ),
                                        ),
                                        const SizedBox(height: 3),
                                        Text(
                                          AppConfig.tagline,
                                          style: TextStyle(
                                            color: Colors.white.withValues(alpha: 0.8),
                                            fontSize: 12.5,
                                            fontWeight: FontWeight.w600,
                                            fontFamily: 'Manrope',
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: Sp.l),
                              Text(
                                'VELTRIX collects the videos you already own from TikTok profiles, writes titles and '
                                'descriptions with your own AI provider, and publishes them to YouTube, Instagram, '
                                'Facebook and TikTok on the schedule you set.',
                                style: TextStyle(
                                  color: Colors.white.withValues(alpha: 0.86),
                                  fontSize: 13,
                                  height: 1.6,
                                  fontWeight: FontWeight.w500,
                                  fontFamily: 'Manrope',
                                ),
                              ),
                              const SizedBox(height: Sp.m),
                              const Wrap(
                                spacing: 6,
                                runSpacing: 6,
                                children: [
                                  _HeroTag(label: 'YouTube'),
                                  _HeroTag(label: 'Instagram'),
                                  _HeroTag(label: 'Facebook'),
                                  _HeroTag(label: 'TikTok'),
                                ],
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),

                  // How it runs.
                  const SectionTitle('How it runs'),
                  const AppCard(
                    padding: EdgeInsets.all(Sp.l),
                    child: Column(
                      children: [
                        _StepRow(
                          number: '1',
                          icon: Icons.sensors_rounded,
                          title: 'Scraper',
                          body: "Reads your TikTok profiles on your interval.",
                        ),
                        _StepRow(
                          number: '2',
                          icon: Icons.auto_awesome_rounded,
                          title: 'AI writer',
                          body: 'Produces title, description and hashtags.',
                        ),
                        _StepRow(
                          number: '3',
                          icon: Icons.view_timeline_rounded,
                          title: 'Queue',
                          body: "Places each video on the brand's posting slots.",
                        ),
                        _StepRow(
                          number: '4',
                          icon: Icons.send_rounded,
                          title: 'Uploader',
                          body: 'Publishes per platform with retries and backoff.',
                          last: true,
                        ),
                      ],
                    ),
                  ),

                  // Build.
                  const SectionTitle('Build'),
                  AppCard(
                    padding: const EdgeInsets.symmetric(horizontal: Sp.l, vertical: Sp.s),
                    child: Column(
                      children: [
                        const _KvRow(label: 'Version', value: AppConfig.appVersion),
                        const Hairline(),
                        _KvRow(label: 'Mode', value: isLive ? 'Live' : 'Not connected'),
                        const Hairline(),
                        const _KvRow(label: 'Bundle', value: 'veltrix'),
                        const Hairline(),
                        const _KvRow(label: 'Engine', value: 'Flutter'),
                      ],
                    ),
                  ),

                  const SizedBox(height: Sp.xl),
                  PrimaryButton(
                    label: 'Open dashboard',
                    tone: ButtonTone.quiet,
                    icon: Icon(Icons.open_in_new_rounded, size: 15, color: c.text),
                    onPressed: () => openExternal(AppConfig.baseWeb),
                  ),
                  const SizedBox(height: Sp.m),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      _AboutLink(label: 'Help & docs', onTap: () => openExternal(AppConfig.helpUrl)),
                      const SizedBox(width: 18),
                      _AboutLink(label: 'Privacy', onTap: () => openExternal(AppConfig.privacyUrl)),
                      const SizedBox(width: 18),
                      _AboutLink(label: 'Terms', onTap: () => openExternal(AppConfig.termsUrl)),
                    ],
                  ),
                  const SizedBox(height: Sp.l),
                  Text(
                    'VELTRIX ${AppConfig.appVersion} · ${isLive ? 'live' : 'not connected'}',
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
      ),
    );
  }
}

class _HeroTag extends StatelessWidget {
  const _HeroTag({required this.label});
  final String label;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(Rd.pill),
        border: Border.all(color: Colors.white.withValues(alpha: 0.18)),
      ),
      child: Text(
        label,
        style: const TextStyle(
          color: Colors.white,
          fontSize: 11,
          fontWeight: FontWeight.w700,
          fontFamily: 'Manrope',
        ),
      ),
    );
  }
}

class _StepRow extends StatelessWidget {
  const _StepRow({
    required this.number,
    required this.icon,
    required this.title,
    required this.body,
    this.last = false,
  });

  final String number;
  final IconData icon;
  final String title;
  final String body;
  final bool last;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return Padding(
      padding: EdgeInsets.only(bottom: last ? 0 : Sp.m),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Stack(
            clipBehavior: Clip.none,
            children: [
              IconTile(icon: icon, color: c.accent, size: 38, radius: 12),
              Positioned(
                right: -4,
                top: -4,
                child: Container(
                  width: 17,
                  height: 17,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    gradient: c.ctaLinear,
                    shape: BoxShape.circle,
                    border: Border.all(color: c.surface, width: 1.5),
                  ),
                  child: Text(
                    number,
                    style: TextStyle(
                      color: c.onAccent,
                      fontSize: 9,
                      fontWeight: FontWeight.w800,
                      fontFamily: 'Manrope',
                      height: 1.1,
                    ),
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: TextStyle(
                    color: c.text,
                    fontSize: 14,
                    fontWeight: FontWeight.w800,
                    fontFamily: 'Manrope',
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  body,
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

class _KvRow extends StatelessWidget {
  const _KvRow({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 11),
      child: Row(
        children: [
          Expanded(
            child: Text(
              label,
              style: TextStyle(
                color: c.muted,
                fontSize: 13,
                fontWeight: FontWeight.w500,
                fontFamily: 'Manrope',
              ),
            ),
          ),
          Text(
            value,
            style: TextStyle(
              color: c.text,
              fontSize: 13,
              fontWeight: FontWeight.w700,
              fontFamily: 'Manrope',
            ),
          ),
        ],
      ),
    );
  }
}

class _AboutLink extends StatelessWidget {
  const _AboutLink({required this.label, required this.onTap});

  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return PressableScale(
      onTap: onTap,
      scale: 0.95,
      haptic: true,
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 6, horizontal: 2),
        child: Text(
          label,
          style: TextStyle(
            color: c.muted,
            fontSize: 12.5,
            fontWeight: FontWeight.w700,
            fontFamily: 'Manrope',
            decoration: TextDecoration.underline,
            decorationColor: c.border,
          ),
        ),
      ),
    );
  }
}
