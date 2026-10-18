import { createContext, useContext, useState } from "react";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() =>
    localStorage.getItem("smartstay_token"),
  );

  const [user, setUser] = useState(() => {
    try {
      const savedUser = localStorage.getItem("smartstay_user");
      return savedUser ? JSON.parse(savedUser) : null;
    } catch {
      return null;
    }
  });
  console.log("Auth state:", {
    tokenExists: Boolean(token),
    userExists: Boolean(user),
    isAuthenticated: Boolean(token && user),
  });

  const login = (tokenData, userData) => {
    localStorage.setItem("smartstay_token", tokenData);
    localStorage.setItem("smartstay_user", JSON.stringify(userData));

    setToken(tokenData);
    setUser(userData);
  };

  const logout = () => {
    localStorage.removeItem("smartstay_token");
    localStorage.removeItem("smartstay_user");

    setToken(null);
    setUser(null);
  };

  const value = {
    token,
    user,
    isAuthenticated: Boolean(token && user),
    login,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
