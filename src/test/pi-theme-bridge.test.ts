import { describe, expect, it } from "vitest";
import type { PiThemeState } from "../app/desktop/types";
import { resolvePiThemeCssVariables } from "../app/theme/pi-theme-bridge";

const baseTheme: PiThemeState = {
  activeThemeName: "test-dark",
  effectiveThemeName: "test-dark",
  availableThemes: [{ name: "test-dark", path: "/themes/test-dark.json" }],
  isLight: false,
  resolvedColors: {
    accent: "#88aaff",
    border: "#445566",
    borderAccent: "#99aabb",
    success: "#55cc88",
    error: "#ff6677",
    warning: "#ffcc66",
    muted: "#8890a8",
    dim: "#667088",
    text: "#eef2ff",
    selectedBg: "#30384a",
    userMessageBg: "#202638",
    toolPendingBg: "#1a2030",
  },
};

describe("Pi theme bridge", () => {
  it("maps resolved Pi theme colors to howcode CSS tokens", () => {
    const variables = resolvePiThemeCssVariables(baseTheme);

    expect(variables).toMatchObject({
      "--color-scheme": "dark",
      "--text": "#eef2ff",
      "--accent": "#88aaff",
      "--green": "#55cc88",
      "--success": "#55cc88",
      "--error": "#ff6677",
      "--warning": "#ffcc66",
      "--pi-theme-accent": "#88aaff",
      "--pi-theme-user-message-bg": "#202638",
    });
    expect(variables?.["--bg"]).toMatch(/^#[0-9a-f]{6}$/);
    expect(variables?.["--border"]).toContain("rgba(68, 85, 102");
  });

  it("does not apply a Pi theme when howcode default is selected", () => {
    expect(
      resolvePiThemeCssVariables({ ...baseTheme, effectiveThemeName: null, resolvedColors: null }),
    ).toBeNull();
  });
});
