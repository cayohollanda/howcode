import type { Dispatch, SetStateAction } from "react";
import type {
  AppSettings,
  DesktopActionInvoker,
  PiSettings,
  PiThemeState,
} from "../../desktop/types";
import type { SetDraftPiSetting } from "./settingsDescriptorTypes";
import type { InlineSelectOption, SettingDescriptor } from "./settingsTypes";
import { InlineSelect, ToggleBox } from "./settingsUi";

const HOWCODE_THEME_VALUE = "__howcode__";

function buildThemeOptions(piTheme: PiThemeState | null | undefined, syncEnabled: boolean) {
  const piThemeOptions = (piTheme?.availableThemes ?? []).map(
    (theme): InlineSelectOption => ({
      value: theme.name,
      label: theme.name,
      description: theme.path ?? "Pi theme",
    }),
  );

  return [
    {
      value: HOWCODE_THEME_VALUE,
      label: "howcode default",
      description: syncEnabled ? "Disable sync to use howcode's built-in theme" : "Built-in colors",
      disabled: syncEnabled,
    },
    ...piThemeOptions,
  ];
}

export function buildThemeSettingsDescriptors({
  appSettings,
  draftPiSettings,
  piTheme,
  setDraftPiSetting,
  openSelectId,
  setOpenSelectId,
  onAction,
}: {
  appSettings: AppSettings;
  draftPiSettings: PiSettings;
  piTheme: PiThemeState | null | undefined;
  setDraftPiSetting: SetDraftPiSetting;
  openSelectId: string | null;
  setOpenSelectId: Dispatch<SetStateAction<string | null>>;
  onAction: DesktopActionInvoker;
}): SettingDescriptor[] {
  const syncEnabled = appSettings.piThemeSyncEnabled;
  const selectedThemeValue = syncEnabled
    ? (draftPiSettings.theme ?? piTheme?.effectiveThemeName ?? HOWCODE_THEME_VALUE)
    : (appSettings.piThemeName ?? HOWCODE_THEME_VALUE);
  const themeOptions = buildThemeOptions(piTheme, syncEnabled);

  return [
    {
      id: "pi-theme-sync-enabled",
      category: "appearance",
      title: "Sync active Pi theme",
      description: "Follow the active Pi TUI theme instead of keeping howcode theming separate.",
      keywords: "theme appearance pi sync tui colors",
      render: () => (
        <ToggleBox
          checked={syncEnabled}
          label="Sync active Pi theme"
          onClick={() =>
            void onAction("settings.update", {
              key: "piThemeSyncEnabled",
              value: !syncEnabled,
            })
          }
        />
      ),
    },
    {
      id: "pi-theme-name",
      category: "appearance",
      title: syncEnabled ? "Active Pi theme" : "howcode theme",
      description: syncEnabled
        ? "Changing this updates Pi settings too, so the terminal UI and howcode stay in sync."
        : "Choose a Pi theme for howcode only, or keep the built-in howcode colors.",
      keywords: "theme appearance pi colors light dark",
      render: () => (
        <InlineSelect
          id="pi-theme-name"
          value={selectedThemeValue}
          options={themeOptions}
          open={openSelectId === "pi-theme-name"}
          className="justify-self-end"
          onOpenChange={(open) => setOpenSelectId(open ? "pi-theme-name" : null)}
          onChange={(value) => {
            if (syncEnabled) {
              if (value === HOWCODE_THEME_VALUE) return;
              setDraftPiSetting("theme", value);
              void onAction("pi-settings.update", { piSettingsKey: "theme", value });
              return;
            }

            void onAction("settings.update", {
              key: "piThemeName",
              value: value === HOWCODE_THEME_VALUE ? null : value,
            });
          }}
        />
      ),
    },
    ...(piTheme?.error
      ? [
          {
            id: "pi-theme-error",
            category: "appearance" as const,
            title: "Pi theme status",
            description: piTheme.error,
            keywords: "theme appearance pi error",
            render: () => (
              <span className="max-w-72 truncate text-right text-[12px] text-[color:var(--error)]">
                {piTheme.error}
              </span>
            ),
          },
        ]
      : []),
  ];
}
