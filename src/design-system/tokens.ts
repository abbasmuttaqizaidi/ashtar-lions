/**
 * AshtarLions Design System Tokens
 * Palette: Primary (#0f172a), White (#ffffff), Slate neutrals, and semantic Positive/Negative.
 * Strict rule: No orange/amber, no purple, no pill badges, and no sparkle/glow effects.
 */
export const designTokens = {
  colors: {
    primary: '#0f172a',
    primaryHover: '#1e293b',
    primaryForeground: '#ffffff',
    secondary: '#f1f5f9',
    secondaryHover: '#e2e8f0',
    secondaryForeground: '#0f172a',
    surface: '#ffffff',
    canvas: '#f8fafc',
    canvasOuter: '#f1f5f9',
    border: '#e2e8f0',
    borderStrong: '#cbd5e1',
    ink: '#0f172a',
    inkMuted: '#64748b',
    inkSubtle: '#94a3b8',
    positive: '#059669',
    positiveSoft: '#ecfdf5',
    negative: '#e11d48',
    negativeSoft: '#fff1f2',
  },
  radii: {
    tag: '6px',
    control: '12px',
    card: '16px',
    hero: '24px',
  },
  touchTargetMinHeight: '44px',
} as const;
