import 'package:flutter/material.dart';

import '../config/env.dart';
import '../data/brands_service.dart';
import '../data/models.dart';
import '../data/schedule.dart';
import '../data/timezones.dart';
import '../state/app_scope.dart';
import '../theme/app_theme.dart';
import '../widgets/animations.dart';
import '../widgets/common.dart';
import '../widgets/feedback.dart';
import '../widgets/forms.dart';
import '../widgets/headers.dart';
import '../widgets/sheets.dart';
import '../widgets/surfaces.dart';

class BrandEditorScreen extends StatefulWidget {
  const BrandEditorScreen({super.key, this.brandId});

  final String? brandId;

  @override
  State<BrandEditorScreen> createState() => _BrandEditorScreenState();
}

class _BrandEditorScreenState extends State<BrandEditorScreen> {
  bool get _isNew => widget.brandId == null;

  bool _loading = true;
  String _loadError = '';
  Brand? _brand;

  String _name = '';
  String _slug = '';
  bool _slugTouched = false;
  String _timezone = 'UTC';
  int _videosPerDay = 1;
  List<String> _times = ['09:00'];
  bool _autoTimes = false;
  final Set<String> _platforms = {'youtube', 'instagram'};
  String _queueMode = 'newest_first';
  bool _paused = false;
  String _newTime = '';
  String _timeError = '';
  String _error = '';
  bool _saving = false;
  bool _deleting = false;

  String _logoUrl = '';
  String _brandImageUrl = '';
  bool _savingVisuals = false;

