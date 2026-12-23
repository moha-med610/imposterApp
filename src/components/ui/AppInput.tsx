import React, { useState } from 'react';
import {
  I18nManager,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
} from 'react-native';
import { Eye, EyeOff } from 'lucide-react-native';
import { palette, radius, spacing, typography } from '@/theme';

interface AppInputProps extends TextInputProps {
  label?: string;
  error?: string;
  leftIcon?: React.ReactNode;
  isPassword?: boolean;
}

export function AppInput({
  label,
  error,
  leftIcon,
  isPassword = false,
  style,
  ...rest
}: AppInputProps) {
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(isPassword);

  return (
    <View style={styles.wrapper}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View
        style={[
          styles.inputContainer,
          focused && styles.focused,
          !!error && styles.errored,
        ]}
      >
        {leftIcon ? <View style={styles.iconSlot}>{leftIcon}</View> : null}
        <TextInput
          placeholderTextColor={palette.textMuted}
          secureTextEntry={hidden}
          onFocus={(e) => {
            setFocused(true);
            rest.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            rest.onBlur?.(e);
          }}
          style={[
            styles.input,
            { textAlign: I18nManager.isRTL ? 'right' : 'left' },
            style,
          ]}
          {...rest}
        />
        {isPassword ? (
          <Pressable
            onPress={() => setHidden((prev) => !prev)}
            hitSlop={10}
            style={styles.iconSlot}
          >
            {hidden ? (
              <Eye size={18} color={palette.textSecondary} />
            ) : (
              <EyeOff size={18} color={palette.textSecondary} />
            )}
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: spacing.xs + 2,
  },
  label: {
    ...typography.caption,
    color: palette.textSecondary,
    fontWeight: '600',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: palette.backgroundDeep,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: palette.border,
    paddingHorizontal: spacing.md,
    height: 52,
    gap: spacing.sm,
  },
  focused: {
    borderColor: palette.primaryPurple,
  },
  errored: {
    borderColor: palette.danger,
  },
  iconSlot: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  input: {
    flex: 1,
    color: palette.white,
    fontSize: 15,
    fontWeight: '500',
  },
  errorText: {
    ...typography.caption,
    color: palette.danger,
  },
});
