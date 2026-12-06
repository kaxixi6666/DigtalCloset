import { RouterProvider } from "react-router";
import { router } from "./routes";
import { AppDataProvider } from "./app-data";
import { I18nProvider } from "./i18n";
import { Toaster } from "sonner";

/** Mounts the app providers, router, and shared toast container. */
export default function App() {
  return (
    <I18nProvider>
      <AppDataProvider>
        <RouterProvider router={router} />
        <Toaster position="top-center" richColors />
      </AppDataProvider>
    </I18nProvider>
  );
}
