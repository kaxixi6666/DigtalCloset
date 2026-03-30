import { createBrowserRouter } from "react-router";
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
import { LoginScreen } from "./components/screens/LoginScreen";
import { RegisterScreen } from "./components/screens/RegisterScreen";

export const router = createBrowserRouter([
  {
    path: "/",
    Component: Root,
    children: [
      { index: true, Component: ClosetScreen },
      { path: "outfit", Component: OutfitScreen },
      { path: "marketplace", Component: MarketplaceScreen },
      { path: "favorites", Component: FavoritesScreen },
      { path: "profile", Component: ProfileScreen },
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
    path: "/login",
    Component: LoginScreen,
  },
  {
    path: "/register",
    Component: RegisterScreen,
  },
]);
