
// src/api/authSession.js

export const API_BASE = (
  import.meta.env.DEV
    ? (
        import.meta.env.VITE_API_BASE ||
        "http://127.0.0.1:8000"
      )
    : window.location.origin
).replace(/\/+$/, "");

const ACCESS_KEY = "sana_access";
const REFRESH_KEY = "sana_refresh";
const USER_KEY = "sana_user";

const listeners = new Set();

let refreshPromise = null;
let sessionVersion = 0;


// ==============================
// Lecture de la session
// ==============================

export function getAccessToken() {
  return localStorage.getItem(ACCESS_KEY);
}

export function getRefreshToken() {
  return localStorage.getItem(REFRESH_KEY);
}

export function getStoredUser() {
  try {
    const value = localStorage.getItem(USER_KEY);
    return value ? JSON.parse(value) : null;
  } catch {
    localStorage.removeItem(USER_KEY);
    return null;
  }
}

export function getSession() {
  return {
    access: getAccessToken(),
    refresh: getRefreshToken(),
    user: getStoredUser(),
  };
}


// ==============================
// Synchronisation de la session
// ==============================

function notifyListeners() {
  const session = getSession();

  listeners.forEach((listener) => {
    listener(session);
  });
}

export function subscribeSession(listener) {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}


// ==============================
// Enregistrement des tokens
// ==============================

export function saveTokens(access, refresh) {
  if (access) {
    localStorage.setItem(ACCESS_KEY, access);
  }

  if (refresh) {
    localStorage.setItem(REFRESH_KEY, refresh);
  }

  notifyListeners();
}

export function saveUser(user) {
  if (user) {
    localStorage.setItem(
      USER_KEY,
      JSON.stringify(user)
    );
  } else {
    localStorage.removeItem(USER_KEY);
  }

  notifyListeners();
}

export function startSession(access, refresh) {
  sessionVersion += 1;

  localStorage.removeItem(USER_KEY);
  localStorage.setItem(ACCESS_KEY, access);
  localStorage.setItem(REFRESH_KEY, refresh);

  notifyListeners();
}


// ==============================
// Suppression de la session
// ==============================

export function clearSession() {
  sessionVersion += 1;

  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
  localStorage.removeItem(USER_KEY);

  notifyListeners();
}


// ==============================
// Expiration du JWT
// ==============================

export function isTokenExpired(
  token,
  marginSeconds = 30
) {
  if (!token) return true;

  try {
    const payload = token.split(".")[1];

    const base64 = payload
      .replace(/-/g, "+")
      .replace(/_/g, "/");

    const decoded = JSON.parse(atob(base64));

    if (!Number.isFinite(decoded.exp)) {
      return true;
    }

    const now = Math.floor(Date.now() / 1000);

    return decoded.exp <= now + marginSeconds;

  } catch {
    return true;
  }
}


// ==============================
// Renouvellement unique du JWT
// ==============================

async function refreshAccessTokenInternal() {
  const version = sessionVersion;
  const refresh = getRefreshToken();

  if (!refresh) {
    clearSession();
    return null;
  }

  if (
    refreshPromise &&
    refreshPromise.version === version &&
    refreshPromise.refresh === refresh
  ) {
    return refreshPromise.promise;
  }

  const operation = {
    version,
    refresh,
    promise: null,
  };

  const isCurrentSession = () =>
    sessionVersion === version &&
    getRefreshToken() === refresh;

  operation.promise = (async () => {
    try {
      const response = await fetch(
        `${API_BASE}/api/auth/token/refresh/`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ refresh }),
        }
      );

      if (!isCurrentSession()) {
        return null;
      }

      if (
        response.status === 401 ||
        response.status === 400
      ) {
        clearSession();
        return null;
      }

      if (!response.ok) {
        throw new Error(
          "Renouvellement temporairement indisponible."
        );
      }

      const data = await response.json();

      if (!isCurrentSession()) {
        return null;
      }

      if (!data.access) {
        throw new Error(
          "Réponse de renouvellement invalide."
        );
      }

      saveTokens(
        data.access,
        data.refresh || refresh
      );

      return data.access;

    } finally {
      if (refreshPromise === operation) {
        refreshPromise = null;
      }
    }
  })();

  refreshPromise = operation;

  return operation.promise;
}

export async function refreshAccessToken() {
  const initialAccess = getAccessToken();
  const initialRefresh = getRefreshToken();

  const renew = async () => {
    const currentAccess = getAccessToken();
    const currentRefresh = getRefreshToken();

    if (!currentRefresh) {
      return null;
    }

    if (currentRefresh !== initialRefresh) {
      if (
        currentAccess &&
        currentAccess !== initialAccess &&
        !isTokenExpired(currentAccess)
      ) {
        return currentAccess;
      }

      return null;
    }

    if (
      currentAccess &&
      currentAccess !== initialAccess &&
      !isTokenExpired(currentAccess)
    ) {
      return currentAccess;
    }

    return refreshAccessTokenInternal();
  };

  if (navigator.locks?.request) {
    return navigator.locks.request(
      "sanametric-auth-refresh",
      renew
    );
  }

  return renew();
}


// ==============================
// Access token utilisable
// ==============================

export async function getValidAccessToken() {
  const access = getAccessToken();

  if (access && !isTokenExpired(access)) {
    return access;
  }

  if (getRefreshToken()) {
    return refreshAccessToken();
  }

  return null;
}


// ==============================
// Déconnexion serveur
// ==============================

export async function logoutSession() {
  const pending = refreshPromise;
  const version = sessionVersion;

  if (pending) {
    try {
      await pending.promise;
    } catch {
      // La déconnexion locale reste possible.
    }
  }

  if (version !== sessionVersion) {
    return;
  }

  const refresh = getRefreshToken();

  clearSession();

  if (!refresh) return;

  const response = await fetch(
    `${API_BASE}/api/auth/logout/`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ refresh }),
    }
  );

  if (!response.ok) {
    throw new Error(
      "La session locale est fermée, mais la révocation serveur n'a pas été confirmée."
    );
  }
}


// ==============================
// Synchronisation entre onglets
// ==============================

window.addEventListener("storage", (event) => {
  if (
    event.key === null ||
    [ACCESS_KEY, REFRESH_KEY, USER_KEY]
      .includes(event.key)
  ) {
    if (
      event.key === null ||
      event.key === REFRESH_KEY
    ) {
      sessionVersion += 1;
    }

    notifyListeners();
  }
});
