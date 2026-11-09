import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "./useAuth";
import { FavoritesContext } from "./useFavorites";
import { addFavorite, getFavoriteIds, removeFavorite } from "../services/tenantApi";

const NONE = new Set();

// Loads the saved property IDs once so every listing card can show a filled heart.
export function FavoritesProvider({ children }) {
  const { isAuthenticated, user } = useAuth();
  const isTenant = isAuthenticated && String(user?.role).toUpperCase() === "TENANT";
  const [ids, setIds] = useState(NONE);

  useEffect(() => {
    if (!isTenant) return;
    let active = true;
    getFavoriteIds()
      .then((list) => active && setIds(new Set(list)))
      .catch(() => {});
    return () => { active = false; };
  }, [isTenant]);

  const toggle = useCallback(async (propertyId) => {
    const wasSaved = ids.has(propertyId);
    const update = (saved) => setIds((prev) => {
      const next = new Set(prev);
      if (saved) next.add(propertyId); else next.delete(propertyId);
      return next;
    });
    update(!wasSaved); // optimistic
    try {
      await (wasSaved ? removeFavorite(propertyId) : addFavorite(propertyId));
    } catch (error) {
      update(wasSaved); // roll back
      throw error;
    }
  }, [ids]);

  const value = useMemo(
    () => ({ isTenant, savedIds: isTenant ? ids : NONE, toggle }),
    [isTenant, ids, toggle],
  );
  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
}
