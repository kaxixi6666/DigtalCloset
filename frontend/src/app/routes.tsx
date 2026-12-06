import { createBrowserRouter, Navigate, Outlet, useLocation } from "react-router";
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

const viteBaseUrl = import.meta.env.BASE_URL;
const routerBasename = viteBaseUrl.startsWith(".") ? "/" : viteBaseUrl;

/** Redirects the index route to the signed-in profile or login screen. */
function AuthRedirect() {
  return <Navigate to={hasAuthSession() ? "/profile" : "/login"} replace />;
}

/** Protects app routes and preserves the attempted URL for login redirects. */
function RequireAuth() {
  const location = useLocation();

  if (!hasAuthSession()) {
    // Preserve the full attempted location so login can return to the same route.
    const from = `${location.pathname}${location.search}${location.hash}`;
    return <Navigate to="/login" replace state={{ from }} />;
  }

  return <AccountDataGate><Outlet /></AccountDataGate>;
}

export const router = createBrowserRouter([
  {
    path: "/",
    Component: AuthRedirect,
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
