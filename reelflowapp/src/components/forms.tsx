/** Form primitives — labelled inputs, primary/secondary buttons, segmented
 *  control and stepper. One implementation so every form in the app shares the
 *  same focus ring, error text, touch target and loading behaviour. */

import { Check, Minus, Plus } from "lucide-react-native";
import { useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { font, radius, spacing, useTheme, type Palette } from "@/lib/theme";

export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  const t = useTheme().palette;
  return (
    <View style={styles.field}>
      <Text style={[styles.fieldLabel, { color: t.muted }]}>{label}</Text>
      {children}
      {error ? (
        <Text style={[styles.hint, { color: t.err }]} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        <Text style={[styles.hint, { color: t.faint }]}>{hint}</Text>
      ) : null}
    </View>
  );
}

export function TextField({ style, ...props }: TextInputProps) {
  const t = useTheme().palette;
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      placeholderTextColor={t.faint}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={[
        styles.input,
        {
          backgroundColor: t.surface,
          borderColor: focused ? t.accent : t.border,
          color: t.text,
        },
        style,
      ]}
      {...props}
    />
  );
}

export function PrimaryButton({
  label,
  onPress,
  busy = false,
  disabled = false,
  tone = "accent",
  icon,
}: {
  label: string;
  onPress: () => void;
  busy?: boolean;
  disabled?: boolean;
  tone?: "accent" | "danger" | "quiet";
  icon?: ReactNode;
}) {
  const t = useTheme().palette;
  const bg = tone === "accent" ? t.accent : tone === "danger" ? t.err : t.surface2;
  const fg = tone === "quiet" ? t.text : "#FFFFFF";
  const blocked = busy || disabled;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: blocked, busy }}
      disabled={blocked}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: bg,
          opacity: blocked ? 0.55 : pressed ? 0.9 : 1,
          borderWidth: tone === "quiet" ? 1 : 0,
          borderColor: t.border,
        },
      ]}
    >
      {busy ? (
        <ActivityIndicator color={fg} size="small" />
      ) : (
        <>
          {icon}
          <Text style={[styles.buttonText, { color: fg }]}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { id: T; label: string }[];
  onChange: (id: T) => void;
}) {
  const t = useTheme().palette;
  return (
    <View style={[styles.segment, { backgroundColor: t.surface2, borderColor: t.border }]}>
      {options.map((o) => {
        const active = o.id === value;
        return (
          <Pressable
            key={o.id}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(o.id)}
            style={[
              styles.segmentItem,
              active && { backgroundColor: t.surface, borderColor: t.border },
            ]}
          >
            <Text
              style={[
                styles.segmentText,
                { color: active ? t.text : t.muted },
                active && styles.segmentTextActive,
              ]}
              numberOfLines={1}
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function ToggleRow({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  value: boolean;
  onChange: (next: boolean) => void;
}) {
  const t = useTheme().palette;
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel={label}
      onPress={() => onChange(!value)}
      style={styles.toggleRow}
    >
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.text, fontSize: 14, fontWeight: "600", fontFamily: font.semiBold }}>{label}</Text>
        {hint ? (
          <Text style={{ color: t.muted, fontSize: 12, marginTop: 2 , fontFamily: font.regular }}>{hint}</Text>
        ) : null}
      </View>
      <View
        style={[
          styles.switchTrack,
          { backgroundColor: value ? t.accent : t.border, borderColor: value ? t.accent : t.border },
        ]}
      >
        <Animated.View
          style={[
            styles.switchKnob,
            { backgroundColor: "#FFFFFF", transform: [{ translateX: value ? 18 : 2 }] },
          ]}
        />
      </View>
    </Pressable>
  );
}

export function Stepper({
  value,
  onChange,
  min = 1,
  max = 6,
  suffix,
}: {
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
  suffix?: string;
}) {
  const t = useTheme().palette;
  const step = (delta: number) => {
    const next = Math.min(max, Math.max(min, value + delta));
    if (next !== value) onChange(next);
  };
  return (
    <View style={[styles.stepper, { backgroundColor: t.surface, borderColor: t.border }]}>
      <Pressable
        accessibilityLabel="Decrease"
        accessibilityRole="button"
        onPress={() => step(-1)}
        disabled={value <= min}
        style={[styles.stepBtn, { opacity: value <= min ? 0.35 : 1 }]}
      >
        <Minus size={16} color={t.text} />
      </Pressable>
      <Text style={{ color: t.text, fontSize: 15, fontWeight: "700", fontFamily: font.bold, minWidth: 54, textAlign: "center" }}>
        {value}
        {suffix ? ` ${suffix}` : ""}
      </Text>
      <Pressable
        accessibilityLabel="Increase"
        accessibilityRole="button"
        onPress={() => step(1)}
        disabled={value >= max}
        style={[styles.stepBtn, { opacity: value >= max ? 0.35 : 1 }]}
      >
        <Plus size={16} color={t.text} />
      </Pressable>
    </View>
  );
}

export function CheckRow({
  label,
  checked,
  onToggle,
}: {
  label: string;
  checked: boolean;
  onToggle: () => void;
}) {
  const t = useTheme().palette;
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      onPress={onToggle}
      style={[styles.checkRow, { borderColor: checked ? t.accent : t.border, backgroundColor: checked ? `${t.accent}14` : t.surface }]}
    >
      <View
        style={[
          styles.checkBox,
          { borderColor: checked ? t.accent : t.border, backgroundColor: checked ? t.accent : "transparent" },
        ]}
      >
        {checked ? <Check size={11} color="#FFFFFF" strokeWidth={3} /> : null}
      </View>
      <Text style={{ color: checked ? t.text : t.muted, fontSize: 13, fontWeight: "600", fontFamily: font.semiBold }}>{label}</Text>
    </Pressable>
  );
}

export function InlineError({ message }: { message: string }) {
  const t = useTheme().palette;
  if (!message) return null;
  return (
    <Animated.View entering={FadeIn.duration(160)}>
      <Text style={[styles.inlineError, { color: t.err, borderColor: `${t.err}44`, backgroundColor: `${t.err}12` }]}>
        {message}
      </Text>
    </Animated.View>
  );
}

export function InlineNotice({ message }: { message: string }) {
  const t = useTheme().palette;
  if (!message) return null;
  return (
    <Text style={[styles.inlineError, { color: t.ok, borderColor: `${t.ok}44`, backgroundColor: `${t.ok}12` }]}>
      {message}
    </Text>
  );
}

export function makeFieldStyles(t: Palette) {
  return { input: { ...styles.input, backgroundColor: t.surface, borderColor: t.border, color: t.text } };
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  fieldLabel: { fontSize: 11, fontWeight: "700", fontFamily: font.bold, letterSpacing: 1.1, textTransform: "uppercase" },
  hint: { fontSize: 12, lineHeight: 17 , fontFamily: font.regular },
  input: {
    borderWidth: 1,
    borderRadius: radius.s,
    paddingHorizontal: spacing.l,
    paddingVertical: 13,
    fontSize: 15,
    minHeight: 50,
  },
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: radius.s,
    minHeight: 50,
    paddingHorizontal: spacing.l,
  },
  buttonText: { fontSize: 15, fontWeight: "700", fontFamily: font.bold },
  segment: {
    flexDirection: "row",
    padding: 4,
    borderRadius: radius.s,
    borderWidth: 1,
    gap: 4,
  },
  segmentItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 9,
    borderRadius: radius.s - 4,
    borderWidth: 1,
    borderColor: "transparent",
    minHeight: 40,
  },
  segmentText: { fontSize: 12.5, fontWeight: "600", fontFamily: font.semiBold },
  segmentTextActive: { fontWeight: "700", fontFamily: font.bold },
  toggleRow: { flexDirection: "row", alignItems: "center", gap: spacing.m, minHeight: 48 },
  switchTrack: { width: 40, height: 22, borderRadius: 11, borderWidth: 1, justifyContent: "center" },
  switchKnob: { width: 16, height: 16, borderRadius: 8 },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderRadius: radius.s,
    paddingHorizontal: 6,
    height: 50,
  },
  stepBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  checkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderRadius: radius.s,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 42,
  },
  checkBox: { width: 16, height: 16, borderRadius: 5, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  inlineError: {
    fontSize: 12.5,
    lineHeight: 18,
    borderWidth: 1,
    borderRadius: radius.s,
    padding: spacing.m,
  },
});
