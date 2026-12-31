import 'package:flutter/material.dart';

import '../app/routing.dart';
import '../config/env.dart';
import '../data/log_format.dart';
import '../data/models.dart';
import '../data/schedule.dart';
import '../state/app_scope.dart';
import '../theme/app_theme.dart';
import '../widgets/animations.dart';
import '../widgets/common.dart';
import '../widgets/feedback.dart';
import '../widgets/forms.dart';
import '../widgets/nav.dart';
import '../widgets/surfaces.dart';
import 'account_screen.dart';
import 'activity_screen.dart';
import 'alerts_screen.dart';
import 'brand_editor_screen.dart';
import 'insights_screen.dart';
import 'video_detail_screen.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key, required this.active, required this.onSelectTab});

  final bool active;
  final ValueChanged<int> onSelectTab;

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeData {
  const _HomeData({
    required this.overview,
    required this.queue,
    required this.brands,
    required this.worker,
    required this.logs,
    required this.history,
    required this.profiles,
  });

  final Overview? overview;
  final List<QueueVideo> queue;
  final List<Brand> brands;
  final WorkerStatus? worker;
  final List<LogEntry> logs;
  final List<DayBucket> history;
  final int? profiles;
}

class _HomeScreenState extends State<HomeScreen> {
  final GlobalKey<ScaffoldState> _scaffoldKey = GlobalKey<ScaffoldState>();
  _HomeData? _data;
  bool _loading = true;
  bool _runBusy = false;
  String _runNote = '';
  bool _runOk = true;
  int _range = 7;
  int _loadToken = 0;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void didUpdateWidget(covariant HomeScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.active && !oldWidget.active) _load(silent: true);
  }

  Future<void> _load({bool silent = false}) async {
    final token = ++_loadToken;
    final services = context.app;
    if (!silent && mounted) setState(() => _loading = true);
    final results = await Future.wait<dynamic>([
      services.api.getOverview().then<Overview?>((v) => v).catchError((_) => null),
      services.queue.listVideos().catchError((_) => <QueueVideo>[]),
      services.brands.listBrands().catchError((_) => <Brand>[]),
      services.api.getWorkerStatus().then<WorkerStatus?>((v) => v).catchError((_) => null),
      services.account.listLogs(from: 0, to: 2).catchError((_) => <LogEntry>[]),
      services.calendar.getPublishingHistory(days: 30).catchError((_) => <DayBucket>[]),
      services.isLive
          ? services.brands.listProfiles().then<int?>((p) => p.length).catchError((_) => null)
          : Future<int?>.value(null),
      _alertsQuiet(),
    ]);
    if (!mounted || token != _loadToken) return;
    setState(() {
      _data = _HomeData(
        overview: results[0] as Overview?,
        queue: results[1] as List<QueueVideo>,
        brands: results[2] as List<Brand>,
        worker: results[3] as WorkerStatus?,
        logs: results[4] as List<LogEntry>,
        history: results[5] as List<DayBucket>,
        profiles: results[6] as int?,
      );
      _loading = false;
    });
  }

  Future<void> _refresh() => _load(silent: true);

  Future<void> _runNow() async {
    if (_runBusy) return;
    setState(() => _runBusy = true);
    try {
      await context.app.account.requestRun();
      if (!mounted) return;
      setState(() {
        _runOk = true;
        _runNote = 'Run requested — the worker starts within a minute when online.';
      });
      AppToast.show(context, 'Run requested.', tone: ToastTone.success);
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _runOk = false;
        _runNote = friendlyError(error, 'Could not request a run.');
      });
    } finally {
      if (mounted) setState(() => _runBusy = false);
    }
  }

  Future<void> _openEditor({String? brandId}) async {
    await pushScreen<void>(context, (_) => BrandEditorScreen(brandId: brandId));
    if (mounted) _load(silent: true);
  }

  Future<void> _openVideo(String id) async {
    await pushScreen<void>(context, (_) => VideoDetailScreen(videoId: id));
    if (mounted) _load(silent: true);
  }

  Future<void> _alertsQuiet() async {
    try {
      await context.app.alerts.refresh();
    } catch (_) {
      // Alerts are best-effort on the home dashboard.
    }
  }

  Future<void> _openAlerts() async {
    await pushScreen<void>(context, (_) => const AlertsScreen());
    if (mounted) _load(silent: true);
  }

  Future<void> _openInsights() async {
    await pushScreen<void>(context, (_) => const InsightsScreen());
    if (mounted) _load(silent: true);
  }

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final scope = AppScope.read(context);
    final data = _data;
    final overview = data?.overview;
    final worker = data?.worker;
    final email = scope.session.email ?? '';
    final displayName = email.contains('@') ? email.split('@').first : email;
    final workerLive = worker?.seenSeconds != null && worker!.seenSeconds! <= 900;
    final heartbeat = _heartbeat(worker?.seenSeconds);
    final hour = DateTime.now().hour;
    final greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
    final brands = data?.brands ?? const <Brand>[];
    final upcoming = (data?.queue ?? const <QueueVideo>[])
        .where((v) => !v.fullyDone && !v.isFailed)
        .take(4)
        .toList();
    final logs = data?.logs ?? const <LogEntry>[];

    return Scaffold(
      key: _scaffoldKey,
      backgroundColor: c.bg,
      drawer: AppDrawer(onSelectTab: widget.onSelectTab),
      body: Column(
        children: [
          _TopBar(
            email: email,
            onMenu: () => _scaffoldKey.currentState?.openDrawer(),
            onAlerts: _openAlerts,
            alertBadge: context.app.alerts.unread > 0,
            onProfile: () => pushScreen<void>(context, (_) => const AccountScreen()),
          ),
          Expanded(
            child: RefreshIndicator(
              onRefresh: _refresh,
              color: c.goldInk,
              backgroundColor: c.surface,
              edgeOffset: 4,
              child: PageWidth(
                child: ListView(
                  physics: const AlwaysScrollableScrollPhysics(parent: BouncingScrollPhysics()),
                  padding: const EdgeInsets.fromLTRB(Sp.l, Sp.m, Sp.l, Sp.xl),
                  children: [
                    // Workspace pill.
                    Align(
                      alignment: Alignment.centerLeft,
                      child: PressableScale(
                        onTap: () => widget.onSelectTab(3),
                        scale: 0.97,
                        haptic: true,
                        child: Container(
                          height: 36,
                          padding: const EdgeInsets.only(left: 5, right: 10),
                          decoration: BoxDecoration(
                            color: c.surface,
                            borderRadius: BorderRadius.circular(Rd.pill),
                            border: Border.all(color: c.border),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              LetterTile(
                                name: brands.isNotEmpty ? brands.first.name : 'All',
                                size: 26,
                                radius: 13,
                                fontSize: 11,
                                imageUrl: brands.isNotEmpty ? brands.first.logoUrl : null,
                              ),
                              const SizedBox(width: 8),
                              ConstrainedBox(
                                constraints: const BoxConstraints(maxWidth: 210),
                                child: Text(
                                  brands.length == 1
                                      ? brands.first.name
                                      : brands.length > 1
                                          ? '${brands.length} brands'
                                          : 'No workspace yet',
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: TextStyle(
                                    color: c.text,
                                    fontSize: 12.5,
                                    fontWeight: FontWeight.w700,
                                    fontFamily: 'Manrope',
                                  ),
                                ),
                              ),
                              const SizedBox(width: 4),
                              Icon(Icons.keyboard_arrow_down_rounded, size: 16, color: c.faint),
                            ],
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(height: Sp.m),
                    // Welcome block.
                    Reveal(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            displayName.isEmpty ? greeting : '$greeting, $displayName',
                            style: TextStyle(
                              color: c.text,
                              fontSize: 24,
                              height: 1.2,
                              fontWeight: FontWeight.w800,
                              letterSpacing: -0.6,
                              fontFamily: 'Manrope',
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            "Here's what's happening with your content.",
                            style: TextStyle(
                              color: c.muted,
                              fontSize: 13.5,
                              fontWeight: FontWeight.w500,
                              fontFamily: 'Manrope',
                            ),
                          ),
                          const SizedBox(height: 8),
                          Row(
                            children: [
                              PulseDot(color: workerLive ? c.ok : c.warn, size: 7),
                              const SizedBox(width: 6),
                              Flexible(
                                child: Text(
                                  'Automation ${workerLive ? 'running' : 'idle'} · heartbeat $heartbeat',
                                  style: TextStyle(
                                    color: c.muted,
                                    fontSize: 12,
                                    fontWeight: FontWeight.w600,
                                    fontFamily: 'Manrope',
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: Sp.m),
                    // Quick actions: primary CTA on its own row, then a tidy
                    // row of equal-width shortcuts (no ragged wrapping).
                    _QuickPrimary(
                      label: _runBusy ? 'Starting…' : 'Run automation',
                      busy: _runBusy,
                      onTap: _runBusy ? null : _runNow,
                    ),
                    const SizedBox(height: 8),
                    Row(
                      children: [
                        Expanded(
                          child: _QuickChip(
                            icon: Icons.video_library_rounded,
                            label: 'Content',
                            onTap: () => widget.onSelectTab(1),
                          ),
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: _QuickChip(
                            icon: Icons.add_rounded,
                            label: 'Brand',
                            onTap: () => _openEditor(),
                          ),
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: _QuickChip(
                            icon: Icons.calendar_month_rounded,
                            label: 'Calendar',
                            onTap: () => widget.onSelectTab(2),
                          ),
                        ),
                      ],
                    ),
                    AnimatedSize(
                      duration: const Duration(milliseconds: 240),
                      curve: Curves.easeOutCubic,
                      alignment: Alignment.topCenter,
                      child: _runNote.isEmpty
                          ? const SizedBox(width: double.infinity)
                          : Padding(
                              padding: const EdgeInsets.only(top: Sp.s),
                              child: InlineBanner(
                                message: _runNote,
                                success: _runOk,
                                error: !_runOk,
                              ),
                            ),
                    ),
                    SectionTitle(
                      'Overview',
                      trailing: _TextAction(label: 'Insights', onTap: _openInsights),
                    ),
                    _MetricGrid(overview: overview),
                    const SizedBox(height: Sp.m),
                    // Chart.
                    _ChartCard(
                      history: data?.history ?? const <DayBucket>[],
                      range: _range,
                      onRange: (r) => setState(() => _range = r),
                    ),
                    const SizedBox(height: Sp.m),
                    // Pipeline.
                    AppCard(
                      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 14),
                      child: Row(
                        children: [
                          _PipelineStage(
                            icon: Icons.sensors_rounded,
                            label: 'Collection',
                            value: data == null
                                ? '—'
                                : (data.profiles != null ? '${data.profiles}' : '—'),
                            color: c.accentViolet,
                          ),
                          _PipelineDivider(),
                          _PipelineStage(
                            icon: Icons.auto_awesome_rounded,
                            label: 'AI',
                            value: '—',
                            color: c.gold,
                          ),
                          _PipelineDivider(),
                          _PipelineStage(
                            icon: Icons.video_library_rounded,
                            label: 'Queue',
                            value: overview != null ? '${overview.queued}' : '—',
                            color: c.accent,
                          ),
                          _PipelineDivider(),
                          _PipelineStage(
                            icon: Icons.send_rounded,
                            label: 'Published',
                            value: overview != null ? '${overview.uploadedAllTime}' : '—',
                            color: c.ok,
                          ),
                        ],
                      ),
                    ),
                    // Active brands.
                    SectionTitle(
                      'Active brands',
                      trailing: _TextAction(label: 'View all', onTap: () => widget.onSelectTab(3)),
                    ),
                    AppCard(
                      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
                      child: brands.isEmpty
                          ? Padding(
                              padding: const EdgeInsets.all(14),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    'No brands yet — create one to start the pipeline.',
                                    style: context.support.copyWith(color: c.muted),
                                  ),
                                  const SizedBox(height: 10),
                                  _QuickPrimary(
                                    label: 'Create brand',
                                    icon: Icons.add_rounded,
                                    onTap: () => _openEditor(),
                                  ),
                                ],
                              ),
                            )
                          : Column(
                              children: [
                                for (var i = 0; i < brands.length; i++) ...[
                                  if (i > 0) const Hairline(indent: 12, endIndent: 12),
                                  _BrandRow(
                                    brand: brands[i],
                                    onTap: () => _openEditor(brandId: brands[i].id),
                                  ),
                                ],
                              ],
                            ),
                    ),
                    // Upcoming content.
                    SectionTitle(
                      'Upcoming content',
                      trailing: _TextAction(label: 'Queue', onTap: () => widget.onSelectTab(1)),
                    ),
                    if (data == null)
                      const AppCard(
                        padding: EdgeInsets.all(14),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            ShimmerBox(height: 13, width: 220),
                            SizedBox(height: 8),
                            ShimmerBox(height: 11, width: 140),
                          ],
                        ),
                      )
                    else if (upcoming.isEmpty)
                      const EmptyState(
                        title: 'Queue is clear',
                        hint: 'Published and failed items are not upcoming. New scrapes refill the queue.',
                        icon: Icons.playlist_play_rounded,
                      )
                    else
                      AppCard(
                        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
                        child: Column(
                          children: [
                            for (var i = 0; i < upcoming.length; i++) ...[
                              if (i > 0) const Hairline(indent: 12, endIndent: 12),
                              _UpcomingRow(
                                video: upcoming[i],
                                onTap: () => _openVideo(upcoming[i].id),
                              ),
                            ],
                          ],
                        ),
                      ),
                    // Recent activity.
                    if (logs.isNotEmpty) ...[
                      SectionTitle(
                        'Recent activity',
                        trailing: _TextAction(
                          label: 'View all',
                          onTap: () => pushScreen<void>(context, (_) => const ActivityScreen()),
                        ),
                      ),
                      AppCard(
                        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
                        child: Column(
                          children: [
                            for (var i = 0; i < logs.length; i++) ...[
                              if (i > 0) const Hairline(indent: 12, endIndent: 12),
                              _LogRow(
                                log: logs[i],
                                onTap: () => pushScreen<void>(context, (_) => const ActivityScreen()),
                              ),
                            ],
                          ],
                        ),
                      ),
                    ],
                    if (_loading && data == null) ...[
                      const SizedBox(height: Sp.l),
                      const Center(
                        child: SizedBox(
                          width: 18,
                          height: 18,
                          child: CircularProgressIndicator(strokeWidth: 2),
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

  static String _heartbeat(int? seenSeconds) {
    if (seenSeconds == null) return 'no heartbeat yet';
    final mins = seenSeconds ~/ 60;
    if (mins < 1) return 'just now';
    if (mins < 60) return '${mins}m ago';
    return '${mins ~/ 60}h ago';
  }
}

/* ------------------------------------------------------------------ top bar */

class _TopBar extends StatelessWidget {
  const _TopBar({
    required this.email,
    required this.onMenu,
    required this.onAlerts,
    required this.onProfile,
    this.alertBadge = false,
  });

  final String email;
  final VoidCallback onMenu;
  final VoidCallback onAlerts;
  final VoidCallback onProfile;
  final bool alertBadge;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return PageWidth(
      child: Container(
        padding: EdgeInsets.fromLTRB(Sp.l, MediaQuery.paddingOf(context).top + Sp.s, Sp.l, Sp.s),
        decoration: BoxDecoration(
          color: c.surface,
          border: Border(bottom: BorderSide(color: c.border)),
        ),
        child: Row(
          children: [
            HeaderIconButton(
              icon: Icons.menu_rounded,
              label: 'Open navigation',
              onPressed: onMenu,
            ),
            const SizedBox(width: 10),
            Image.asset(
              'assets/images/veltrix-mark.png',
              width: 28,
              height: 28,
              errorBuilder: (_, __, ___) => const Logo(size: 28),
            ),
            const SizedBox(width: 7),
            Text(
              'VELTRIX',
              style: TextStyle(
                color: c.text,
                fontSize: 14,
                fontWeight: FontWeight.w800,
                letterSpacing: 2.2,
                fontFamily: 'Manrope',
              ),
            ),
            const Spacer(),
            HeaderIconButton(
              icon: alertBadge
                  ? Icons.notifications_active_rounded
                  : Icons.notifications_none_rounded,
              label: 'Open alerts',
              onPressed: onAlerts,
              badge: alertBadge,
            ),
            const SizedBox(width: 8),
            Semantics(
              button: true,
              label: 'Open profile',
              child: PressableScale(
                onTap: onProfile,
                scale: 0.9,
                haptic: true,
                child: Avatar(
                  name: email.isEmpty ? 'V' : email.split('@').first,
                  size: 36,
                  ring: false,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/* ------------------------------------------------------------- quick actions */

class _QuickPrimary extends StatelessWidget {
  const _QuickPrimary({required this.label, this.onTap, this.icon, this.busy = false});
  final String label;
  final VoidCallback? onTap;
  final IconData? icon;
  final bool busy;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return PressableScale(
      onTap: onTap,
      scale: 0.96,
      haptic: true,
      child: Container(
        height: 44,
        width: double.infinity,
        padding: const EdgeInsets.symmetric(horizontal: 14),
        decoration: BoxDecoration(
          gradient: c.ctaLinear,
          borderRadius: BorderRadius.circular(Rd.s),
          boxShadow: [
            BoxShadow(
              color: c.gold.withValues(alpha: 0.34),
              blurRadius: 14,
              offset: const Offset(0, 6),
            ),
          ],
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            if (busy)
              SizedBox(
                width: 13,
                height: 13,
                child: CircularProgressIndicator(strokeWidth: 2, color: c.onGold),
              )
            else
              Icon(icon ?? Icons.play_arrow_rounded, size: 16, color: c.onGold),
            const SizedBox(width: 6),
            Text(
              label,
              style: TextStyle(
                color: c.onGold,
                fontSize: 13,
                fontWeight: FontWeight.w800,
                fontFamily: 'Manrope',
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _QuickChip extends StatelessWidget {
  const _QuickChip({required this.icon, required this.label, required this.onTap});
  final IconData icon;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return PressableScale(
      onTap: onTap,
      scale: 0.96,
      haptic: true,
      child: Container(
        height: 40,
        padding: const EdgeInsets.symmetric(horizontal: 8),
        decoration: BoxDecoration(
          color: c.surface,
          borderRadius: BorderRadius.circular(Rd.s),
          border: Border.all(color: c.border),
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(icon, size: 15, color: c.goldInk),
            const SizedBox(width: 5),
            Flexible(
              child: Text(
                label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  color: c.text,
                  fontSize: 12.5,
                  fontWeight: FontWeight.w700,
                  fontFamily: 'Manrope',
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _TextAction extends StatelessWidget {
  const _TextAction({required this.label, required this.onTap});
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return PressableScale(
      onTap: onTap,
      scale: 0.94,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              label,
              style: TextStyle(
                color: c.goldInk,
                fontSize: 12,
                fontWeight: FontWeight.w800,
                fontFamily: 'Manrope',
              ),
            ),
            Icon(Icons.chevron_right_rounded, size: 16, color: c.goldInk),
          ],
        ),
      ),
    );
  }
}

/* ------------------------------------------------------------------- metrics */

class _MetricGrid extends StatelessWidget {
  const _MetricGrid({required this.overview});
  final Overview? overview;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final o = overview;
    return AppCard(
      padding: EdgeInsets.zero,
      child: Column(
        children: [
          IntrinsicHeight(
            child: Row(
              children: [
                Expanded(
                  child: _MetricCell(
                    value: o != null ? '${o.queued}' : '—',
                    label: 'Queued',
                    tone: c.goldInk,
                    icon: Icons.video_library_rounded,
                  ),
                ),
                VerticalDivider(width: 1, thickness: 1, color: c.border),
                Expanded(
                  child: _MetricCell(
                    value: o != null ? '${o.uploadedToday}' : '—',
                    label: 'Published · 24h',
                    tone: c.ok,
                    icon: Icons.check_circle_rounded,
                  ),
                ),
              ],
            ),
          ),
          const Hairline(),
          IntrinsicHeight(
            child: Row(
              children: [
                Expanded(
                  child: _MetricCell(
                    value: o != null ? '${o.failed}' : '—',
                    label: 'Failed',
                    tone: o != null && o.failed > 0 ? c.err : null,
                    icon: Icons.error_rounded,
                  ),
                ),
                VerticalDivider(width: 1, thickness: 1, color: c.border),
                Expanded(
                  child: _MetricCell(
                    value: o?.successRate != null ? '${(o!.successRate! * 100).round()}%' : 'N/A',
                    label: 'Success rate',
                    tone: o?.successRate != null ? c.accentBlue : null,
                    icon: Icons.verified_rounded,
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

class _MetricCell extends StatelessWidget {
  const _MetricCell({
    required this.value,
    required this.label,
    this.tone,
    required this.icon,
  });

  final String value;
  final String label;
  final Color? tone;
  final IconData icon;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final color = tone ?? c.text;
    return Padding(
      padding: const EdgeInsets.fromLTRB(14, 14, 14, 14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(child: _AnimatedMetricValue(value: value, color: color)),
              Icon(icon, size: 16, color: color.withValues(alpha: 0.6)),
            ],
          ),
          const SizedBox(height: 3),
          Text(
            label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              color: c.muted,
              fontSize: 12,
              fontWeight: FontWeight.w600,
              fontFamily: 'Manrope',
            ),
          ),
        ],
      ),
    );
  }
}

/// Metric value that counts up to its numeric target (and re-counts smoothly
/// when the value changes) while leaving non-numeric placeholders (—, N/A)
/// static.
class _AnimatedMetricValue extends StatelessWidget {
  const _AnimatedMetricValue({required this.value, required this.color});

  final String value;
  final Color color;

  TextStyle _style() => TextStyle(
        color: color,
        fontSize: 28,
        height: 1.1,
        fontWeight: FontWeight.w800,
        letterSpacing: -0.8,
        fontFamily: 'Manrope',
        fontFeatures: const [FontFeature.tabularFigures()],
      );

  @override
  Widget build(BuildContext context) {
    final match = RegExp(r'^(\d+)(.*)$').firstMatch(value.trim());
    if (match == null) {
      return Text(
        value,
        maxLines: 1,
        overflow: TextOverflow.ellipsis,
        style: _style(),
      );
    }
    final target = int.parse(match.group(1)!);
    final suffix = match.group(2) ?? '';
    return AnimatedCounter(
      value: target,
      duration: const Duration(milliseconds: 800),
      formatter: (animated) => '${animated.round()}$suffix',
      style: _style(),
    );
  }
}

/* --------------------------------------------------------------------- chart */

class _DayPoint {
  const _DayPoint(this.day, this.published);
  final DateTime day;
  final int published;
}

class _ChartCard extends StatelessWidget {
  const _ChartCard({required this.history, required this.range, required this.onRange});

  final List<DayBucket> history;
  final int range;
  final ValueChanged<int> onRange;

  List<_DayPoint> _series() {
    final byDay = {for (final h in history) h.day: h};
    final now = DateTime.now();
    return List.generate(range, (i) {
      final d = DateTime(now.year, now.month, now.day - (range - 1 - i));
      return _DayPoint(d, byDay[dayKey(d)]?.published ?? 0);
    });
  }

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final points = _series();
    final maxValue = points.fold<int>(1, (m, p) => p.published > m ? p.published : m);
    final total7 = points.length >= 7
        ? points.sublist(points.length - 7).fold<int>(0, (n, p) => n + p.published)
        : points.fold<int>(0, (n, p) => n + p.published);
    const weekdays = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
    final barColor = c.gold;
    final maxBarHeight = range == 7 ? 66.0 : 76.0;

    return ClipRRect(
      borderRadius: BorderRadius.circular(Rd.l),
      child: Stack(
        children: [
          Positioned.fill(child: DecoratedBox(decoration: BoxDecoration(gradient: c.navyLinear))),
          Positioned(
            top: -60,
            right: -40,
            child: Container(
              width: 170,
              height: 170,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                gradient: RadialGradient(
                  colors: [
                    barColor.withValues(alpha: 0.34),
                    barColor.withValues(alpha: 0),
                  ],
                ),
              ),
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    const Expanded(
                      child: Text(
                        'Publishing activity',
                        style: TextStyle(
                          color: Colors.white,
                          fontSize: 15,
                          fontWeight: FontWeight.w700,
                          fontFamily: 'Manrope',
                        ),
                      ),
                    ),
                    Container(
                      padding: const EdgeInsets.all(3),
                      decoration: BoxDecoration(
                        color: Colors.white.withValues(alpha: 0.08),
                        borderRadius: BorderRadius.circular(Rd.pill),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          for (final r in const [7, 30])
                            PressableScale(
                              onTap: () => onRange(r),
                              scale: 0.94,
                              haptic: true,
                              child: AnimatedContainer(
                                duration: const Duration(milliseconds: 220),
                                padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 5),
                                decoration: BoxDecoration(
                                  color: range == r
                                      ? c.gold.withValues(alpha: 0.34)
                                      : Colors.transparent,
                                  borderRadius: BorderRadius.circular(Rd.pill),
                                ),
                                child: Text(
                                  '${r}d',
                                  style: TextStyle(
                                    color: Colors.white.withValues(alpha: range == r ? 1 : 0.65),
                                    fontSize: 10.5,
                                    fontWeight: FontWeight.w800,
                                    fontFamily: 'Manrope',
                                  ),
                                ),
                              ),
                            ),
                        ],
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 14),
                SizedBox(
                  height: range == 7 ? 108 : 94,
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      for (var i = 0; i < points.length; i++)
                        Expanded(
                          child: Padding(
                            padding: EdgeInsets.symmetric(horizontal: range == 7 ? 4 : 1.2),
                            child: Column(
                              mainAxisAlignment: MainAxisAlignment.end,
                              children: [
                                TweenAnimationBuilder<double>(
                                  key: ValueKey('$range-$i-${points[i].published}'),
                                  tween: Tween(begin: 0, end: points[i].published / maxValue),
                                  duration: Duration(milliseconds: 420 + (i % 7) * 40),
                                  curve: Curves.easeOutCubic,
                                  builder: (context, t, _) {
                                    final h = points[i].published > 0
                                        ? (maxBarHeight * t).clamp(6.0, maxBarHeight)
                                        : 5.0;
                                    return Container(
                                      height: h,
                                      width: range == 7 ? 18 : double.infinity,
                                      decoration: BoxDecoration(
                                        borderRadius: BorderRadius.circular(range == 7 ? 6 : 3),
                                        gradient: points[i].published > 0
                                            ? LinearGradient(
                                                begin: Alignment.topCenter,
                                                end: Alignment.bottomCenter,
                                                colors: [
                                                  barColor.withValues(alpha: 1),
                                                  barColor.withValues(alpha: 0.55),
                                                ],
                                              )
                                            : null,
                                        color: points[i].published > 0
                                            ? null
                                            : Colors.white.withValues(alpha: 0.14),
                                      ),
                                    );
                                  },
                                ),
                                if (range == 7) ...[
                                  const SizedBox(height: 6),
                                  Text(
                                    weekdays[points[i].day.weekday - 1],
                                    style: TextStyle(
                                      color: Colors.white.withValues(alpha: 0.55),
                                      fontSize: 9.5,
                                      fontWeight: FontWeight.w700,
                                      fontFamily: 'Manrope',
                                    ),
                                  ),
                                  const SizedBox(height: 2),
                                  Text(
                                    points[i].published > 0 ? '${points[i].published}' : '·',
                                    style: const TextStyle(
                                      color: Colors.white,
                                      fontSize: 10.5,
                                      fontWeight: FontWeight.w700,
                                      fontFamily: 'Manrope',
                                    ),
                                  ),
                                ],
                              ],
                            ),
                          ),
                        ),
                    ],
                  ),
                ),
                if (range == 30) ...[
                  const SizedBox(height: 6),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        '${points.first.day.month}/${points.first.day.day}',
                        style: TextStyle(
                          color: Colors.white.withValues(alpha: 0.45),
                          fontSize: 9.5,
                          fontWeight: FontWeight.w600,
                          fontFamily: 'Manrope',
                        ),
                      ),
                      Text(
                        'Today',
                        style: TextStyle(
                          color: Colors.white.withValues(alpha: 0.45),
                          fontSize: 9.5,
                          fontWeight: FontWeight.w600,
                          fontFamily: 'Manrope',
                        ),
                      ),
                    ],
                  ),
                ],
                const SizedBox(height: 10),
                Text(
                  'Real uploads from your worker — 7-day total: $total7',
                  style: TextStyle(
                    color: Colors.white.withValues(alpha: 0.6),
                    fontSize: 10.5,
                    fontWeight: FontWeight.w500,
                    fontFamily: 'Manrope',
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

/* ------------------------------------------------------------------ pipeline */

class _PipelineStage extends StatelessWidget {
  const _PipelineStage({
    required this.icon,
    required this.label,
    required this.value,
    required this.color,
  });

  final IconData icon;
  final String label;
  final String value;
  final Color color;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return Expanded(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 32,
            height: 32,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: color.withValues(alpha: 0.12),
              borderRadius: BorderRadius.circular(10),
            ),
            child: Icon(icon, size: 15, color: color),
          ),
          const SizedBox(height: 6),
          Text(
            value,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              color: c.text,
              fontSize: 16,
              fontWeight: FontWeight.w800,
              fontFamily: 'Manrope',
            ),
          ),
          const SizedBox(height: 1),
          Text(
            label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              color: c.muted,
              fontSize: 10.5,
              fontWeight: FontWeight.w600,
              fontFamily: 'Manrope',
            ),
          ),
        ],
      ),
    );
  }
}

class _PipelineDivider extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    return Container(
      width: 1,
      height: 44,
      color: context.c.border,
    );
  }
}

/* --------------------------------------------------------------------- rows */

class _BrandRow extends StatelessWidget {
  const _BrandRow({required this.brand, required this.onTap});
  final Brand brand;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return PressableScale(
      onTap: onTap,
      scale: 0.99,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 10),
        child: Row(
          children: [
            LetterTile(name: brand.name, size: 38, imageUrl: brand.logoUrl),
            const SizedBox(width: 11),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    brand.name,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      color: c.text,
                      fontSize: 14,
                      fontWeight: FontWeight.w700,
                      fontFamily: 'Manrope',
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    '${brand.enabledPlatforms.map((p) => kPlatformShort[p] ?? p.toUpperCase()).join(' · ')} · ${brand.videosPerDay}/day',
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
            const SizedBox(width: 8),
            StatePill(
              label: brand.paused ? 'Paused' : 'Live',
              color: brand.paused ? c.warn : c.ok,
              dot: true,
            ),
            const SizedBox(width: 4),
            Icon(Icons.chevron_right_rounded, size: 18, color: c.faint),
          ],
        ),
      ),
    );
  }
}

class _UpcomingRow extends StatelessWidget {
  const _UpcomingRow({required this.video, required this.onTap});
  final QueueVideo video;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final statuses = kPlatforms
        .where((p) => video.statusOf(p) != null && video.statusOf(p) != 'pending')
        .map((p) => video.statusOf(p)!)
        .toList();
    return PressableScale(
      onTap: onTap,
      scale: 0.99,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 10),
        child: Row(
          children: [
            AppThumb(
              url: video.thumbnailUrl,
              width: 46,
              height: 58,
              radius: 10,
              placeholder: const _ThumbFallback(),
            ),
            const SizedBox(width: 11),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    video.title?.isNotEmpty == true ? video.title! : '(untitled)',
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      color: c.text,
                      fontSize: 13.5,
                      height: 1.35,
                      fontWeight: FontWeight.w600,
                      fontFamily: 'Manrope',
                    ),
                  ),
                  if (statuses.isNotEmpty) ...[
                    const SizedBox(height: 6),
                    Wrap(
                      spacing: 5,
                      runSpacing: 5,
                      children: [for (final s in statuses) StatusChip(status: s)],
                    ),
                  ],
                ],
              ),
            ),
            const SizedBox(width: 6),
            Icon(Icons.chevron_right_rounded, size: 18, color: c.faint),
          ],
        ),
      ),
    );
  }
}

class _ThumbFallback extends StatelessWidget {
  const _ThumbFallback();

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return Container(
      color: c.surface2,
      alignment: Alignment.center,
      child: Icon(Icons.movie_creation_outlined, size: 18, color: c.faint),
    );
  }
}

class _LogRow extends StatelessWidget {
  const _LogRow({required this.log, required this.onTap});
  final LogEntry log;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final color = log.level == 'error'
        ? c.err
        : log.level == 'warning'
            ? c.warn
            : c.accentBlue;
    final icon = log.level == 'error'
        ? Icons.error_outline_rounded
        : log.level == 'warning'
            ? Icons.warning_amber_rounded
            : Icons.bolt_rounded;
    return PressableScale(
      onTap: onTap,
      scale: 0.99,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 10),
        child: Row(
          children: [
            IconTile(icon: icon, color: color, size: 34, radius: 10),
            const SizedBox(width: 11),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    eventTitle(log),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      color: c.text,
                      fontSize: 13.5,
                      fontWeight: FontWeight.w600,
                      fontFamily: 'Manrope',
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    '${formatTime(log.createdAt)} · ${log.source}',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      color: c.faint,
                      fontSize: 11.5,
                      fontWeight: FontWeight.w500,
                      fontFamily: 'Manrope',
                    ),
                  ),
                ],
              ),
            ),
            Icon(Icons.chevron_right_rounded, size: 17, color: c.faint),
          ],
        ),
      ),
    );
  }
}
