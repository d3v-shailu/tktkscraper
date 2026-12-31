import 'package:flutter/material.dart';

/// VELTRIX design tokens — "Graphite & Gold".
///
/// Two hand-balanced palettes (light + dark) expressed through one semantic
/// [AppColors] theme extension. Graphite surfaces stay neutral while golden
/// orange powers primary actions, highlights and ambient glows. MaterialApp's
/// AnimatedTheme lerps between palettes, so every colour below must be numeric
/// (no `Colors.transparent` tricks) and everything visual in the app reads
/// from here — no scattered hard-coded colours inside screens.
@immutable
class AppColors extends ThemeExtension<AppColors> {
  const AppColors({
    required this.dark,
    required this.bg,
    required this.surface,
    required this.surface2,
    required this.surface3,
    required this.border,
    required this.divider,
    required this.text,
    required this.muted,
    required this.mutedStrong,
    required this.faint,
    required this.accent,
    required this.accent2,
    required this.accentViolet,
    required this.accentBlue,
    required this.accentCyan,
    required this.gold,
    required this.gold2,
    required this.goldInk,
    required this.goldSoft,
    required this.onGold,
    required this.ok,
    required this.warn,
    required this.err,
    required this.navy,
    required this.navy2,
    required this.heroStart,
    required this.heroMid,
    required this.heroEnd,
    required this.ctaStart,
    required this.ctaEnd,
    required this.glassBg,
    required this.glassBorder,
    required this.shadow,
    required this.chartTrack,
    required this.onAccent,
  });

  final bool dark;

  // Surfaces
  final Color bg;
  final Color surface;
  final Color surface2;
  final Color surface3;
  final Color border;
  final Color divider;

  // Text
  final Color text;
  final Color muted;
  final Color mutedStrong;
  final Color faint;

  /// Primary — ink in light / near-white in dark (actions, active states, progress).
  final Color accent;

  /// Primary pressed.
  final Color accent2;

  /// Secondary neutral — soft accents, selected backgrounds.
  final Color accentViolet;

  /// Information blue.
  final Color accentBlue;

  /// Subtle accent tint.
  final Color accentCyan;

  /// Golden orange — signature accent for primary actions and highlights.
  final Color gold;

  /// Deeper golden orange for gradient ends and glows.
  final Color gold2;

  /// Readable golden ink for text/icons on light and dark surfaces.
  final Color goldInk;

  /// Soft warm tint behind golden highlights.
  final Color goldSoft;

  /// Text/icon colour that sits on [gold] fills.
  final Color onGold;

  final Color ok;
  final Color warn;
  final Color err;

  /// Deep ink (tooltips, inverse chips).
  final Color navy;
  final Color navy2;
  final Color heroStart;
  final Color heroMid;
  final Color heroEnd;
  final Color ctaStart;
  final Color ctaEnd;
  final Color glassBg;
  final Color glassBorder;
  final Color shadow;
  final Color chartTrack;

  /// Text/icon colour that sits on [accent].
  final Color onAccent;

  // ---------------------------------------------------------------- aliases
  Color get primary => accent;
  Color get primaryPressed => accent2;
  Color get primarySubtle => Color.lerp(surface3, accentCyan, dark ? 0.0 : 0.35) ?? surface3;
  Color get accentSubtle => accentCyan.withValues(alpha: dark ? 0.16 : 0.42);
  Color get disabled => surface2;
  Color get elevated => surface2;
  Color get info => accentBlue;
  Color get success => ok;
  Color get warning => warn;
  Color get error => err;

