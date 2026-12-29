import React, { useMemo } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { ZoomIn, useReducedMotion } from "react-native-reanimated";
import type { Palette } from "@/constants/colors";
import { usePreferences } from "@/lib/preferences";
import { AnimatedPressable } from "@/components/AnimatedPressable";

export interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  message?: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  onCancel?: () => void;
  onConfirm: () => void;
}

/**
 * In-app confirmation / information dialog. Replaces platform Alert and
 * window.confirm everywhere: themed card on a dimmed overlay, spring
 * pop-in, tap-outside to cancel. With no cancelLabel it acts as a
 * single-button info dialog.
 */
export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel,
  destructive = false,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  const { theme } = usePreferences();
  const reduceMotion = useReducedMotion();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const dismiss = onCancel ?? onConfirm;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={dismiss}
    >
      <View style={styles.overlayWrap}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={dismiss}
          accessibilityLabel={cancelLabel}
        />
        <Animated.View
          entering={reduceMotion ? undefined : ZoomIn.springify().damping(16)}
          style={styles.card}
        >
          <Text style={styles.title}>{title}</Text>
          {message ? <Text style={styles.message}>{message}</Text> : null}
          <View style={styles.buttonRow}>
            {cancelLabel ? (
              <AnimatedPressable
                style={styles.cancelButton}
                onPress={onCancel ?? onConfirm}
              >
                <Text style={styles.cancelText}>{cancelLabel}</Text>
              </AnimatedPressable>
            ) : null}
            <AnimatedPressable
              style={[styles.confirmButton, destructive && styles.confirmButtonDestructive]}
              onPress={onConfirm}
            >
              <Text style={styles.confirmText}>{confirmLabel}</Text>
            </AnimatedPressable>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const createStyles = (theme: Palette) =>
  StyleSheet.create({
    overlayWrap: {
      flex: 1,
      backgroundColor: theme.overlay,
      justifyContent: "center",
      paddingHorizontal: 24,
    },
    card: {
      width: "100%",
      maxWidth: 400,
      alignSelf: "center",
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: 18,
      padding: 20,
    },
    title: {
      fontSize: 17,
      fontFamily: "Inter_600SemiBold",
      color: theme.text,
    },
    message: {
      fontSize: 14,
      fontFamily: "Inter_400Regular",
      color: theme.textSecondary,
      lineHeight: 20,
      marginTop: 8,
    },
    buttonRow: {
      flexDirection: "row",
      gap: 10,
      marginTop: 20,
    },
    cancelButton: {
      flex: 1,
      height: 48,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.surfaceSecondary,
      alignItems: "center",
      justifyContent: "center",
    },
    cancelText: {
      fontSize: 15,
      fontFamily: "Inter_600SemiBold",
      color: theme.textSecondary,
    },
    confirmButton: {
      flex: 1,
      height: 48,
      borderRadius: 12,
      backgroundColor: theme.tint,
      alignItems: "center",
      justifyContent: "center",
    },
    confirmButtonDestructive: {
      backgroundColor: theme.danger,
    },
    confirmText: {
      fontSize: 15,
      fontFamily: "Inter_600SemiBold",
      color: "#fff",
    },
  });
