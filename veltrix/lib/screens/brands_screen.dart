import 'package:flutter/material.dart';

import '../app/routing.dart';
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
import 'brand_editor_screen.dart';

class BrandsScreen extends StatefulWidget {
  const BrandsScreen({super.key, required this.active});

  final bool active;

  @override
  State<BrandsScreen> createState() => _BrandsScreenState();
}

class _BrandsScreenState extends State<BrandsScreen> {
  List<Brand>? _brands;
  String _error = '';
  final Set<String> _busyIds = {};
  int _token = 0;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void didUpdateWidget(covariant BrandsScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.active && !oldWidget.active) _load();
  }

  Future<void> _load() async {
    final token = ++_token;
    try {
      final rows = await context.app.brands.listBrands();
      if (!mounted || token != _token) return;
      setState(() {
        _brands = rows;
        _error = '';
      });
    } catch (error) {
      if (!mounted || token != _token) return;
      setState(() {
        _error = friendlyError(error, 'Could not load your brands.');
        _brands ??= const [];
      });
    }
  }

  Future<void> _openEditor({String? brandId}) async {
    await pushScreen<void>(context, (_) => BrandEditorScreen(brandId: brandId));
    if (mounted) _load();
  }

  Future<void> _togglePause(Brand brand) async {
    if (_busyIds.contains(brand.id)) return;
    final services = context.app;
    if (!services.isLive) {
      AppToast.show(context, AppConfig.notConfiguredMessage, tone: ToastTone.error);
      return;
    }
    final next = !brand.paused;
    setState(() {
      _busyIds.add(brand.id);
      _brands = [
        for (final b in _brands ?? const <Brand>[]) b.id == brand.id ? b.copyWith(paused: next) : b,
      ];
    });
    try {
      await services.brands.setBrandPaused(brand.id, next);
      if (!mounted) return;
      AppToast.show(
        context,
        next ? '${brand.name} paused.' : '${brand.name} resumed.',
        tone: ToastTone.success,
      );
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _brands = [
          for (final b in _brands ?? const <Brand>[]) b.id == brand.id ? b.copyWith(paused: !next) : b,
        ];
      });
      AppToast.show(context, friendlyError(error, 'Could not change the brand state.'), tone: ToastTone.error);
    } finally {
      if (mounted) setState(() => _busyIds.remove(brand.id));
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final brands = _brands;
    final active = (brands ?? const <Brand>[]).where((b) => !b.paused).length;
    final paused = (brands?.length ?? 0) - active;

    return Scaffold(
      backgroundColor: c.bg,
      body: Column(
        children: [
          PageWidth(
            child: CompactHeader(
              title: 'Brands',
              subtitle: brands == null
                  ? 'Loading brands'
                  : '$active active · $paused paused',
              actions: [
                _NewBrandButton(onTap: () => _openEditor()),
              ],
            ),
          ),
          Expanded(
            child: PageWidth(
              child: RefreshIndicator(
                onRefresh: _load,
                color: c.goldInk,
                backgroundColor: c.surface,
                child: ListView(
                  physics: const AlwaysScrollableScrollPhysics(parent: BouncingScrollPhysics()),
                  padding: const EdgeInsets.fromLTRB(Sp.l, Sp.m, Sp.l, Sp.xl),
                  children: [
                    AnimatedSize(
                      duration: const Duration(milliseconds: 220),
                      alignment: Alignment.topCenter,
                      child: _error.isNotEmpty
                          ? Padding(
                              padding: const EdgeInsets.only(bottom: Sp.m),
                              child: InlineBanner(message: _error, error: true),
                            )
                          : const SizedBox(width: double.infinity),
                    ),
                    if (brands == null)
                      Column(
                        children: List.generate(
                          3,
                          (_) => const Padding(
                            padding: EdgeInsets.only(bottom: Sp.m),
                            child: AppCard(
                              padding: EdgeInsets.all(16),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    children: [
                                      ShimmerBox(width: 44, height: 44, radius: 13),
                                      SizedBox(width: 12),
                                      Expanded(
                                        child: Column(
                                          crossAxisAlignment: CrossAxisAlignment.start,
                                          children: [
                                            ShimmerBox(height: 14, width: 140),
                                            SizedBox(height: 8),
                                            ShimmerBox(height: 11, width: 90),
                                          ],
                                        ),
                                      ),
                                    ],
                                  ),
                                  SizedBox(height: 16),
                                  ShimmerBox(height: 10),
                                  SizedBox(height: 10),
                                  ShimmerBox(height: 6, radius: 3),
                                ],
                              ),
                            ),
                          ),
                        ),
                      )
                    else if (brands.isEmpty)
                      Padding(
                        padding: const EdgeInsets.only(top: Sp.xl),
                        child: Column(
                          children: [
                            const EmptyState(
                              title: 'No brands yet',
                              hint:
                                  'A brand groups TikTok profiles with its own posting plan and platforms.',
                              icon: Icons.storefront_rounded,
                            ),
                            const SizedBox(height: Sp.l),
                            PrimaryButton(
                              label: 'Create brand',
                              expand: false,
                              icon: Icon(Icons.add_rounded, size: 18, color: c.onGold),
                              onPressed: () => _openEditor(),
                            ),
                          ],
                        ),
                      )
                    else ...[
                      for (var i = 0; i < brands.length; i++)
                        RevealItem(
                          index: i,
                          child: Padding(
                            padding: const EdgeInsets.only(bottom: Sp.m),
                            child: _BrandCard(
                              brand: brands[i],
                              busy: _busyIds.contains(brands[i].id),
                              onTap: () => _openEditor(brandId: brands[i].id),
                              onTogglePause: () => _togglePause(brands[i]),
                            ),
                          ),
                        ),
                      const SizedBox(height: Sp.s),
                      Text(
                        'Brands publish on their own schedule, timezone and platform guardrails.',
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

class _NewBrandButton extends StatelessWidget {
  const _NewBrandButton({required this.onTap});
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return PressableScale(
      onTap: onTap,
      scale: 0.95,
      haptic: true,
      child: Container(
        height: 36,
        padding: const EdgeInsets.symmetric(horizontal: 13),
        decoration: BoxDecoration(
          gradient: c.ctaLinear,
          borderRadius: BorderRadius.circular(Rd.pill),
          boxShadow: [
            BoxShadow(
              color: c.gold.withValues(alpha: 0.34),
              blurRadius: 12,
              offset: const Offset(0, 5),
            ),
          ],
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(Icons.add_rounded, size: 16, color: c.onGold),
            const SizedBox(width: 4),
            Text(
              'New brand',
              style: TextStyle(
                color: c.onGold,
                fontSize: 12,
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

class _BrandCard extends StatelessWidget {
  const _BrandCard({
    required this.brand,
    required this.busy,
    required this.onTap,
    required this.onTogglePause,
  });

  final Brand brand;
  final bool busy;
  final VoidCallback onTap;
  final VoidCallback onTogglePause;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final paused = brand.paused;
    final tone = paused ? c.warn : c.ok;
    final times = formatPostingTimes(brand.postingTimes);
    return AppCard(
      onTap: onTap,
      padding: const EdgeInsets.all(14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              LetterTile(name: brand.name, size: 44, imageUrl: brand.logoUrl),
              const SizedBox(width: 12),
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
                        fontSize: 16,
                        height: 1.25,
                        fontWeight: FontWeight.w800,
                        letterSpacing: -0.2,
                        fontFamily: 'Manrope',
                      ),
                    ),
                    const SizedBox(height: 3),
                    Row(
                      children: [
                        StatePill(label: paused ? 'Paused' : 'Live', color: tone, dot: true),
                        const SizedBox(width: 8),
                        Flexible(
                          child: Text(
                            brand.slug ?? slugify(brand.name),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              color: c.faint,
                              fontSize: 11.5,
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
              const SizedBox(width: 8),
              Semantics(
                button: true,
                label: '${paused ? 'Resume' : 'Pause'} ${brand.name}',
                child: PressableScale(
                  onTap: onTogglePause,
                  scale: 0.93,
                  haptic: true,
                  child: AnimatedContainer(
                    duration: const Duration(milliseconds: 200),
                    height: 34,
                    padding: const EdgeInsets.symmetric(horizontal: 11),
                    decoration: BoxDecoration(
                      color: tone.withValues(alpha: 0.12),
                      borderRadius: BorderRadius.circular(Rd.pill),
                      border: Border.all(color: tone.withValues(alpha: 0.38)),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        if (busy)
                          SizedBox(
                            width: 13,
                            height: 13,
                            child: CircularProgressIndicator(strokeWidth: 2, color: tone),
                          )
                        else
                          Icon(
                            paused ? Icons.play_arrow_rounded : Icons.pause_rounded,
                            size: 15,
                            color: tone,
                          ),
                        const SizedBox(width: 4),
                        Text(
                          paused ? 'Resume' : 'Pause',
                          style: TextStyle(
                            color: tone,
                            fontSize: 11.5,
                            fontWeight: FontWeight.w800,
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
          const SizedBox(height: Sp.m),
          Wrap(
            spacing: 6,
            runSpacing: 6,
            children: [
              for (final p in brand.enabledPlatforms) PlatformTag(platform: p),
              if (brand.enabledPlatforms.isEmpty)
                Text(
                  'No platforms enabled',
                  style: TextStyle(
                    color: c.faint,
                    fontSize: 11.5,
                    fontWeight: FontWeight.w600,
                    fontFamily: 'Manrope',
                  ),
                ),
            ],
          ),
          const SizedBox(height: 12),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 9),
            decoration: BoxDecoration(
              color: c.surface2,
              borderRadius: BorderRadius.circular(Rd.s),
            ),
            child: Row(
              children: [
                Icon(Icons.schedule_rounded, size: 14, color: c.goldInk),
                const SizedBox(width: 6),
                Expanded(
                  child: Text(
                    brand.postingTimes.isEmpty ? 'No times set' : times,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      color: c.text,
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                      fontFamily: 'Manrope',
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 3),
                  decoration: BoxDecoration(
                    color: c.surface,
                    borderRadius: BorderRadius.circular(Rd.pill),
                    border: Border.all(color: c.border),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(Icons.public_rounded, size: 11, color: c.muted),
                      const SizedBox(width: 4),
                      ConstrainedBox(
                        constraints: const BoxConstraints(maxWidth: 110),
                        child: Text(
                          brand.timezone,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            color: c.muted,
                            fontSize: 10.5,
                            fontWeight: FontWeight.w700,
                            fontFamily: 'Manrope',
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: MeterBar(
                  value: brand.videosPerDay / 6,
                  color: paused ? c.warn : c.gold,
                  height: 6,
                ),
              ),
              const SizedBox(width: 10),
              Text(
                '${brand.videosPerDay}/day',
                style: TextStyle(
                  color: c.muted,
                  fontSize: 11.5,
                  fontWeight: FontWeight.w800,
                  fontFamily: 'Manrope',
                ),
              ),
              const SizedBox(width: 6),
              Icon(Icons.chevron_right_rounded, size: 17, color: c.faint),
            ],
          ),
        ],
      ),
    );
  }
}
