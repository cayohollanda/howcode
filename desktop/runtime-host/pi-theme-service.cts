import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import type { AppSettings, PiThemeState } from "../../shared/desktop-contracts.ts";
import { getDesktopWorkingDirectory } from "../../shared/desktop-working-directory.ts";
import { getPiModule } from "../pi-module.cts";
import { emitDesktopEvent } from "./host-events.cts";

const piPackagePath = path.join("node_modules", "@mariozechner", "pi-coding-agent");

type PiThemeModule = {
  setRegisteredThemes(themes: unknown[]): void;
  initTheme(themeName?: string, enableWatcher?: boolean): void;
  setTheme(themeName: string, enableWatcher?: boolean): { success: boolean; error?: string };
  onThemeChange(callback: () => void): void;
  getAvailableThemesWithPaths(): Array<{ name: string; path?: string }>;
  getResolvedThemeColors(themeName?: string): Record<string, string>;
  isLightTheme(themeName?: string): boolean;
};

let themeModulePromise: Promise<PiThemeModule> | null = null;
let themeChangeBridgeInitialized = false;

async function resolvePiPackageRootFromImport() {
  const entryUrl = await import.meta.resolve("@mariozechner/pi-coding-agent");
  const entryPath = fileURLToPath(entryUrl);
  return path.resolve(path.dirname(entryPath), "..");
}

function findPiPackageRoot() {
  let directory = path.dirname(fileURLToPath(import.meta.url));

  while (true) {
    const candidate = path.join(directory, piPackagePath);
    if (fs.existsSync(path.join(candidate, "package.json"))) {
      return candidate;
    }

    const parent = path.dirname(directory);
    if (parent === directory) {
      throw new Error("Could not locate @mariozechner/pi-coding-agent package root.");
    }
    directory = parent;
  }
}

async function getPiThemeModule() {
  if (!themeModulePromise) {
    const piPackageRoot = await resolvePiPackageRootFromImport().catch(() => findPiPackageRoot());
    const themeModulePath = path.join(piPackageRoot, "dist", "modes/interactive/theme/theme.js");
    themeModulePromise = import(pathToFileURL(themeModulePath).href) as Promise<PiThemeModule>;
  }

  return themeModulePromise;
}

function normalizeThemeName(themeName: string | null | undefined) {
  const normalizedThemeName = themeName?.trim() ?? "";
  return normalizedThemeName.length > 0 ? normalizedThemeName : null;
}

function toPiThemeStateError(
  message: string,
  availableThemes: PiThemeState["availableThemes"] = [],
) {
  return {
    activeThemeName: null,
    effectiveThemeName: null,
    availableThemes,
    resolvedColors: null,
    isLight: false,
    error: message,
  } satisfies PiThemeState;
}

export async function loadPiThemeStateInHost(
  appSettings: AppSettings,
  projectPath?: string | null,
): Promise<PiThemeState> {
  let themeModule: PiThemeModule;
  try {
    themeModule = await getPiThemeModule();
  } catch (error) {
    return toPiThemeStateError(error instanceof Error ? error.message : String(error));
  }

  try {
    const { DefaultResourceLoader, SettingsManager, getAgentDir } = await getPiModule();
    const cwd = projectPath ?? getDesktopWorkingDirectory();
    const agentDir = getAgentDir();
    const settingsManager = SettingsManager.create(cwd, agentDir);
    const resourceLoader = new DefaultResourceLoader({ cwd, agentDir, settingsManager });
    const themesResult = resourceLoader.getThemes();
    themeModule.setRegisteredThemes(themesResult.themes);

    if (!themeChangeBridgeInitialized) {
      themeModule.onThemeChange(() => emitDesktopEvent({ type: "shell-state-refresh" }));
      themeChangeBridgeInitialized = true;
    }

    const availableThemes = themeModule
      .getAvailableThemesWithPaths()
      .map((theme) => ({ name: theme.name, path: theme.path ?? null }));
    const activeThemeName = normalizeThemeName(settingsManager.getTheme());
    const effectiveThemeName = appSettings.piThemeSyncEnabled
      ? (activeThemeName ?? "dark")
      : normalizeThemeName(appSettings.piThemeName);

    if (!effectiveThemeName) {
      return {
        activeThemeName,
        effectiveThemeName: null,
        availableThemes,
        resolvedColors: null,
        isLight: false,
      };
    }

    const result = themeModule.setTheme(effectiveThemeName, true);
    const themeNameForColors = result.success ? effectiveThemeName : "dark";
    return {
      activeThemeName,
      effectiveThemeName: result.success ? effectiveThemeName : themeNameForColors,
      availableThemes,
      resolvedColors: themeModule.getResolvedThemeColors(themeNameForColors),
      isLight: themeModule.isLightTheme(themeNameForColors),
      error: result.success ? undefined : result.error,
    };
  } catch (error) {
    const availableThemes = themeModule
      .getAvailableThemesWithPaths()
      .map((theme) => ({ name: theme.name, path: theme.path ?? null }));
    return toPiThemeStateError(
      error instanceof Error ? error.message : String(error),
      availableThemes,
    );
  }
}
