import 'dart:async';

import 'package:flutter/material.dart';

import '../app/routing.dart';
import '../config/env.dart';
import '../data/models.dart';
import '../state/app_scope.dart';
import '../theme/app_theme.dart';
import '../widgets/animations.dart';
import '../widgets/common.dart';
import '../widgets/feedback.dart';
import '../widgets/forms.dart';
import '../widgets/headers.dart';
import '../widgets/sheets.dart';
import '../widgets/surfaces.dart';
import 'account_screen.dart';
import 'connections_screen.dart';

class SettingsScreen extends StatefulWidget {
  const SettingsScreen({super.key, this.focusAi = false});

  /// When true the view scrolls to the AI writer section after loading.
  final bool focusAi;

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  final GlobalKey _aiKey = GlobalKey();

  WorkerStatus? _worker;
  UserSettings _saved = UserSettings.defaults;
  UserSettings _draft = UserSettings.defaults;
  bool _loaded = false;
  bool _saving = false;
  bool _runBusy = false;
  bool _scrolledToAi = false;
  String _error = '';
  String _notice = '';
  Timer? _heartbeatTimer;

  @override
  void initState() {
    super.initState();
    _load();
    _heartbeatTimer = Timer.periodic(const Duration(seconds: 60), (_) {
      _refreshWorker();
    });
  }

  @override
  void dispose() {
    _heartbeatTimer?.cancel();
    super.dispose();
  }

  Future<void> _refreshWorker() async {
    try {
      final worker = await context.app.api.getWorkerStatus();
      if (!mounted) return;
      setState(() => _worker = worker);
    } catch (_) {
      // Keep the last known heartbeat.
    }
  }

  Future<void> _load() async {
    final services = context.app;
    final results = await Future.wait<Object?>([
      services.account.getSettings().catchError((_) => UserSettings.defaults),
      services.api
          .getWorkerStatus()
          .then<WorkerStatus?>((value) => value)
          .catchError((_) => null),
    ]);
    if (!mounted) return;
    final settings = results[0] as UserSettings;
    setState(() {
      _saved = settings;
      _draft = settings;
      _worker = results[1] as WorkerStatus?;
      _loaded = true;
    });
    _maybeFocusAi();
  }

