import { ProtectedImage } from "./items/ProtectedImage";
import { Heart, ShoppingCart } from "lucide-react";
import type { MarketplaceItem } from "../types";

interface MarketplaceCardProps {
  item: MarketplaceItem;
}

/** Displays a compact marketplace listing card. */
export function MarketplaceCard({ item }: MarketplaceCardProps) {
  return (
    <div className="bg-white rounded-2xl shadow-sm overflow-hidden hover:shadow-md transition-shadow">
      <div className="relative aspect-[3/4]">
        <ProtectedImage loading="lazy" decoding="async"
          src={item.image}
          alt={item.name}
          className="w-full h-full object-cover"
        />
        <button className="absolute top-2 right-2 w-8 h-8 bg-white/90 backdrop-blur-sm rounded-full flex items-center justify-center hover:bg-white transition-colors">
          <Heart
            className={`w-4 h-4 ${
              item.isFavorite ? "fill-red-500 text-red-500" : "text-gray-600"
            }`}
          />
        </button>
        <div className="absolute bottom-2 left-2 bg-[#7FB685] px-2 py-1 rounded-lg">
          <span className="text-white font-bold text-sm">${item.price}</span>
        </div>
      </div>
      <div className="p-3">
        <h3 className="font-semibold text-gray-900 text-sm truncate">{item.name}</h3>
        <div className="flex items-center justify-between mt-1">
          <span className="text-xs text-gray-500">{item.category}</span>
          {item.brand && (
            <span className="text-xs text-gray-400">{item.brand}</span>
          )}
        </div>
        <div className="flex items-center justify-between mt-2">
          <span className="text-xs text-gray-500">by {item.seller}</span>
          <button className="w-7 h-7 bg-[#7FB685] rounded-lg flex items-center justify-center hover:bg-[#6FA575] transition-colors">
            <ShoppingCart className="w-4 h-4 text-white" />
          </button>
        </div>
      </div>
    </div>
  );
}
