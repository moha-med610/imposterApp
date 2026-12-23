import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { avatarPresets, palette } from '@/theme';

interface PlayerAvatarProps {
  avatarUrl?: string | null;
  size?: number;
  online?: boolean;
}

export function PlayerAvatar({
  avatarUrl,
  size = 48,
  online,
}: PlayerAvatarProps) {
  const preset =
    avatarPresets.find((a) => a.id === avatarUrl) ?? avatarPresets[0];
  const isRemoteImage =
    typeof avatarUrl === 'string' && avatarUrl.startsWith('http');

  return (
    <View style={{ width: size, height: size }}>
      <LinearGradient
        colors={preset.colors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[
          styles.ring,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
          },
        ]}
      >
        {isRemoteImage ? (
          <Image
            source={{ uri: avatarUrl }}
            style={{
              width: size - 4,
              height: size - 4,
              borderRadius: (size - 4) / 2,
            }}
          />
        ) : (
          <View
            style={[
              styles.innerCircle,
              {
                width: size - 4,
                height: size - 4,
                borderRadius: (size - 4) / 2,
              },
            ]}
          >
            <Text style={{ fontSize: size * 0.46 }}>{preset.emoji}</Text>
          </View>
        )}
      </LinearGradient>
      {typeof online === 'boolean' ? (
        <View
          style={[
            styles.statusDot,
            {
              backgroundColor: online ? palette.mintGreen : palette.textMuted,
              width: Math.max(10, size * 0.24),
              height: Math.max(10, size * 0.24),
              borderRadius: Math.max(5, size * 0.12),
            },
          ]}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  ring: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  innerCircle: {
    backgroundColor: palette.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusDot: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    borderWidth: 2,
    borderColor: palette.background,
  },
});
