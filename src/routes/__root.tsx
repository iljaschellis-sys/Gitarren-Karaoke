import { createRootRoute, Outlet } from "@tanstack/react-router";
import { AuthProvider } from "@/lib/auth/provider";
import { I18nProvider } from "@/lib/i18n";
import { ThemeProvider } from "@/lib/theme";
import { PreviewHostBridge } from "@/components/preview-host-bridge";

export const Route = createRootRoute({
  component: () => (
    <>
      <PreviewHostBridge />
      <AuthProvider>
        <ThemeProvider>
          <I18nProvider>
            <Outlet />
          </I18nProvider>
        </ThemeProvider>
      </AuthProvider>
    </>
  ),
});
