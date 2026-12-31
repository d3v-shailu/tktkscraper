import 'package:flutter/material.dart';

import '../config/env.dart';
import '../data/models.dart';
import '../state/app_scope.dart';
import '../theme/app_theme.dart';
import '../widgets/animations.dart';
import '../widgets/common.dart';
import '../widgets/feedback.dart';
import '../widgets/forms.dart';
import '../widgets/headers.dart';
import '../widgets/surfaces.dart';

const Map<String, String> _kKindLabel = {
  'apify': 'Apify',
  'openrouter': 'OpenRouter',
  'nvidia': 'NVIDIA NIM',
  'groq': 'Groq',
  'youtube': 'YouTube',
  'instagram': 'Instagram',
  'facebook': 'Facebook',
  'tiktok': 'TikTok',
  'telegram': 'Telegram',
};

class ConnectionsScreen extends StatefulWidget {
  const ConnectionsScreen({super.key});

  @override
  State<ConnectionsScreen> createState() => _ConnectionsScreenState();
}

class _ConnectionsScreenState extends State<ConnectionsScreen> {
  List<Connection>? _rows;
  String _error = '';
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final rows = await context.app.account.getConnections();
      if (!mounted) return;
      setState(() {
        _rows = rows;
        _error = '';
      });
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _error = friendlyError(error, 'Could not load your connections.');
        _rows = [];
      });
    }
  }

  Future<void> _reload() async {
    if (_busy) return;
    setState(() => _busy = true);
    try {
      await _load();
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final isLive = context.app.isLive;
    final rows = _rows;
    final broken = (rows ?? const <Connection>[]).where((r) => r.status != 'connected').toList();
    final subtitle = rows == null
        ? 'Reading connection health'
        : '${rows.length} configured · ${broken.length} need attention';

    return Scaffold(
      backgroundColor: c.bg,
      body: Column(
        children: [
          PageWidth(
            child: DetailHero(
              title: 'Connections',
              subtitle: subtitle,
              onBack: () => Navigator.of(context).maybePop(),
              right: HeroAction(
                label: 'Refresh connections',
                onPressed: _reload,
                child: _busy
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
              child: RefreshIndicator(
                onRefresh: _reload,
                color: c.goldInk,
                backgroundColor: c.surface,
                child: ListView(
                  physics: const AlwaysScrollableScrollPhysics(parent: BouncingScrollPhysics()),
                  padding: const EdgeInsets.fromLTRB(Sp.l, Sp.l, Sp.l, Sp.xxl),
                  children: [
                    Text(
                      'Platform accounts and API keys are stored encrypted in your own Supabase project. '
                      'The app shows their health; adding or rotating credentials happens on the dashboard, '
                      'where the service role lives.',
                      style: context.body.copyWith(color: c.muted, fontSize: 12.5, height: 1.55),
                    ),
                    if (_error.isNotEmpty) ...[
                      const SizedBox(height: Sp.m),
                      InlineBanner(message: _error, error: true),
                    ],
                    const SizedBox(height: Sp.l),
                    if (rows == null)
                      AppCard(
                        padding: const EdgeInsets.all(16),
                        child: Column(
                          children: [
                            for (var i = 0; i < 3; i++)
                              Padding(
                                padding: EdgeInsets.only(bottom: i == 2 ? 0 : Sp.l),
                                child: Row(
                                  children: [
                                    const ShimmerBox(width: 40, height: 40, radius: 12),
                                    const SizedBox(width: 12),
                                    Expanded(
                                      child: Column(
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        children: [
                                          ShimmerBox(height: 12, width: 110 + i * 18),
                                          const SizedBox(height: 8),
                                          const ShimmerBox(height: 10, width: 160),
                                        ],
                                      ),
                                    ),
                                    const SizedBox(width: 12),
                                    const ShimmerBox(width: 64, height: 22, radius: 999),
                                  ],
                                ),
                              ),
                          ],
                        ),
                      )
                    else if (rows.isEmpty)
                      EmptyState(
                        title: isLive ? 'Nothing connected' : 'Not connected',
                        hint: isLive
                            ? 'Add your Apify token, an AI provider and at least one publishing account on the dashboard.'
                            : 'Connect your Supabase project to read real connection health.',
                        icon: Icons.link_off_rounded,
                      )
                    else ...[
                      SectionTitle(
                        '${rows.length} connection${rows.length == 1 ? '' : 's'}',
                        trailing: broken.isEmpty
                            ? StatePill(label: 'All healthy', color: c.ok, dot: true)
                            : StatePill(
                                label: '${broken.length} need attention',
                                color: c.warn,
                                dot: true,
                              ),
                      ),
                      AppCard(
                        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 4),
                        child: Column(
                          children: [
                            for (var i = 0; i < rows.length; i++) ...[
                              if (i > 0) const Hairline(),
                              RevealItem(
                                index: i,
                                child: _ConnectionRow(row: rows[i]),
                              ),
                            ],
                          ],
                        ),
                      ),
                      if (broken.isNotEmpty) ...[
                        const SizedBox(height: Sp.m),
                        InlineBanner(
                          message:
                              '${broken.length} connection${broken.length == 1 ? '' : 's'} not reporting as connected. '
                              'Recheck or rotate the keys on the dashboard.',
                          warning: true,
                        ),
                      ],
                    ],
                    const SizedBox(height: Sp.xl),
                    PrimaryButton(
                      label: 'Manage keys on the dashboard',
                      tone: ButtonTone.quiet,
                      icon: Icon(Icons.open_in_new_rounded, size: 15, color: c.text),
                      onPressed: () => openExternal(AppConfig.connectionsUrl),
                    ),
                    const SizedBox(height: Sp.s),
                    Text(
                      'Opens ${AppConfig.connectionsUrl.replaceFirst(RegExp(r'^https?://'), '')} in your browser.',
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
}

class _ConnectionRow extends StatelessWidget {
  const _ConnectionRow({required this.row});

  final Connection row;

  BadgeTone get _tone {
    switch (row.status) {
      case 'connected':
        return BadgeTone.ok;
      case 'error':
      case 'revoked':
        return BadgeTone.err;
      case 'expired':
        return BadgeTone.warn;
      default:
        return BadgeTone.neutral;
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final label = row.label?.trim();
    final statusMessage = row.statusMessage?.trim();
    final meta = (label != null && label.isNotEmpty)
        ? label
        : (statusMessage != null && statusMessage.isNotEmpty)
            ? statusMessage
            : '—';
    final accent = _kindTone(row.kind, c);
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 2),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          IconTile(
            icon: _kindIcon(row.kind),
            color: accent,
            size: 40,
            radius: 12,
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  _kKindLabel[row.kind] ?? row.kind,
                  style: TextStyle(
                    color: c.text,
                    fontSize: 14,
                    fontWeight: FontWeight.w800,
                    fontFamily: 'Manrope',
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  meta,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    color: c.muted,
                    fontSize: 11.5,
                    fontWeight: FontWeight.w500,
                    fontFamily: 'Manrope',
                  ),
                ),
                if (statusMessage != null &&
                    statusMessage.isNotEmpty &&
                    label != null &&
                    label.isNotEmpty) ...[
                  const SizedBox(height: 1),
                  Text(
                    statusMessage,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      color: c.faint,
                      fontSize: 11,
                      fontWeight: FontWeight.w500,
                      fontFamily: 'Manrope',
                    ),
                  ),
                ],
                if (row.lastCheckedAt != null && row.lastCheckedAt!.isNotEmpty) ...[
                  const SizedBox(height: 2),
                  Text(
                    'checked ${_formatChecked(row.lastCheckedAt!)}',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      color: c.faint,
                      fontSize: 10.5,
                      fontWeight: FontWeight.w500,
                      fontFamily: 'Manrope',
                    ),
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(width: 10),
          AppBadge(row.status, tone: _tone),
        ],
      ),
    );
  }
}

IconData _kindIcon(String kind) {
  switch (kind) {
    case 'youtube':
    case 'instagram':
    case 'facebook':
    case 'tiktok':
      return platformIcon(kind);
    case 'apify':
      return Icons.bolt_rounded;
    case 'openrouter':
      return Icons.alt_route_rounded;
    case 'nvidia':
      return Icons.memory_rounded;
    case 'groq':
      return Icons.speed_rounded;
    case 'telegram':
      return Icons.send_rounded;
    default:
      return Icons.link_rounded;
  }
}

Color _kindTone(String kind, AppColors c) {
  switch (kind) {
    case 'youtube':
    case 'instagram':
    case 'facebook':
    case 'tiktok':
      return platformColor(kind, c);
    case 'apify':
      return c.accentCyan;
    case 'openrouter':
      return c.accentViolet;
    case 'nvidia':
      return c.ok;
    case 'groq':
      return c.warn;
    case 'telegram':
      return c.accentBlue;
    default:
      return c.accent;
  }
}

String _formatChecked(String iso) {
  final d = DateTime.tryParse(iso)?.toLocal();
  if (d == null) return iso;
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  final h = d.hour.toString().padLeft(2, '0');
  final m = d.minute.toString().padLeft(2, '0');
  return '${months[d.month - 1]} ${d.day}, $h:$m';
}
