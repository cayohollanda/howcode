import { useEffect } from "react";
import { AppShellLayout } from "./app-shell/AppShellLayout";
import { useAppShellController } from "./app-shell/useAppShellController";
import { applyPiTheme } from "./theme/pi-theme-bridge";

export function AppShell() {
  const controller = useAppShellController();

  useEffect(() => {
    applyPiTheme(controller.shellState?.piTheme);
  }, [controller.shellState?.piTheme]);

  return <AppShellLayout controller={controller} />;
}
