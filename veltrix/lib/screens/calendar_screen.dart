import 'package:flutter/material.dart';

import '../config/env.dart';
import '../data/models.dart';
import '../data/schedule.dart';
import '../state/app_scope.dart';
import '../theme/app_theme.dart';
import '../widgets/animations.dart';
import '../widgets/common.dart';
import '../widgets/feedback.dart';
import '../widgets/forms.dart';
import '../widgets/headers.dart';
import '../widgets/surfaces.dart';

class CalendarScreen extends StatefulWidget {
  const CalendarScreen({super.key, required this.active});

  final bool active;

  @override
  State<CalendarScreen> createState() => _CalendarScreenState();
}

class _CalendarScreenState extends State<CalendarScreen> {
  late DateTime _cursor;
  late DateTime _selected;
  Map<String, DayBucket>? _buckets;
  String _error = '';
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    final now = DateTime.now();
    _cursor = DateTime(now.year, now.month);
    _selected = DateTime(now.year, now.month, now.day);
    _load();
  }

  @override
  void didUpdateWidget(covariant CalendarScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.active && !oldWidget.active) _load(silent: true);
  }

  Future<void> _load({bool silent = false}) async {
    if (!silent) setState(() => _loading = true);
    try {
      final rows = await context.app.calendar.getPublishingHistory(days: 180);
      if (!mounted) return;
      setState(() {
        _buckets = {for (final b in rows) b.day: b};
        _error = '';
        _loading = false;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _error = friendlyError(error, 'Could not load publishing history.');
        _loading = false;
      });
    }
  }

  void _jumpToToday() {
    final now = DateTime.now();
    setState(() {
      _cursor = DateTime(now.year, now.month);
      _selected = DateTime(now.year, now.month, now.day);
    });
  }

  void _shiftMonth(int delta) {
    setState(() {
      _cursor = DateTime(_cursor.year, _cursor.month + delta);
    });
  }

  void _selectDay(DateTime day) {
    setState(() {
      _selected = DateTime(day.year, day.month, day.day);
      if (day.year != _cursor.year || day.month != _cursor.month) {
        _cursor = DateTime(day.year, day.month);
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final buckets = _buckets ?? const <String, DayBucket>{};
    final isLive = context.app.isLive;
    final monthTotal = buckets.values
        .where((b) => _inMonth(b.day))
        .fold<int>(0, (sum, b) => sum + b.published);
    final selectedKey = dayKey(_selected);
    final selectedBucket = buckets[selectedKey];
    final today = DateTime.now();
    final recent = buckets.values.toList()
      ..sort((a, b) => b.day.compareTo(a.day));

    return Scaffold(
      backgroundColor: c.bg,
      body: Column(
        children: [
          PageWidth(
            child: CompactHeader(
              title: 'Calendar',
              subtitle: _loading && _buckets == null
                  ? 'Loading history'
                  : '$monthTotal published in ${monthYearLabel(_cursor.year, _cursor.month)}',
              actions: [
                GhostButton(
                  label: 'Today',
                  icon: Icons.today_rounded,
                  dense: true,
                  onPressed: _jumpToToday,
                ),
                const SizedBox(width: 6),
                HeaderIconButton(
                  icon: Icons.refresh_rounded,
                  label: 'Refresh history',
                  onPressed: () => _load(silent: true),
                ),
              ],
            ),
          ),
          Expanded(
            child: PageWidth(
              child: RefreshIndicator(
                onRefresh: () => _load(silent: true),
                color: c.accent,
                backgroundColor: c.surface,
                child: ListView(
                  physics: const AlwaysScrollableScrollPhysics(parent: BouncingScrollPhysics()),
                  padding: const EdgeInsets.fromLTRB(Sp.l, Sp.m, Sp.l, Sp.xl),
                  children: [
                    if (_error.isNotEmpty)
                      Padding(
                        padding: const EdgeInsets.only(bottom: Sp.m),
                        child: InlineBanner(message: _error, error: true),
                      ),
                    // Month card.
                    AppCard(
                      padding: const EdgeInsets.fromLTRB(12, 10, 12, 14),
                      child: Column(
                        children: [
                          Row(
                            children: [
                              HeaderIconButton(
                                icon: Icons.chevron_left_rounded,
                                label: 'Previous month',
                                onPressed: () => _shiftMonth(-1),
                              ),
                              Expanded(
                                child: Column(
                                  children: [
                                    AnimatedSwitcher(
                                      duration: const Duration(milliseconds: 200),
                                      transitionBuilder: (child, anim) => FadeTransition(
                                        opacity: anim,
                                        child: SlideTransition(
                                          position: Tween<Offset>(
                                            begin: const Offset(0, 0.15),
                                            end: Offset.zero,
                                          ).animate(anim),
                                          child: child,
                                        ),
                                      ),
                                      child: Text(
                                        monthYearLabel(_cursor.year, _cursor.month),
                                        key: ValueKey('${_cursor.year}-${_cursor.month}'),
                                        style: TextStyle(
                                          color: c.text,
                                          fontSize: 17,
                                          fontWeight: FontWeight.w800,
                                          letterSpacing: -0.3,
                                          fontFamily: 'Manrope',
                                        ),
                                      ),
                                    ),
                                    const SizedBox(height: 2),
                                    Row(
                                      mainAxisAlignment: MainAxisAlignment.center,
                                      children: [
                                        Container(
                                          width: 6,
                                          height: 6,
                                          decoration: BoxDecoration(
                                            color: c.ok,
                                            shape: BoxShape.circle,
                                          ),
                                        ),
                                        const SizedBox(width: 5),
                                        Text(
                                          '$monthTotal published this month',
                                          style: TextStyle(
                                            color: c.muted,
                                            fontSize: 11.5,
                                            fontWeight: FontWeight.w600,
                                            fontFamily: 'Manrope',
                                          ),
                                        ),
                                      ],
                                    ),
                                  ],
                                ),
                              ),
                              HeaderIconButton(
                                icon: Icons.chevron_right_rounded,
                                label: 'Next month',
                                onPressed: () => _shiftMonth(1),
                              ),
                            ],
                          ),
                          const SizedBox(height: Sp.m),
                          AnimatedSize(
                            duration: const Duration(milliseconds: 220),
                            curve: Curves.easeOutCubic,
                            alignment: Alignment.topCenter,
                            child: AnimatedSwitcher(
                              duration: const Duration(milliseconds: 220),
                              switchInCurve: Curves.easeOutCubic,
                              switchOutCurve: Curves.easeIn,
                              transitionBuilder: (child, anim) => FadeTransition(
                                opacity: anim,
                                child: SlideTransition(
                                  position: Tween<Offset>(
                                    begin: const Offset(0, 0.03),
                                    end: Offset.zero,
                                  ).animate(anim),
                                  child: child,
                                ),
                              ),
                              layoutBuilder: (current, previous) => Stack(
                                alignment: Alignment.topCenter,
                                children: [
                                  ...previous,
                                  if (current != null) current,
                                ],
                              ),
                              child: _MonthGrid(
                                key: ValueKey('${_cursor.year}-${_cursor.month}'),
                                cursor: _cursor,
                                selected: _selected,
                                today: today,
                                buckets: buckets,
                                onSelect: _selectDay,
                              ),
                            ),
                          ),
                          const SizedBox(height: Sp.s),
                          Row(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              _LegendDot(color: c.accent, label: 'Published'),
                              const SizedBox(width: 14),
                              _LegendDot(color: c.err, label: 'Failed'),
                              const SizedBox(width: 14),
                              _LegendDot(color: c.ok, outline: true, label: 'Today'),
                            ],
                          ),
                        ],
                      ),
                    ),
                    // Selected day details.
                    SectionTitle(
                      _selectedTitle(_selected, today),
                      top: Sp.l,
                      bottom: Sp.s,
                    ),
                    _SelectedDayCard(
                      bucket: selectedBucket,
                      isLive: isLive,
                      date: _selected,
                    ),
                    // Recent days.
                    const SectionTitle('Recent days', top: Sp.l, bottom: Sp.s),
                    if (_loading && _buckets == null)
                      const AppCard(
                        padding: EdgeInsets.all(16),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            ShimmerBox(height: 14, width: 180),
                            SizedBox(height: 10),
                            ShimmerBox(height: 12, width: 120),
                          ],
                        ),
                      )
                    else if (recent.isEmpty)
                      EmptyState(
                        title: 'No publishing history yet',
                        hint: isLive
                            ? 'Published and failed uploads appear here as the worker runs.'
                            : 'Connect your Supabase project to see real publishing history.',
                        icon: Icons.calendar_month_rounded,
                      )
                    else
                      AppCard(
                        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
                        child: Column(
                          children: [
                            for (var i = 0; i < recent.length && i < 14; i++) ...[
                              if (i > 0) const Hairline(indent: 10, endIndent: 10),
                              _RecentRow(
                                bucket: recent[i],
                                selected: recent[i].day == selectedKey,
                                onTap: () {
                                  final parsed = DateTime.tryParse(recent[i].day);
                                  if (parsed != null) _selectDay(parsed);
                                },
                              ),
                            ],
                          ],
                        ),
                      ),
                    const SizedBox(height: Sp.s),
                    Text(
                      'Only real uploads are shown — no scheduled future entries are invented.',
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
          ),
        ],
      ),
    );
  }

  bool _inMonth(String day) {
    return day.startsWith(
      '${_cursor.year}-${_cursor.month.toString().padLeft(2, '0')}-',
    );
  }

  static String _selectedTitle(DateTime selected, DateTime today) {
    final sameDay = selected.year == today.year &&
        selected.month == today.month &&
        selected.day == today.day;
    return sameDay ? 'Today · ${formatDate(selected)}' : formatDate(selected);
  }
}

class _MonthGrid extends StatelessWidget {
  const _MonthGrid({
    super.key,
    required this.cursor,
    required this.selected,
    required this.today,
    required this.buckets,
    required this.onSelect,
  });

  final DateTime cursor;
  final DateTime selected;
  final DateTime today;
  final Map<String, DayBucket> buckets;
  final ValueChanged<DateTime> onSelect;

  static const List<String> _weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final daysInMonth = DateTime(cursor.year, cursor.month + 1, 0).day;
    final firstWeekday = DateTime(cursor.year, cursor.month, 1).weekday; // 1 = Mon
    final leading = firstWeekday - 1;
    final totalCells = ((leading + daysInMonth + 6) ~/ 7) * 7;
    final maxPublished = buckets.values.fold<int>(1, (m, b) => b.published > m ? b.published : m);

    final rows = <Widget>[];
    for (var week = 0; week < totalCells ~/ 7; week++) {
      rows.add(
        Row(
          children: [
            for (var d = 0; d < 7; d++)
              Expanded(
                child: Builder(
                  builder: (context) {
                    final cell = week * 7 + d;
                    final dayNumber = cell - leading + 1;
                    if (dayNumber < 1 || dayNumber > daysInMonth) {
                      return const AspectRatio(aspectRatio: 1, child: SizedBox.shrink());
                    }
                    final date = DateTime(cursor.year, cursor.month, dayNumber);
                    final key = dayKey(date);
                    final bucket = buckets[key];
                    final isSelected = date.year == selected.year &&
                        date.month == selected.month &&
                        date.day == selected.day;
                    final isToday = date.year == today.year &&
                        date.month == today.month &&
                        date.day == today.day;
                    final intensity = bucket == null || bucket.published == 0
                        ? 0.0
                        : (0.12 + 0.28 * (bucket.published / maxPublished)).clamp(0.0, 0.4);

                    Color? fill;
                    Border? border;
                    if (isSelected) {
                      fill = null;
                    } else if (bucket != null && bucket.published > 0) {
                      fill = c.accent.withValues(alpha: intensity.toDouble());
                    } else if (bucket != null && bucket.failed > 0) {
                      fill = c.err.withValues(alpha: 0.12);
                    }
                    if (isToday && !isSelected) {
                      border = Border.all(color: c.ok.withValues(alpha: 0.75), width: 1.4);
                    }

                    return AspectRatio(
                      aspectRatio: 1,
                      child: Padding(
                        padding: const EdgeInsets.all(2.5),
                        child: PressableScale(
                          onTap: () => onSelect(date),
                          scale: 0.9,
                          haptic: true,
                          child: AnimatedContainer(
                            duration: const Duration(milliseconds: 200),
                            curve: Curves.easeOut,
                            decoration: BoxDecoration(
                              gradient: isSelected ? c.ctaLinear : null,
                              color: isSelected ? null : fill,
                              borderRadius: BorderRadius.circular(12),
                              border: isSelected
                                  ? null
                                  : border ??
                                      Border.all(
                                        color: c.border.withValues(alpha: 0.55),
                                        width: 1,
                                      ),
                              boxShadow: isSelected
                                  ? [
                                      BoxShadow(
                                        color: c.accent.withValues(alpha: 0.35),
                                        blurRadius: 12,
                                        offset: const Offset(0, 5),
                                      ),
                                    ]
                                  : null,
                            ),
                            child: Column(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                Text(
                                  '$dayNumber',
                                  style: TextStyle(
                                    color: isSelected ? c.onAccent : c.text,
                                    fontSize: 13.5,
                                    fontWeight: FontWeight.w800,
                                    fontFamily: 'Manrope',
                                    height: 1.1,
                                  ),
                                ),
                                const SizedBox(height: 2),
                                SizedBox(
                                  height: 12,
                                  child: bucket == null ||
                                          (bucket.published == 0 && bucket.failed == 0)
                                      ? null
                                      : Row(
                                          mainAxisSize: MainAxisSize.min,
                                          children: [
                                            if (bucket.published > 0) ...[
                                              Container(
                                                width: 5,
                                                height: 5,
                                                decoration: BoxDecoration(
                                                  color: isSelected ? c.onAccent : c.ok,
                                                  shape: BoxShape.circle,
                                                ),
                                              ),
                                              const SizedBox(width: 2),
                                              Text(
                                                '${bucket.published}',
                                                style: TextStyle(
                                                  color: isSelected ? c.onAccent : c.ok,
                                                  fontSize: 9.5,
                                                  fontWeight: FontWeight.w800,
                                                  fontFamily: 'Manrope',
                                                  height: 1.1,
                                                ),
                                              ),
                                            ],
                                            if (bucket.failed > 0) ...[
                                              if (bucket.published > 0)
                                                const SizedBox(width: 3),
                                              Container(
                                                width: 5,
                                                height: 5,
                                                decoration: BoxDecoration(
                                                  color: c.err,
                                                  shape: BoxShape.circle,
                                                ),
                                              ),
                                            ],
                                          ],
                                        ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                    );
                  },
                ),
              ),
          ],
        ),
      );
    }

    return Column(
      children: [
        Row(
          children: [
            for (final w in _weekdays)
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.only(bottom: 6),
                  child: Text(
                    w.toUpperCase(),
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      color: c.faint,
                      fontSize: 9.5,
                      fontWeight: FontWeight.w800,
                      letterSpacing: 0.8,
                      fontFamily: 'Manrope',
                    ),
                  ),
                ),
              ),
          ],
        ),
        ...rows,
      ],
    );
  }
}

class _LegendDot extends StatelessWidget {
  const _LegendDot({required this.color, required this.label, this.outline = false});
  final Color color;
  final String label;
  final bool outline;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: 8,
          height: 8,
          decoration: BoxDecoration(
            color: outline ? Colors.transparent : color,
            shape: BoxShape.circle,
            border: outline ? Border.all(color: color, width: 1.4) : null,
          ),
        ),
        const SizedBox(width: 5),
        Text(
          label,
          style: TextStyle(
            color: context.c.muted,
            fontSize: 10.5,
            fontWeight: FontWeight.w700,
            fontFamily: 'Manrope',
          ),
        ),
      ],
    );
  }
}

class _SelectedDayCard extends StatelessWidget {
  const _SelectedDayCard({required this.bucket, required this.isLive, required this.date});

  final DayBucket? bucket;
  final bool isLive;
  final DateTime date;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final b = bucket;
    if (b == null || (b.published == 0 && b.failed == 0)) {
      return AppCard(
        padding: const EdgeInsets.all(Sp.l),
        child: Row(
          children: [
            IconTile(
              icon: Icons.event_busy_rounded,
              color: c.muted,
              size: 38,
              radius: 12,
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Nothing published', style: context.cardTitle),
                  const SizedBox(height: 2),
                  Text(
                    isLive
                        ? 'No uploads or failures were recorded on this day.'
                        : 'Connect Supabase to record real publishing history.',
                    style: context.support.copyWith(color: c.muted, height: 1.4),
                  ),
                ],
              ),
            ),
          ],
        ),
      );
    }
    final entries = b.platforms.entries.toList()..sort((a, z) => z.value.compareTo(a.value));
    final maxCount = entries.isEmpty ? 1 : entries.first.value;
    return AppCard(
      padding: const EdgeInsets.all(Sp.l),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: _StatBlock(
                  value: '${b.published}',
                  label: 'Published',
                  color: c.ok,
                  icon: Icons.check_circle_rounded,
                ),
              ),
              const SizedBox(width: Sp.s),
              Expanded(
                child: _StatBlock(
                  value: '${b.failed}',
                  label: 'Failed',
                  color: b.failed > 0 ? c.err : c.muted,
                  icon: Icons.error_rounded,
                ),
              ),
            ],
          ),
          if (entries.isNotEmpty) ...[
            const SizedBox(height: Sp.l),
            const Hairline(),
            const SizedBox(height: Sp.m),
            const LabelText('By platform'),
            const SizedBox(height: Sp.s),
            for (final e in entries) ...[
              Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: Row(
                  children: [
                    PlatformDot(platform: e.key, size: 26),
                    const SizedBox(width: 9),
                    SizedBox(
                      width: 76,
                      child: Text(
                        kPlatformLabel[e.key] ?? e.key,
                        style: TextStyle(
                          color: c.text,
                          fontSize: 12.5,
                          fontWeight: FontWeight.w700,
                          fontFamily: 'Manrope',
                        ),
                      ),
                    ),
                    Expanded(
                      child: MeterBar(
                        value: e.value / maxCount,
                        color: platformColor(e.key, c),
                        height: 6,
                      ),
                    ),
                    const SizedBox(width: 10),
                    Text(
                      '${e.value}',
                      style: TextStyle(
                        color: c.text,
                        fontSize: 13,
                        fontWeight: FontWeight.w800,
                        fontFamily: 'Manrope',
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ],
        ],
      ),
    );
  }
}

