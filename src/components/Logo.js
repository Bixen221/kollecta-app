import React from 'react';
import { Image } from 'react-native';
import { useTheme } from '../context/ThemeContext';

// Logo Dieulo (piste A, la calebasse). Version claire ou sombre selon le thème.
const RATIO = 418 / 120;

export default function Logo({ height = 28, style }) {
  const { theme } = useTheme();
  const source = theme.isDark
    ? require('../../assets/logo-dieulo-sombre.png')
    : require('../../assets/logo-dieulo.png');
  return (
    <Image
      source={source}
      style={[{ height, width: height * RATIO }, style]}
      resizeMode="contain"
      accessibilityLabel="Dieulo"
    />
  );
}
