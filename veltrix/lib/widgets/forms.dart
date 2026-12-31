import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../theme/app_theme.dart';
import 'animations.dart';
import 'surfaces.dart';

/* ------------------------------------------------------------------- field */

/// Labelled field wrapper: uppercase label, child input, hint or error text.
class AppField extends StatelessWidget {
  const AppField({
    super.key,
    required this.label,
    required this.child,
    this.hint,
    this.error,
  });

  final String label;
  final Widget child;
  final String? hint;
  final String? error;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(
          label.toUpperCase(),
          style: TextStyle(
            color: c.muted,
            fontSize: 11,
            fontWeight: FontWeight.w700,
            fontFamily: 'Manrope',
            letterSpacing: 1.1,
          ),
        ),
        const SizedBox(height: 7),
        child,
        if (error != null) ...[
          const SizedBox(height: 6),
          Text(
            error!,
            style: TextStyle(
              color: c.err,
              fontSize: 12,
              height: 1.4,
              fontWeight: FontWeight.w500,
              fontFamily: 'Manrope',
            ),
          ),
        ] else if (hint != null) ...[
          const SizedBox(height: 6),
          Text(
            hint!,
            style: TextStyle(
              color: c.faint,
              fontSize: 12,
              height: 1.4,
              fontWeight: FontWeight.w500,
              fontFamily: 'Manrope',
            ),
          ),
        ],
      ],
    );
  }
}

/// Text input with an animated focus ring. Wraps [TextField] so every form in
/// the app shares the same height, radius, colours and keyboard handling.
class AppTextField extends StatefulWidget {
  const AppTextField({
    super.key,
    required this.value,
    required this.onChanged,
    this.placeholder,
    this.maxLength,
    this.maxLines = 1,
    this.minLines,
    this.keyboardType,
    this.obscure = false,
    this.readOnly = false,
    this.prefixIcon,
    this.suffix,
    this.textInputAction,
    this.onSubmitted,
    this.autofocus = false,
    this.inputFormatters,
    this.textCapitalization = TextCapitalization.none,
    this.semanticLabel,
    this.style,
  });

  final String value;
  final ValueChanged<String> onChanged;
  final String? placeholder;
  final int? maxLength;
  final int maxLines;
  final int? minLines;
  final TextInputType? keyboardType;
  final bool obscure;
  final bool readOnly;
  final IconData? prefixIcon;
  final Widget? suffix;
  final TextInputAction? textInputAction;
  final ValueChanged<String>? onSubmitted;
  final bool autofocus;
  final List<TextInputFormatter>? inputFormatters;
  final TextCapitalization textCapitalization;
  final String? semanticLabel;
  final TextStyle? style;

  @override
  State<AppTextField> createState() => _AppTextFieldState();
}

class _AppTextFieldState extends State<AppTextField> {
  late final TextEditingController _controller;
  late final FocusNode _focus;
  bool _focused = false;

  @override
  void initState() {
    super.initState();
    _controller = TextEditingController(text: widget.value);
    _focus = FocusNode()..addListener(_onFocus);
  }

  void _onFocus() {
    if (_focused == _focus.hasFocus) return;
    setState(() => _focused = _focus.hasFocus);
  }

