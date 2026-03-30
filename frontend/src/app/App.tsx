import { RouterProvider } from "react-router";
import { router } from "./routes";
import { AppDataProvider } from "./app-data";
import { I18nProvider } from "./i18n";

export default function App() {
  return (
    <I18nProvider>
      <AppDataProvider>
        <RouterProvider router={router} />
      </AppDataProvider>
    </I18nProvider>
  );
}