  void _maybeFocusAi() {
    if (!widget.focusAi || _scrolledToAi || !_loaded) return;
    _scrolledToAi = true;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final ctx = _aiKey.currentContext;
      if (ctx == null || !mounted) return;
      Scrollable.ensureVisible(
        ctx,
        duration: const Duration(milliseconds: 560),
        curve: Curves.easeOutCubic,
        alignment: 0.04,
      );
    });
  }

  bool get _dirty =>
      _saved.aiProvider != _draft.aiProvider ||
      _saved.aiPrimaryModel != _draft.aiPrimaryModel ||
      _saved.aiFallbackModel != _draft.aiFallbackModel ||
      _saved.scrapeIntervalHours != _draft.scrapeIntervalHours;

  void _edit(UserSettings next) {
    setState(() {
      _draft = next;
      _error = '';
    });
  }

  Future<void> _persist() async {
    if (_saving || !_dirty) return;
    setState(() {
      _saving = true;
      _error = '';
      _notice = '';
    });
    try {
      await context.app.account.saveSettings(
        aiProvider: _draft.aiProvider,
        aiPrimaryModel: _draft.aiPrimaryModel?.trim().isEmpty ?? true
            ? null
            : _draft.aiPrimaryModel!.trim(),
        aiFallbackModel: _draft.aiFallbackModel?.trim().isEmpty ?? true
            ? null
            : _draft.aiFallbackModel!.trim(),
        scrapeIntervalHours: _draft.scrapeIntervalHours,
      );
      if (!mounted) return;
      setState(() {
        _saved = _draft;
        _notice = 'Automation settings saved. The worker picks them up on the next cycle.';
      });
    } catch (error) {
      if (!mounted) return;
      setState(() => _error = friendlyError(error, 'Could not save your settings.'));
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _runNow() async {
    if (_runBusy) return;
    setState(() {
      _runBusy = true;
      _error = '';
      _notice = '';
    });
    try {
      await context.app.account.requestRun();
      if (!mounted) return;
      setState(() {
        _notice = 'Run requested. The worker starts within a minute when it is online.';
      });
    } catch (error) {
      if (!mounted) return;
      setState(() => _error = friendlyError(error, 'Could not request a run.'));
    } finally {
      if (mounted) setState(() => _runBusy = false);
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

  String _heartbeat() {
    final seen = _worker?.seenSeconds;
    if (seen == null) return 'no heartbeat yet';
    final mins = seen ~/ 60;
    if (mins < 1) return 'just now';
    if (mins < 60) return '$mins min ago';
    return '${mins ~/ 60} h ago';
  }

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final services = context.app;
    final isLive = services.isLive;
    final email = context.session.email;
    final worker = _worker;
    final workerLive = worker?.seenSeconds != null && worker!.seenSeconds! <= 900;
    final primaryModel = _draft.aiPrimaryModel?.trim() ?? '';
    final wrongProvider = primaryModel.isNotEmpty &&
        (_draft.aiProvider == 'nvidia'
            ? primaryModel.contains(':') || primaryModel.startsWith('nvidia/')
            : !primaryModel.contains('/'));
    final subtitle = email ?? (isLive ? 'Session expired' : 'Not connected');

    return Scaffold(
      backgroundColor: c.bg,
      body: Column(
        children: [
          PageWidth(
            child: DetailHero(
              title: 'Automation & settings',
              subtitle: subtitle,
              onBack: () => Navigator.of(context).maybePop(),
            ),
          ),
          Expanded(
            child: PageWidth(
              child: SingleChildScrollView(
                physics: const BouncingScrollPhysics(),
                padding: const EdgeInsets.fromLTRB(Sp.l, Sp.m, Sp.l, Sp.xxl),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // Live status strip.
                    _StatusStrip(
                      workerLive: workerLive,
                      heartbeat: _heartbeat(),
                      schema: worker?.schemaVersion,
                      loading: !_loaded,
                    ),
                    if (!isLive) ...[
                      const SizedBox(height: Sp.m),
                      const InlineBanner(message: AppConfig.notConfiguredMessage, warning: true),
                    ],
                    if (!_loaded) ...[
                      const SizedBox(height: Sp.l),
                      const Center(child: CircularProgressIndicator()),
                    ] else ...[
                      // ---------------------------------------------------- Automation.
                      const SectionTitle('Automation'),
                      AppCard(
                        padding: const EdgeInsets.all(14),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            PressableScale(
                              onTap: _runNow,
                              scale: 0.985,
                              haptic: true,
                              child: Padding(
                                padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 8),
                                child: Row(
                                  children: [
                                    IconTile(
                                      icon: Icons.play_arrow_rounded,
                                      color: c.accent,
                                      size: 38,
                                      radius: 12,
                                    ),
                                    const SizedBox(width: 12),
                                    Expanded(
                                      child: Column(
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        children: [
                                          Text(
                                            'Run pipeline now',
                                            style: context.cardTitle.copyWith(fontSize: 14.5),
                                          ),
                                          const SizedBox(height: 2),
                                          Text(
                                            'Scrape, write captions, publish — one pass.',
                                            style: context.support.copyWith(color: c.muted),
                                          ),
                                        ],
                                      ),
                                    ),
                                    const SizedBox(width: 8),
                                    if (_runBusy)
                                      SizedBox(
                                        width: 17,
                                        height: 17,
                                        child: CircularProgressIndicator(
                                          strokeWidth: 2,
                                          color: c.accent,
                                        ),
                                      )
                                    else
                                      Icon(Icons.chevron_right_rounded, size: 18, color: c.faint),
                                  ],
                                ),
                              ),
                            ),
                            const Hairline(),
                            const SizedBox(height: Sp.m),
                            AppField(
                              label: 'Scrape interval (hours)',
                              hint: 'How often the worker looks for new videos.',
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  AppStepper(
                                    value: _draft.scrapeIntervalHours.clamp(1, 48),
                                    min: 1,
                                    max: 48,
                                    suffix: 'h',
                                    onChanged: (v) => _edit(_draft.copyWith(scrapeIntervalHours: v)),
                                  ),
                                  const SizedBox(height: 10),
                                  Row(
                                    children: [
                                      for (final hours in const [6, 12, 24, 48]) ...[
                                        Expanded(
                                          child: _PresetChip(
                                            label: '${hours}h',
                                            active: _draft.scrapeIntervalHours == hours,
                                            onTap: () =>
                                                _edit(_draft.copyWith(scrapeIntervalHours: hours)),
                                          ),
                                        ),
                                        if (hours != 48) const SizedBox(width: Sp.s),
                                      ],
                                    ],
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),

                      // ---------------------------------------------------- AI writer.
                      Container(
                        key: _aiKey,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const SectionTitle('AI writer'),
                            AppCard(
                              padding: const EdgeInsets.all(14),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.stretch,
                                children: [
                                  AppField(
                                    label: 'Provider',
                                    hint: 'Both run on your own API key, set on the dashboard.',
                                    child: Segmented<String>(
                                      value: _draft.aiProvider,
                                      onChanged: (v) => _edit(_draft.copyWith(aiProvider: v)),
                                      options: const [
                                        SegmentOption(id: 'openrouter', label: 'OpenRouter'),
                                        SegmentOption(id: 'nvidia', label: 'NVIDIA'),
                                      ],
                                    ),
                                  ),
                                  const SizedBox(height: Sp.m),
                                  AppField(
                                    label: 'Primary model',
                                    hint: _draft.aiProvider == 'nvidia'
                                        ? 'NVIDIA NIM ids look like meta/llama-3.1-8b-instruct — no vendor prefix, no :free suffix.'
                                        : 'OpenRouter ids look like nvidia/nemotron-3.5-lightning:free.',
                                    child: AppTextField(
                                      value: _draft.aiPrimaryModel ?? '',
                                      onChanged: (v) =>
                                          _edit(_draft.copyWith(aiPrimaryModel: v)),
                                      placeholder: 'nvidia/nemotron-3.5-lightning:free',
                                      semanticLabel: 'Primary AI model',
                                    ),
                                  ),
                                  AnimatedSize(
                                    duration: const Duration(milliseconds: 220),
                                    curve: Curves.easeOutCubic,
                                    alignment: Alignment.topCenter,
                                    child: wrongProvider
                                        ? Padding(
                                            padding: const EdgeInsets.only(top: Sp.s),
                                            child: InlineBanner(
                                              message: _draft.aiProvider == 'nvidia'
                                                  ? 'This id is an OpenRouter id. NVIDIA NIM answers HTTP 404 for it — pick a NIM model id or switch the provider.'
                                                  : 'This looks like a NVIDIA NIM id. OpenRouter needs vendor/model (optionally :free).',
                                              warning: true,
                                            ),
                                          )
                                        : const SizedBox(width: double.infinity),
                                  ),
                                  const SizedBox(height: Sp.m),
                                  AppField(
                                    label: 'Fallback model',
                                    hint: 'Used when the primary is rate-limited.',
                                    child: AppTextField(
                                      value: _draft.aiFallbackModel ?? '',
                                      onChanged: (v) =>
                                          _edit(_draft.copyWith(aiFallbackModel: v)),
                                      placeholder: 'meta-llama/llama-3.1-8b-instruct:free',
                                      semanticLabel: 'Fallback AI model',
                                    ),
                                  ),
                                  const SizedBox(height: Sp.l),
                                  PrimaryButton(
                                    label: _dirty ? 'Save automation' : 'Saved',
                                    busy: _saving,
                                    disabled: !_dirty || _saving,
                                    onPressed: _persist,
                                    icon: Icon(Icons.memory_rounded, size: 17, color: c.onAccent),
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
                          ],
                        ),
                      ),

                      // ---------------------------------------------------- Appearance.
                      const SectionTitle('Appearance'),
                      AppCard(
                        padding: const EdgeInsets.all(14),
                        child: ListenableBuilder(
                          listenable: services.theme,
                          builder: (context, _) {
                            final dark = services.theme.isDark;
                            return Column(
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
                                      dark ? 'Dark theme' : 'Light theme',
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
                                  value: dark ? 'dark' : 'light',
                                  onChanged: services.theme.setMode,
                                  options: [
                                    SegmentOption(
                                      id: 'light',
                                      label: 'Light',
                                      icon: Icon(
                                        Icons.light_mode_rounded,
                                        size: 16,
                                        color: dark ? c.muted : c.text,
                                      ),
                                    ),
                                    SegmentOption(
                                      id: 'dark',
                                      label: 'Dark',
                                      icon: Icon(
                                        Icons.dark_mode_rounded,
                                        size: 16,
                                        color: dark ? c.text : c.muted,
                                      ),
                                    ),
                                  ],
                                ),
                                const SizedBox(height: 8),
                                Text(
                                  'Light is the bright default palette; dark is built for low-light publishing sessions.',
                                  style: context.support.copyWith(color: c.muted, height: 1.4),
                                ),
                              ],
                            );
                          },
                        ),
                      ),

                      // ---------------------------------------------------- Account.
                      const SectionTitle('Account'),
                      AppCard(
                        padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 4),
                        child: Column(
                          children: [
                            _LinkRow(
                              icon: Icons.person_rounded,
                              color: c.accent,
                              label: 'Profile & security',
                              hint: 'Email, password reset, session',
                              onTap: () =>
                                  pushScreen<void>(context, (_) => const AccountScreen()),
                            ),
                            const Hairline(indent: 12, endIndent: 12),
                            _LinkRow(
                              icon: Icons.link_rounded,
                              color: c.accentBlue,
                              label: 'Connections',
                              hint: 'Platform accounts and API keys',
                              onTap: () =>
                                  pushScreen<void>(context, (_) => const ConnectionsScreen()),
                            ),
                            const Hairline(indent: 12, endIndent: 12),
                            _LinkRow(
                              icon: Icons.shield_rounded,
                              color: c.ok,
                              label: 'Keys live in your Supabase',
                              hint: 'Bring-your-own-credentials, no shared pools',
                              external: true,
                              onTap: () => openExternal(AppConfig.settingsUrl),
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

class _StatusStrip extends StatelessWidget {
  const _StatusStrip({
    required this.workerLive,
    required this.heartbeat,
    required this.schema,
    required this.loading,
  });

  final bool workerLive;
  final String heartbeat;
  final String? schema;
  final bool loading;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final tone = workerLive ? c.ok : c.warn;
    Widget item(String label, String value, {Color? color}) {
      return Expanded(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              label,
              style: TextStyle(
                color: c.muted,
                fontSize: 10.5,
                fontWeight: FontWeight.w600,
                fontFamily: 'Manrope',
              ),
            ),
            const SizedBox(height: 3),
            Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                if (label == 'Worker') ...[
                  PulseDot(color: color ?? c.text, size: 6),
                  const SizedBox(width: 5),
                ],
                Flexible(
                  child: Text(
                    value,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      color: color ?? c.text,
                      fontSize: 12.5,
                      fontWeight: FontWeight.w800,
                      fontFamily: 'Manrope',
                    ),
                  ),
                ),
              ],
            ),
          ],
        ),
      );
    }

    final divider = Container(width: 1, height: 24, color: c.border);
    return Container(
      decoration: BoxDecoration(
        color: c.surface,
        borderRadius: BorderRadius.circular(Rd.m),
        border: Border.all(color: c.border),
        boxShadow: [
          BoxShadow(
            color: c.shadow.withValues(alpha: c.dark ? 0.28 : 0.05),
            blurRadius: 16,
            offset: const Offset(0, 6),
          ),
        ],
      ),
      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 12),
      child: loading
          ? Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                SizedBox(
                  width: 14,
                  height: 14,
                  child: CircularProgressIndicator(strokeWidth: 2, color: c.accent),
                ),
                const SizedBox(width: 8),
                Text(
                  'Reading worker status',
                  style: context.support.copyWith(color: c.muted),
                ),
              ],
            )
          : Row(
              children: [
                item('Worker', workerLive ? 'Online' : 'Offline', color: tone),
                divider,
                item('Last seen', heartbeat.replaceAll(' ago', '')),
                divider,
                item('Schema', schema != null && schema!.isNotEmpty ? 'v$schema' : '—'),
              ],
            ),
    );
  }
}

class _PresetChip extends StatelessWidget {
  const _PresetChip({required this.label, required this.active, required this.onTap});

  final String label;
  final bool active;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return PressableScale(
      onTap: onTap,
      scale: 0.95,
      haptic: true,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 200),
        curve: Curves.easeOut,
        height: 38,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: active ? c.accent.withValues(alpha: 0.12) : c.surface2,
          borderRadius: BorderRadius.circular(Rd.xs),
          border: Border.all(
            color: active ? c.accent.withValues(alpha: 0.8) : c.border,
            width: active ? 1.3 : 1,
          ),
        ),
        child: Text(
          label,
          style: TextStyle(
            color: active ? c.accent : c.muted,
            fontSize: 12.5,
            fontWeight: FontWeight.w800,
            fontFamily: 'Manrope',
          ),
        ),
      ),
    );
  }
}

class _LinkRow extends StatelessWidget {
  const _LinkRow({
    required this.icon,
    required this.color,
    required this.label,
    required this.hint,
    required this.onTap,
    this.external = false,
  });

  final IconData icon;
  final Color color;
  final String label;
  final String hint;
  final VoidCallback onTap;
  final bool external;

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
                    label,
                    style: TextStyle(
                      color: c.text,
                      fontSize: 14,
                      fontWeight: FontWeight.w700,
                      fontFamily: 'Manrope',
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    hint,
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
            Icon(
              external ? Icons.open_in_new_rounded : Icons.chevron_right_rounded,
              size: external ? 15 : 18,
              color: c.faint,
            ),
          ],
        ),
      ),
    );
  }
}
