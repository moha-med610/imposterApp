import React, { useEffect } from 'react';
import { Dimensions, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { palette } from '@/theme';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const CONFETTI_COLORS = [
  palette.primaryPurple,
  palette.neonPink,
  palette.sunnyYellow,
  palette.mintGreen,
  palette.electricBlue,
  palette.brightOrange,
];

interface ParticleProps {
  index: number;
}

function ConfettiParticle({ index }: ParticleProps) {
  const startX = ((index * 47) % 100) * (SCREEN_WIDTH / 100);
  const drift = ((index % 2 === 0 ? 1 : -1) * (20 + (index * 13) % 50));
  const size = 8 + (index % 5) * 2;
  const color = CONFETTI_COLORS[index % CONFETTI_COLORS.length];
  const delay = (index % 8) * 90;
  const duration = 2200 + (index % 5) * 300;

  const translateY = useSharedValue(-30);
  const translateX = useSharedValue(startX);
  const rotate = useSharedValue(0);
  const opacity = useSharedValue(1);

  useEffect(() => {
    translateY.value = withDelay(
      delay,
      withTiming(SCREEN_HEIGHT * 0.75, {
        duration,
        easing: Easing.out(Easing.quad),
      })
    );
    translateX.value = withDelay(
      delay,
      withTiming(startX + drift, { duration })
    );
    rotate.value = withDelay(
      delay,
      withTiming(360 * (index % 2 === 0 ? 2 : -2), { duration })
    );
    opacity.value = withDelay(
      delay + duration * 0.65,
      withTiming(0, { duration: duration * 0.35 })
    );
  }, [delay, drift, duration, index, opacity, rotate, startX, translateX, translateY]);

  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { rotate: `${rotate.value}deg` },
    ],
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[
        styles.particle,
        {
          width: size,
          height: size * 1.4,
          backgroundColor: color,
          borderRadius: index % 3 === 0 ? size : 2,
        },
        style,
      ]}
    />
  );
}

export function ConfettiBurst({ active }: { active: boolean }) {
  if (!active) return null;

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {Array.from({ length: 24 }).map((_, idx) => (
        <ConfettiParticle key={idx} index={idx} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  particle: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
});
