import { createContext, useContext } from "react";

export const FavoritesContext = createContext({ isTenant: false, savedIds: new Set(), toggle: async () => {} });

export function useFavorites() {
  return useContext(FavoritesContext);
}