import React from 'react';
import { StyleSheet, View, ViewProps } from 'react-native';
import { palette, radius, shadows, spacing } from '@/theme';

interface GlassCardProps extends ViewProps {
  children: React.ReactNode;
  elevated?: boolean;
  noPadding?: boolean;
}

export function GlassCard({
  children,
  elevated = false,
  noPadding = false,
  style,
  ...rest
}: GlassCardProps) {
  return (
    <View
      style={[
        styles.card,
        elevated && styles.elevated,
        !noPadding && styles.padded,
        shadows.card,
        style,
      ]}
      {...rest}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: palette.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: palette.border,
  },
  elevated: {
    backgroundColor: palette.surfaceElevated,
    borderColor: palette.borderBright,
  },
  padded: {
    padding: spacing.xl,
  },
});
