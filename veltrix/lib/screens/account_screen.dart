import 'package:flutter/material.dart';

import '../app/routing.dart';
import '../config/env.dart';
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

class AccountScreen extends StatefulWidget {
  const AccountScreen({super.key});

  @override
  State<AccountScreen> createState() => _AccountScreenState();
}

class _AccountScreenState extends State<AccountScreen> {
  bool _busy = false;
  String _error = '';
  String _notice = '';

  Future<void> _sendReset(String? email) async {
    if (_busy) return;
    if (email == null || email.isEmpty) {
      setState(() {
        _error = 'No session email available. Sign in again.';
        _notice = '';
      });
      return;
    }
    setState(() {
      _busy = true;
      _error = '';
      _notice = '';
    });
    try {
      await context.app.account.sendPasswordReset(email);
      if (!mounted) return;
      setState(() {
        _notice = 'Reset link sent to $email. Open it to set a new password.';
      });
    } catch (error) {
      if (!mounted) return;
      setState(() => _error = friendlyError(error, 'Could not send the reset email.'));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _confirmSignOut() async {
    final session = context.session;
    final ok = await showConfirmDialog(
      context: context,
      title: 'Sign out?',
      message: 'Your queue keeps publishing on the worker. You can sign back in any time.',
      confirmLabel: 'Sign out',
    );
    if (!ok || !mounted) return;
    try {
      await session.signOut();
    } catch (_) {
      // Local session is cleared either way.
    }
    if (mounted) popToRoot(context);
  }

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final services = context.app;
    final session = context.session;
    final isLive = services.isLive;

    return Scaffold(
      backgroundColor: c.bg,
      body: ListenableBuilder(
        listenable: session,
        builder: (context, _) {
          final email = session.email;
          final initial = (email != null && email.isNotEmpty)
              ? email.substring(0, 1).toUpperCase()
              : '?';
          return Column(
            children: [
              PageWidth(
                child: DetailHero(
                  title: 'Profile & security',
                  subtitle: email ?? 'Not signed in',
                  onBack: () => Navigator.of(context).maybePop(),
                ),
              ),
              Expanded(
                child: PageWidth(
                  child: ListView(
                    physics: const BouncingScrollPhysics(),
                    padding: const EdgeInsets.fromLTRB(Sp.l, Sp.l, Sp.l, Sp.xxl),
                    children: [
                      // Identity card.
                      AppCard(
                        padding: const EdgeInsets.all(Sp.l),
                        child: Row(
                          children: [
                            Container(
                              width: 52,
                              height: 52,
                              alignment: Alignment.center,
                              decoration: BoxDecoration(
                                shape: BoxShape.circle,
                                gradient: LinearGradient(
                                  colors: [
                                    c.accent.withValues(alpha: 0.24),
                                    c.accentViolet.withValues(alpha: 0.2),
                                  ],
                                  begin: Alignment.topLeft,
                                  end: Alignment.bottomRight,
                                ),
                                border: Border.all(
                                  color: c.accent.withValues(alpha: 0.36),
                                ),
                              ),
                              child: Text(
                                initial,
                                style: TextStyle(
                                  color: c.accent,
                                  fontSize: 20,
                                  fontWeight: FontWeight.w800,
                                  fontFamily: 'Manrope',
                                ),
                              ),
                            ),
                            const SizedBox(width: Sp.m),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    email ?? 'Not signed in',
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: TextStyle(
                                      color: c.text,
                                      fontSize: 15,
                                      fontWeight: FontWeight.w800,
                                      fontFamily: 'Manrope',
                                    ),
                                  ),
                                  const SizedBox(height: 3),
                                  Text(
                                    'Email + password · session in encrypted storage',
                                    maxLines: 2,
                                    overflow: TextOverflow.ellipsis,
                                    style: context.support.copyWith(color: c.muted, height: 1.4),
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(width: Sp.s),
                            AppBadge(
                              isLive ? 'Live' : 'Not connected',
                              tone: isLive ? BadgeTone.ok : BadgeTone.warn,
                            ),
                          ],
                        ),
                      ),

                      const SectionTitle('Sign-in'),
                      AppCard(
                        padding: const EdgeInsets.all(Sp.l),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            const LabelText('Email address'),
                            const SizedBox(height: 8),
                            Container(
                              height: 48,
                              padding: const EdgeInsets.symmetric(horizontal: 14),
                              decoration: BoxDecoration(
                                color: c.surface2,
                                borderRadius: BorderRadius.circular(Rd.s),
                                border: Border.all(color: c.border),
                              ),
                              child: Row(
                                children: [
                                  Icon(Icons.mail_outline_rounded, size: 16, color: c.muted),
                                  const SizedBox(width: 8),
                                  Expanded(
                                    child: Text(
                                      email ?? '—',
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: TextStyle(
                                        color: c.text,
                                        fontSize: 13.5,
                                        fontWeight: FontWeight.w600,
                                        fontFamily: 'Manrope',
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(height: Sp.m),
                            Text(
                              "Your login lives in your own Supabase project. Changing the address happens from the dashboard's account settings.",
                              style: context.support.copyWith(color: c.muted, height: 1.5),
                            ),
                            const SizedBox(height: Sp.l),
                            PrimaryButton(
                              label: 'Send password reset link',
                              tone: ButtonTone.quiet,
                              busy: _busy,
                              icon: Icon(Icons.key_rounded, size: 16, color: c.text),
                              onPressed: () => _sendReset(email),
                            ),
                            if (_error.isNotEmpty) ...[
                              const SizedBox(height: Sp.m),
                              InlineBanner(message: _error, error: true),
                            ],
                            if (_notice.isNotEmpty) ...[
                              const SizedBox(height: Sp.m),
                              InlineBanner(message: _notice, success: true),
                            ],
                          ],
                        ),
                      ),

                      const SectionTitle('Security'),
                      AppCard(
                        padding: const EdgeInsets.all(Sp.l),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            const _Bullet(
                              'Sessions use short-lived JWTs refreshed automatically and stored in the encrypted device keystore.',
                            ),
                            const _Bullet(
                              'Every query is scoped by row-level security to your user id — the app never holds a service-role key.',
                            ),
                            const _Bullet(
                              'Platform credentials and OAuth tokens stay server-side in your Supabase project.',
                              last: true,
                            ),
                            const SizedBox(height: Sp.l),
                            PrimaryButton(
                              label: 'Open dashboard account',
                              tone: ButtonTone.quiet,
                              icon: Icon(Icons.open_in_new_rounded, size: 15, color: c.text),
                              onPressed: () => openExternal(AppConfig.settingsUrl),
                            ),
                          ],
                        ),
                      ),

                      const SectionTitle('About'),
                      AppCard(
                        padding: const EdgeInsets.all(Sp.l),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Icon(Icons.verified_user_rounded, size: 16, color: c.ok),
                                const SizedBox(width: 8),
                                Expanded(
                                  child: Text(
                                    'Bring-your-own-credentials — no shared infrastructure.',
                                    style: context.support.copyWith(color: c.muted, height: 1.45),
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: Sp.m),
                            const Hairline(),
                            const SizedBox(height: Sp.m),
                            Row(
                              children: [
                                Expanded(
                                  child: Text(
                                    'VELTRIX ${AppConfig.appVersion} · Flutter build',
                                    style: TextStyle(
                                      color: c.faint,
                                      fontSize: 11.5,
                                      fontWeight: FontWeight.w600,
                                      fontFamily: 'Manrope',
                                    ),
                                  ),
                                ),
                                PressableScale(
                                  onTap: () => pushScreen<void>(
                                    context,
                                    (_) => const AboutScreen(),
                                  ),
                                  scale: 0.95,
                                  haptic: true,
                                  child: Row(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      Text(
                                        'About',
                                        style: TextStyle(
                                          color: c.accent,
                                          fontSize: 12,
                                          fontWeight: FontWeight.w800,
                                          fontFamily: 'Manrope',
                                        ),
                                      ),
                                      const SizedBox(width: 2),
                                      Icon(Icons.chevron_right_rounded, size: 16, color: c.accent),
                                    ],
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),

                      const SizedBox(height: Sp.xl),
                      PrimaryButton(
                        label: 'Sign out',
                        tone: ButtonTone.danger,
                        height: 48,
                        icon: const Icon(Icons.logout_rounded, size: 17, color: Colors.white),
                        onPressed: _confirmSignOut,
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
}

class _Bullet extends StatelessWidget {
  const _Bullet(this.text, {this.last = false});

  final String text;
  final bool last;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return Padding(
      padding: EdgeInsets.only(bottom: last ? 0 : Sp.m),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            margin: const EdgeInsets.only(top: 6),
            width: 5,
            height: 5,
            decoration: BoxDecoration(
              color: c.accent,
              borderRadius: BorderRadius.circular(2),
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              text,
              style: context.support.copyWith(color: c.muted, fontSize: 12.5, height: 1.55),
            ),
          ),
        ],
      ),
    );
  }
}