  static const AppColors porcelain = AppColors(
    dark: false,
    bg: Color(0xFFF5F5F7),
    surface: Color(0xFFFFFFFF),
    surface2: Color(0xFFEFEFF1),
    surface3: Color(0xFFE9E9EC),
    border: Color(0xFFE4E4E7),
    divider: Color(0xFFECECEE),
    text: Color(0xFF09090B),
    muted: Color(0xFF62626B),
    mutedStrong: Color(0xFF52525B),
    faint: Color(0xFF8E8E96),
    accent: Color(0xFF18181B),
    accent2: Color(0xFF3F3F46),
    accentViolet: Color(0xFF71717A),
    accentBlue: Color(0xFF2864B0),
    accentCyan: Color(0xFFD4D4D8),
    gold: Color(0xFFF59E0B),
    gold2: Color(0xFFD97706),
    goldInk: Color(0xFFB45309),
    goldSoft: Color(0xFFFDF1DC),
    onGold: Color(0xFF1C1204),
    ok: Color(0xFF16805C),
    warn: Color(0xFFA16207),
    err: Color(0xFFC43D4B),
    navy: Color(0xFF18181B),
    navy2: Color(0xFF27272A),
    heroStart: Color(0xFFFFFFFF),
    heroMid: Color(0xFFFAFAFB),
    heroEnd: Color(0xFFF5F5F7),
    ctaStart: Color(0xFFF7A81B),
    ctaEnd: Color(0xFFE37D06),
    glassBg: Color(0xD1FFFFFF),
    glassBorder: Color(0xA6FFFFFF),
    shadow: Color(0xFF09090B),
    chartTrack: Color(0xFFECECEE),
    onAccent: Color(0xFFFFFFFF),
  );

  static const AppColors midnight = AppColors(
    dark: true,
    bg: Color(0xFF0A0A0B),
    surface: Color(0xFF18181B),
    surface2: Color(0xFF1F1F23),
    surface3: Color(0xFF26262B),
    border: Color(0xFF29292E),
    divider: Color(0xFF222226),
    text: Color(0xFFFAFAFA),
    muted: Color(0xFFA1A1AA),
    mutedStrong: Color(0xFFC6C6CE),
    faint: Color(0xFF71717A),
    accent: Color(0xFFFAFAFA),
    accent2: Color(0xFFD4D4D8),
    accentViolet: Color(0xFF62626B),
    accentBlue: Color(0xFF7FAEEC),
    accentCyan: Color(0xFF3F3F46),
    gold: Color(0xFFFFB020),
    gold2: Color(0xFFF59E0B),
    goldInk: Color(0xFFFFC24B),
    goldSoft: Color(0xFF33260F),
    onGold: Color(0xFF1A1205),
    ok: Color(0xFF4ECB98),
    warn: Color(0xFFE2A94E),
    err: Color(0xFFF2737F),
    navy: Color(0xFF26262B),
    navy2: Color(0xFF303036),
    heroStart: Color(0xFF18181B),
    heroMid: Color(0xFF131316),
    heroEnd: Color(0xFF0A0A0B),
    ctaStart: Color(0xFFFFC233),
    ctaEnd: Color(0xFFF59E0B),
    glassBg: Color(0xD618181B),
    glassBorder: Color(0x14FFFFFF),
    shadow: Color(0xFF000000),
    chartTrack: Color(0xFF232328),
    onAccent: Color(0xFF09090B),
  );

  /// Legacy aliases kept so older call sites keep reading naturally.
  static const AppColors atlas = porcelain;
  static const AppColors eclipse = midnight;

  LinearGradient get heroLinear => LinearGradient(
        colors: [heroStart, heroMid, heroEnd],
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
      );

  /// Primary action fill — golden orange with a warm glow.
  LinearGradient get ctaLinear => LinearGradient(
        colors: [ctaStart, ctaEnd],
        begin: Alignment.topCenter,
        end: Alignment.bottomCenter,
      );

  /// Golden orange accent gradient for highlights, badges and ambient orbs.
  LinearGradient get goldLinear => LinearGradient(
        colors: [gold, gold2],
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
      );

  LinearGradient get navyLinear => LinearGradient(
        colors: [navy, navy2],
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
      );

  /// Soft  ink brand accent (used sparingly for progress + rings).
  LinearGradient get violetLinear => LinearGradient(
        colors: [accentCyan, accent],
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
      );

