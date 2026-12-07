import { createBrowserRouter, Navigate, Outlet } from "react-router";
import { Root } from "./components/Root";
import { ClosetScreen } from "./components/screens/ClosetScreen";
import { OutfitScreen } from "./components/screens/OutfitScreen";
import { MarketplaceScreen } from "./components/screens/MarketplaceScreen";
import { FavoritesScreen } from "./components/screens/FavoritesScreen";
import { ProfileScreen } from "./components/screens/ProfileScreen";
import { ItemDetailScreen } from "./components/screens/ItemDetailScreen";
import { AddItemScreen } from "./components/screens/AddItemScreen";
import { ChatScreen } from "./components/screens/ChatScreen";
import { SettingsScreen } from "./components/screens/SettingsScreen";
import { PremiumScreen } from "./components/screens/PremiumScreen";
import { LoginScreen } from "./components/screens/LoginScreen";
import { RegisterScreen } from "./components/screens/RegisterScreen";
import { MarketplaceDetailScreen } from "./components/screens/MarketplaceDetailScreen";
import { ProfileEditScreen } from "./components/screens/ProfileEditScreen";
import { hasAuthSession } from "./auth";
import { AccountDataGate } from "./components/auth/AccountDataGate";
import { EntryRedirect } from "./components/auth/EntryRedirect";

const viteBaseUrl = import.meta.env.BASE_URL;
const routerBasename = viteBaseUrl.startsWith(".") ? "/" : viteBaseUrl;

/** Protects app routes; every completed login starts at the profile. */
function RequireAuth() {
  if (!hasAuthSession()) {
    return <Navigate to="/login" replace />;
  }
  return <AccountDataGate><Outlet /></AccountDataGate>;
}

export const router = createBrowserRouter([
  {
    path: "/",
    Component: EntryRedirect,
  },
  {
    Component: RequireAuth,
    children: [
      {
        path: "/",
        Component: Root,
        children: [
          { path: "closet", Component: ClosetScreen },
          { path: "outfit", Component: OutfitScreen },
          { path: "marketplace", Component: MarketplaceScreen },
          { path: "favorites", Component: FavoritesScreen },
          { path: "profile", Component: ProfileScreen },
          { path: "premium", Component: PremiumScreen },
          { path: "chat", Component: ChatScreen },
          { path: "settings", Component: SettingsScreen },
        ],
      },
      {
        path: "/item/:id",
        Component: ItemDetailScreen,
      },
      {
        path: "/add-item",
        Component: AddItemScreen,
      },
      {
        path: "/profile/edit",
        Component: ProfileEditScreen,
      },
      {
        path: "/marketplace/:listingId",
        Component: MarketplaceDetailScreen,
      },
    ],
  },
  {
    path: "/login",
    Component: LoginScreen,
  },
  {
    path: "/register",
    Component: RegisterScreen,
  },
], {
  basename: routerBasename,
});
