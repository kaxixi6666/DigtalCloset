import { NavLink } from "react-router";
import { Home, Sparkles, ShoppingBag, Heart, User } from "lucide-react";
import { useI18n } from "../i18n";

export function BottomNav() {
  const { t } = useI18n();
  const navItems = [
    { to: "/closet", icon: Home, label: t("navCloset") },
    { to: "/outfit", icon: Sparkles, label: t("navOutfit") },
    { to: "/marketplace", icon: ShoppingBag, label: t("navMarketplace") },
    { to: "/favorites", icon: Heart, label: t("navFavorites") },
    { to: "/profile", icon: User, label: t("navProfile") },
  ];

  return (
    <nav className="bg-white border-t border-gray-200 py-2 px-2 shadow-[0_-2px_8px_rgba(0,0,0,0.04)]">
      <div className="flex items-center justify-around max-w-[480px] mx-auto">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === "/closet"}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center py-2 px-3 rounded-xl transition-all ${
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
                <span className="text-xs font-medium">{item.label}</span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