  @override
  AppColors copyWith({
    bool? dark,
    Color? bg,
    Color? surface,
    Color? surface2,
    Color? surface3,
    Color? border,
    Color? divider,
    Color? text,
    Color? muted,
    Color? mutedStrong,
    Color? faint,
    Color? accent,
    Color? accent2,
    Color? accentViolet,
    Color? accentBlue,
    Color? accentCyan,
    Color? gold,
    Color? gold2,
    Color? goldInk,
    Color? goldSoft,
    Color? onGold,
    Color? ok,
    Color? warn,
    Color? err,
    Color? navy,
    Color? navy2,
    Color? heroStart,
    Color? heroMid,
    Color? heroEnd,
    Color? ctaStart,
    Color? ctaEnd,
    Color? glassBg,
    Color? glassBorder,
    Color? shadow,
    Color? chartTrack,
    Color? onAccent,
  }) {
    return AppColors(
      dark: dark ?? this.dark,
      bg: bg ?? this.bg,
      surface: surface ?? this.surface,
      surface2: surface2 ?? this.surface2,
      surface3: surface3 ?? this.surface3,
      border: border ?? this.border,
      divider: divider ?? this.divider,
      text: text ?? this.text,
      muted: muted ?? this.muted,
      mutedStrong: mutedStrong ?? this.mutedStrong,
      faint: faint ?? this.faint,
      accent: accent ?? this.accent,
      accent2: accent2 ?? this.accent2,
      accentViolet: accentViolet ?? this.accentViolet,
      accentBlue: accentBlue ?? this.accentBlue,
      accentCyan: accentCyan ?? this.accentCyan,
      gold: gold ?? this.gold,
      gold2: gold2 ?? this.gold2,
      goldInk: goldInk ?? this.goldInk,
      goldSoft: goldSoft ?? this.goldSoft,
      onGold: onGold ?? this.onGold,
      ok: ok ?? this.ok,
      warn: warn ?? this.warn,
      err: err ?? this.err,
      navy: navy ?? this.navy,
      navy2: navy2 ?? this.navy2,
      heroStart: heroStart ?? this.heroStart,
      heroMid: heroMid ?? this.heroMid,
      heroEnd: heroEnd ?? this.heroEnd,
      ctaStart: ctaStart ?? this.ctaStart,
      ctaEnd: ctaEnd ?? this.ctaEnd,
      glassBg: glassBg ?? this.glassBg,
      glassBorder: glassBorder ?? this.glassBorder,
      shadow: shadow ?? this.shadow,
      chartTrack: chartTrack ?? this.chartTrack,
      onAccent: onAccent ?? this.onAccent,
    );
  }

  @override
  AppColors lerp(covariant ThemeExtension<AppColors>? other, double t) {
    if (other is! AppColors) return this;
    Color mix(Color a, Color b) => Color.lerp(a, b, t) ?? a;
    return AppColors(
      dark: t < 0.5 ? dark : other.dark,
      bg: mix(bg, other.bg),
      surface: mix(surface, other.surface),
      surface2: mix(surface2, other.surface2),
      surface3: mix(surface3, other.surface3),
      border: mix(border, other.border),
      divider: mix(divider, other.divider),
      text: mix(text, other.text),
      muted: mix(muted, other.muted),
      mutedStrong: mix(mutedStrong, other.mutedStrong),
      faint: mix(faint, other.faint),
      accent: mix(accent, other.accent),
      accent2: mix(accent2, other.accent2),
      accentViolet: mix(accentViolet, other.accentViolet),
      accentBlue: mix(accentBlue, other.accentBlue),
      accentCyan: mix(accentCyan, other.accentCyan),
      gold: mix(gold, other.gold),
      gold2: mix(gold2, other.gold2),
      goldInk: mix(goldInk, other.goldInk),
      goldSoft: mix(goldSoft, other.goldSoft),
      onGold: mix(onGold, other.onGold),
      ok: mix(ok, other.ok),
      warn: mix(warn, other.warn),
      err: mix(err, other.err),
      navy: mix(navy, other.navy),
      navy2: mix(navy2, other.navy2),
      heroStart: mix(heroStart, other.heroStart),
      heroMid: mix(heroMid, other.heroMid),
      heroEnd: mix(heroEnd, other.heroEnd),
      ctaStart: mix(ctaStart, other.ctaStart),
      ctaEnd: mix(ctaEnd, other.ctaEnd),
      glassBg: mix(glassBg, other.glassBg),
      glassBorder: mix(glassBorder, other.glassBorder),
      shadow: mix(shadow, other.shadow),
      chartTrack: mix(chartTrack, other.chartTrack),
      onAccent: mix(onAccent, other.onAccent),
    );
  }
}