class _StatBlock extends StatelessWidget {
  const _StatBlock({
    required this.value,
    required this.label,
    required this.color,
    required this.icon,
  });

  final String value;
  final String label;
  final Color color;
  final IconData icon;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.08),
        borderRadius: BorderRadius.circular(Rd.m),
        border: Border.all(color: color.withValues(alpha: 0.2)),
      ),
      child: Row(
        children: [
          Icon(icon, size: 18, color: color),
          const SizedBox(width: 8),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  value,
                  style: TextStyle(
                    color: color,
                    fontSize: 20,
                    height: 1.1,
                    fontWeight: FontWeight.w800,
                    fontFamily: 'Manrope',
                  ),
                ),
                const SizedBox(height: 1),
                Text(
                  label,
                  style: TextStyle(
                    color: c.muted,
                    fontSize: 11,
                    fontWeight: FontWeight.w700,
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

class _RecentRow extends StatelessWidget {
  const _RecentRow({required this.bucket, required this.selected, required this.onTap});
  final DayBucket bucket;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final parsed = DateTime.tryParse(bucket.day);
    final label = parsed != null ? formatDate(parsed) : bucket.day;
    final platforms = bucket.platforms.keys.toList();
    return PressableScale(
      onTap: onTap,
      scale: 0.99,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 180),
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 10),
        decoration: BoxDecoration(
          color: selected ? c.accent.withValues(alpha: 0.08) : Colors.transparent,
          borderRadius: BorderRadius.circular(Rd.s),
        ),
        child: Row(
          children: [
            Container(
              width: 40,
              height: 40,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: c.surface2,
                borderRadius: BorderRadius.circular(11),
                border: Border.all(color: c.border),
              ),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Text(
                    parsed != null ? _weekdayShort(parsed.weekday) : '—',
                    style: TextStyle(
                      color: c.faint,
                      fontSize: 8.5,
                      fontWeight: FontWeight.w800,
                      letterSpacing: 0.5,
                      fontFamily: 'Manrope',
                    ),
                  ),
                  Text(
                    parsed != null ? '${parsed.day}' : '·',
                    style: TextStyle(
                      color: c.text,
                      fontSize: 14,
                      height: 1.1,
                      fontWeight: FontWeight.w800,
                      fontFamily: 'Manrope',
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 11),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    label,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      color: c.text,
                      fontSize: 13.5,
                      fontWeight: FontWeight.w700,
                      fontFamily: 'Manrope',
                    ),
                  ),
                  if (platforms.isNotEmpty) ...[
                    const SizedBox(height: 5),
                    Wrap(
                      spacing: 4,
                      runSpacing: 4,
                      children: [
                        for (final p in platforms) PlatformTag(platform: p),
                      ],
                    ),
                  ],
                ],
              ),
            ),
            const SizedBox(width: 6),
            Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                if (bucket.published > 0)
                  AppBadge('${bucket.published} published', tone: BadgeTone.ok)
                else
                  const SizedBox.shrink(),
                if (bucket.failed > 0) ...[
                  const SizedBox(height: 4),
                  AppBadge('${bucket.failed} failed', tone: BadgeTone.err),
                ],
              ],
            ),
          ],
        ),
      ),
    );
  }

  static String _weekdayShort(int weekday) {
    const names = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
    return names[weekday - 1];
  }
}