  @override
  void didUpdateWidget(covariant AppTextField oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.value != _controller.text) {
      _controller.value = TextEditingValue(
        text: widget.value,
        selection: TextSelection.collapsed(offset: widget.value.length),
      );
    }
  }

  @override
  void dispose() {
    _focus.removeListener(_onFocus);
    _focus.dispose();
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final multiline = widget.maxLines > 1;
    final border = OutlineInputBorder(
      borderRadius: BorderRadius.circular(Rd.s),
      borderSide: BorderSide(color: c.border),
    );
    return AnimatedContainer(
      duration: const Duration(milliseconds: 180),
      curve: Curves.easeOut,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(Rd.s),
        boxShadow: _focused
            ? [
                BoxShadow(
                  color: c.gold.withValues(alpha: 0.24),
                  blurRadius: 14,
                  spreadRadius: 0,
                ),
              ]
            : null,
      ),
      child: TextField(
        controller: _controller,
        focusNode: _focus,
        readOnly: widget.readOnly,
        obscureText: widget.obscure,
        keyboardType: widget.keyboardType ??
            (multiline ? TextInputType.multiline : TextInputType.text),
        textInputAction: widget.textInputAction,
        textCapitalization: widget.textCapitalization,
        maxLength: widget.maxLength,
        maxLines: widget.maxLines,
        minLines: widget.minLines,
        autofocus: widget.autofocus,
        inputFormatters: widget.inputFormatters,
        onChanged: widget.onChanged,
        onSubmitted: widget.onSubmitted,
        style: TextStyle(
          color: widget.readOnly ? c.muted : c.text,
          fontSize: 15,
          height: 1.4,
          fontWeight: FontWeight.w500,
          fontFamily: 'Manrope',
          // ignore: prefer_const_constructors
        ).merge(widget.style),
        cursorColor: c.goldInk,
        decoration: InputDecoration(
          hintText: widget.placeholder,
          hintStyle: TextStyle(
            color: c.faint,
            fontSize: 15,
            fontWeight: FontWeight.w500,
            fontFamily: 'Manrope',
          ),
          counterText: '',
          isDense: false,
          filled: true,
          fillColor: widget.readOnly ? c.surface2 : c.surface,
          contentPadding: EdgeInsets.symmetric(
            horizontal: Sp.l,
            vertical: multiline ? 14 : 14.5,
          ),
          prefixIcon: widget.prefixIcon == null
              ? null
              : Padding(
                  padding: const EdgeInsets.only(left: 14, right: 8),
                  child: Icon(widget.prefixIcon, size: 17, color: c.muted),
                ),
          prefixIconConstraints: const BoxConstraints(minWidth: 0, minHeight: 0),
          suffixIcon: widget.suffix == null
              ? null
              : Padding(
                  padding: const EdgeInsets.only(right: 8),
                  child: widget.suffix,
                ),
          suffixIconConstraints: const BoxConstraints(minWidth: 0, minHeight: 0),
          enabledBorder: border,
          disabledBorder: border,
          border: border,
          focusedBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(Rd.s),
            borderSide: BorderSide(color: c.goldInk, width: 1.6),
          ),
        ),
      ),
    );
  }
}

/* ------------------------------------------------------------------ button */

enum ButtonTone { accent, danger, quiet, glass }

/// The app's primary call-to-action. Accent uses the golden orange gradient
/// with a warm glow, danger uses red, quiet is a neutral surface button.
class PrimaryButton extends StatelessWidget {
  const PrimaryButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.busy = false,
    this.disabled = false,
    this.tone = ButtonTone.accent,
    this.icon,
    this.height = 52,
    this.expand = true,
    this.trailing,
  });

  final String label;
  final VoidCallback? onPressed;
  final bool busy;
  final bool disabled;
  final ButtonTone tone;
  final Widget? icon;
  final double height;
  final bool expand;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final blocked = busy || disabled;
    final gradient = tone == ButtonTone.accent
        ? c.ctaLinear
        : tone == ButtonTone.danger
            ? LinearGradient(colors: [c.err, Color.lerp(c.err, Colors.black, 0.22)!])
            : tone == ButtonTone.glass
                ? LinearGradient(colors: [
                    Colors.white.withValues(alpha: 0.22),
                    Colors.white.withValues(alpha: 0.12),
                  ])
                : null;
    final fg = tone == ButtonTone.accent
        ? c.onGold
        : tone == ButtonTone.quiet
            ? c.text
            : Colors.white;
    final spinnerColor = fg;

    final content = Row(
      mainAxisSize: expand ? MainAxisSize.max : MainAxisSize.min,
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        if (busy)
          SizedBox(
            width: 18,
            height: 18,
            child: CircularProgressIndicator(strokeWidth: 2.2, color: spinnerColor),
          )
        else ...[
          if (icon != null) ...[icon!, const SizedBox(width: 8)],
          Flexible(
            child: Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                color: fg,
                fontSize: 15,
                fontWeight: FontWeight.w700,
                fontFamily: 'Manrope',
                letterSpacing: 0.1,
              ),
            ),
          ),
          if (trailing != null) ...[const SizedBox(width: 8), trailing!],
        ],
      ],
    );

    final body = AnimatedOpacity(
      duration: const Duration(milliseconds: 160),
      opacity: blocked ? 0.55 : 1,
      child: Container(
        height: height,
        padding: const EdgeInsets.symmetric(horizontal: Sp.l),
        decoration: BoxDecoration(
          gradient: gradient,
          color: tone == ButtonTone.quiet ? c.surface2 : null,
          borderRadius: BorderRadius.circular(Rd.m - 2),
          border: tone == ButtonTone.quiet
              ? Border.all(color: c.border)
              : tone == ButtonTone.glass
                  ? Border.all(color: Colors.white.withValues(alpha: 0.22))
                  : null,
          boxShadow: (tone == ButtonTone.accent || tone == ButtonTone.danger) && !blocked
              ? [
                  BoxShadow(
                    color: (tone == ButtonTone.danger ? c.err : c.gold)
                        .withValues(alpha: c.dark ? 0.42 : 0.34),
                    blurRadius: 20,
                    offset: const Offset(0, 8),
                  ),
                ]
              : null,
        ),
        child: content,
      ),
    );

    final tappable = PressableScale(
      enabled: !blocked,
      onTap: blocked ? null : onPressed,
      scale: 0.975,
      haptic: true,
      child: body,
    );
    return expand ? SizedBox(width: double.infinity, child: tappable) : tappable;
  }
}

