import { TextStyle } from 'react-native';

export const typography = {
  hero: {
    fontSize: 34,
    fontWeight: '800',
    lineHeight: 42,
    letterSpacing: -0.5,
  } satisfies TextStyle,
  h1: {
    fontSize: 28,
    fontWeight: '800',
    lineHeight: 36,
    letterSpacing: -0.3,
  } satisfies TextStyle,
  h2: {
    fontSize: 22,
    fontWeight: '700',
    lineHeight: 30,
  } satisfies TextStyle,
  h3: {
    fontSize: 18,
    fontWeight: '700',
    lineHeight: 24,
  } satisfies TextStyle,
  body: {
    fontSize: 15,
    fontWeight: '500',
    lineHeight: 22,
  } satisfies TextStyle,
  bodyBold: {
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 22,
  } satisfies TextStyle,
  caption: {
    fontSize: 13,
    fontWeight: '500',
    lineHeight: 18,
  } satisfies TextStyle,
  label: {
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 16,
    letterSpacing: 0.6,
  } satisfies TextStyle,
  button: {
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 22,
    letterSpacing: 0.3,
  } satisfies TextStyle,
} as const;
