import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../config/env.dart';
import '../data/log_format.dart';
import '../data/models.dart';
import '../state/app_scope.dart';
import '../theme/app_theme.dart';
import '../widgets/animations.dart';
import '../widgets/feedback.dart';
import '../widgets/forms.dart';
import '../widgets/headers.dart';
import '../widgets/sheets.dart';
import '../widgets/surfaces.dart';

const int _kPage = 30;

class ActivityScreen extends StatefulWidget {
  const ActivityScreen({super.key});

  @override
  State<ActivityScreen> createState() => _ActivityScreenState();
}

class _ActivityScreenState extends State<ActivityScreen> {
  static const List<({String id, String label})> _levels = [
    (id: 'all', label: 'All'),
    (id: 'info', label: 'Info'),
    (id: 'warning', label: 'Warnings'),
    (id: 'error', label: 'Errors'),
  ];

  final ScrollController _scroll = ScrollController();

  String _level = 'all';
  List<LogEntry>? _entries;
  String _error = '';
  bool _refreshing = false;
  bool _hasMore = true;
  bool _loadingMore = false;
  int _generation = 0;

  @override
  void initState() {
    super.initState();
    _scroll.addListener(_onScroll);
    _load(reset: true);
  }

  @override
  void dispose() {
    _scroll.removeListener(_onScroll);
    _scroll.dispose();
    super.dispose();
  }

  void _onScroll() {
    if (!_scroll.hasClients) return;
    final pos = _scroll.position;
    if (pos.pixels >= pos.maxScrollExtent - 260) _loadMore();
  }

  Future<void> _load({required bool reset}) async {
    if (!reset && (!_hasMore || _loadingMore)) return;
    final gen = reset ? ++_generation : _generation;
    final from = reset ? 0 : (_entries?.length ?? 0);
    if (reset) {
      if (mounted) {
        setState(() {
          _error = '';
          _hasMore = true;
        });
      }
    } else {
      setState(() => _loadingMore = true);
    }
    try {
      final rows = await context.app.account.listLogs(
        level: _level,
        from: from,
        to: from + _kPage - 1,
      );
      if (!mounted || gen != _generation) return;
      setState(() {
        _error = '';
        _hasMore = rows.length == _kPage;
        if (reset) {
          _entries = rows;
        } else {
          _entries = [...?_entries, ...rows];
        }
      });
    } catch (error) {
      if (!mounted || gen != _generation) return;
      setState(() {
        _error = friendlyError(error, 'Could not load the activity log.');
        if (reset) _entries = [];
      });
    } finally {
      if (mounted && gen == _generation) {
        setState(() => _loadingMore = false);
      }
    }
  }

  Future<void> _refresh() async {
    if (_refreshing) return;
    setState(() => _refreshing = true);
    await _load(reset: true);
    if (mounted) setState(() => _refreshing = false);
  }

  Future<void> _loadMore() async {
    if (_loadingMore || !_hasMore || (_entries?.isEmpty ?? true)) return;
    await _load(reset: false);
  }

  void _setLevel(String level) {
    if (level == _level) return;
    setState(() {
      _level = level;
      _entries = null;
      _error = '';
    });
    if (_scroll.hasClients) _scroll.jumpTo(0);
    _load(reset: true);
  }