/// Compact pill-shaped text button.
class GhostButton extends StatelessWidget {
  const GhostButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.icon,
    this.dense = false,
    this.color,
    this.filled = false,
  });

  final String label;
  final VoidCallback? onPressed;
  final IconData? icon;
  final bool dense;
  final Color? color;
  final bool filled;

  Color _fg(AppColors c, Color tint) {
    if (tint == c.accent) return c.onAccent;
    if (tint == c.gold || tint == c.gold2 || tint == c.goldInk) return c.onGold;
    return Colors.white;
  }

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final tint = color ?? c.text;
    return PressableScale(
      onTap: onPressed,
      scale: 0.95,
      child: Container(
        height: dense ? 32 : 38,
        padding: EdgeInsets.symmetric(horizontal: dense ? 11 : 14),
        decoration: BoxDecoration(
          color: filled ? tint : c.surface,
          borderRadius: BorderRadius.circular(Rd.pill),
          border: Border.all(color: filled ? tint : c.border),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (icon != null) ...[
              Icon(icon, size: dense ? 13 : 15, color: filled ? _fg(c, tint) : tint),
              const SizedBox(width: 6),
            ],
            Text(
              label,
              style: TextStyle(
                color: filled ? _fg(c, tint) : tint,
                fontSize: dense ? 11.5 : 12.5,
                fontWeight: FontWeight.w700,
                fontFamily: 'Manrope',
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/* --------------------------------------------------------------- segmented */

class SegmentOption<T> {
  const SegmentOption({required this.id, required this.label, this.icon});
  final T id;
  final String label;
  final Widget? icon;
}

/// Segmented control with an animated sliding selection thumb.
class Segmented<T> extends StatelessWidget {
  const Segmented({
    super.key,
    required this.value,
    required this.options,
    required this.onChanged,
  });

  final T value;
  final List<SegmentOption<T>> options;
  final ValueChanged<T> onChanged;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    final index = options.indexWhere((o) => o.id == value);
    return Container(
      padding: const EdgeInsets.all(4),
      decoration: BoxDecoration(
        color: c.surface2,
        borderRadius: BorderRadius.circular(Rd.s),
        border: Border.all(color: c.border),
      ),
      child: Stack(
        children: [
          if (index >= 0)
            Positioned.fill(
              child: AnimatedAlign(
                duration: const Duration(milliseconds: 240),
                curve: Curves.easeOutCubic,
                alignment: Alignment(
                  options.length == 1 ? 0 : -1 + 2 * index / (options.length - 1),
                  0,
                ),
                child: FractionallySizedBox(
                  widthFactor: 1 / options.length,
                  heightFactor: 1,
                  child: Container(
                    decoration: BoxDecoration(
                      color: c.surface,
                      borderRadius: BorderRadius.circular(Rd.s - 2),
                      border: Border.all(color: c.gold.withValues(alpha: 0.42)),
                      boxShadow: [
                        BoxShadow(
                          color: c.shadow.withValues(alpha: c.dark ? 0.3 : 0.06),
                          blurRadius: 8,
                          offset: const Offset(0, 2),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          Row(
            children: [
              for (final o in options)
                Expanded(
                  child: PressableScale(
                    onTap: () => onChanged(o.id),
                    scale: 0.97,
                    haptic: true,
                    child: SizedBox(
                      height: 40,
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          if (o.icon != null) ...[o.icon!, const SizedBox(width: 6)],
                          Flexible(
                            child: AnimatedDefaultTextStyle(
                              duration: const Duration(milliseconds: 180),
                              style: TextStyle(
                                color: o.id == value ? c.goldInk : c.muted,
                                fontSize: 12.5,
                                fontWeight:
                                    o.id == value ? FontWeight.w700 : FontWeight.w600,
                                fontFamily: 'Manrope',
                              ),
                              child: Text(
                                o.label,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
            ],
          ),
        ],
      ),
    );
  }
}

/* ------------------------------------------------------------------ toggle */

class ToggleRow extends StatelessWidget {
  const ToggleRow({
    super.key,
    required this.label,
    required this.value,
    required this.onChanged,
    this.hint,
    this.enabled = true,
  });

  final String label;
  final String? hint;
  final bool value;
  final ValueChanged<bool> onChanged;
  final bool enabled;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return PressableScale(
      onTap: enabled ? () => onChanged(!value) : null,
      scale: 0.985,
      haptic: true,
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: 48),
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    label,
                    style: TextStyle(
                      color: c.text,
                      fontSize: 14,
                      fontWeight: FontWeight.w600,
                      fontFamily: 'Manrope',
                    ),
                  ),
                  if (hint != null) ...[
                    const SizedBox(height: 2),
                    Text(
                      hint!,
                      style: TextStyle(
                        color: c.muted,
                        fontSize: 12,
                        height: 1.4,
                        fontWeight: FontWeight.w500,
                        fontFamily: 'Manrope',
                      ),
                    ),
                  ],
                ],
              ),
            ),
            const SizedBox(width: Sp.m),
            AnimatedContainer(
              duration: const Duration(milliseconds: 220),
              curve: Curves.easeOutCubic,
              width: 46,
              height: 27,
              padding: const EdgeInsets.all(3),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(Rd.pill),
                gradient: value ? c.ctaLinear : null,
                color: value ? null : c.surface3,
                border: Border.all(color: value ? Colors.transparent : c.border),
                boxShadow: value
                    ? [
                        BoxShadow(
                          color: c.gold.withValues(alpha: 0.38),
                          blurRadius: 10,
                          offset: const Offset(0, 3),
                        ),
                      ]
                    : null,
              ),
              child: AnimatedAlign(
                duration: const Duration(milliseconds: 220),
                curve: Curves.easeOutBack,
                alignment: value ? Alignment.centerRight : Alignment.centerLeft,
                child: Container(
                  width: 21,
                  height: 21,
                  decoration: BoxDecoration(
                    color: value ? c.onGold : Colors.white,
                    shape: BoxShape.circle,
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withValues(alpha: 0.2),
                        blurRadius: 4,
                        offset: const Offset(0, 1),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/* ----------------------------------------------------------------- stepper */

class AppStepper extends StatelessWidget {
  const AppStepper({
    super.key,
    required this.value,
    required this.onChanged,
    this.min = 1,
    this.max = 6,
    this.step = 1,
    this.suffix,
  });

  final int value;
  final ValueChanged<int> onChanged;
  final int min;
  final int max;
  final int step;
  final String? suffix;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    void stepBy(int delta) {
      final next = (value + delta * step).clamp(min, max);
      if (next != value) onChanged(next);
    }

    Widget btn(IconData icon, bool enabled, VoidCallback onTap, String label) {
      return PressableScale(
        onTap: enabled ? onTap : null,
        haptic: true,
        scale: 0.9,
        child: Semantics(
          button: true,
          label: label,
          child: AnimatedOpacity(
            duration: const Duration(milliseconds: 150),
            opacity: enabled ? 1 : 0.32,
            child: Container(
              width: 40,
              height: 40,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: c.surface2,
                borderRadius: BorderRadius.circular(10),
              ),
              child: Icon(icon, size: 17, color: c.text),
            ),
          ),
        ),
      );
    }

    return Container(
      height: 52,
      padding: const EdgeInsets.symmetric(horizontal: 6),
      decoration: BoxDecoration(
        color: c.surface,
        borderRadius: BorderRadius.circular(Rd.s),
        border: Border.all(color: c.border),
      ),
      child: Row(
        children: [
          btn(Icons.remove_rounded, value > min, () => stepBy(-1), 'Decrease'),
          Expanded(
            child: Center(
              child: AnimatedSwitcher(
                duration: const Duration(milliseconds: 180),
                transitionBuilder: (child, anim) => FadeTransition(
                  opacity: anim,
                  child: ScaleTransition(
                    scale: Tween<double>(begin: 0.88, end: 1).animate(anim),
                    child: child,
                  ),
                ),
                child: Text(
                  suffix == null ? '$value' : '$value $suffix',
                  key: ValueKey('$value-$suffix'),
                  style: TextStyle(
                    color: c.text,
                    fontSize: 15,
                    fontWeight: FontWeight.w700,
                    fontFamily: 'Manrope',
                  ),
                ),
              ),
            ),
          ),
          btn(Icons.add_rounded, value < max, () => stepBy(1), 'Increase'),
        ],
      ),
    );
  }
}

/* ---------------------------------------------------------------- checkbox */

class CheckRow extends StatelessWidget {
  const CheckRow({
    super.key,
    required this.label,
    required this.checked,
    required this.onToggle,
    this.icon,
  });

  final String label;
  final bool checked;
  final VoidCallback onToggle;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return PressableScale(
      onTap: onToggle,
      scale: 0.96,
      haptic: true,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 200),
        curve: Curves.easeOut,
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
        constraints: const BoxConstraints(minHeight: 44),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(Rd.s),
          border: Border.all(
            color: checked ? c.goldInk.withValues(alpha: 0.7) : c.border,
            width: checked ? 1.4 : 1,
          ),
          color: checked ? c.goldSoft : c.surface,
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            AnimatedContainer(
              duration: const Duration(milliseconds: 200),
              width: 19,
              height: 19,
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(6),
                gradient: checked ? c.ctaLinear : null,
                color: checked ? null : Colors.transparent,
                border: Border.all(
                  color: checked ? Colors.transparent : c.faint,
                  width: 1.6,
                ),
              ),
              child: AnimatedScale(
                scale: checked ? 1 : 0,
                duration: const Duration(milliseconds: 180),
                curve: Curves.easeOutBack,
                child: Icon(Icons.check_rounded, size: 13, color: c.onGold),
              ),
            ),
            const SizedBox(width: 8),
            if (icon != null) ...[
              Icon(icon, size: 15, color: checked ? c.goldInk : c.muted),
              const SizedBox(width: 6),
            ],
            Flexible(
              child: Text(
                label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  color: checked ? c.text : c.muted,
                  fontSize: 13,
                  fontWeight: FontWeight.w600,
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

/// Small square icon button used in compact headers.
class HeaderIconButton extends StatelessWidget {
  const HeaderIconButton({
    super.key,
    required this.icon,
    required this.onPressed,
    this.label,
    this.color,
    this.badge = false,
  });

  final IconData icon;
  final VoidCallback onPressed;
  final String? label;
  final Color? color;
  final bool badge;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return Semantics(
      button: true,
      label: label,
      child: PressableScale(
        onTap: onPressed,
        scale: 0.9,
        haptic: true,
        child: Container(
          width: 36,
          height: 36,
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: c.surface2,
            borderRadius: BorderRadius.circular(11),
            border: Border.all(color: c.border),
          ),
          child: Stack(
            clipBehavior: Clip.none,
            children: [
              Icon(icon, size: 16, color: color ?? c.text),
              if (badge)
                Positioned(
                  right: -1,
                  top: -1,
                  child: Container(
                    width: 7,
                    height: 7,
                    decoration: BoxDecoration(
                      color: c.gold,
                      shape: BoxShape.circle,
                      border: Border.all(color: c.surface, width: 1.5),
                    ),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

/// A soft gradient progress meter used on brand cards.
class MeterBar extends StatelessWidget {
  const MeterBar({
    super.key,
    required this.value,
    required this.color,
    this.height = 5,
    this.track,
  });

  /// 0..1
  final double value;
  final Color color;
  final double height;
  final Color? track;

  @override
  Widget build(BuildContext context) {
    final c = context.c;
    return ClipRRect(
      borderRadius: BorderRadius.circular(Rd.pill),
      child: Container(
        height: height,
        color: track ?? c.surface2,
        alignment: Alignment.centerLeft,
        child: TweenAnimationBuilder<double>(
          tween: Tween(begin: 0, end: value.clamp(0.0, 1.0)),
          duration: const Duration(milliseconds: 700),
          curve: Curves.easeOutCubic,
          builder: (context, v, _) => FractionallySizedBox(
            widthFactor: v == 0 ? 0.0001 : v,
            child: Container(
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(Rd.pill),
                gradient: LinearGradient(
                  colors: [color.withValues(alpha: 0.65), color],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Small uppercase label used for group headings.
class Overline extends StatelessWidget {
  const Overline(this.text, {super.key, this.color});
  final String text;
  final Color? color;

  @override
  Widget build(BuildContext context) {
    return LabelText(text, color: color);
  }
}
