import React from 'react';
import { StyleSheet, View, ViewProps } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { palette } from '@/theme';

interface AppBackgroundProps extends ViewProps {
  children: React.ReactNode;
}

export function AppBackground({ children, style, ...rest }: AppBackgroundProps) {
  return (
    <View style={[styles.container, style]} {...rest}>
      <LinearGradient
        colors={[palette.backgroundDeep, palette.background, '#15182E']}
        locations={[0, 0.5, 1]}
        style={StyleSheet.absoluteFill}
      />
      {/* Ambient gaming glow orbs */}
      <View pointerEvents="none" style={[styles.orb, styles.orbTopRight]} />
      <View pointerEvents="none" style={[styles.orb, styles.orbBottomLeft]} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: palette.background,
  },
  orb: {
    position: 'absolute',
    borderRadius: 9999,
  },
  orbTopRight: {
    width: 280,
    height: 280,
    top: -90,
    right: -80,
    backgroundColor: 'rgba(139, 92, 246, 0.14)',
  },
  orbBottomLeft: {
    width: 240,
    height: 240,
    bottom: -70,
    left: -70,
    backgroundColor: 'rgba(59, 130, 246, 0.12)',
  },
});
