import 'package:flutter/material.dart';

import '../app/routing.dart';
import '../config/env.dart';
import '../state/app_scope.dart';
import '../theme/app_theme.dart';
import '../widgets/animations.dart';
import '../widgets/common.dart';
import '../widgets/feedback.dart';
import '../widgets/forms.dart';
import '../widgets/surfaces.dart';

enum AuthMode { signIn, signUp, reset }

class AuthScreen extends StatefulWidget {
  const AuthScreen({super.key, this.initialMode = AuthMode.signIn});

  final AuthMode initialMode;

  @override
  State<AuthScreen> createState() => _AuthScreenState();
}

class _AuthScreenState extends State<AuthScreen> {
  late AuthMode _mode = widget.initialMode;
  String _email = '';
  String _password = '';
  bool _showPassword = false;
  bool _busy = false;
  String _error = '';
  String _notice = '';

  static final RegExp _emailPattern = RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]+$');

  void _switchMode(AuthMode mode) {
    if (_busy) return;
    setState(() {
      _mode = mode;
      _error = '';
      _notice = '';
    });
  }

  Future<void> _submit() async {
    if (_busy) return;
    FocusScope.of(context).unfocus();
    final email = _email.trim();
    final password = _password;
    String? validation;
    if (!_emailPattern.hasMatch(email)) {
      validation = 'Enter a valid email address.';
    } else if (_mode != AuthMode.reset && password.length < 6) {
      validation = 'Password must be at least 6 characters.';
    }
    if (validation != null) {
      setState(() {
        _error = validation!;
        _notice = '';
      });
      return;
    }

    setState(() {
      _busy = true;
      _error = '';
      _notice = '';
    });
    final scope = AppScope.read(context);
    try {
      switch (_mode) {
        case AuthMode.signIn:
          await scope.session.signIn(email, password);
          if (!mounted) return;
          AppToast.show(context, 'Signed in — welcome back.', tone: ToastTone.success);
          popToRoot(context);
          break;
        case AuthMode.signUp:
          final needsConfirm = await scope.session.signUp(email, password);
          if (!mounted) return;
          if (needsConfirm) {
            setState(() {
              _mode = AuthMode.signIn;
              _notice = 'Check your inbox to confirm $email, then sign in.';
            });
          } else {
            AppToast.show(context, 'Account created — you are in.', tone: ToastTone.success);
            popToRoot(context);
          }
          break;
        case AuthMode.reset:
          await scope.services.account.sendPasswordReset(email);
          if (!mounted) return;
          setState(() {
            _notice = 'If an account exists for $email, a reset link is on its way.';
          });
          break;
      }
    } catch (error) {
      if (!mounted) return;
      setState(() => _error = friendlyError(error, 'Something went wrong. Please try again.'));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final isLive = AppScope.read(context).services.isLive;
    final bottom = MediaQuery.paddingOf(context).bottom;
    final title = _mode == AuthMode.signIn
        ? 'Welcome back'
        : _mode == AuthMode.signUp
            ? 'Create your account'
            : 'Reset your password';
    final subtitle = _mode == AuthMode.signIn
        ? 'Sign in to your VELTRIX workspace.'
        : _mode == AuthMode.signUp
            ? 'Start automating your content workflow.'
            : "Enter your email and we'll send you a secure reset link.";
    final ctaLabel = _mode == AuthMode.signIn
        ? 'Sign in'
        : _mode == AuthMode.signUp
            ? 'Create account'
            : 'Send reset link';

    return Scaffold(
      backgroundColor: c.bg,
      body: Stack(
        children: [
          Positioned.fill(
            child: DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: [c.gold.withValues(alpha: 0.16), c.bg.withValues(alpha: 0)],
                  stops: const [0, 0.4],
                ),
              ),
            ),
          ),
          SafeArea(
            child: SingleChildScrollView(
              keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
              padding: EdgeInsets.fromLTRB(Sp.xl, Sp.s, Sp.xl, bottom + Sp.xl),
              child: PageWidth(
                maxWidth: 460,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      children: [
                        Semantics(
                          button: true,
                          label: 'Go back',
                          child: PressableScale(
                            onTap: () => Navigator.of(context).maybePop(),
                            scale: 0.9,
                            child: Container(
                              width: 40,
                              height: 40,
                              alignment: Alignment.center,
                              decoration: BoxDecoration(
                                color: c.surface,
                                shape: BoxShape.circle,
                                border: Border.all(color: c.border),
                              ),
                              child: Icon(Icons.arrow_back_rounded, size: 18, color: c.text),
                            ),
                          ),
                        ),
                        const Spacer(),
                        const Logo(size: 34),
                      ],
                    ),
                    const SizedBox(height: Sp.xl),
                    Reveal(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                            decoration: BoxDecoration(
                              color: isLive
                                  ? c.gold.withValues(alpha: 0.12)
                                  : c.surface2,
                              borderRadius: BorderRadius.circular(Rd.pill),
                              border: Border.all(
                                color: isLive
                                    ? c.gold.withValues(alpha: 0.35)
                                    : c.border,
                              ),
                            ),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Icon(
                                  Icons.lock_outline_rounded,
                                  size: 12,
                                  color: isLive ? c.goldInk : c.muted,
                                ),
                                const SizedBox(width: 5),
                                Text(
                                  isLive ? 'LIVE WORKSPACE' : 'NOT CONNECTED',
                                  style: TextStyle(
                                    color: isLive ? c.goldInk : c.muted,
                                    fontSize: 10,
                                    fontWeight: FontWeight.w800,
                                    letterSpacing: 1.1,
                                    fontFamily: 'Manrope',
                                  ),
                                ),
                              ],
                            ),
                          ),
                          const SizedBox(height: Sp.m),
                          AnimatedSwitcher(
                            duration: const Duration(milliseconds: 220),
                            child: Text(
                              title,
                              key: ValueKey(title),
                              style: TextStyle(
                                color: c.text,
                                fontSize: 28,
                                height: 1.15,
                                fontWeight: FontWeight.w800,
                                letterSpacing: -0.8,
                                fontFamily: 'Manrope',
                              ),
                            ),
                          ),
                          const SizedBox(height: 6),
                          Text(
                            subtitle,
                            style: TextStyle(
                              color: c.muted,
                              fontSize: 13.5,
                              height: 1.5,
                              fontWeight: FontWeight.w500,
                              fontFamily: 'Manrope',
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: Sp.xl),
                    AppCard(
                      padding: const EdgeInsets.all(Sp.l),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          AppField(
                            label: 'Email address',
                            child: AppTextField(
                              value: _email,
                              onChanged: (v) {
                                _email = v;
                                if (_error.isNotEmpty) setState(() => _error = '');
                              },
                              placeholder: 'you@example.com',
                              keyboardType: TextInputType.emailAddress,
                              textInputAction: TextInputAction.next,
                              prefixIcon: Icons.alternate_email_rounded,
                              autofocus: widget.initialMode == AuthMode.reset,
                            ),
                          ),
                          AnimatedSize(
                            duration: const Duration(milliseconds: 260),
                            curve: Curves.easeOutCubic,
                            alignment: Alignment.topCenter,
                            child: _mode == AuthMode.reset
                                ? const SizedBox(width: double.infinity)
                                : Padding(
                                    padding: const EdgeInsets.only(top: Sp.m),
                                    child: AppField(
                                      label: 'Password',
                                      hint: _mode == AuthMode.signUp
                                          ? 'At least 6 characters.'
                                          : null,
                                      child: AppTextField(
                                        value: _password,
                                        onChanged: (v) {
                                          _password = v;
                                          if (_error.isNotEmpty) setState(() => _error = '');
                                        },
                                        placeholder: '••••••••',
                                        obscure: !_showPassword,
                                        textInputAction: TextInputAction.done,
                                        onSubmitted: (_) => _submit(),
                                        prefixIcon: Icons.lock_outline_rounded,
                                        suffix: Semantics(
                                          button: true,
                                          label: _showPassword ? 'Hide password' : 'Show password',
                                          child: PressableScale(
                                            onTap: () =>
                                                setState(() => _showPassword = !_showPassword),
                                            scale: 0.88,
                                            child: Padding(
                                              padding: const EdgeInsets.all(6),
                                              child: Icon(
                                                _showPassword
                                                    ? Icons.visibility_off_rounded
                                                    : Icons.visibility_rounded,
                                                size: 18,
                                                color: c.muted,
                                              ),
                                            ),
                                          ),
                                        ),
                                      ),
                                    ),
                                  ),
                          ),
                          if (_mode == AuthMode.signIn)
                            Align(
                              alignment: Alignment.centerRight,
                              child: Padding(
                                padding: const EdgeInsets.only(top: 6),
                                child: TextButton(
                                  onPressed:
                                      _busy ? null : () => _switchMode(AuthMode.reset),
                                  style: TextButton.styleFrom(
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 6,
                                      vertical: 4,
                                    ),
                                    minimumSize: Size.zero,
                                    tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                                  ),
                                  child: Text(
                                    'Forgot password?',
                                    style: TextStyle(
                                      color: c.goldInk,
                                      fontSize: 12.5,
                                      fontWeight: FontWeight.w700,
                                      fontFamily: 'Manrope',
                                    ),
                                  ),
                                ),
                              ),
                            ),
                          const SizedBox(height: Sp.m),
                          AnimatedSize(
                            duration: const Duration(milliseconds: 220),
                            curve: Curves.easeOutCubic,
                            alignment: Alignment.topCenter,
                            child: _error.isNotEmpty
                                ? Padding(
                                    padding: const EdgeInsets.only(bottom: Sp.m),
                                    child: InlineBanner(message: _error, error: true),
                                  )
                                : const SizedBox(width: double.infinity),
                          ),
                          AnimatedSize(
                            duration: const Duration(milliseconds: 220),
                            curve: Curves.easeOutCubic,
                            alignment: Alignment.topCenter,
                            child: _notice.isNotEmpty
                                ? Padding(
                                    padding: const EdgeInsets.only(bottom: Sp.m),
                                    child: InlineBanner(message: _notice, success: true),
                                  )
                                : const SizedBox(width: double.infinity),
                          ),
                          PrimaryButton(
                            label: ctaLabel,
                            busy: _busy,
                            onPressed: _submit,
                            icon: Icon(
                              _mode == AuthMode.reset
                                  ? Icons.mark_email_read_rounded
                                  : Icons.arrow_forward_rounded,
                              size: 17,
                              color: c.onGold,
                            ),
                          ),
                          const SizedBox(height: Sp.m),
                          _ModeSwitch(
                            text: _mode == AuthMode.signIn
                                ? 'New to VELTRIX?'
                                : 'Already have an account?',
                            action: _mode == AuthMode.signIn ? 'Create an account' : 'Sign in',
                            onTap: () => _switchMode(
                              _mode == AuthMode.signIn ? AuthMode.signUp : AuthMode.signIn,
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: Sp.l),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        _LegalLink(
                          label: 'Privacy',
                          onTap: () => openExternal(AppConfig.privacyUrl),
                        ),
                        Container(
                          width: 3,
                          height: 3,
                          margin: const EdgeInsets.symmetric(horizontal: 10),
                          decoration: BoxDecoration(
                            color: c.faint,
                            shape: BoxShape.circle,
                          ),
                        ),
                        _LegalLink(
                          label: 'Terms',
                          onTap: () => openExternal(AppConfig.termsUrl),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _ModeSwitch extends StatelessWidget {
  const _ModeSwitch({required this.text, required this.action, required this.onTap});
  final String text;
  final String action;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return Row(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        Flexible(
          child: Text(
            text,
            style: TextStyle(
              color: c.muted,
              fontSize: 12.5,
              fontWeight: FontWeight.w500,
              fontFamily: 'Manrope',
            ),
          ),
        ),
        const SizedBox(width: 5),
        PressableScale(
          onTap: onTap,
          scale: 0.95,
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 4, horizontal: 2),
            child: Text(
              action,
              style: TextStyle(
                color: c.goldInk,
                fontSize: 12.5,
                fontWeight: FontWeight.w800,
                fontFamily: 'Manrope',
              ),
            ),
          ),
        ),
      ],
    );
  }
}

class _LegalLink extends StatelessWidget {
  const _LegalLink({required this.label, required this.onTap});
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
            color: c.faint,
            fontSize: 12,
            fontWeight: FontWeight.w700,
            fontFamily: 'Manrope',
          ),
        ),
      ),
    );
  }
}
