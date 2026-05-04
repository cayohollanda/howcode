import type { PiThemeState } from "../desktop/types";

const PI_THEME_STYLE_ATTR = "data-howcode-pi-theme";
const PI_THEME_VARIABLES = [
  "--bg",
  "--sidebar",
  "--workspace",
  "--panel",
  "--panel-2",
  "--panel-3",
  "--border",
  "--border-strong",
  "--text",
  "--muted",
  "--muted-2",
  "--accent",
  "--surface-hover",
  "--green",
  "--success",
  "--error",
  "--warning",
  "--terminal-bg",
  "--shadow",
  "--color-scheme",
];

export type HowcodeThemeVariables = Record<string, string>;

type Rgb = { r: number; g: number; b: number };

function parseHexColor(value: string | null | undefined): Rgb | null {
  if (!value) return null;
  const trimmed = value.trim();
  const match = /^#?([0-9a-f]{6})$/i.exec(trimmed);
  if (!match) return null;
  const hex = match[1];
  return {
    r: Number.parseInt(hex.slice(0, 2), 16),
    g: Number.parseInt(hex.slice(2, 4), 16),
    b: Number.parseInt(hex.slice(4, 6), 16),
  };
}

function toHex({ r, g, b }: Rgb) {
  const channelToHex = (channel: number) =>
    Math.max(0, Math.min(255, Math.round(channel)))
      .toString(16)
      .padStart(2, "0");
  return `#${channelToHex(r)}${channelToHex(g)}${channelToHex(b)}`;
}

function blend(foreground: string, background: string, alpha: number) {
  const fg = parseHexColor(foreground);
  const bg = parseHexColor(background);
  if (!fg || !bg) return foreground;
  const clampedAlpha = Math.max(0, Math.min(1, alpha));
  return toHex({
    r: fg.r * clampedAlpha + bg.r * (1 - clampedAlpha),
    g: fg.g * clampedAlpha + bg.g * (1 - clampedAlpha),
    b: fg.b * clampedAlpha + bg.b * (1 - clampedAlpha),
  });
}

function withOpacity(color: string, alpha: number) {
  const rgb = parseHexColor(color);
  if (!rgb) return color;
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${Math.max(0, Math.min(1, alpha))})`;
}

function color(colors: Record<string, string>, key: string, fallback: string) {
  return colors[key] ?? fallback;
}

export function resolvePiThemeCssVariables(piTheme: PiThemeState | null | undefined) {
  if (!piTheme?.resolvedColors || !piTheme.effectiveThemeName) {
    return null;
  }

  const colors = piTheme.resolvedColors;
  const isLight = piTheme.isLight;
  const pageBg = isLight
    ? blend(color(colors, "userMessageBg", "#f5f2eb"), "#ffffff", 0.7)
    : blend(color(colors, "userMessageBg", "#181922"), "#000000", 0.5);
  const selectedBg = color(colors, "selectedBg", isLight ? "#e9e1d4" : "#2c3040");
  const toolPendingBg = color(colors, "toolPendingBg", selectedBg);
  const userMessageBg = color(colors, "userMessageBg", pageBg);
  const text = color(colors, "text", isLight ? "#191816" : "#e5e5e7");
  const muted = color(colors, "muted", isLight ? "#67615a" : "#969db7");
  const dim = color(colors, "dim", isLight ? "#8a8178" : "#727894");
  const accent = color(colors, "accent", isLight ? "#6f4f14" : "#b9bff3");
  const border = color(colors, "border", muted);
  const borderAccent = color(colors, "borderAccent", accent);
  const hoverOverlay = isLight ? "#000000" : "#ffffff";

  return {
    "--color-scheme": isLight ? "light" : "dark",
    "--bg": pageBg,
    "--sidebar": blend(selectedBg, pageBg, isLight ? 0.34 : 0.48),
    "--workspace": blend(toolPendingBg, pageBg, isLight ? 0.28 : 0.38),
    "--panel": blend(selectedBg, pageBg, isLight ? 0.48 : 0.64),
    "--panel-2": blend(userMessageBg, selectedBg, isLight ? 0.42 : 0.48),
    "--panel-3": blend(selectedBg, accent, isLight ? 0.82 : 0.74),
    "--border": withOpacity(border, isLight ? 0.2 : 0.22),
    "--border-strong": withOpacity(borderAccent, isLight ? 0.34 : 0.38),
    "--text": text,
    "--muted": muted,
    "--muted-2": dim,
    "--accent": accent,
    "--surface-hover": withOpacity(hoverOverlay, isLight ? 0.05 : 0.06),
    "--green": color(colors, "success", "#86d9a0"),
    "--success": color(colors, "success", "#86d9a0"),
    "--error": color(colors, "error", "#ff6b6b"),
    "--warning": color(colors, "warning", "#ffd166"),
    "--terminal-bg": isLight ? blend(pageBg, "#ffffff", 0.7) : blend(pageBg, "#000000", 0.72),
    "--shadow": isLight ? "0 14px 36px rgba(64, 48, 28, 0.13)" : "0 14px 40px rgba(0, 0, 0, 0.26)",
    ...Object.fromEntries(
      Object.entries(colors).map(([key, value]) => [
        `--pi-theme-${key.replace(/[A-Z]/g, (match) => `-${match.toLowerCase()}`)}`,
        value,
      ]),
    ),
  } satisfies HowcodeThemeVariables;
}

export function applyPiTheme(
  piTheme: PiThemeState | null | undefined,
  root = document.documentElement,
) {
  const variables = resolvePiThemeCssVariables(piTheme);

  for (const variable of PI_THEME_VARIABLES) {
    root.style.removeProperty(variable);
  }
  for (const property of Array.from(root.style)) {
    if (property.startsWith("--pi-theme-")) {
      root.style.removeProperty(property);
    }
  }

  if (!variables) {
    root.style.colorScheme = "";
    root.removeAttribute(PI_THEME_STYLE_ATTR);
    return;
  }

  root.setAttribute(PI_THEME_STYLE_ATTR, piTheme?.effectiveThemeName ?? "pi");
  for (const [variable, value] of Object.entries(variables)) {
    root.style.setProperty(variable, value);
  }
  root.style.colorScheme = variables["--color-scheme"];
}