/// 4px spacing scale.
class Sp {
  const Sp._();
  static const double xxs = 4;
  static const double xs = 4;
  static const double s = 8;
  static const double m = 12;
  static const double l = 16;
  static const double xl = 24;
  static const double xxl = 32;
  static const double xxxl = 48;
  static const double huge = 64;

  /// Screen horizontal padding.
  static const double page = 20;
}

/// Corner radii by purpose.
class Rd {
  const Rd._();
  static const double xs = 8;
  static const double input = 14;
  static const double s = 12;
  static const double m = 16;
  static const double l = 18;
  static const double xl = 26;
  static const double sheet = 28;
  static const double nav = 30;
  static const double pill = 999;
}

/// Centralised motion tokens — every animation in the app reads its timing
/// from here so the whole product moves with one rhythm.
class Motion {
  const Motion._();

  // Durations
  static const Duration instant = Duration(milliseconds: 90);
  static const Duration button = Duration(milliseconds: 140);
  static const Duration small = Duration(milliseconds: 200);
  static const Duration component = Duration(milliseconds: 250);
  static const Duration screen = Duration(milliseconds: 310);
  static const Duration sheet = Duration(milliseconds: 350);

  // Curves
  static const Curve standard = Cubic(0.22, 1, 0.36, 1);
  static const Curve enter = Curves.easeOutCubic;
  static const Curve exit = Curves.easeInCubic;
}

/// Avatar ring gradients — golden orange leading the graphite set.
const List<List<Color>> kRingGradients = [
  [Color(0xFFF59E0B), Color(0xFFB45309)],
  [Color(0xFFF7A81B), Color(0xFFD97706)],
  [Color(0xFF3F3F46), Color(0xFFD4D4D8)],
  [Color(0xFFA1A1AA), Color(0xFFF5F5F7)],
];

/// Brand gradient (ink → deep ink).
const LinearGradient kBrandGradient = LinearGradient(
  colors: [Color(0xFF18181B), Color(0xFF27272A)],
  begin: Alignment.topCenter,
  end: Alignment.bottomCenter,
);

/// Tabular figures for numbers that change frequently.
const List<FontFeature> kTabular = [FontFeature.tabularFigures()];

