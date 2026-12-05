
// src/offline/syncService.js

import { API_BASE } from "../api/authSession";

import {
  listPendingInterviews,
  getLocalInterview,
  markSynced,
  markError,
  markBlocked,
} from "./localSurveyStorage";

let syncPromise = null;

class SyncError extends Error {
  constructor(message, status = 0, code = null) {
    super(message);
    this.name = "SyncError";
    this.status = status;
    this.code = code;
  }
}

async function syncOne(interview) {
  if (!interview.public_id) {
  throw new SyncError(
    "Ancienne interview sans UUID public. Récupération nécessaire.",
    400,
    "MISSING_PUBLIC_ID"
  );
}
  const controller = new AbortController();

  const timeout = setTimeout(
    () => controller.abort(),
    20000
  );

  try {
    const response = await fetch(
      `${API_BASE}/api/mobile/sync/`,
      {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
        },

        signal: controller.signal,

        body: JSON.stringify({
          client_uuid: interview.client_uuid,
          public_id: interview.public_id,

...(interview.survey_id != null
  ? { survey_id: interview.survey_id }
  : {}),
          participant_name:
            interview.participant_name || "",
          updated_at_local:
            interview.updated_at_local,
          device_id:
            interview.device_id || "web-browser",
          app_version:
            interview.app_version || "web-1.0",
          answers: interview.answers,
        }),
        credentials: "omit",
      }
    );

    const raw = await response.text();

    let data;

    try {
      data = JSON.parse(raw);
    } catch {
      data = null;
    }

    if (!response.ok) {
      const code = Array.isArray(data?.code)
        ? data.code[0]
        : data?.code;

      throw new SyncError(
        data?.detail || raw || "Erreur serveur",
        response.status,
        code
      );
    }

    if (
      !data ||
      data.client_uuid !== interview.client_uuid ||
      !["SYNC_SUCCESS", "ALREADY_SYNCED"].includes(data.code)
    ) {
      throw new SyncError(
        "Confirmation de synchronisation invalide."
      );
    }

    return data;

  } finally {
    clearTimeout(timeout);
  }
}

function isPermanentError(error) {
  const permanentCodes = [
    "SURVEY_NOT_FOUND",
    "INVALID_ANSWERS",
    "INVALID_QUESTION",
    "INVALID_CHOICES",
    "UUID_CONFLICT",
    "FORBIDDEN",
  ];

  return (
    permanentCodes.includes(error.code) ||
    [400, 403, 404, 410, 422].includes(error.status)
  );
}

function isSameVersion(interview) {
  const current = getLocalInterview(
    interview.client_uuid
  );

  return (
    current &&
    current.updated_at_local ===
      interview.updated_at_local &&
    ["pending", "error"].includes(current.status)
  );
}

async function processQueue() {
  if (!navigator.onLine) return;

  const pending = listPendingInterviews();

  for (const interview of pending) {
    if (!navigator.onLine) break;

    if (!isSameVersion(interview)) continue;

    try {
      const result = await syncOne(interview);

if (isSameVersion(interview)) {
  markSynced(
    interview.client_uuid,
    result.interviewer_assigned
  );
}
    } catch (error) {
      if (!isSameVersion(interview)) continue;

      const message =
        error.name === "AbortError"
          ? "Délai de connexion dépassé."
          : error.message || "Erreur de synchronisation.";

      if (isPermanentError(error)) {
        markBlocked(
          interview.client_uuid,
          message
        );
      } else {
        markError(
          interview.client_uuid,
          message
        );
      }
    }
  }
}

export function runSync() {
  if (syncPromise) return syncPromise;

  syncPromise = processQueue()
    .catch((error) => {
      console.error(
        "Erreur du service de synchronisation",
        error
      );
    })
    .finally(() => {
      syncPromise = null;
    });

  return syncPromise;
}

export function setupOnlineSyncListener() {
  window.addEventListener("online", runSync);

  const interval = setInterval(() => {
    if (navigator.onLine) {
      runSync();
    }
  }, 30000);

  return () => {
    window.removeEventListener("online", runSync);
    clearInterval(interval);
  };
}
