import React, { useEffect, useState, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "../api/useAuth";
import { getSurveyForCollection } from "../api/useDashboard";
import { upsertLocalInterview, getLocalInterview } from "../offline/localSurveyStorage";
import { runSync } from "../offline/syncService";
import { API_BASE } from "../api/useApi";
import * as templatesStore from "../data/templatesStore";
import templatesData from "../data/TemplatesData";

const TEMPLATE_IMAGES_FULL = {
  satisfaction: "https://images.unsplash.com/photo-1517245386807-bb43f82c33c4",
  nps: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e",
  feedback: "https://images.unsplash.com/photo-1492724441997-5dc865305da7",
  "etude-de-marche":
    "https://images.unsplash.com/photo-1454165804606-c3d57bc86b40",
  "rh-climat-social":
    "https://images.unsplash.com/photo-1521737604893-d14cc237f11d",
  "evaluation-formation":
    "https://images.unsplash.com/photo-1503676260728-1c00da094a0b",
  "inscription-evenement":
    "https://images.unsplash.com/photo-1503428593586-e225b39bddfe",
  "suivi-terrain":
    "https://images.unsplash.com/photo-1484820540004-14229fe36ca4",
  "satisfaction-employes":
    "https://images.unsplash.com/photo-1519389950473-47ba0277781c",
  "avis-produit":
    "https://images.unsplash.com/photo-1581090700227-1e37b190418e",
  "demande-support":
    "https://images.unsplash.com/photo-1521791055366-0d553872125f",
  "formulaire-contact":
    "https://images.unsplash.com/photo-1519241047957-be31d7379a5d",
  "evaluation-commerciale":
    "https://images.unsplash.com/photo-1556740738-b6a63e27c4df",
};

function normalizeImageUrl(image) {
  if (!image || typeof image !== "string") return null;

  if (image.startsWith("http://") || image.startsWith("https://")) {
    return image;
  }

  return `${API_BASE}${image}`;
}

function resolveTemplateImage(key) {
  if (!key) return null;

  const templateFromStore = templatesStore.getTemplate(String(key));
  if (templateFromStore?.image) return templateFromStore.image;

  const templateFromData = (templatesData?.TEMPLATES || []).find(
    (template) =>
      String(template.id).toLowerCase() === String(key).toLowerCase()
  );

  if (templateFromData?.image) return templateFromData.image;

  return TEMPLATE_IMAGES_FULL[String(key).toLowerCase()] || null;
}

function getSurveyCover(survey) {
  const uploadedImage = normalizeImageUrl(survey?.image);
  if (uploadedImage) return uploadedImage;

  const possibleKeys = [
    survey?.template,
    survey?.template_key,
    survey?.slug,
    survey?.type,
  ]
    .filter(Boolean)
    .map((key) => String(key).toLowerCase());

  for (const key of possibleKeys) {
    const image = resolveTemplateImage(key);
    if (image) return image;
  }

  const title = (survey?.title || "").toLowerCase();
  const description = (survey?.description || "").toLowerCase();
  const content = `${title} ${description}`;
  const titleSlug = title.replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");

  if (TEMPLATE_IMAGES_FULL[titleSlug]) {
    return TEMPLATE_IMAGES_FULL[titleSlug];
  }

  if (content.includes("satisfaction") && content.includes("client")) {
    return TEMPLATE_IMAGES_FULL.satisfaction;
  }
  if (content.includes("net promoter") || content.includes("nps")) {
    return TEMPLATE_IMAGES_FULL.nps;
  }
  if (content.includes("feedback")) {
    return TEMPLATE_IMAGES_FULL.feedback;
  }
  if (content.includes("étude") || content.includes("marché")) {
    return TEMPLATE_IMAGES_FULL["etude-de-marche"];
  }
  if (content.includes("formation")) {
    return TEMPLATE_IMAGES_FULL["evaluation-formation"];
  }
  if (content.includes("terrain")) {
    return TEMPLATE_IMAGES_FULL["suivi-terrain"];
  }
  if (content.includes("support")) {
    return TEMPLATE_IMAGES_FULL["demande-support"];
  }
  if (content.includes("contact")) {
    return TEMPLATE_IMAGES_FULL["formulaire-contact"];
  }

  return null;
}

function generateClientUUID() {
  if (window.crypto?.randomUUID) return window.crypto.randomUUID();

  const bytes = window.crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`;
}

function isQuestionVisible(question, answers) {
  const condition = question.visible_if;
  if (!condition) return true;

  const sourceAnswer = answers?.[condition.question_id];
  const operator = condition.operator || "equals";
  const target = condition.value;

  if (Array.isArray(sourceAnswer)) {
    const includesValue = sourceAnswer.map(String).includes(String(target));

    if (operator === "includes") return includesValue;
    if (operator === "not_includes") return !includesValue;

    return true;
  }

  const currentValue = sourceAnswer != null ? String(sourceAnswer) : "";
  const expectedValue = target != null ? String(target) : "";

  if (operator === "equals") return currentValue === expectedValue;
  if (operator === "not_equals") return currentValue !== expectedValue;

  return true;
}

function isEmptyAnswer(value) {
  return (
    (typeof value === "string" && !value.trim()) ||
    value == null ||
    (Array.isArray(value) && value.length === 0)
  );
}

function computeProgress(survey, answers) {
  if (!survey || !Array.isArray(survey.questions)) {
    return { answered: 0, total: 0, percent: 0 };
  }

  let total = 0;
  let answered = 0;

  for (const question of survey.questions) {
    if (!isQuestionVisible(question, answers)) continue;

    total += 1;

    if (!isEmptyAnswer(answers[question.id])) {
      answered += 1;
    }
  }

  return {
    answered,
    total,
    percent: total > 0 ? Math.round((answered * 100) / total) : 0,
  };
}

function getMaxChoices(question) {
  const limit = question?.max_choices;
  return question?.question_type === "multiple" &&
    Number.isInteger(limit) && limit > 0 ? limit : null;
}

function questionTypeHint(question) {
  const questionType = question.question_type;
  const limit = getMaxChoices(question);
  if (limit !== null) {
    return `Choix multiples · ${limit} réponse${limit > 1 ? "s" : ""} maximum`;
  }
  const hints = {
    text: "Réponse libre",
    number: "Réponse numérique",
    single: "Choisissez une réponse",
    multiple: "Plusieurs réponses possibles",
  };

  return hints[questionType] || "Réponse";
}

export default function SurveyTake() {
  const { id } = useParams();
  return <SurveyTakeForm key={id} id={id} />;
}

function SurveyTakeForm({ id }) {
  const { access } = useAuth();
  const nav = useNavigate();

  const [survey, setSurvey] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const [respondentInfo, setRespondentInfo] = useState({
    participant_name: "",
  });
  const [answers, setAnswers] = useState({});
  const [interviewStatus, setInterviewStatus] = useState("draft");
  const [clientUuid, setClientUuid] = useState(generateClientUUID);
  const [finalized, setFinalized] = useState(false);
  const [online, setOnline] = useState(navigator.onLine);
  const submitLock = useRef(false);
  const accessRef = useRef(access);
  accessRef.current = access;
  const submittedPublic = useRef(false);
  const navigated = useRef(false);

  const isPublicUser = !access;

  useEffect(() => {
    if (!id) return;

    setLoading(true);
    let cancelled = false;

    async function loadSurvey() {
      try {
        const loadedSurvey = await getSurveyForCollection(accessRef.current, id);
        if (cancelled) return;
        setSurvey(loadedSurvey || null);

        const initialAnswers = {};

        (loadedSurvey?.questions || []).forEach((question) => {
          initialAnswers[question.id] =
            question.question_type === "multiple" ? [] : "";
        });

        setAnswers(initialAnswers);
      } catch (loadError) {
        console.error("load survey", loadError);
        if (!cancelled) setError("Impossible de charger l’enquête.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadSurvey();
    return () => { cancelled = true; };
  }, [id]);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  useEffect(() => {
    if (!finalized) return;
    function checkStatus() {
      try {
        const saved = getLocalInterview(clientUuid);
        if (!saved) return;
        setInterviewStatus(saved.status);
        if (saved.status === "synced" && !navigated.current) {
          navigated.current = true;
          nav(`/s/${id}/thanks`, {
  replace: true,
  state: {
    survey: {
      public_id: survey.public_id,
      title: survey.title,
      thank_you_message: survey.thank_you_message,
      questions: survey.questions,
    },
    clientUuid: saved.client_uuid,
    answers: saved.answers,
    respondent: {
      interviewer_name: saved.interviewer_name || "",
      participant_name: saved.participant_name,
    },
    isPublic: submittedPublic.current,
  },
});
        }
      } catch {
        setError("Impossible de lire le statut de la sauvegarde locale.");
      }
    }
    checkStatus();
    const timer = setInterval(checkStatus, 1000);
    return () => clearInterval(timer);
  }, [finalized, clientUuid, id, nav, survey]);

  function buildInterviewPayload(
    status = "draft",
    currentAnswers = answers,
    currentRespondentInfo = respondentInfo
  ) {
    if (!survey) return null;

    const formattedAnswers = [];

    for (const question of survey.questions || []) {
      if (!isQuestionVisible(question, currentAnswers)) continue;

      const value = currentAnswers[question.id];

      if (isEmptyAnswer(value)) continue;

      const answer = {
        question_id: question.id,
        answer_text: "",
        selected_choices: [],
      };

      if (question.question_type === "text" || question.question_type === "number") {
        answer.answer_text = String(value);
      }

      if (question.question_type === "single") {
        const choiceId = resolveChoiceId(value, question);
        answer.selected_choices = choiceId != null ? [choiceId] : [];
      }

      if (question.question_type === "multiple") {
        const values = Array.isArray(value) ? value : [value];

        answer.selected_choices = values
          .map((item) => resolveChoiceId(item, question))
          .filter((choiceId) => choiceId != null);
      }

      formattedAnswers.push(answer);
    }

    return {
      client_uuid: clientUuid,
      public_id: survey.public_id,
      participant_name: currentRespondentInfo.participant_name || "",
      updated_at_local: new Date().toISOString(),
      device_id: "web-browser",
      app_version: "web-1.0",
      answers: formattedAnswers,
      status,
      sync_error: null,
    };
  }

  function autoSave(currentAnswers, currentRespondentInfo) {
    if (!survey) return;

    const payload = buildInterviewPayload(
      "draft",
      currentAnswers,
      currentRespondentInfo
    );

    if (!payload) return;

    try {
      upsertLocalInterview(payload);
      setInterviewStatus("draft");
      setError(null);
    } catch {
      setError("Sauvegarde locale impossible. Ne fermez pas cette page.");
    }
  }

  function handleChangeRespondent(event) {
    if (submitLock.current) return;
    const { name, value } = event.target;
    const updated = { ...respondentInfo, [name]: value };
    setRespondentInfo(updated);
    autoSave(answers, updated);
  }

  function handleChangeAnswer(questionId, value) {
    if (submitLock.current) return;
    const updated = { ...answers, [questionId]: value };
    setAnswers(updated);
    autoSave(updated, respondentInfo);
  }

  function handleToggleMultiple(questionId, choice) {
    const values = Array.isArray(answers[questionId]) ? answers[questionId] : [];
    const key = String(choice);
    const selected = values.some(v => String(v) === key);
    const question = survey?.questions?.find(q => q.id === questionId);
    const limit = getMaxChoices(question);
    if (!selected && limit !== null && values.length >= limit) return;
    handleChangeAnswer(questionId, selected
      ? values.filter(v => String(v) !== key) : [...values, key]);
  }

  function resolveChoiceId(choiceKey, question) {
    if (choiceKey == null) return null;
    if (typeof choiceKey === "number") return choiceKey;

    const numericValue = Number(choiceKey);
    if (!Number.isNaN(numericValue)) return numericValue;

    const foundChoice = (question.choices || []).find(
      (choice) =>
        String(choice.id) === String(choiceKey) ||
        String(choice.text) === String(choiceKey)
    );

    return foundChoice ? foundChoice.id : null;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!survey || submitLock.current) return;
    for (const question of survey.questions || []) {
      if (!isQuestionVisible(question, answers)) continue;
      const limit = getMaxChoices(question);
      const values = answers[question.id];
      if (limit !== null && Array.isArray(values) && values.length > limit) {
        setError(`« ${question.text} » : ${limit} réponse(s) maximum.`);
        return;
      }
    }
    const payload = buildInterviewPayload("pending");
    if (!payload?.answers.length) {
      setError("Renseignez au moins une réponse visible.");
      return;
    }
    submitLock.current = true;
    setSubmitting(true);
    setError(null);
    try {
      upsertLocalInterview(payload);
    } catch {
      submitLock.current = false;
      setSubmitting(false);
      setError("Impossible d’enregistrer l’interview sur cet appareil. Réessayez sans fermer la page.");
      return;
    }
    submittedPublic.current = isPublicUser;
    setInterviewStatus("pending");
    setFinalized(true);
    try {
      if (navigator.onLine) await runSync();
    } finally {
      setSubmitting(false);
    }
  }

  function startNewInterview() {
    const initial = {};
    for (const q of survey.questions || []) {
      initial[q.id] = q.question_type === "multiple" ? [] : "";
    }
    setAnswers(initial);
    setRespondentInfo({ participant_name: "" });
    setClientUuid(generateClientUUID());
    setFinalized(false);
    setInterviewStatus("draft");
    setError(null);
    submitLock.current = false;
    navigated.current = false;
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--bg-page)] py-16">
        <div className="container text-center text-[var(--muted)]">
          Chargement du questionnaire…
        </div>
      </div>
    );
  }

  if (!survey) {
    return (
      <div className="min-h-screen bg-[var(--bg-page)] py-16">
        <div className="container">
          <div className="rounded-2xl border border-[var(--input-border)] bg-[var(--card)] p-6 text-[var(--text-default)]">
            Enquête introuvable.
          </div>
        </div>
      </div>
    );
  }

  const { answered, total, percent } = computeProgress(survey, answers);
  const visibleQuestions = (survey.questions || []).filter((question) =>
    isQuestionVisible(question, answers)
  );
  const cover = getSurveyCover(survey);

  const statusLabel = {
    draft: "Mode brouillon",
    pending: "En attente de synchronisation",
    blocked: "Synchronisation bloquée",
    synced: "Réponses synchronisées",
    error: "Synchronisation à réessayer",
  }[interviewStatus];

  const statusClass = {
    draft: "border-[var(--input-border)] bg-[var(--bg-page)] text-[var(--muted)]",
    pending: "border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300",
    synced: "border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300",
    blocked: "border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300",
    error: "border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300",
  }[interviewStatus];

  return (
    <main className="min-h-screen bg-[var(--bg-page)] py-6 md:py-10">
      <div className="mx-auto w-full max-w-3xl px-4 sm:px-6">
        {!isPublicUser && (
          <button
            type="button"
            onClick={() => nav(-1)}
            className="mb-5 text-sm font-semibold text-[var(--muted)] transition hover:text-blue-600 dark:hover:text-blue-400"
          >
            ← Retour
          </button>
        )}

        <section className="overflow-hidden rounded-3xl border border-[var(--input-border)] bg-[var(--card)] shadow-sm">
          <div className="p-5 sm:p-6">
            <div className="flex items-start gap-4 sm:gap-5">
              {cover && (
                <img src={cover} alt="" className="h-20 w-20 shrink-0 rounded-xl border border-[var(--input-border)] bg-[var(--bg-page)] object-contain sm:h-28 sm:w-28" />
              )}
              <div className="min-w-0 flex-1 break-words">
            <p className="text-sm font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              Questionnaire
            </p>

            <h1 className="mt-2 text-2xl font-extrabold text-[var(--text-default)] md:text-3xl">
              {survey.title}
            </h1>

            {survey.description && (
              <p className="mt-3 leading-7 text-[var(--muted)]">
                {survey.description}
              </p>
            )}

              </div>
            </div>

            <div className="mt-6 rounded-xl bg-[var(--bg-page)] p-4">
              <div className="mb-2 flex items-center justify-between gap-4 text-sm">
                <span className="font-semibold text-[var(--text-default)]">
                  Progression
                </span>
                <span className="font-semibold text-blue-700 dark:text-blue-300">
                  {answered} / {total} · {percent} %
                </span>
              </div>

              <div role="progressbar" aria-label="Progression du questionnaire" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} className="h-2.5 overflow-hidden rounded-full bg-[var(--input-border)]">
                <div
                  className="h-full rounded-full bg-blue-600 transition-all duration-500"
                  style={{ width: `${percent}%` }}
                />
              </div>
            </div>
          </div>
        </section>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <fieldset disabled={finalized} className="space-y-5 min-w-0">
          <section className="rounded-2xl border border-[var(--input-border)] bg-[var(--card)] p-5 shadow-sm">
            <h2 className="text-base font-bold text-[var(--text-default)]">
              {isPublicUser
                ? "Vos informations"
                : "Informations de collecte"}
            </h2>

            <p className="mt-1 text-sm text-[var(--muted)]">
              Ce champ est optionnel.
            </p>

            <div className="mt-4">

              <input
                aria-label="Nom du participant" name="participant_name"
                value={respondentInfo.participant_name}
                onChange={handleChangeRespondent}
                placeholder="Votre nom (facultatif)"
                className="w-full min-w-0 rounded-xl border border-[var(--input-border)] px-4 py-3 text-[var(--text-default)] outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/20"
              />
            </div>
          </section>

          {visibleQuestions.map((question, index) => (
            <section
              key={question.id}
              className="rounded-2xl border border-[var(--input-border)] bg-[var(--card)] p-5 shadow-sm md:p-6"
            >
              <div className="mb-5 flex items-start gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-50 dark:bg-blue-950/50 text-sm font-bold text-blue-700 dark:text-blue-300">
                  {index + 1}
                </span>

                <div>
                  <h2 className="font-bold leading-6 text-[var(--text-default)]">
                    {question.text}
                  </h2>
                  <p className="mt-1 text-sm text-[var(--muted)]">
                    {questionTypeHint(question)}
                  </p>
                </div>
              </div>

              {question.question_type === "text" && (
                <textarea
                  aria-label={question.text} value={answers[question.id] || ""}
                  onChange={(event) =>
                    handleChangeAnswer(question.id, event.target.value)
                  }
                  rows={4}
                  placeholder="Saisissez votre réponse..."
                  className="w-full resize-y rounded-xl border border-[var(--input-border)] px-4 py-3 text-[var(--text-default)] outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/20"
                />
              )}

              {question.question_type === "number" && (
                <input
                  type="number" aria-label={question.text}
                  value={answers[question.id] ?? ""}
                  onChange={(event) =>
                    handleChangeAnswer(
                      question.id,
                      event.target.value === ""
                        ? ""
                        : Number(event.target.value)
                    )
                  }
                  placeholder="Entrez une valeur numérique"
                  className="w-full min-w-0 rounded-xl border border-[var(--input-border)] px-4 py-3 text-[var(--text-default)] outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/20"
                />
              )}

              {question.question_type === "single" && (
                <div className="grid gap-3">
                  {(question.choices || []).map((choice) => {
                    const choiceKey = choice.id ?? choice.text;
                    const selected =
                      String(answers[question.id]) === String(choiceKey);

                    return (
                      <label
                        key={choiceKey}
                        className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 transition ${
                          selected
                            ? "border-blue-500 bg-blue-50 dark:bg-blue-950/50 text-blue-900 dark:text-blue-100"
                            : "border-[var(--input-border)] bg-[var(--card)] text-[var(--text-default)] hover:border-blue-400/60 hover:bg-[var(--bg-page)]"
                        }`}
                      >
                        <input
                          type="radio"
                          name={`question-${question.id}`}
                          checked={selected}
                          onChange={() =>
                            handleChangeAnswer(question.id, choiceKey)
                          }
                          className="h-5 w-5 shrink-0 accent-blue-600"
                        />
                        <span className="text-sm font-medium">{choice.text}</span>
                      </label>
                    );
                  })}
                </div>
              )}

              {question.question_type === "multiple" && (
                <div className="grid gap-3">
                  {getMaxChoices(question) !== null && (
                    <p role="status" className="text-sm font-medium text-[var(--muted)]">
                      {(answers[question.id] || []).length} / {getMaxChoices(question)} réponses sélectionnées
                    </p>
                  )}
                  {(question.choices || []).map((choice) => {
                    const choiceKey = choice.id ?? choice.text;
                    const selected =
                      Array.isArray(answers[question.id]) &&
                      answers[question.id].some(
                        (value) => String(value) === String(choiceKey)
                      );
                    const limit = getMaxChoices(question);
                    const disabled = !selected && limit !== null &&
                      (answers[question.id] || []).length >= limit;

                    return (
                      <label
                        key={choiceKey}
                        className={`flex items-center gap-3 rounded-xl border px-4 py-3 transition ${disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"} ${
                          selected
                            ? "border-blue-500 bg-blue-50 dark:bg-blue-950/50 text-blue-900 dark:text-blue-100"
                            : "border-[var(--input-border)] bg-[var(--card)] text-[var(--text-default)] hover:border-blue-400/60 hover:bg-[var(--bg-page)]"
                        }`}
                      >
                        <input
                          type="checkbox"
                          disabled={disabled}
                          checked={selected}
                          onChange={() =>
                            handleToggleMultiple(question.id, choiceKey)
                          }
                          className="h-5 w-5 shrink-0 rounded accent-blue-600"
                        />
                        <span className="text-sm font-medium">{choice.text}</span>
                      </label>
                    );
                  })}
                </div>
              )}
            </section>
          ))}

          </fieldset>
          {finalized && interviewStatus !== "synced" && (
            <div role="status" className="rounded-xl border border-[var(--input-border)] bg-[var(--card)] p-4 text-[var(--text-default)]">
              {interviewStatus === "blocked" ? "Interview conservée sur cet appareil, mais refusée par le serveur. Une intervention est nécessaire." : "Interview enregistrée sur cet appareil. Elle sera envoyée automatiquement dès que possible. Gardez l’application ouverte ou revenez plus tard."}
            </div>
          )}
          {error && (
            <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm font-medium text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          <section className="rounded-2xl border border-[var(--input-border)] bg-[var(--card)] p-5 shadow-sm">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <span
                className={`inline-flex w-fit rounded-full border px-3 py-1.5 text-xs font-semibold ${statusClass}`}
              >
                {statusLabel}
              </span>

              <div className="flex flex-wrap gap-3">
                {!isPublicUser && (
                  <button
                    type="button"
                    onClick={() => nav(-1)}
                    className="rounded-xl border border-[var(--input-border)] bg-[var(--card)] px-4 py-3 text-sm font-semibold text-[var(--text-default)] transition hover:bg-[var(--bg-page)]"
                  >
                    Annuler
                  </button>
                )}

                {finalized && !submitting && !isPublicUser && (
                  <button type="button" onClick={startNewInterview} className="rounded-xl border border-[var(--input-border)] px-4 py-3 text-sm font-semibold text-[var(--text-default)]">Nouvelle collecte</button>
                )}
                <button
                  type="submit"
                  disabled={submitting || finalized}
                  style={{ color: "#ffffff" }}
                  className="flex-1 sm:flex-none rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting ? "Envoi en cours..." : finalized ? "Interview enregistrée localement" : online ? "Envoyer les réponses" : "Enregistrer hors connexion"}
                </button>
              </div>
            </div>

            <p className="mt-3 text-xs leading-5 text-[var(--muted)]">
              {online ? "Les interviews finalisées sont synchronisées automatiquement." : "Hors connexion : vous pouvez terminer cette collecte. La synchronisation reprendra au retour du réseau."}
            </p>
          </section>
        </form>
      </div>
    </main>
  );
}