ThemeData buildAppTheme(AppColors c) {
  final base = c.dark
      ? ThemeData.dark(useMaterial3: true)
      : ThemeData.light(useMaterial3: true);
  final scheme = ColorScheme.fromSeed(
    seedColor: c.gold,
    brightness: c.dark ? Brightness.dark : Brightness.light,
  ).copyWith(
    primary: c.accent,
    onPrimary: c.onAccent,
    secondary: c.gold,
    onSecondary: c.onGold,
    surface: c.surface,
    onSurface: c.text,
    error: c.err,
    outline: c.border,
    outlineVariant: c.divider,
  );

  TextStyle s(
    double size,
    FontWeight weight, {
    double height = 1.4,
    double spacing = 0,
    Color? color,
    List<FontFeature>? features,
  }) =>
      TextStyle(
        fontSize: size,
        height: height,
        fontWeight: weight,
        letterSpacing: spacing,
        color: color ?? c.text,
        fontFeatures: features,
      );

  final text = TextTheme(
    // Display 32 / 700
    displayLarge: s(34, FontWeight.w700, height: 1.16, spacing: -0.8),
    displayMedium: s(32, FontWeight.w700, height: 1.18, spacing: -0.7),
    displaySmall: s(28, FontWeight.w700, height: 1.22, spacing: -0.5),
    // Page title 28 / 700
    headlineLarge: s(28, FontWeight.w700, height: 1.22, spacing: -0.5),
    headlineMedium: s(24, FontWeight.w700, height: 1.26, spacing: -0.4),
    // Section heading 20 / 600
    headlineSmall: s(20, FontWeight.w600, height: 1.32, spacing: -0.2),
    // Card heading 17 / 600
    titleLarge: s(18, FontWeight.w600, height: 1.34, spacing: -0.15),
    titleMedium: s(17, FontWeight.w600, height: 1.36, spacing: -0.1),
    titleSmall: s(15, FontWeight.w600, height: 1.4),
    // Body large 16 / 400
    bodyLarge: s(16, FontWeight.w400, height: 1.5),
    // Body regular 15 / 400
    bodyMedium: s(15, FontWeight.w400, height: 1.5),
    // Secondary 14 / 400
    bodySmall: s(14, FontWeight.w400, height: 1.46, color: c.muted),
    // Button 16 / 600
    labelLarge: s(16, FontWeight.w600, height: 1.3),
    // Caption 12 / 500
    labelMedium: s(12, FontWeight.w500, height: 1.35, color: c.muted),
    // Navigation label 11 / 500
    labelSmall: s(11, FontWeight.w500, height: 1.3, spacing: 0.2, color: c.muted),
  ).apply(fontFamily: 'Manrope', bodyColor: c.text, displayColor: c.text);

  return base.copyWith(
    scaffoldBackgroundColor: c.bg,
    canvasColor: c.bg,
    colorScheme: scheme,
    textTheme: text,
    extensions: [c],
    dividerColor: c.divider,
    splashFactory: NoSplash.splashFactory,
    highlightColor: Colors.transparent,
    hoverColor: c.surface2.withValues(alpha: 0.4),
    iconTheme: IconThemeData(color: c.text, size: 20),
    appBarTheme: AppBarTheme(
      backgroundColor: Colors.transparent,
      elevation: 0,
      scrolledUnderElevation: 0,
      foregroundColor: c.text,
      surfaceTintColor: Colors.transparent,
    ),
    textSelectionTheme: TextSelectionThemeData(
      cursorColor: c.goldInk,
      selectionColor: c.gold.withValues(alpha: 0.28),
      selectionHandleColor: c.goldInk,
    ),
    bottomSheetTheme: const BottomSheetThemeData(
      backgroundColor: Colors.transparent,
      surfaceTintColor: Colors.transparent,
      elevation: 0,
    ),
    progressIndicatorTheme: ProgressIndicatorThemeData(color: c.goldInk),
    tooltipTheme: TooltipThemeData(
      decoration: BoxDecoration(
        color: c.dark ? c.surface2 : c.navy,
        borderRadius: BorderRadius.circular(Rd.xs),
      ),
      textStyle: TextStyle(
        color: c.dark ? c.text : Colors.white,
        fontFamily: 'Manrope',
        fontSize: 12,
      ),
    ),
  );
}

/// Ergonomic token access: `context.c.accent`, `context.st.pageTitle`, ...
extension AppThemeX on BuildContext {
  AppColors get c => Theme.of(this).extension<AppColors>() ?? AppColors.porcelain;
  TextTheme get tt => Theme.of(this).textTheme;

  /// Whether the OS asked to reduce motion.
  bool get reduceMotion => MediaQuery.maybeOf(this)?.disableAnimations ?? false;

  /// Display 32 / 700
  TextStyle get hero => tt.displayMedium!;
  /// Page title 28 / 700
  TextStyle get pageTitle => tt.headlineLarge!;
  /// Section heading 20 / 600
  TextStyle get section => tt.headlineSmall!;
  /// Card heading 17 / 600
  TextStyle get cardTitle => tt.titleMedium!;
  /// Body 15 / 400
  TextStyle get body => tt.bodyMedium!;
  /// Secondary 14 / 400
  TextStyle get support => tt.bodySmall!;
  /// Caption 12 / 500
  TextStyle get caption => tt.labelMedium!;
  /// Overline label 11 / 600
  TextStyle get overline => tt.labelSmall!.copyWith(
        fontWeight: FontWeight.w600,
        letterSpacing: 0.4,
        color: c.mutedStrong,
      );
  /// Metric 28 / 700 with tabular figures
  TextStyle get metric => tt.headlineLarge!.copyWith(fontFeatures: kTabular);
}
