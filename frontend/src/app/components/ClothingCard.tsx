import { ProtectedImage } from "./items/ProtectedImage";
import { useState, useRef } from "react";
import { useNavigate } from "react-router";
import { Heart } from "lucide-react";
import type { ClosetItem as ClothingItem } from "../types";

interface ClothingCardProps {
  item: ClothingItem;
  onDelete: (id: string) => void;
}

/** Displays a closet item card with detail navigation and long-press delete controls. */
export function ClothingCard({ item, onDelete }: ClothingCardProps) {
  const navigate = useNavigate();
  const [showDeleteMenu, setShowDeleteMenu] = useState(false);
  const longPressTimer = useRef<number | null>(null);

  const handleTouchStart = () => {
    // Long press exposes delete without interfering with normal tap navigation.
    longPressTimer.current = window.setTimeout(() => {
      setShowDeleteMenu(true);
    }, 500);
  };

  const handleTouchEnd = () => {
    if (longPressTimer.current) {
      window.clearTimeout(longPressTimer.current);
    }
  };

  const handleClick = () => {
    // When the delete menu is visible, taps are reserved for that menu.
    if (!showDeleteMenu) {
      navigate(`/item/${item.id}`);
    }
  };

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    onDelete(item.id);
    setShowDeleteMenu(false);
  };

  return (
    <>
      <div
        className="bg-white rounded-2xl shadow-sm overflow-hidden hover:shadow-md transition-shadow cursor-pointer relative"
        onClick={handleClick}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onMouseDown={handleTouchStart}
        onMouseUp={handleTouchEnd}
        onMouseLeave={handleTouchEnd}
      >
        <div className="relative aspect-[3/4]">
          <ProtectedImage loading="lazy" decoding="async"
            src={item.image}
            alt={item.name}
            className="w-full h-full object-cover"
          />
          
          {/* Season Badge */}
          {item.season && (
            <div className="absolute top-2 left-2 bg-white/90 backdrop-blur-sm px-2 py-1 rounded-lg">
              <span className="text-xs font-medium text-gray-700">{item.season}</span>
            </div>
          )}

          {/* Favorite Button */}
          <button 
            className="absolute top-2 right-2 w-8 h-8 bg-white/90 backdrop-blur-sm rounded-full flex items-center justify-center hover:bg-white transition-colors"
            onClick={(e) => e.stopPropagation()}
          >
            <Heart
              className={`w-4 h-4 ${
                item.isFavorite ? "fill-red-500 text-red-500" : "text-gray-600"
              }`}
            />
          </button>

          {/* Category Tag */}
          <div className="absolute bottom-2 left-2 bg-gray-900/80 backdrop-blur-sm px-3 py-1 rounded-full">
            <span className="text-xs font-medium text-white">{item.category}</span>
          </div>
        </div>

        <div className="p-3">
          <h3 className="font-semibold text-gray-900 text-sm truncate">{item.name}</h3>
          <div className="flex items-center justify-between mt-1">
            <span className="text-xs text-gray-500">{item.color}</span>
            {item.brand && (
              <span className="text-xs text-gray-400">{item.brand}</span>
            )}
          </div>
        </div>
      </div>

      {/* Delete Confirmation Overlay */}
      {showDeleteMenu && (
        <div
          className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => setShowDeleteMenu(false)}
        >
          <div
            className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3 mb-4">
              <div className="w-16 h-20 bg-gray-100 rounded-lg overflow-hidden flex-shrink-0">
                <ProtectedImage loading="lazy" decoding="async"
                  src={item.image}
                  alt={item.name}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold text-gray-900 mb-1">{item.name}</h3>
                <p className="text-sm text-gray-500">{item.category} • {item.color}</p>
              </div>
            </div>
            
            <p className="text-sm text-gray-600 mb-6">
              Are you sure you want to delete this item from your closet?
            </p>

            <div className="flex gap-3">
              <button
                onClick={() => setShowDeleteMenu(false)}
                className="flex-1 px-4 py-3 bg-gray-100 text-gray-700 rounded-xl font-medium hover:bg-gray-200 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                className="flex-1 px-4 py-3 bg-red-500 text-white rounded-xl font-medium hover:bg-red-600 transition-colors"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
