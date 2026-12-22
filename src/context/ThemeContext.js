import React, { createContext, useState, useContext } from 'react';

const ThemeContext = createContext({});

export const DARK = {
  bg:       '#0B0F14',
  card:     '#151B23',
  card2:    '#1C2430',
  hdr:      '#0B0F14',
  txt:      '#E8EDF3',
  txt2:     '#A3AEBB',
  txt3:     '#7A8696',
  bd:       'rgba(255,255,255,0.12)',
  inp:      '#11161D',
  or:       '#5B9BE0',
  orl:      'rgba(91,155,224,0.16)',
  bord:     '#E05A6A',
bordl:    'rgba(224,90,106,0.2)',
  gr:       '#2D7A4F',
  grl:      'rgba(45,122,79,0.2)',
  nav:      '#0B0F14',
  action:   '#14539A',   // boutons d'action
  actionH:  '#1D6BC2',   // bouton appuyé
  isDark:   true,
};

export const LIGHT = {
  bg:       '#FFFFFF',
  card:     '#FFFFFF',
  card2:    '#F4F6F9',
  hdr:      '#FFFFFF',
  txt:      '#111827',
  txt2:     '#4B5563',
  txt3:     '#6B7280',
  bd:       '#E5E7EB',
  inp:      '#F4F6F9',
  or:       '#14539A',
  orl:      '#E8F0FA',
  bord:     '#8B1A2A',
  bordl:    '#FDE8EB',
  gr:       '#2D7A4F',
  grl:      '#E8F5EE',
  nav:      '#FFFFFF',
  action:   '#14539A',   // boutons d'action
  actionH:  '#0E3D73',   // bouton appuyé
  isDark:   false,
};

export const ThemeProvider = ({ children }) => {
  const [isDark, setIsDark] = useState(false);
  const theme = isDark ? DARK : LIGHT;
  const toggleTheme = () => setIsDark(d => !d);
  return (
    <ThemeContext.Provider value={{ theme, isDark, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
