/** Glass bottom sheet + confirmation dialog.
 *
 *  A single blur layer sits behind the sheet panel (never a full-screen live
 *  blur), the backdrop is a plain scrim, and the animation is a transform only
 *  so it stays on the UI thread. Respects the OS reduced-motion setting. */

import { X } from "lucide-react-native";
import { type ReactNode, useEffect, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BlurView } from "expo-blur";
import { font, radius, spacing, useTheme } from "@/lib/theme";

export function GlassSheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const t = useTheme().palette;
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const [mounted, setMounted] = useState(open);
  const progress = useSharedValue(0);

  useEffect(() => {
    if (open) setMounted(true);
    progress.value = withTiming(open ? 1 : 0, {
      duration: reduced ? 0 : open ? 260 : 180,
      easing: Easing.out(Easing.cubic),
    });
    if (!open) {
      const timer = setTimeout(() => setMounted(false), reduced ? 0 : 200);
      return () => clearTimeout(timer);
    }
  }, [open, progress, reduced]);

  const panel = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - progress.value) * 48 }],
    opacity: progress.value,
  }));
  const scrim = useAnimatedStyle(() => ({ opacity: progress.value * 0.5 }));

  if (!mounted) return null;

  return (
    <Modal transparent visible animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.fill}>
        <Animated.View style={[StyleSheet.absoluteFill, scrim]}>
          <Pressable
            accessibilityLabel="Close"
            onPress={onClose}
            style={[StyleSheet.absoluteFill, { backgroundColor: "#0B1020" }]}
          />
        </Animated.View>

        <Animated.View
          style={[
            styles.panelWrap,
            { marginTop: insets.top + 48, maxHeight: height * 0.86 },
            panel,
          ]}
        >
          <View
            style={[
              styles.panel,
              { borderColor: t.glassBorder, backgroundColor: t.glassBg },
            ]}
          >
            <BlurView
              intensity={t.blurIntensity}
              tint={t.glassTint}
              style={StyleSheet.absoluteFill}
              pointerEvents="none"
            />
            <View style={styles.grabber}>
              <View style={[styles.grabberBar, { backgroundColor: t.border }]} />
            </View>
            <View style={styles.head}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.title, { color: t.text }]}>{title}</Text>
                {subtitle ? (
                  <Text style={[styles.subtitle, { color: t.muted }]}>{subtitle}</Text>
                ) : null}
              </View>
              <Pressable
                onPress={onClose}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Close"
                style={[styles.close, { backgroundColor: t.surface2, borderColor: t.border }]}
              >
                <X size={16} color={t.muted} />
              </Pressable>
            </View>

            <ScrollView
              contentContainerStyle={styles.content}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {children}
            </ScrollView>

            {footer ? (
              <View
                style={[
                  styles.footer,
                  { borderColor: t.border, paddingBottom: Math.max(insets.bottom, 12) },
                ]}
              >
                {footer}
              </View>
            ) : null}
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

/** Destructive confirmation — two buttons, no navigation side effects. */
export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const t = useTheme().palette;
  if (!open) return null;
  return (
    <Modal transparent visible animationType="fade" onRequestClose={onCancel} statusBarTranslucent>
      <View style={[styles.fill, styles.center]}>
        <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: "#0B102099" }]} onPress={onCancel} />
        <View
          style={[
            styles.dialog,
            { backgroundColor: t.surface, borderColor: t.border },
          ]}
        >
          <Text style={[styles.title, { color: t.text }]}>{title}</Text>
          <Text style={{ color: t.muted, fontSize: 13.5, lineHeight: 20 , fontFamily: font.regular }}>{message}</Text>
          <View style={styles.dialogActions}>
            <Pressable
              onPress={onCancel}
              accessibilityRole="button"
              style={[styles.dialogBtn, { backgroundColor: t.surface2, borderColor: t.border }]}
            >
              <Text style={{ color: t.text, fontWeight: "700", fontFamily: font.bold, fontSize: 14 }}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={onConfirm}
              accessibilityRole="button"
              style={[styles.dialogBtn, { backgroundColor: t.err }]}
            >
              <Text style={{ color: "#FFFFFF", fontWeight: "700", fontFamily: font.bold, fontSize: 14 }}>{confirmLabel}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { alignItems: "center", justifyContent: "center", padding: spacing.xl },
  panelWrap: { flex: 1, justifyContent: "flex-end" },
  panel: {
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    overflow: "hidden",
    maxHeight: "100%",
  },
  grabber: { alignItems: "center", paddingTop: 10 },
  grabberBar: { width: 40, height: 4, borderRadius: 2 },
  head: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.m,
    paddingHorizontal: spacing.l,
    paddingTop: spacing.m,
    paddingBottom: spacing.s,
  },
  title: { fontSize: 18, fontWeight: "700", fontFamily: font.bold, letterSpacing: -0.3 },
  subtitle: { fontSize: 12.5, marginTop: 3, lineHeight: 18 , fontFamily: font.regular },
  close: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  content: { padding: spacing.l, gap: spacing.m, paddingBottom: spacing.xl },
  footer: { borderTopWidth: 1, paddingHorizontal: spacing.l, paddingTop: spacing.m, gap: spacing.s },
  dialog: {
    width: "100%",
    maxWidth: 380,
    borderRadius: radius.l,
    borderWidth: 1,
    padding: spacing.l,
    gap: spacing.m,
  },
  dialogActions: { flexDirection: "row", gap: spacing.s },
  dialogBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: radius.s,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
