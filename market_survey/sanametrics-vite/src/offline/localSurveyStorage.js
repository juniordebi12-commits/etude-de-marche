
 // src/offline/localSurveyStorage.js

const STORAGE_KEY = "sana_offline_responses_v1";

function loadAll() {
  const raw = localStorage.getItem(STORAGE_KEY);

  if (!raw) return [];

  const data = JSON.parse(raw);

  if (!Array.isArray(data)) {
    throw new Error("Stockage local invalide.");
  }

  return data;
}

function saveAll(list) {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(list)
  );
}

export function upsertLocalInterview(payload) {
  if (!payload.client_uuid) {
    throw new Error("Identifiant d'interview manquant.");
  }

  const list = loadAll();

  const idx = list.findIndex(
    (i) => i.client_uuid === payload.client_uuid
  );

  const previous = idx === -1 ? {} : list[idx];

  const interview = {
    retry_count: 0,
    next_retry_at: null,
    sync_error: null,
    ...previous,
    ...payload,
  };

  if (payload.status === "pending") {
    interview.retry_count = 0;
    interview.next_retry_at = null;
    interview.sync_error = null;
  }

  if (idx === -1) {
    list.push(interview);
  } else {
    list[idx] = interview;
  }

  saveAll(list);

  return interview;
}

export function getLocalInterview(client_uuid) {
  return (
    loadAll().find(
      (i) => i.client_uuid === client_uuid
    ) || null
  );
}

export function listLocalInterviews() {
  return loadAll();
}

export function listPendingInterviews() {
  const now = Date.now();

  return loadAll().filter((i) => {
    if (i.status === "pending") return true;

    if (i.status === "error") {
      return (
        !i.next_retry_at ||
        new Date(i.next_retry_at).getTime() <= now
      );
    }

    return false;
  });
}

export function listBlockedInterviews() {
  return loadAll().filter(
    (i) => i.status === "blocked"
  );
}

function updateInterview(client_uuid, changes) {
  const list = loadAll();

  const idx = list.findIndex(
    (i) => i.client_uuid === client_uuid
  );

  if (idx === -1) return null;

  list[idx] = {
    ...list[idx],
    ...changes,
  };

  saveAll(list);

  return list[idx];
}

// Synchronisation réussie.
// Le nom de l'enquêteur provient du serveur.
export function markSynced(client_uuid, interviewerName) {
  return updateInterview(client_uuid, {
    status: "synced",
    interviewer_name: interviewerName || "",
    sync_error: null,
    retry_count: 0,
    next_retry_at: null,
    synced_at: new Date().toISOString(),
  });
}

// Erreur temporaire : nouvelle tentative automatique.
export function markError(client_uuid, errorText) {
  const interview = getLocalInterview(client_uuid);

  if (!interview) return null;

  const retryCount = (interview.retry_count || 0) + 1;

  // Délai progressif : 30 secondes à 30 minutes.
  const delay = Math.min(
    30000 * Math.pow(2, Math.min(retryCount - 1, 10)),
    1800000
  );

  return updateInterview(client_uuid, {
    status: "error",
    sync_error: String(errorText),
    retry_count: retryCount,
    next_retry_at: new Date(
      Date.now() + delay
    ).toISOString(),
  });
}

// Erreur permanente : conservation des réponses locales.
export function markBlocked(client_uuid, errorText) {
  return updateInterview(client_uuid, {
    status: "blocked",
    sync_error: String(errorText),
    next_retry_at: null,
  });
}

// Nouvelle tentative manuelle.
export function retryInterview(client_uuid) {
  return updateInterview(client_uuid, {
    status: "pending",
    retry_count: 0,
    next_retry_at: null,
    sync_error: null,
  });
}
