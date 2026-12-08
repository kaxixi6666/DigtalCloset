import { lazy, Suspense } from "react";
import { createBrowserRouter, Navigate, Outlet } from "react-router";
import { Root } from "./components/Root";
import { LoginScreen } from "./components/screens/LoginScreen";
import { RegisterScreen } from "./components/screens/RegisterScreen";
import { hasAuthSession } from "./auth";
import { AccountDataGate } from "./components/auth/AccountDataGate";
import { EntryRedirect } from "./components/auth/EntryRedirect";
import { ChunkLoadRecovery } from "./components/auth/ChunkLoadRecovery";
import { ScopeDataGate } from "./components/auth/ScopeDataGate";

const ClosetScreen = lazy(() => import("./components/screens/ClosetScreen").then((module) => ({ default: module.ClosetScreen })));
const OutfitScreen = lazy(() => import("./components/screens/OutfitScreen").then((module) => ({ default: module.OutfitScreen })));
const MarketplaceScreen = lazy(() => import("./components/screens/MarketplaceScreen").then((module) => ({ default: module.MarketplaceScreen })));
const FavoritesScreen = lazy(() => import("./components/screens/FavoritesScreen").then((module) => ({ default: module.FavoritesScreen })));
const ProfileScreen = lazy(() => import("./components/screens/ProfileScreen").then((module) => ({ default: module.ProfileScreen })));
const ItemDetailScreen = lazy(() => import("./components/screens/ItemDetailScreen").then((module) => ({ default: module.ItemDetailScreen })));
const AddItemScreen = lazy(() => import("./components/screens/AddItemScreen").then((module) => ({ default: module.AddItemScreen })));
const ChatScreen = lazy(() => import("./components/screens/ChatScreen").then((module) => ({ default: module.ChatScreen })));
const SettingsScreen = lazy(() => import("./components/screens/SettingsScreen").then((module) => ({ default: module.SettingsScreen })));
const PremiumScreen = lazy(() => import("./components/screens/PremiumScreen").then((module) => ({ default: module.PremiumScreen })));
const MarketplaceDetailScreen = lazy(() => import("./components/screens/MarketplaceDetailScreen").then((module) => ({ default: module.MarketplaceDetailScreen })));
const ProfileEditScreen = lazy(() => import("./components/screens/ProfileEditScreen").then((module) => ({ default: module.ProfileEditScreen })));

const viteBaseUrl = import.meta.env.BASE_URL;
const routerBasename = viteBaseUrl.startsWith(".") ? "/" : viteBaseUrl;

/** Protects app routes; every completed login starts at the profile. */
function RequireAuth() {
  if (!hasAuthSession()) {
    return <Navigate to="/login" replace />;
  }
  return <AccountDataGate><Suspense fallback={null}><Outlet /></Suspense></AccountDataGate>;
}

export const router = createBrowserRouter([
  {
    path: "/",
    Component: EntryRedirect,
  },
  {
    Component: RequireAuth,
    errorElement: <ChunkLoadRecovery />,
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
        element: <ScopeDataGate><ItemDetailScreen /></ScopeDataGate>,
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