  Future<void> _openDetail(LogEntry log) async {
    final c = context.c;
    final tone = log.level == 'error'
        ? c.err
        : log.level == 'warning'
            ? c.warn
            : c.ok;
    await showGlassSheet<void>(
      context: context,
      title: eventTitle(log),
      subtitle: '${log.source} · ${log.level}',
      builder: (ctx) => Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _MetaRow(
            label: 'Severity',
            child: Text(
              log.level,
              style: TextStyle(
                color: tone,
                fontSize: 13,
                fontWeight: FontWeight.w800,
                fontFamily: 'Manrope',
              ),
            ),
          ),
          const SizedBox(height: Sp.m),
          _MetaRow(
            label: 'Time',
            child: Text(
              _formatFull(log.createdAt),
              textAlign: TextAlign.right,
              style: context.body.copyWith(fontSize: 13, fontWeight: FontWeight.w600),
            ),
          ),
          const SizedBox(height: Sp.m),
          _MetaRow(
            label: 'Source',
            child: Text(
              log.source,
              style: context.body.copyWith(fontSize: 13, fontWeight: FontWeight.w600),
            ),
          ),
          const SizedBox(height: Sp.m),
          const LabelText('Summary'),
          const SizedBox(height: 6),
          Text(
            eventDetail(log),
            style: context.body.copyWith(fontSize: 13, height: 1.5),
          ),
          const SizedBox(height: Sp.m),
          const LabelText('Technical details'),
          const SizedBox(height: 6),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: c.surface2,
              borderRadius: BorderRadius.circular(Rd.xs),
              border: Border.all(color: c.border),
            ),
            child: SelectableText(
              eventTechnical(log),
              style: TextStyle(
                color: c.muted,
                fontSize: 12,
                height: 1.55,
                fontWeight: FontWeight.w500,
                fontFamily: 'Manrope',
              ),
            ),
          ),
          const SizedBox(height: Sp.m),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(Icons.lock_outline_rounded, size: 13, color: c.faint),
              const SizedBox(width: 6),
              Expanded(
                child: Text(
                  'Tokens and keys are redacted. Full identifiers stay visible for support.',
                  style: TextStyle(
                    color: c.faint,
                    fontSize: 11,
                    height: 1.45,
                    fontWeight: FontWeight.w500,
                    fontFamily: 'Manrope',
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
      footer: (ctx) => PrimaryButton(
        label: 'Copy technical details',
        tone: ButtonTone.quiet,
        height: 46,
        icon: Icon(Icons.copy_rounded, size: 15, color: c.text),
        onPressed: () async {
          await Clipboard.setData(
            ClipboardData(text: '${eventTitle(log)}\n${eventTechnical(log)}'),
          );
          if (ctx.mounted) Navigator.of(ctx).pop();
          if (mounted) {
            AppToast.show(context, 'Technical details copied.', tone: ToastTone.success);
          }
        },
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final isLive = context.app.isLive;
    final entries = _entries;

    // Fold date-group headers into the visible rows.
    final List<_Row> rows = [];
    if (entries != null) {
      LogGroup? lastGroup;
      for (final log in entries) {
        final group = groupFor(log.createdAt);
        if (group != lastGroup) {
          rows.add(_Row.header(group.label, key: 'h-${group.name}-${log.id}'));
          lastGroup = group;
        }
        rows.add(_Row.event(log, key: 'e-${log.id}'));
      }
    }

    return Scaffold(
      backgroundColor: c.bg,
      body: Column(
        children: [
          PageWidth(
            child: DetailHero(
              title: 'Activity',
              subtitle: 'Monitor your automation events',
              onBack: () => Navigator.of(context).maybePop(),
              right: HeroAction(
                label: 'Refresh activity',
                onPressed: _refresh,
                child: _refreshing
                    ? const SizedBox(
                        width: 15,
                        height: 15,
                        child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                      )
                    : const Icon(Icons.refresh_rounded, size: 18, color: Colors.white),
              ),
            ),
          ),
          Expanded(
            child: PageWidth(
              child: Column(
                children: [
                  // Level filter chips.
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.fromLTRB(Sp.l, Sp.m, Sp.l, Sp.s),
                    child: SingleChildScrollView(
                      scrollDirection: Axis.horizontal,
                      physics: const BouncingScrollPhysics(),
                      child: Row(
                        children: [
                          for (final l in _levels) ...[
                            _FilterChip(
                              label: l.label,
                              selected: _level == l.id,
                              onTap: () => _setLevel(l.id),
                            ),
                            if (l.id != 'error') const SizedBox(width: Sp.s),
                          ],
                        ],
                      ),
                    ),
                  ),
                  Expanded(
                    child: RefreshIndicator(
                      onRefresh: _refresh,
                      color: c.accent,
                      backgroundColor: c.surface,
                      child: entries == null
                          ? ListView(
                              physics: const AlwaysScrollableScrollPhysics(
                                parent: BouncingScrollPhysics(),
                              ),
                              padding: const EdgeInsets.fromLTRB(Sp.l, Sp.s, Sp.l, Sp.xl),
                              children: [
                                if (_error.isNotEmpty) ...[
                                  InlineBanner(message: _error, error: true),
                                  const SizedBox(height: Sp.m),
                                ],
                                for (var i = 0; i < 6; i++)
                                  Padding(
                                    padding: const EdgeInsets.symmetric(vertical: 10),
                                    child: Row(
                                      children: [
                                        const ShimmerBox(width: 36, height: 36, radius: 18),
                                        const SizedBox(width: 12),
                                        Expanded(
                                          child: Column(
                                            crossAxisAlignment: CrossAxisAlignment.start,
                                            children: [
                                              ShimmerBox(
                                                height: 12,
                                                width: 150 + (i % 3) * 30,
                                              ),
                                              const SizedBox(height: 8),
                                              const ShimmerBox(height: 10),
                                            ],
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                              ],
                            )
                          : ListView.builder(
                              controller: _scroll,
                              physics: const AlwaysScrollableScrollPhysics(
                                parent: BouncingScrollPhysics(),
                              ),
                              padding: const EdgeInsets.fromLTRB(Sp.l, Sp.s, Sp.l, Sp.xl),
                              itemCount: rows.isEmpty ? 1 : rows.length + 1,
                              itemBuilder: (context, index) {
                                if (rows.isEmpty) {
                                  if (_error.isNotEmpty) {
                                    return InlineBanner(message: _error, error: true);
                                  }
                                  return Padding(
                                    padding: const EdgeInsets.only(top: Sp.xl),
                                    child: EmptyState(
                                      title: isLive ? 'Nothing logged yet' : 'Not connected',
                                      hint: isLive
                                          ? 'Scraper, uploader and AI events appear here as the worker runs.'
                                          : 'Connect your Supabase project to see real worker activity.',
                                      icon: isLive ? Icons.history_rounded : Icons.cloud_off_rounded,
                                    ),
                                  );
                                }
                                if (index == 0) {
                                  return AnimatedSize(
                                    duration: const Duration(milliseconds: 220),
                                    alignment: Alignment.topCenter,
                                    child: _error.isNotEmpty
                                        ? Padding(
                                            padding: const EdgeInsets.only(bottom: Sp.m),
                                            child: InlineBanner(message: _error, error: true),
                                          )
                                        : const SizedBox(width: double.infinity),
                                  );
                                }
                                final row = rows[index - 1];
                                if (row.header != null) {
                                  return _GroupHeader(label: row.header!);
                                }
                                final log = row.log!;
                                return RevealItem(
                                  index: index - 1,
                                  maxDelayIndex: 10,
                                  step: const Duration(milliseconds: 28),
                                  child: _EventRow(
                                    log: log,
                                    onTap: () => _openDetail(log),
                                  ),
                                );
                              },
                            ),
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

class _Row {
  _Row.header(this.header, {required this.key}) : log = null;
  _Row.event(this.log, {required this.key}) : header = null;

  final String? header;
  final LogEntry? log;
  final String key;
}

class _FilterChip extends StatelessWidget {
  const _FilterChip({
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
    return Semantics(
      button: true,
      selected: selected,
      child: PressableScale(
        onTap: onTap,
        scale: 0.94,
        haptic: true,
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 220),
          curve: Curves.easeOut,
          height: 36,
          padding: const EdgeInsets.symmetric(horizontal: 15),
          alignment: Alignment.center,
          decoration: BoxDecoration(
            gradient: selected ? c.ctaLinear : null,
            color: selected ? null : c.surface,
            borderRadius: BorderRadius.circular(Rd.pill),
            border: Border.all(color: selected ? Colors.transparent : c.border),
            boxShadow: selected
                ? [
                    BoxShadow(
                      color: c.accent.withValues(alpha: 0.28),
                      blurRadius: 12,
                      offset: const Offset(0, 5),
                    ),
                  ]
                : null,
          ),
          child: Text(
            label,
            style: TextStyle(
              color: selected ? c.onAccent : c.muted,
              fontSize: 12.5,
              fontWeight: selected ? FontWeight.w800 : FontWeight.w600,
              fontFamily: 'Manrope',
            ),
          ),
        ),
      ),
    );
  }
}

class _GroupHeader extends StatelessWidget {
  const _GroupHeader({required this.label});
  final String label;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return Padding(
      padding: const EdgeInsets.only(top: Sp.m, bottom: Sp.s, left: 2),
      child: Row(
        children: [
          Container(
            width: 4,
            height: 12,
            decoration: BoxDecoration(
              gradient: c.ctaLinear,
              borderRadius: BorderRadius.circular(Rd.pill),
            ),
          ),
          const SizedBox(width: 8),
          Text(
            label.toUpperCase(),
            style: TextStyle(
              color: c.faint,
              fontSize: 10.5,
              fontWeight: FontWeight.w800,
              letterSpacing: 1.3,
              fontFamily: 'Manrope',
            ),
          ),
          const SizedBox(width: 10),
          Expanded(child: Container(height: 1, color: c.border)),
        ],
      ),
    );
  }
}

class _EventRow extends StatelessWidget {
  const _EventRow({required this.log, required this.onTap});

  final LogEntry log;
  final VoidCallback onTap;

  IconData get _icon {
    switch (log.source) {
      case 'ai':
        return Icons.smart_toy_rounded;
      case 'uploader':
        return Icons.send_rounded;
      case 'scraper':
        return Icons.sensors_rounded;
      case 'notifier':
        return Icons.notifications_active_rounded;
      case 'web':
        return Icons.language_rounded;
      default:
        return Icons.receipt_long_rounded;
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final isError = log.level == 'error';
    final isWarning = log.level == 'warning';
    final tone = isError
        ? c.err
        : isWarning
            ? c.warn
            : log.level == 'info'
                ? c.accentBlue
                : c.muted;
    return PressableScale(
      onTap: onTap,
      scale: 0.985,
      haptic: true,
      child: Container(
        margin: const EdgeInsets.only(bottom: 8),
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 11),
        decoration: BoxDecoration(
          color: c.surface,
          borderRadius: BorderRadius.circular(Rd.m),
          border: Border.all(
            color: isError
                ? c.err.withValues(alpha: 0.28)
                : isWarning
                    ? c.warn.withValues(alpha: 0.24)
                    : c.border,
          ),
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              width: 36,
              height: 36,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: tone.withValues(alpha: 0.12),
                shape: BoxShape.circle,
                border: Border.all(color: tone.withValues(alpha: 0.22)),
              ),
              child: Icon(_icon, size: 16, color: tone),
            ),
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
                      fontWeight: FontWeight.w700,
                      fontFamily: 'Manrope',
                      height: 1.3,
                    ),
                  ),
                  const SizedBox(height: 3),
                  Text(
                    eventDetail(log),
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      color: c.muted,
                      fontSize: 12,
                      fontWeight: FontWeight.w500,
                      fontFamily: 'Manrope',
                      height: 1.45,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 8),
            Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Text(
                  _formatTime(log.createdAt),
                  style: TextStyle(
                    color: c.faint,
                    fontSize: 11,
                    fontWeight: FontWeight.w700,
                    fontFamily: 'Manrope',
                  ),
                ),
                const SizedBox(height: 6),
                Icon(Icons.chevron_right_rounded, size: 16, color: c.faint),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _MetaRow extends StatelessWidget {
  const _MetaRow({required this.label, required this.child});

  final String label;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Text(
          label.toUpperCase(),
          style: context.overline.copyWith(letterSpacing: 1.1),
        ),
        const SizedBox(width: 12),
        Expanded(child: Align(alignment: Alignment.centerRight, child: child)),
      ],
    );
  }
}

String _formatTime(String iso) {
  final d = DateTime.tryParse(iso)?.toLocal();
  if (d == null) return '';
  return '${d.hour.toString().padLeft(2, '0')}:${d.minute.toString().padLeft(2, '0')}';
}

String _formatFull(String iso) {
  final d = DateTime.tryParse(iso)?.toLocal();
  if (d == null) return iso;
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  final h = d.hour.toString().padLeft(2, '0');
  final m = d.minute.toString().padLeft(2, '0');
  return '${months[d.month - 1]} ${d.day}, ${d.year} · $h:$m';
}
