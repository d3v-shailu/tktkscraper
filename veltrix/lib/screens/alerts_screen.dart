import 'package:flutter/material.dart';

import '../app/routing.dart';
import '../config/env.dart';
import '../data/alerts_controller.dart';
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
import 'activity_screen.dart';
import 'connections_screen.dart';
import 'video_detail_screen.dart';

/// Notification / alert center derived from live project state: failed and
/// skipped uploads, broken connections, worker heartbeat and warning/error
/// activity logs.
class AlertsScreen extends StatefulWidget {
  const AlertsScreen({super.key});

  @override
  State<AlertsScreen> createState() => _AlertsScreenState();
}

class _AlertsScreenState extends State<AlertsScreen> {
  String _filter = 'all';

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      await context.app.alerts.refresh();
    } catch (_) {
      // The controller captures per-source failures for the UI.
    }
  }

  Future<void> _markAllRead() async {
    final alerts = context.app.alerts;
    final hadUnread = alerts.unread > 0;
    await alerts.markAllRead();
    if (!mounted) return;
    AppToast.show(
      context,
      hadUnread ? 'Alerts marked as read.' : 'Nothing new to mark.',
      tone: hadUnread ? ToastTone.success : ToastTone.info,
    );
  }

  Future<void> _openAlert(AlertItem item) async {
    if (item.videoId != null && item.videoId!.isNotEmpty) {
      await pushScreen<void>(context, (_) => VideoDetailScreen(videoId: item.videoId!));
      if (mounted) await _load();
      return;
    }
    if (item.kind == AlertKind.connection) {
      await pushScreen<void>(context, (_) => const ConnectionsScreen());
      if (mounted) await _load();
      return;
    }
    final c = context.c;
    await showGlassSheet<void>(
      context: context,
      title: item.title,
      subtitle: '${item.source} · ${_relativeTime(item.createdAt)}',
      builder: (ctx) => Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              IconTile(
                icon: _iconFor(item),
                color: _colorFor(c, item),
                size: 40,
                radius: 12,
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(_kindLabel(item.kind), style: context.cardTitle.copyWith(fontSize: 14)),
                    const SizedBox(height: 2),
                    Text(
                      item.severity == AlertSeverity.error ? 'Needs attention' : 'Heads up',
                      style: context.support.copyWith(color: c.muted),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: Sp.m),
          const LabelText('Summary'),
          const SizedBox(height: 6),
          Text(
            item.body,
            style: context.body.copyWith(fontSize: 13, height: 1.5),
          ),
          if (item.platform != null) ...[
            const SizedBox(height: Sp.m),
            Row(
              children: [
                PlatformDot(platform: item.platform!, size: 22),
                const SizedBox(width: 8),
                Text(
                  kPlatformLabel[item.platform!] ?? item.platform!,
                  style: context.body.copyWith(fontSize: 13, fontWeight: FontWeight.w600),
                ),
              ],
            ),
          ],
        ],
      ),
      footer: (ctx) => PrimaryButton(
        label: 'Open activity log',
        tone: ButtonTone.quiet,
        height: 46,
        icon: Icon(Icons.history_rounded, size: 16, color: c.text),
        onPressed: () {
          Navigator.of(ctx).pop();
          pushScreen<void>(context, (_) => const ActivityScreen());
        },
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final alerts = context.app.alerts;
    final isLive = context.app.isLive;

    return Scaffold(
      backgroundColor: c.bg,
      body: ListenableBuilder(
        listenable: alerts,
        builder: (context, _) {
          final items = alerts.items;
          final unread = alerts.unread;
          final count = items?.length ?? 0;
          final subtitle = items == null
              ? 'Loading alerts'
              : unread > 0
                  ? '$unread unread · $count total'
                  : '$count alert${count == 1 ? '' : 's'} · all caught up';
          final filtered = (items ?? const <AlertItem>[]).where((a) {
            if (_filter == 'all') return true;
            if (_filter == 'error') return a.severity == AlertSeverity.error;
            return a.severity == AlertSeverity.warning;
          }).toList();

          return Column(
            children: [
              PageWidth(
                child: DetailHero(
                  title: 'Alerts',
                  subtitle: subtitle,
                  onBack: () => Navigator.of(context).maybePop(),
                  right: HeroAction(
                    label: 'Mark all read',
                    onPressed: _markAllRead,
                    child: Icon(
                      Icons.done_all_rounded,
                      size: 18,
                      color: unread > 0 ? Colors.white : Colors.white.withValues(alpha: 0.45),
                    ),
                  ),
                ),
              ),
              Expanded(
                child: PageWidth(
                  child: Column(
                    children: [
                      Padding(
                        padding: const EdgeInsets.fromLTRB(Sp.l, Sp.m, Sp.l, Sp.s),
                        child: Row(
                          children: [
                            _AlertFilterChip(
                              label: 'All',
                              selected: _filter == 'all',
                              onTap: () => setState(() => _filter = 'all'),
                            ),
                            const SizedBox(width: 8),
                            _AlertFilterChip(
                              label: 'Failures',
                              selected: _filter == 'error',
                              onTap: () => setState(() => _filter = 'error'),
                            ),
                            const SizedBox(width: 8),
                            _AlertFilterChip(
                              label: 'Warnings',
                              selected: _filter == 'warning',
                              onTap: () => setState(() => _filter = 'warning'),
                            ),
                          ],
                        ),
                      ),
                      Expanded(
                        child: RefreshIndicator(
                          onRefresh: _load,
                          color: c.goldInk,
                          backgroundColor: c.surface,
                          child: _body(c, isLive, alerts, filtered),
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

  Widget _body(
    AppColors c,
    bool isLive,
    AlertsController alerts,
    List<AlertItem> filtered,
  ) {
    if (!isLive) {
      return ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(Sp.l, Sp.l, Sp.l, Sp.xxl),
        children: const [
          InlineBanner(message: AppConfig.notConfiguredMessage, warning: true),
          SizedBox(height: Sp.xl),
          EmptyState(
            title: 'Not connected',
            hint: 'Connect your Supabase project to receive real alerts.',
            icon: Icons.cloud_off_rounded,
          ),
        ],
      );
    }

    if (alerts.loading && alerts.items == null) {
      return ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(Sp.l, Sp.s, Sp.l, Sp.xxl),
        children: [
          for (var i = 0; i < 5; i++)
            Padding(
              padding: const EdgeInsets.only(bottom: Sp.s),
              child: AppCard(
                padding: const EdgeInsets.all(12),
                child: Row(
                  children: [
                    const ShimmerBox(width: 36, height: 36, radius: 11),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          ShimmerBox(height: 12, width: 130 + (i % 3) * 24),
                          const SizedBox(height: 8),
                          const ShimmerBox(height: 10),
                          const SizedBox(height: 6),
                          const ShimmerBox(height: 10, width: 120),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
        ],
      );
    }

    if (alerts.error.isNotEmpty && (alerts.items?.isEmpty ?? true)) {
      return ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(Sp.l, Sp.xl, Sp.l, Sp.xxl),
        children: [
          ErrorRetry(message: alerts.error, onRetry: _load),
        ],
      );
    }

    if (filtered.isEmpty) {
      return ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(Sp.l, Sp.xl, Sp.l, Sp.xxl),
        children: [
          if (alerts.error.isNotEmpty) ...[
            InlineBanner(message: alerts.error, error: true),
            const SizedBox(height: Sp.m),
          ],
          EmptyState(
            title: _filter == 'all'
                ? 'All clear'
                : _filter == 'error'
                    ? 'No failures'
                    : 'No warnings',
            hint: _filter == 'all'
                ? 'No failed uploads, broken connections or worker issues right now.'
                : 'Nothing at this severity. Pull down to refresh.',
            icon: Icons.notifications_active_rounded,
          ),
        ],
      );
    }

    return ListView.builder(
      physics: const AlwaysScrollableScrollPhysics(parent: BouncingScrollPhysics()),
      padding: const EdgeInsets.fromLTRB(Sp.l, Sp.s, Sp.l, Sp.xxl),
      itemCount: filtered.length + (alerts.error.isNotEmpty ? 1 : 0),
      itemBuilder: (context, index) {
        if (alerts.error.isNotEmpty && index == 0) {
          return Padding(
            padding: const EdgeInsets.only(bottom: Sp.m),
            child: InlineBanner(message: alerts.error, error: true),
          );
        }
        final i = index - (alerts.error.isNotEmpty ? 1 : 0);
        final item = filtered[i];
        return Padding(
          padding: const EdgeInsets.only(bottom: Sp.s),
          child: RevealItem(
            index: i,
            maxDelayIndex: 10,
            step: const Duration(milliseconds: 28),
            child: _AlertCard(
              item: item,
              unread: alerts.isUnread(item),
              onTap: () => _openAlert(item),
            ),
          ),
        );
      },
    );
  }
}

class _AlertFilterChip extends StatelessWidget {
  const _AlertFilterChip({
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return PressableScale(
      onTap: onTap,
      scale: 0.94,
      haptic: true,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 220),
        curve: Curves.easeOutCubic,
        height: 34,
        padding: const EdgeInsets.symmetric(horizontal: 14),
        alignment: Alignment.center,
        decoration: BoxDecoration(
          gradient: selected ? c.ctaLinear : null,
          color: selected ? null : c.surface,
          borderRadius: BorderRadius.circular(Rd.pill),
          border: Border.all(color: selected ? Colors.transparent : c.border),
          boxShadow: [
            BoxShadow(
              color: c.gold.withValues(alpha: selected ? 0.3 : 0),
              blurRadius: selected ? 12 : 0,
              offset: const Offset(0, 4),
            ),
          ],
        ),
        child: Text(
          label,
          style: TextStyle(
            color: selected ? c.onGold : c.muted,
            fontSize: 12.5,
            fontWeight: selected ? FontWeight.w800 : FontWeight.w700,
            fontFamily: 'Manrope',
          ),
        ),
      ),
    );
  }
}

class _AlertCard extends StatelessWidget {
  const _AlertCard({required this.item, required this.unread, required this.onTap});
  final AlertItem item;
  final bool unread;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return AppCard(
      onTap: onTap,
      padding: const EdgeInsets.all(12),
      borderColor: unread ? c.gold.withValues(alpha: 0.35) : null,
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          IconTile(
            icon: _iconFor(item),
            color: _colorFor(c, item),
            size: 36,
            radius: 11,
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(
                      child: Text(
                        item.title,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          color: c.text,
                          fontSize: 13.5,
                          height: 1.3,
                          fontWeight: FontWeight.w700,
                          fontFamily: 'Manrope',
                        ),
                      ),
                    ),
                    if (unread) ...[
                      const SizedBox(width: 6),
                      Container(
                        margin: const EdgeInsets.only(top: 4),
                        width: 8,
                        height: 8,
                        decoration: BoxDecoration(color: c.gold, shape: BoxShape.circle),
                      ),
                    ],
                  ],
                ),
                const SizedBox(height: 4),
                Text(
                  item.body,
                  maxLines: 3,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    color: c.muted,
                    fontSize: 12,
                    height: 1.4,
                    fontWeight: FontWeight.w500,
                    fontFamily: 'Manrope',
                  ),
                ),
                const SizedBox(height: 6),
                Text(
                  '${item.source} · ${_relativeTime(item.createdAt)}',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    color: c.faint,
                    fontSize: 10.5,
                    fontWeight: FontWeight.w700,
                    letterSpacing: 0.2,
                    fontFamily: 'Manrope',
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 4),
          Padding(
            padding: const EdgeInsets.only(top: 10),
            child: Icon(Icons.chevron_right_rounded, size: 18, color: c.faint),
          ),
        ],
      ),
    );
  }
}

IconData _iconFor(AlertItem item) {
  switch (item.kind) {
    case AlertKind.failedUpload:
      return Icons.error_outline_rounded;
    case AlertKind.skippedUpload:
      return Icons.skip_next_rounded;
    case AlertKind.connection:
      return Icons.link_off_rounded;
    case AlertKind.worker:
      return Icons.cloud_off_rounded;
    case AlertKind.log:
      return item.severity == AlertSeverity.error
          ? Icons.report_problem_outlined
          : Icons.warning_amber_rounded;
  }
}

Color _colorFor(AppColors c, AlertItem item) {
  if (item.severity == AlertSeverity.error) return c.err;
  return c.warn;
}

String _kindLabel(AlertKind kind) {
  switch (kind) {
    case AlertKind.failedUpload:
      return 'Failed upload';
    case AlertKind.skippedUpload:
      return 'Skipped upload';
    case AlertKind.connection:
      return 'Connection health';
    case AlertKind.worker:
      return 'Worker heartbeat';
    case AlertKind.log:
      return 'Automation event';
  }
}

const List<String> _months = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

String _relativeTime(DateTime? value) {
  if (value == null) return 'no timestamp';
  final local = value.toLocal();
  final diff = DateTime.now().difference(local);
  if (diff.isNegative || diff.inMinutes < 1) return 'just now';
  if (diff.inMinutes < 60) return '${diff.inMinutes}m ago';
  if (diff.inHours < 24) return '${diff.inHours}h ago';
  if (diff.inDays < 7) return '${diff.inDays}d ago';
  return '${_months[local.month - 1]} ${local.day}, ${local.year}';
}
