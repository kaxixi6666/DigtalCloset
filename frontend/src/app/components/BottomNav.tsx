import { NavLink } from "react-router";
import { Home, Sparkles, ShoppingBag, Heart, User, MessageCircle, Settings, Shirt } from "lucide-react";
import { useI18n } from "../i18n";

/** Renders the main tab navigation with localized labels. */
export function BottomNav() {
  const { t } = useI18n();
  const navItems = [
    { to: "/closet", icon: Home, label: t("navCloset") },
    { to: "/outfit", icon: Sparkles, label: t("navOutfit") },
    { to: "/marketplace", icon: ShoppingBag, label: t("navMarketplace") },
    { to: "/favorites", icon: Heart, label: t("navFavorites") },
    { to: "/chat", icon: MessageCircle, label: t("chatTitle"), desktop: true },
    { to: "/settings", icon: Settings, label: t("settingsTitle"), desktop: true },
    { to: "/profile", icon: User, label: t("navProfile") },
  ];

  return (
    <nav className="app-nav bg-white border-t border-gray-200 py-2 px-2 shadow-[0_-2px_8px_rgba(0,0,0,0.04)]">
      <div className="nav-brand hidden items-center gap-3">
        <Shirt aria-hidden="true" className="h-10 w-10 rounded-2xl bg-[#dcece1] p-2 text-[#355944]" />
        Closet+
      </div>
      <div className="nav-links flex items-center justify-around max-w-[480px] mx-auto">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            data-settings={item.to === "/settings" || undefined}
            to={item.to}
            end={item.to === "/closet"}
            className={({ isActive }) =>
              `${item.desktop ? "hidden" : "flex"} min-w-0 flex-1 flex-col items-center justify-center rounded-xl px-1 py-2 transition-all ${
                isActive
                  ? "text-[#7FB685]"
                  : "text-gray-500 hover:text-gray-700"
              }`
            }
          >
            {({ isActive }) => (
              <>
                <item.icon
                  className="w-6 h-6 mb-1"
                  strokeWidth={isActive ? 2.5 : 2}
                />
                <span className="line-clamp-2 min-h-[2rem] text-center text-[10px] font-medium leading-tight sm:text-xs">
                  {item.label}
                </span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
