
// src/api/useApi.js

import {
  API_BASE,
  getAccessToken,
  getValidAccessToken,
  refreshAccessToken,
  getRefreshToken,
} from "./authSession";

export { API_BASE };


// ==============================
// Endpoints publics d'authentification
// ==============================

const PUBLIC_AUTH_PATHS = new Set([
  "/api/auth/token/",
  "/api/auth/register/",
  "/api/auth/token/refresh/",
  "/api/auth/logout/",
  "/api/auth/password/reset/",
  "/api/auth/password/reset/confirm/",
  "/api/auth/email/verify/",
  "/api/auth/google/",
]);


// ==============================
// Requête HTTP brute
// ==============================

async function rawFetch(
  path,
  {
    method = "GET",
    headers = {},
    body = null,
  } = {}
) {
  return fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body,
  });
}


// ==============================
// Lecture de la réponse
// ==============================

async function parseResponse(response) {
  if (response.status === 204) {
    return null;
  }

  const text = await response.text();

  if (!text) return null;

  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}


// ==============================
// Gestion des erreurs API
// ==============================

function createApiError(response, payload) {
  let message = `Erreur HTTP ${response.status}`;

  if (typeof payload?.detail === "string") {
    message = payload.detail;
  } else if (typeof payload?.message === "string") {
    message = payload.message;
  } else if (typeof payload?.error === "string") {
    message = payload.error;
  } else if (payload && typeof payload === "object") {
    const firstError = Object.values(payload)[0];

    if (Array.isArray(firstError)) {
      message = firstError.join(" ");
    } else if (typeof firstError === "string") {
      message = firstError;
    }
  }

  if (payload?.code === "token_not_valid") {
  message =
    "Votre session a expiré. Veuillez vous reconnecter.";
}

  const error = new Error(message);

  error.status = response.status;
  error.payload = payload;

  return error;
}


// ==============================
// Gestionnaire central des requêtes
// ==============================

async function request(
  path,
  {
    method = "GET",
    token = null,
    body = null,
    raw = false,
    retry = true,
  } = {}
) {
  const cleanPath = path.split("?")[0];
  const isPublicAuth = PUBLIC_AUTH_PATHS.has(cleanPath);

  let access = null;

  if (!isPublicAuth) {
    access = await getValidAccessToken();
  }

  const headers = {};

  if (!raw) {
    headers["Content-Type"] = "application/json";
  }

  if (access) {
    headers.Authorization = `Bearer ${access}`;
  }

  const preparedBody =
    body === null
      ? null
      : raw
        ? body
        : JSON.stringify(body);

  let response = await rawFetch(path, {
    method,
    headers,
    body: preparedBody,
  });

  // Renouvellement après un refus d'authentification.
  if (
    response.status === 401 &&
    retry &&
    !isPublicAuth &&
    getRefreshToken()
  ) {
    const currentAccess = getAccessToken();

    // Une autre requête a peut-être déjà
    // renouvelé le token.
    const newAccess =
      currentAccess && currentAccess !== access
        ? await getValidAccessToken()
        : await refreshAccessToken();

    if (newAccess) {
      headers.Authorization = `Bearer ${newAccess}`;

      response = await rawFetch(path, {
        method,
        headers,
        body: preparedBody,
      });
    }
  }

  const payload = await parseResponse(response);

  if (!response.ok) {
    throw createApiError(response, payload);
  }

  return payload;
}


// ==============================
// Méthodes publiques
// ==============================

export function apiGet(path, token = null) {
  return request(path, {
    method: "GET",
    token,
  });
}

export function apiPost(
  path,
  body,
  token = null,
  raw = false
) {
  return request(path, {
    method: "POST",
    token,
    body,
    raw,
  });
}

export function apiPut(
  path,
  body,
  token = null,
  raw = false
) {
  return request(path, {
    method: "PUT",
    token,
    body,
    raw,
  });
}

export function apiPatch(path, body, token = null) {
  return request(path, {
    method: "PATCH",
    token,
    body,
  });
}

export function apiDelete(path, token = null) {
  return request(path, {
    method: "DELETE",
    token,
  });
}


export default {
  apiGet,
  apiPost,
  apiPut,
  apiPatch,
  apiDelete,
};