  List<BrandProfile> _profiles = const [];
  bool _profilesLoading = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _loadError = '';
    });
    final services = context.app;
    try {
      if (_isNew) {
        if (mounted) setState(() => _loading = false);
        return;
      }
      final brand = await services.brands.getBrand(widget.brandId!);
      if (!mounted) return;
      setState(() {
        _brand = brand;
        _name = brand.name;
        _slug = brand.slug ?? slugify(brand.name);
        _timezone = brand.timezone;
        _videosPerDay = brand.videosPerDay.clamp(1, 6);
        _times = List<String>.from(brand.postingTimes);
        _platforms
          ..clear()
          ..addAll(brand.enabledPlatforms);
        _queueMode = brand.queueMode;
        _paused = brand.paused;
        _logoUrl = brand.logoUrl;
        _brandImageUrl = brand.brandImageUrl;
        _loading = false;
      });
      _loadProfiles();
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _loadError = friendlyError(error, 'Could not load this brand.');
        _loading = false;
      });
    }
  }

  Future<void> _loadProfiles() async {
    if (_isNew || !context.app.isLive) {
      if (mounted) setState(() => _profiles = const []);
      return;
    }
    setState(() => _profilesLoading = true);
    try {
      final rows = await context.app.brands.listProfiles(widget.brandId);
      if (!mounted) return;
      setState(() {
        _profiles = rows;
        _profilesLoading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() => _profilesLoading = false);
    }
  }

  void _onNameChanged(String value) {
    setState(() {
      _name = value;
      _error = '';
      if (_isNew && !_slugTouched) _slug = slugify(value);
    });
  }

  void _addTime() {
    final value = normalizeTime(_newTime);
    if (value == null) {
      setState(() => _timeError = 'Posting time must look like 08:30.');
      return;
    }
    if (_times.contains(value)) {
      setState(() => _timeError = 'That time is already in the plan.');
      return;
    }
    setState(() {
      _times = [..._times, value]..sort();
      _newTime = '';
      _timeError = '';
      _autoTimes = false;
    });
  }

  void _removeTime(String time) {
    setState(() {
      _times = _times.where((t) => t != time).toList();
      _timeError = '';
      _autoTimes = false;
    });
  }

  Future<void> _pickTimezone() async {
    final picked = await showGlassSheet<String>(
      context: context,
      title: 'Choose timezone',
      subtitle: 'IANA identifiers validated against the system tz database.',
      builder: (ctx) => _TimezonePicker(current: _timezone.trim()),
    );
    if (picked != null && mounted) {
      setState(() {
        _timezone = picked;
        _error = '';
      });
    }
  }

  Future<void> _save() async {
    if (_saving) return;
    FocusScope.of(context).unfocus();
    final name = _name.trim();
    if (name.isEmpty) {
      setState(() => _error = 'Give the brand a name.');
      return;
    }
    final slug = (_isNew ? _slug.trim() : (_brand?.slug ?? _slug.trim()));
    final effectiveSlug = slug.isEmpty ? slugify(name) : slug;
    if (effectiveSlug.isEmpty) {
      setState(() => _error = 'Enter a brand slug.');
      return;
    }
    final tz = _timezone.trim();
    if (!isValidTimezone(tz)) {
      setState(() => _error = 'Unknown timezone. Use an IANA name such as Asia/Kolkata or UTC.');
      return;
    }
    if (_platforms.isEmpty) {
      setState(() => _error = 'Keep at least one platform enabled.');
      return;
    }
    final times = _times
        .map(normalizeTime)
        .whereType<String>()
        .toSet()
        .toList()
      ..sort();
    final draft = BrandDraft(
      name: name,
      slug: effectiveSlug,
      timezone: tz,
      videosPerDay: _videosPerDay,
      postingTimes: times,
      enabledPlatforms: kPlatforms.where(_platforms.contains).toList(),
      queueMode: _queueMode,
      paused: _paused,
    );

    setState(() {
      _saving = true;
      _error = '';
    });
    final services = context.app;
    try {
      if (_isNew) {
        await services.brands.createBrand(draft);
        if (!mounted) return;
        AppToast.show(context, 'Brand saved.', tone: ToastTone.success);
        Navigator.of(context).pop(true);
        return;
      }
      final id = widget.brandId!;
      await services.brands.updateBrand(id, draft);
      if (_brand != null && _paused != _brand!.paused) {
        try {
          await services.brands.setBrandPaused(id, _paused);
        } catch (_) {
          // Saving the rest of the brand succeeded; the toggle can be retried.
        }
      }
      if (!mounted) return;
      setState(() {
        _brand = Brand(
          id: id,
          name: name,
          slug: effectiveSlug,
          timezone: tz,
          videosPerDay: _videosPerDay,
          postingTimes: times,
          enabledPlatforms: draft.enabledPlatforms,
          queueMode: _queueMode,
          paused: _paused,
          logoUrl: _logoUrl,
          brandImageUrl: _brandImageUrl,
        );
        _times = times;
        _slug = effectiveSlug;
      });
      AppToast.show(context, 'Brand saved.', tone: ToastTone.success);
    } catch (error) {
      if (!mounted) return;
      setState(() => _error = friendlyError(error, 'Could not save this brand.'));
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _delete() async {
    if (_deleting || _isNew) return;
    final ok = await showConfirmDialog(
      context: context,
      title: 'Delete this brand?',
      message:
          'Its profiles, queued videos and platform status rows are removed too. Published uploads stay online. This cannot be undone.',
      confirmLabel: 'Delete',
    );
    if (!ok || !mounted) return;
    setState(() {
      _deleting = true;
      _error = '';
    });
    try {
      await context.app.brands.deleteBrand(widget.brandId!);
      if (!mounted) return;
      AppToast.show(context, 'Brand deleted.', tone: ToastTone.success);
      Navigator.of(context).pop(true);
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _deleting = false;
        _error = friendlyError(error, 'Could not delete this brand.');
      });
      AppToast.show(
        context,
        friendlyError(error, 'Could not delete this brand.'),
        tone: ToastTone.error,
      );
    }
  }

  Future<void> _saveVisuals() async {
    if (_savingVisuals || _isNew) return;
    FocusScope.of(context).unfocus();
    setState(() => _savingVisuals = true);
    try {
      await context.app.brands.setBrandImage(
        widget.brandId!,
        logoUrl: _logoUrl,
        brandImageUrl: _brandImageUrl,
      );
      if (!mounted) return;
      setState(() {
        _brand = _brand?.copyWith(
          logoUrl: _logoUrl.trim(),
          brandImageUrl: _brandImageUrl.trim(),
        );
      });
      AppToast.show(context, 'Visuals saved.', tone: ToastTone.success);
    } catch (error) {
      if (!mounted) return;
      AppToast.show(
        context,
        friendlyError(error, 'Could not save the visuals.'),
        tone: ToastTone.error,
      );
    } finally {
      if (mounted) setState(() => _savingVisuals = false);
    }
  }

  Future<void> _editAvatar(BrandProfile profile) async {
    var value = profile.avatarUrl;
    final saved = await showGlassSheet<bool>(
      context: context,
      title: 'Profile avatar',
      subtitle: 'Paste a Cloudinary or CDN image URL. The worker uploads and transforms it.',
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheet) {
          final c = ctx.c;
          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  LetterTile(
                    name: profile.username,
                    size: 52,
                    circle: true,
                    imageUrl: value,
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      '@${profile.username}',
                      style: context.tt.titleMedium?.copyWith(fontSize: 14),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: Sp.m),
              AppTextField(
                value: value,
                onChanged: (v) => setSheet(() => value = v),
                placeholder: 'https://res.cloudinary.com/.../avatar.jpg',
                prefixIcon: Icons.image_outlined,
              ),
              const SizedBox(height: Sp.m),
              PrimaryButton(
                label: 'Save avatar',
                onPressed: () async {
                  try {
                    await context.app.brands.setProfileAvatar(profile.id, value);
                    if (!ctx.mounted) return;
                    Navigator.of(ctx).pop(true);
                  } catch (error) {
                    if (!ctx.mounted) return;
                    AppToast.show(
                      ctx,
                      friendlyError(error, 'Could not save the avatar.'),
                      tone: ToastTone.error,
                    );
                  }
                },
              ),
              const SizedBox(height: 6),
              TextButton(
                onPressed: () => setSheet(() => value = ''),
                child: Text(
                  'Clear avatar URL',
                  style: TextStyle(
                    color: c.muted,
                    fontSize: 12.5,
                    fontWeight: FontWeight.w700,
                    fontFamily: 'Manrope',
                  ),
                ),
              ),
            ],
          );
        },
      ),
    );
    if (saved == true && mounted) {
      setState(() {
        _profiles = [
          for (final p in _profiles)
            p.id == profile.id
                ? p.copyWith(avatarUrl: value.trim())
                : p,
        ];
      });
      AppToast.show(context, 'Avatar saved.', tone: ToastTone.success);
    }
  }

  Future<void> _toggleProfile(BrandProfile profile, bool active) async {
    final previous = _profiles;
    setState(() {
      _profiles = [
        for (final p in _profiles) p.id == profile.id ? p.copyWith(active: active) : p,
      ];
    });
    try {
      await context.app.brands.updateProfile(profile.id, active: active);
    } catch (error) {
      if (!mounted) return;
      setState(() => _profiles = previous);
      AppToast.show(context, friendlyError(error, 'Could not update the profile.'), tone: ToastTone.error);
    }
  }

  Future<void> _removeProfile(BrandProfile profile) async {
    final ok = await showConfirmDialog(
      context: context,
      title: 'Remove @${profile.username}?',
      message: 'It stops being scraped. Videos already collected stay in the queue.',
      confirmLabel: 'Remove',
    );
    if (!ok || !mounted) return;
    try {
      await context.app.brands.deleteProfile(profile.id);
      if (!mounted) return;
      setState(() => _profiles = _profiles.where((p) => p.id != profile.id).toList());
      AppToast.show(context, 'Profile removed.', tone: ToastTone.success);
    } catch (error) {
      if (!mounted) return;
      AppToast.show(context, friendlyError(error, 'Could not remove the profile.'), tone: ToastTone.error);
    }
  }

  Future<void> _addProfile() async {
    final accountId = widget.brandId;
    if (accountId == null) return;
    final services = context.app;
    final added = await showGlassSheet<bool>(
      context: context,
      title: 'Add TikTok profile',
      subtitle: 'Must be a profile you own. The scraper reads it every cycle.',
      builder: (ctx) => _AddProfileSheet(
        onSubmit: (username, limit) => services.brands.createProfile(
          accountId: accountId,
          username: username,
          videoLimit: limit,
        ),
      ),
    );
    if (added == true && mounted) {
      AppToast.show(context, 'Profile added.', tone: ToastTone.success);
      _loadProfiles();
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final isLive = context.app.isLive;
    final heroTitle = _isNew ? 'New brand' : (_brand?.name ?? 'Brand');
    final heroSubtitle =
        '$_videosPerDay/day · ${_timezone.isEmpty ? 'UTC' : _timezone} · ${_platforms.length} platforms';

    return Scaffold(
      backgroundColor: c.bg,
      body: Column(
        children: [
          DetailHero(title: heroTitle, subtitle: heroSubtitle),
          Expanded(
            child: _loading
                ? Center(child: CircularProgressIndicator(color: c.goldInk))
                : _loadError.isNotEmpty && _brand == null
                    ? Center(child: ErrorRetry(message: _loadError, onRetry: _load))
                    : PageWidth(
                        child: ListView(
                          padding: const EdgeInsets.fromLTRB(Sp.l, Sp.l, Sp.l, Sp.xl),
                          keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
                          children: [
                            if (_isNew)
                              Padding(
                                padding: const EdgeInsets.only(bottom: Sp.m),
                                child: Text(
                                  'Set the publishing plan, then add TikTok profiles.',
                                  style: context.support.copyWith(color: c.muted),
                                ),
                              ),
                            if (!isLive)
                              const Padding(
                                padding: EdgeInsets.only(bottom: Sp.m),
                                child: InlineBanner(message: AppConfig.notConfiguredMessage, warning: true),
                              ),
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
                            // Identity.
                            _SectionCard(
                              title: 'Identity',
                              icon: Icons.storefront_rounded,
                              children: [
                                AppField(
                                  label: 'Brand name',
                                  hint: 'Shown across the dashboard and the app.',
                                  child: AppTextField(
                                    value: _name,
                                    onChanged: _onNameChanged,
                                    placeholder: 'Street Food India',
                                    textCapitalization: TextCapitalization.words,
                                    textInputAction: TextInputAction.next,
                                  ),
                                ),
                                const SizedBox(height: Sp.l),
                                AppField(
                                  label: 'Brand slug',
                                  hint: _isNew
                                      ? 'Used in URLs and exports.'
                                      : 'Saved already — kept stable.',
                                  child: AppTextField(
                                    value: _slug,
                                    readOnly: !_isNew,
                                    onChanged: (v) => setState(() {
                                      _slug = v;
                                      _slugTouched = true;
                                      _error = '';
                                    }),
                                    placeholder: 'street-food-india',
                                    prefixIcon: Icons.link_rounded,
                                  ),
                                ),
                              ],
                            ),
                            // Visuals (logo / banner from Cloudinary or CDN).
                            if (!_isNew)
                              _SectionCard(
                                title: 'Visuals',
                                icon: Icons.image_rounded,
                                children: [
                                  Row(
                                    children: [
                                      LetterTile(
                                        name: _name,
                                        size: 54,
                                        imageUrl: _logoUrl,
                                      ),
                                      const SizedBox(width: 12),
                                      Expanded(
                                        child: Text(
                                          'Brand logo, banner image and profile avatars come from Cloudinary URLs (or any CDN). Transforms keep downloads small.',
                                          style: context.support.copyWith(color: c.muted, height: 1.4),
                                        ),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: Sp.m),
                                  AppField(
                                    label: 'Logo image URL',
                                    hint: 'Square PNG/JPG/WebP — shown on brand cards.',
                                    child: AppTextField(
                                      value: _logoUrl,
                                      onChanged: (v) => setState(() => _logoUrl = v),
                                      placeholder: 'https://res.cloudinary.com/.../logo.png',
                                      prefixIcon: Icons.image_outlined,
                                    ),
                                  ),
                                  const SizedBox(height: Sp.l),
                                  AppField(
                                    label: 'Banner image URL',
                                    hint: 'Wide 16:9 image for the brand hero.',
                                    child: AppTextField(
                                      value: _brandImageUrl,
                                      onChanged: (v) => setState(() => _brandImageUrl = v),
                                      placeholder: 'https://res.cloudinary.com/.../banner.jpg',
                                      prefixIcon: Icons.photo_outlined,
                                    ),
                                  ),
                                  const SizedBox(height: Sp.s),
                                  if (_brandImageUrl.trim().isNotEmpty)
                                    Padding(
                                      padding: const EdgeInsets.only(bottom: Sp.m),
                                      child: AppThumb(
                                        url: _brandImageUrl,
                                        height: 110,
                                        radius: Rd.m,
                                        fallbackIcon: Icons.image_outlined,
                                      ),
                                    ),
                                  Align(
                                    alignment: Alignment.centerLeft,
                                    child: GhostButton(
                                      label: _savingVisuals ? 'Saving…' : 'Save visuals',
                                      icon: Icons.check_rounded,
                                      dense: true,
                                      onPressed: _savingVisuals ? null : _saveVisuals,
                                    ),
                                  ),
                                ],
                              ),
                            // Timezone.
                            _SectionCard(
                              title: 'Timezone',
                              icon: Icons.public_rounded,
                              children: [
                                AppField(
                                  label: 'Timezone',
                                  hint: 'IANA name, e.g. Asia/Kolkata or America/New_York.',
                                  child: AppTextField(
                                    value: _timezone,
                                    onChanged: (v) => setState(() {
                                      _timezone = v;
                                      _error = '';
                                    }),
                                    placeholder: 'Asia/Kolkata',
                                    suffix: Semantics(
                                      button: true,
                                      label: 'Browse timezones',
                                      child: PressableScale(
                                        onTap: _pickTimezone,
                                        scale: 0.88,
                                        child: Padding(
                                          padding: const EdgeInsets.all(6),
                                          child: Icon(
                                            Icons.expand_more_rounded,
                                            size: 20,
                                            color: c.muted,
                                          ),
                                        ),
                                      ),
                                    ),
                                  ),
                                ),
                              ],
                            ),
                            // Publishing plan.
                            _SectionCard(
                              title: 'Publishing plan',
                              icon: Icons.event_available_rounded,
                              children: [
                                Row(
                                  children: [
                                    Expanded(
                                      child: Column(
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        children: [
                                          Text(
                                            'Videos per day',
                                            style: TextStyle(
                                              color: c.text,
                                              fontSize: 14,
                                              fontWeight: FontWeight.w700,
                                              fontFamily: 'Manrope',
                                            ),
                                          ),
                                          const SizedBox(height: 2),
                                          Text(
                                            'Spaced across your posting times.',
                                            style: TextStyle(
                                              color: c.muted,
                                              fontSize: 12,
                                              fontWeight: FontWeight.w500,
                                              fontFamily: 'Manrope',
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                    const SizedBox(width: Sp.m),
                                    SizedBox(
                                      width: 138,
                                      child: AppStepper(
                                        value: _videosPerDay,
                                        min: 1,
                                        max: 6,
                                        onChanged: (v) => setState(() {
                                          _videosPerDay = v;
                                          if (_autoTimes) _times = autoPostingTimes(v);
                                        }),
                                      ),
                                    ),
                                  ],
                                ),
                                const SizedBox(height: Sp.m),
                                MeterBar(
                                  value: _videosPerDay / 6,
                                  color: c.gold,
                                  height: 6,
                                ),
                                const SizedBox(height: Sp.l),
                                const LabelText('Posting times'),
                                const SizedBox(height: 8),
                                if (_times.isEmpty)
                                  Padding(
                                    padding: const EdgeInsets.only(bottom: 8),
                                    child: Text(
                                      'No times set — the worker falls back to the auto schedule.',
                                      style: context.support.copyWith(color: c.faint),
                                    ),
                                  ),
                                Wrap(
                                  spacing: 8,
                                  runSpacing: 8,
                                  children: [
                                    for (final t in _times)
                                      _TimeChip(time: t, onRemove: () => _removeTime(t)),
                                  ],
                                ),
                                const SizedBox(height: Sp.m),
                                Row(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Expanded(
                                      child: AppTextField(
                                        value: _newTime,
                                        onChanged: (v) => setState(() {
                                          _newTime = v;
                                          _timeError = '';
                                        }),
                                        placeholder: 'New posting time',
                                        prefixIcon: Icons.schedule_rounded,
                                        keyboardType: TextInputType.datetime,
                                        textInputAction: TextInputAction.done,
                                        onSubmitted: (_) => _addTime(),
                                      ),
                                    ),
                                    const SizedBox(width: Sp.s),
                                    SizedBox(
                                      height: 52,
                                      child: Center(
                                        child: GhostButton(
                                          label: 'Add',
                                          icon: Icons.add_rounded,
                                          onPressed: _addTime,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                                AnimatedSize(
                                  duration: const Duration(milliseconds: 180),
                                  alignment: Alignment.topCenter,
                                  child: _timeError.isNotEmpty
                                      ? Padding(
                                          padding: const EdgeInsets.only(top: 6),
                                          child: Text(
                                            _timeError,
                                            style: TextStyle(
                                              color: c.err,
                                              fontSize: 12,
                                              fontWeight: FontWeight.w600,
                                              fontFamily: 'Manrope',
                                            ),
                                          ),
                                        )
                                      : const SizedBox(width: double.infinity),
                                ),
                                const SizedBox(height: Sp.m),
                                Wrap(
                                  spacing: 8,
                                  runSpacing: 8,
                                  children: [
                                    GhostButton(
                                      label: 'Auto schedule',
                                      icon: Icons.auto_mode_rounded,
                                      dense: true,
                                      onPressed: () => setState(() {
                                        _times = autoPostingTimes(_videosPerDay);
                                        _autoTimes = true;
                                        _timeError = '';
                                      }),
                                    ),
                                    GhostButton(
                                      label: 'Suggest times',
                                      icon: Icons.lightbulb_outline_rounded,
                                      dense: true,
                                      onPressed: () => setState(() {
                                        _times = suggestTimes(_videosPerDay);
                                        _autoTimes = false;
                                        _timeError = '';
                                      }),
                                    ),
                                  ],
                                ),
                              ],
                            ),
                            // Platforms.
                            _SectionCard(
                              title: 'Platforms',
                              icon: Icons.send_rounded,
                              children: [
                                Wrap(
                                  spacing: 8,
                                  runSpacing: 8,
                                  children: [
                                    for (final p in kPlatforms)
                                      CheckRow(
                                        label: kPlatformLabel[p] ?? p,
                                        icon: platformIcon(p),
                                        checked: _platforms.contains(p),
                                        onToggle: () {
                                          setState(() {
                                            if (_platforms.contains(p)) {
                                              if (_platforms.length == 1) {
                                                AppToast.show(
                                                  context,
                                                  'Keep at least one platform enabled.',
                                                  tone: ToastTone.error,
                                                );
                                                return;
                                              }
                                              _platforms.remove(p);
                                            } else {
                                              _platforms.add(p);
                                            }
                                            _error = '';
                                          });
                                        },
                                      ),
                                  ],
                                ),
                              ],
                            ),
                            // Queue order.
                            _SectionCard(
                              title: 'Queue order',
                              icon: Icons.sort_rounded,
                              children: [
                                Padding(
                                  padding: const EdgeInsets.only(bottom: 8),
                                  child: Text(
                                    'Which videos go out first.',
                                    style: context.support.copyWith(color: c.muted),
                                  ),
                                ),
                                Segmented<String>(
                                  value: _queueMode,
                                  onChanged: (v) => setState(() => _queueMode = v),
                                  options: const [
                                    SegmentOption(id: 'newest_first', label: 'Newest first'),
                                    SegmentOption(id: 'oldest_first', label: 'Oldest first'),
                                  ],
                                ),
                              ],
                            ),
                            // Paused.
                            Padding(
                              padding: const EdgeInsets.only(bottom: Sp.m),
                              child: AppCard(
                                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
                                child: ToggleRow(
                                  label: 'Automation paused',
                                  hint: 'Paused brands keep queueing videos but publish nothing.',
                                  value: _paused,
                                  onChanged: (v) => setState(() => _paused = v),
                                ),
                              ),
                            ),
                            // Profiles (edit only).
                            if (!_isNew) ...[
                              _SectionCard(
                                title: 'TikTok profiles',
                                icon: Icons.sensors_rounded,
                                children: [
                                  if (!isLive)
                                    const InlineBanner(
                                      message: 'Connect your Supabase project to manage TikTok profiles.',
                                      warning: true,
                                    )
                                  else if (_profilesLoading)
                                    const Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        ShimmerBox(height: 44),
                                        SizedBox(height: 8),
                                        ShimmerBox(height: 44),
                                      ],
                                    )
                                  else if (_profiles.isEmpty)
                                    Text(
                                      'No TikTok profiles yet. Add the handles you own so the scraper knows where to look.',
                                      style: context.support.copyWith(color: c.muted, height: 1.45),
                                    )
                                  else
                                    Column(
                                      children: [
                                        for (var i = 0; i < _profiles.length; i++) ...[
                                          if (i > 0) const Hairline(),
                                          _ProfileRow(
                                            profile: _profiles[i],
                                            onToggle: (v) => _toggleProfile(_profiles[i], v),
                                            onRemove: () => _removeProfile(_profiles[i]),
                                            onEditAvatar: () => _editAvatar(_profiles[i]),
                                          ),
                                        ],
                                      ],
                                    ),
                                  if (isLive) ...[
                                    const SizedBox(height: Sp.m),
                                    GhostButton(
                                      label: 'Add TikTok profile',
                                      icon: Icons.add_rounded,
                                      onPressed: _addProfile,
                                    ),
                                  ],
                                ],
                              ),
                            ],
                            const SizedBox(height: Sp.s),
                            PrimaryButton(
                              label: _isNew ? 'Create brand' : 'Save changes',
                              busy: _saving,
                              onPressed: _save,
                              icon: Icon(Icons.check_rounded, size: 18, color: c.onGold),
                            ),
                            // Delete.
                            if (!_isNew) ...[
                              const SectionTitle('Danger zone', top: Sp.xl, bottom: Sp.s),
                              AppCard(
                                borderColor: c.err.withValues(alpha: 0.3),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Row(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        IconTile(
                                          icon: Icons.delete_outline_rounded,
                                          color: c.err,
                                          size: 34,
                                          radius: 10,
                                        ),
                                        const SizedBox(width: 10),
                                        Expanded(
                                          child: Column(
                                            crossAxisAlignment: CrossAxisAlignment.start,
                                            children: [
                                              Text(
                                                'Delete this brand?',
                                                style: context.cardTitle.copyWith(color: c.err),
                                              ),
                                              const SizedBox(height: 2),
                                              Text(
                                                'Its profiles, queued videos and platform status rows are removed too. Published uploads stay online. This cannot be undone.',
                                                style: context.support
                                                    .copyWith(color: c.muted, height: 1.4),
                                              ),
                                            ],
                                          ),
                                        ),
                                      ],
                                    ),
                                    const SizedBox(height: Sp.m),
                                    PrimaryButton(
                                      label: 'Delete brand',
                                      tone: ButtonTone.danger,
                                      busy: _deleting,
                                      onPressed: _delete,
                                      icon: const Icon(
                                        Icons.delete_rounded,
                                        size: 16,
                                        color: Colors.white,
                                      ),
                                      height: 46,
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ],
                        ),
                      ),
          ),
        ],
      ),
    );
  }
}

/* ------------------------------------------------------------------ pieces */

class _SectionCard extends StatelessWidget {
  const _SectionCard({required this.title, required this.icon, required this.children});

  final String title;
  final IconData icon;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return Padding(
      padding: const EdgeInsets.only(bottom: Sp.m),
      child: AppCard(
        padding: const EdgeInsets.all(Sp.l),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                IconTile(icon: icon, color: c.goldInk, size: 30, radius: 9, iconSize: 15),
                const SizedBox(width: 9),
                Expanded(
                  child: Text(
                    title,
                    style: context.tt.titleMedium?.copyWith(
                      fontSize: 15,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: Sp.m),
            ...children,
          ],
        ),
      ),
    );
  }
}

class _TimeChip extends StatelessWidget {
  const _TimeChip({required this.time, required this.onRemove});
  final String time;
  final VoidCallback onRemove;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return Container(
      padding: const EdgeInsets.only(left: 11, right: 4, top: 4, bottom: 4),
      decoration: BoxDecoration(
        color: c.goldSoft,
        borderRadius: BorderRadius.circular(Rd.pill),
        border: Border.all(color: c.gold.withValues(alpha: 0.35)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(Icons.schedule_rounded, size: 13, color: c.goldInk),
          const SizedBox(width: 5),
          Text(
            time,
            style: TextStyle(
              color: c.text,
              fontSize: 12.5,
              fontWeight: FontWeight.w800,
              fontFamily: 'Manrope',
            ),
          ),
          const SizedBox(width: 2),
          Semantics(
            button: true,
            label: 'Remove $time',
            child: PressableScale(
              onTap: onRemove,
              scale: 0.85,
              haptic: true,
              child: Padding(
                padding: const EdgeInsets.all(4),
                child: Icon(Icons.close_rounded, size: 13, color: c.goldInk),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _ProfileRow extends StatelessWidget {
  const _ProfileRow({
    required this.profile,
    required this.onToggle,
    required this.onRemove,
    required this.onEditAvatar,
  });
  final BrandProfile profile;
  final ValueChanged<bool> onToggle;
  final VoidCallback onRemove;
  final VoidCallback onEditAvatar;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final scraped = profile.lastScrapedAt != null
        ? 'scraped ${formatShortDate(profile.lastScrapedAt)}'
        : 'never scraped';
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Row(
        children: [
          Semantics(
            button: true,
            label: 'Edit avatar for @${profile.username}',
            child: PressableScale(
              onTap: onEditAvatar,
              scale: 0.9,
              haptic: true,
              child: LetterTile(
                name: profile.username,
                size: 36,
                circle: true,
                imageUrl: profile.avatarUrl,
              ),
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  '@${profile.username}',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    color: c.text,
                    fontSize: 13.5,
                    fontWeight: FontWeight.w700,
                    fontFamily: 'Manrope',
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  '$scraped · ${profile.videoLimit} videos',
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
          const SizedBox(width: 6),
          Semantics(
            label: 'Active',
            child: Transform.scale(
              scale: 0.82,
              child: Switch(
                value: profile.active,
                onChanged: onToggle,
                activeTrackColor: c.gold,
                activeThumbColor: c.onGold,
                inactiveTrackColor: c.surface3,
                inactiveThumbColor: c.muted,
                trackOutlineColor: WidgetStateProperty.all(Colors.transparent),
              ),
            ),
          ),
          Semantics(
            button: true,
            label: 'Remove @${profile.username}',
            child: PressableScale(
              onTap: onRemove,
              scale: 0.88,
              haptic: true,
              child: Padding(
                padding: const EdgeInsets.all(6),
                child: Icon(Icons.delete_outline_rounded, size: 19, color: c.err),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/* ----------------------------------------------------------- timezone picker */

class _TimezonePicker extends StatefulWidget {
  const _TimezonePicker({required this.current});
  final String current;

  @override
  State<_TimezonePicker> createState() => _TimezonePickerState();
}

class _TimezonePickerState extends State<_TimezonePicker> {
  String _query = '';

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final q = _query.trim().toLowerCase();
    final all = kTimezones.toList()..sort();
    final matches = q.isEmpty ? all : all.where((t) => t.toLowerCase().contains(q)).toList();
    final shown = matches.take(120).toList();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: [
        AppTextField(
          value: _query,
          onChanged: (v) => setState(() => _query = v),
          placeholder: 'Search timezones…',
          prefixIcon: Icons.search_rounded,
        ),
        const SizedBox(height: Sp.s),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 4),
          child: Text(
            q.isEmpty
                ? '${all.length} timezones'
                : '${matches.length} match${matches.length == 1 ? '' : 'es'}',
            style: TextStyle(
              color: c.faint,
              fontSize: 11.5,
              fontWeight: FontWeight.w600,
              fontFamily: 'Manrope',
            ),
          ),
        ),
        if (shown.isEmpty)
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 24),
            child: Text(
              'No timezone matches "$_query". You can still type an IANA name directly.',
              textAlign: TextAlign.center,
              style: context.support.copyWith(color: c.muted),
            ),
          )
        else
          ...shown.map((tz) {
            final selected = tz == widget.current;
            return PressableScale(
              onTap: () => Navigator.of(context).pop(tz),
              scale: 0.99,
              haptic: true,
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 11),
                margin: const EdgeInsets.only(bottom: 3),
                decoration: BoxDecoration(
                  color: selected ? c.goldSoft : Colors.transparent,
                  borderRadius: BorderRadius.circular(Rd.xs),
                ),
                child: Row(
                  children: [
                    Icon(
                      Icons.public_rounded,
                      size: 15,
                      color: selected ? c.goldInk : c.muted,
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        tz,
                        style: TextStyle(
                          color: selected ? c.goldInk : c.text,
                          fontSize: 13.5,
                          fontWeight: selected ? FontWeight.w800 : FontWeight.w600,
                          fontFamily: 'Manrope',
                        ),
                      ),
                    ),
                    if (selected) Icon(Icons.check_rounded, size: 17, color: c.goldInk),
                  ],
                ),
              ),
            );
          }),
      ],
    );
  }
}

/* ------------------------------------------------------------- add profile */

class _AddProfileSheet extends StatefulWidget {
  const _AddProfileSheet({required this.onSubmit});
  final Future<void> Function(String username, int videoLimit) onSubmit;

  @override
  State<_AddProfileSheet> createState() => _AddProfileSheetState();
}

class _AddProfileSheetState extends State<_AddProfileSheet> {
  String _username = '';
  int _limit = 500;
  String _error = '';
  bool _busy = false;

  Future<void> _submit() async {
    if (_busy) return;
    FocusScope.of(context).unfocus();
    final handle = _username.trim().replaceFirst(RegExp(r'^@'), '').toLowerCase();
    if (handle.isEmpty) {
      setState(() => _error = 'Enter the TikTok handle.');
      return;
    }
    setState(() {
      _busy = true;
      _error = '';
    });
    try {
      await widget.onSubmit(handle, _limit);
      if (!mounted) return;
      Navigator.of(context).pop(true);
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _error = friendlyError(error, 'Could not add the profile.');
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: [
        AppField(
          label: 'TikTok handle',
          hint: 'Without the @ — letters, numbers, dots, underscores.',
          child: AppTextField(
            value: _username,
            onChanged: (v) => setState(() {
              _username = v;
              _error = '';
            }),
            placeholder: 'streetfood.india',
            prefixIcon: Icons.alternate_email_rounded,
            autofocus: true,
            textInputAction: TextInputAction.done,
            onSubmitted: (_) => _submit(),
          ),
        ),
        const SizedBox(height: Sp.l),
        Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Videos per scrape',
                    style: TextStyle(
                      color: c.text,
                      fontSize: 14,
                      fontWeight: FontWeight.w700,
                      fontFamily: 'Manrope',
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    'How deep the scraper reads. 500 is a safe default.',
                    style: TextStyle(
                      color: c.muted,
                      fontSize: 12,
                      fontWeight: FontWeight.w500,
                      fontFamily: 'Manrope',
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(width: Sp.m),
            SizedBox(
              width: 142,
              child: AppStepper(
                value: _limit,
                min: 50,
                max: 2000,
                step: 50,
                suffix: 'videos',
                onChanged: (v) => setState(() => _limit = v),
              ),
            ),
          ],
        ),
        AnimatedSize(
          duration: const Duration(milliseconds: 200),
          alignment: Alignment.topCenter,
          child: _error.isNotEmpty
              ? Padding(
                  padding: const EdgeInsets.only(top: Sp.m),
                  child: InlineBanner(message: _error, error: true),
                )
              : const SizedBox(width: double.infinity),
        ),
        const SizedBox(height: Sp.l),
        PrimaryButton(
          label: 'Add profile',
          busy: _busy,
          onPressed: _submit,
          icon: Icon(Icons.add_rounded, size: 18, color: c.onGold),
        ),
      ],
    );
  }
}
