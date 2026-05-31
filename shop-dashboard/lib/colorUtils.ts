/**
 * Color utility functions for handling HSL/RGB conversions
 */

/**
 * Converts HSL color values to RGB string
 * @param h Hue (0-360)
 * @param s Saturation (0-100)
 * @param l Lightness (0-100)
 * @returns RGB string in format "r, g, b"
 */
export function hslToRgb(h: number, s: number, l: number): string {
  s /= 100;
  l /= 100;
  
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs((h / 60) % 2 - 1));
  const m = l - c / 2;
  
  let r = 0, g = 0, b = 0;
  
  if (h >= 0 && h < 60) {
    [r, g, b] = [c, x, 0];
  } else if (h >= 60 && h < 120) {
    [r, g, b] = [x, c, 0];
  } else if (h >= 120 && h < 180) {
    [r, g, b] = [0, c, x];
  } else if (h >= 180 && h < 240) {
    [r, g, b] = [0, x, c];
  } else if (h >= 240 && h < 300) {
    [r, g, b] = [x, 0, c];
  } else {
    [r, g, b] = [c, 0, x];
  }
  
  r = Math.round((r + m) * 255);
  g = Math.round((g + m) * 255);
  b = Math.round((b + m) * 255);
  
  return `${r}, ${g}, ${b}`;
}

/**
 * Converts HSL color values to RGB object
 * @param h Hue (0-360)
 * @param s Saturation (0-100)
 * @param l Lightness (0-100)
 * @returns Object with r, g, b values
 */
export function hslToRgbObject(h: number, s: number, l: number): { r: number; g: number; b: number } {
  s /= 100;
  l /= 100;
  
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs((h / 60) % 2 - 1));
  const m = l - c / 2;
  
  let r = 0, g = 0, b = 0;
  
  if (h >= 0 && h < 60) {
    [r, g, b] = [c, x, 0];
  } else if (h >= 60 && h < 120) {
    [r, g, b] = [x, c, 0];
  } else if (h >= 120 && h < 180) {
    [r, g, b] = [0, c, x];
  } else if (h >= 180 && h < 240) {
    [r, g, b] = [0, x, c];
  } else if (h >= 240 && h < 300) {
    [r, g, b] = [x, 0, c];
  } else {
    [r, g, b] = [c, 0, x];
  }
  
  return {
    r: Math.round((r + m) * 255),
    g: Math.round((g + m) * 255),
    b: Math.round((b + m) * 255)
  };
}

/**
 * Parses CSS hsl() string to RGB
 * @param hslString HSL string like "hsl(210, 20%, 98%)" or "210 20% 98%"
 * @returns RGB string in format "r, g, b" or null if parsing fails
 */
export function parseHslToRgb(hslString: string): string | null {
  if (!hslString) return null;
  
  // Handle both "hsl(210, 20%, 98%)" and "210 20% 98%" formats
  let h = 0, s = 0, l = 0;
  
  // Try parsing "hsl(h, s%, l%)" format
  const hslMatch = hslString.match(/hsl\((\d+),\s*([\d.]+)%,\s*([\d.]+)%\)/);
  if (hslMatch) {
    [, h, s, l] = hslMatch.map(val => parseFloat(val));
    return hslToRgb(h, s, l);
  }
  
  // Try parsing "h s l" format (from CSS variables)
  const parts = hslString.trim().split(/\s+/);
  if (parts.length === 3) {
    h = parseFloat(parts[0]);
    s = parseFloat(parts[1]);
    l = parseFloat(parts[2]);
    if (!isNaN(h) && !isNaN(s) && !isNaN(l)) {
      return hslToRgb(h, s, l);
    }
  }
  
  return null;
}

/**
 * Parses CSS hsl() string to RGB object
 * @param hslString HSL string like "hsl(210, 20%, 98%)" or "210 20% 98%"
 * @returns Object with r, g, b values or null if parsing fails
 */
export function parseHslToRgbObject(hslString: string): { r: number; g: number; b: number } | null {
  if (!hslString) return null;
  
  let h = 0, s = 0, l = 0;
  
  const hslMatch = hslString.match(/hsl\((\d+),\s*([\d.]+)%,\s*([\d.]+)%\)/);
  if (hslMatch) {
    [, h, s, l] = hslMatch.map(val => parseFloat(val));
    return hslToRgbObject(h, s, l);
  }
  
  const parts = hslString.trim().split(/\s+/);
  if (parts.length === 3) {
    h = parseFloat(parts[0]);
    s = parseFloat(parts[1]);
    l = parseFloat(parts[2]);
    if (!isNaN(h) && !isNaN(s) && !isNaN(l)) {
      return hslToRgbObject(h, s, l);
    }
  }
  
  return null;
}

/**
 * Converts HSL to HSLA string with opacity
 * @param h Hue (0-360)
 * @param s Saturation (0-100)
 * @param l Lightness (0-100)
 * @param a Alpha (0-1)
 * @returns HSLA string
 */
export function hslToHsla(h: number, s: number, l: number, a: number): string {
  return `hsla(${h}, ${s}%, ${l}%, ${a})`;
}

/**
 * Gets CSS variable value from document
 * @param variableName CSS variable name (with or without -- prefix)
 * @returns The CSS variable value or empty string
 */
export function getCssVariable(variableName: string): string {
  if (typeof window === 'undefined') return '';
  
  const name = variableName.startsWith('--') ? variableName : `--${variableName}`;
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

/**
 * Gets multiple CSS variables at once
 * @param variableNames Array of CSS variable names
 * @returns Object with variable values
 */
export function getCssVariables(variableNames: string[]): Record<string, string> {
  const result: Record<string, string> = {};
  
  variableNames.forEach(name => {
    result[name] = getCssVariable(name);
  });
  
  return result;
}

/**
 * Converts a CSS variable HSL value to a format GSAP can understand
 * @param variableName CSS variable name
 * @returns Proper HSL string or null
 */
export function getHslForGsap(variableName: string): string | null {
  const value = getCssVariable(variableName);
  if (!value) return null;
  
  // If it's already in HSL format (e.g., "hsl(210, 20%, 98%)"), return as is
  if (value.startsWith('hsl(')) {
    return value;
  }
  
  // If it's in CSS variable format (e.g., "210 20% 98%"), convert to proper HSL
  const parts = value.split(' ');
  if (parts.length === 3) {
    const [h, s, l] = parts;
    return `hsl(${h}, ${s}, ${l})`;
  }
  
  return null;
}

/**
 * Converts a CSS variable HSL value to RGBA for GSAP
 * @param variableName CSS variable name
 * @param opacity Opacity value (0-1)
 * @returns RGBA string or null
 */
export function getRgbaForGsap(variableName: string, opacity: number = 1): string | null {
  const value = getCssVariable(variableName);
  if (!value) return null;
  
  const rgb = parseHslToRgb(value);
  if (rgb) {
    return `rgba(${rgb}, ${opacity})`;
  }
  
  return null;
}