
// src/api/useAuth.jsx

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from "react";

import { apiGet, apiPost } from "./useApi";

import {
  API_BASE,
  getSession,
  getAccessToken,
  getRefreshToken,
  getValidAccessToken,
  refreshAccessToken,
  subscribeSession,
  startSession,
  saveUser,
  clearSession,
  logoutSession,
} from "./authSession";


const AuthContext = createContext(null);


// ==============================
// Gestion des administrateurs
// ==============================

function computeIsAdminFromUser(user) {
  if (!user) return false;

  return (
    user.is_admin === true ||
    user.is_staff === true ||
    user.is_superuser === true
  );
}


// ==============================
// Auth Provider
// ==============================

export function AuthProvider({ children }) {
  const [session, setSession] = useState(getSession);
  const [loading, setLoading] = useState(true);

  const { access, refresh, user } = session;


  // ==============================
  // Synchronisation de la session
  // ==============================

  useEffect(() => {
    const unsubscribe = subscribeSession(setSession);

    setSession(getSession());

    return unsubscribe;
  }, []);


  // ==============================
  // Actualisation du profil
  // ==============================

  const refreshMe = useCallback(async () => {
    const currentRefresh = getRefreshToken();

    try {
      const token = await getValidAccessToken();

      if (!token) return null;

      const activeRefresh = getRefreshToken();

      const data = await apiGet(
        "/api/auth/me/",
        token
      );

      // Évite d'enregistrer un profil après
      // une déconnexion ou un changement de session.
      if (
        !getAccessToken() ||
        getRefreshToken() !== activeRefresh
      ) {
        return null;
      }

      const updatedUser = {
        ...data,
        isAdmin: computeIsAdminFromUser(data),
      };

      saveUser(updatedUser);

      return updatedUser;

    } catch (error) {
      if (
        error.status === 401 &&
        getRefreshToken() === currentRefresh
      ) {
        clearSession();
      }

      return null;
    }
  }, []);


  // ==============================
  // Initialisation de la session
  // ==============================

  useEffect(() => {
    let cancelled = false;

    async function initialize() {
      try {
        if (
          getAccessToken() ||
          getRefreshToken()
        ) {
          await refreshMe();
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    initialize();

    return () => {
      cancelled = true;
    };
  }, [refreshMe]);


  // ==============================
  // Connexion
  // ==============================

  const login = useCallback(
    async (identifier, password) => {
      try {
        const data = await apiPost(
          "/api/auth/token/",
          {
            username: identifier.trim(),
            password,
          }
        );

        if (!data?.access || !data?.refresh) {
          throw new Error(
            "Réponse d'authentification invalide."
          );
        }

        startSession(
          data.access,
          data.refresh
        );

        const profile = await refreshMe();

        if (!profile) {
          clearSession();

          return {
            ok: false,
            error: "Impossible de récupérer le profil.",
          };
        }

        return {
          ok: true,
          user: profile,
        };

      } catch (error) {
  return {
    ok: false,
    error:
      error.message ||
      "Impossible de se connecter.",
    errors: error.payload || null,
    status: error.status || null,
  };
}
    },
    [refreshMe]
  );


  // ==============================
  // Inscription
  // ==============================

  const register = useCallback(
    async (username, password, email) => {
      try {
        const data = await apiPost(
          "/api/auth/register/",
          {
            username: username.trim(),
            password,
            email: email.trim().toLowerCase(),
          }
        );

        return {
          ok: true,
          data,
        };

      } catch (error) {
  return {
    ok: false,
    error:
      error.message ||
      "Impossible de créer le compte.",
    errors: error.payload || null,
    status: error.status || null,
  };
}
    },
    []
  );


  // ==============================
  // Déconnexion
  // ==============================

  const logout = useCallback(async () => {
    try {
      await logoutSession();

      return { ok: true };

    } catch (error) {
      return {
        ok: false,
        error: error.message,
      };
    }
  }, []);


  // ==============================
  // Renouvellement des tokens
  // ==============================

  const refreshTokens = useCallback(async () => {
    try {
      return await refreshAccessToken();
    } catch {
      return null;
    }
  }, []);


  // ==============================
  // Compatibilité avec fetch()
  // ==============================

  const fetchWithAutoRefresh = useCallback(
    async (url, options = {}) => {
      const target = new URL(url, API_BASE);

      if (
        target.origin !== new URL(API_BASE).origin
      ) {
        throw new Error(
          "Destination API non autorisée."
        );
      }

      const token = await getValidAccessToken();
      const headers = new Headers(options.headers);

      if (token) {
        headers.set(
          "Authorization",
          `Bearer ${token}`
        );
      } else {
        headers.delete("Authorization");
      }

      let response = await fetch(target.href, {
        ...options,
        headers,
      });

      if (
        response.status === 401 &&
        getRefreshToken()
      ) {
        const currentAccess = getAccessToken();

        const newToken =
          currentAccess && currentAccess !== token
            ? await getValidAccessToken()
            : await refreshAccessToken();

        if (newToken) {
          headers.set(
            "Authorization",
            `Bearer ${newToken}`
          );

          response = await fetch(target.href, {
            ...options,
            headers,
          });
        }
      }

      return response;
    },
    []
  );


  // ==============================
  // Mise à jour du profil
  // ==============================

  const setUser = useCallback((value) => {
    const previousUser = getSession().user;

    const nextUser =
      typeof value === "function"
        ? value(previousUser)
        : value;

    saveUser(nextUser);
  }, []);


  // ==============================
  // États publics
  // ==============================

  const isAuthenticated = Boolean(
    access && user
  );

  const isAdmin =
    isAuthenticated &&
    computeIsAdminFromUser(user);


  return (
    <AuthContext.Provider
      value={{
        access,
        refresh,
        user,
        setUser,
        login,
        logout,
        register,
        isAuthenticated,
        isAdmin,
        loading,
        refreshMe,
        refreshTokens,
        fetchWithAutoRefresh,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}


// ==============================
// Hook d'authentification
// ==============================

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useAuth doit être utilisé dans AuthProvider."
    );
  }

  return context;
}

export default useAuth;
