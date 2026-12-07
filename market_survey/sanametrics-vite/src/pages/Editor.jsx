import React, { useEffect, useState, useRef, useLayoutEffect } from "react";
import { useAuth } from "../api/useAuth";
import {
  createSurvey,
  getSurvey,
  updateSurvey,
  createSurveyWithImage,
  updateSurveyWithImage,
} from "../api/useDashboard";
import { useSearchParams, useNavigate, Link } from "react-router-dom";
import { PRESETS } from "../data/TemplatesData";
import {
  loadAIPreviewFromSession,
  clearAIPreview,
} from "../api/useAIModel";
import { getTemplate } from "../data/templatesStore";

function emptyQuestion() {
  return { localKey: crypto.randomUUID(), text: "", question_type: "text", choices: [], max_choices: null };
}

const QUESTION_TYPES = [
  { value: "text", label: "Texte libre" },
  { value: "single", label: "Choix unique" },
  { value: "multiple", label: "Choix multiple" },
  { value: "number", label: "Réponse numérique" },
];

function draftOperation(key, mode, value) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("sanametric-editor", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("drafts");
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction("drafts", mode === "get" ? "readonly" : "readwrite");
      const store = tx.objectStore("drafts");
      const op = mode === "get" ? store.get(key) : mode === "delete" ? store.delete(key) : store.put(value, key);
      tx.oncomplete = () => { db.close(); resolve(op.result); };
      tx.onabort = tx.onerror = () => { db.close(); reject(tx.error); };
    };
  });
}

export default function Editor() {
  const { user, loading } = useAuth();
  const [params] = useSearchParams();
  if (loading || !user?.id) return null;
  const key = `${user.id}:${params.get("edit") ? `edit:${params.get("edit")}` : `new:${params.get("template") || "manual"}`}`;
  return <EditorForm key={key} draftKey={key} />;
}

function EditorForm({ draftKey }) {
  const { access } = useAuth();
  const accessRef = useRef(access);
  accessRef.current = access;
  const [searchParams] = useSearchParams();
  const nav = useNavigate();
  const editId = searchParams.get("edit");
  const templateKey = searchParams.get("template");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [thankYouMessage, setThankYouMessage] = useState("");
  const [questions, setQuestions] = useState([emptyQuestion()]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState("");
  const [hasResponses, setHasResponses] = useState(false);
  const [ready, setReady] = useState(false);
  const [draftStatus, setDraftStatus] = useState("");
  const queue = useRef(Promise.resolve());
  const saving = useRef(false);
  const saved = useRef(false);
  const imageUrl = useRef(null);
  const [baseImage, setBaseImage] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function initialize() {
      try {
        const draft = await draftOperation(draftKey, "get");
        const source = editId ? await getSurvey(accessRef.current, editId) : (templateKey ? PRESETS[templateKey] || getTemplate(templateKey) : loadAIPreviewFromSession());
        if (cancelled) return;
        const locked = Boolean(editId && (source.has_responses || source.status !== "draft"));
        setHasResponses(locked);
        const data = draft || source || {};
        setTitle(data.title || "");
        setDescription(data.description || "");
        setThankYouMessage(data.thank_you_message || "");
        const qs = (locked ? source.questions : data.questions) || [];
        setQuestions(qs.length ? qs.map(q => ({
          ...q, id: editId ? q.id : undefined, localKey: q.localKey || crypto.randomUUID(),
          text: q.text || q.label || q.question || q.title || "",
          question_type: q.question_type || q.type || "text", max_choices: q.max_choices ?? null,
          choices: (q.choices || q.options || q.answers || []).map(c => typeof c === "string" ? {text:c} : {...c, id: editId ? c.id : undefined, text:c.text || c.label || c.value || ""})
        })) : [emptyQuestion()]);
        setBaseImage(data.baseImage || data.image || "");
        setImageFile(data.imageFile || null);
        setDraftStatus(draft ? "Brouillon récupéré" : "");
        setReady(true);
      } catch (e) {
        if (!cancelled) setError("Impossible de charger le questionnaire ou son brouillon. Réessayez après actualisation.");
      } finally { if (!cancelled) setLoading(false); }
    }
    initialize();
    return () => { cancelled = true; };
  }, [draftKey, editId, templateKey]);

  useEffect(() => {
    const url = imageFile ? URL.createObjectURL(imageFile) : null;
    imageUrl.current = url;
    setImagePreview(url || baseImage);
    return () => { if (url) URL.revokeObjectURL(url); };
  }, [imageFile, baseImage]);

  useLayoutEffect(() => {
    if (!ready || saved.current) return;
    const snapshot = { title, description, thank_you_message: thankYouMessage, questions, imageFile, baseImage };
    let active = true;
    setDraftStatus("Sauvegarde locale en cours…");
    queue.current = queue.current.catch(() => {}).then(() => draftOperation(draftKey, "put", snapshot));
    queue.current.then(() => { if (active) setDraftStatus("Brouillon sauvegardé sur cet appareil"); }, () => { if (active) setDraftStatus("Échec de sauvegarde locale — ne fermez pas la page"); });
    return () => { active = false; };
  }, [ready, draftKey, title, description, thankYouMessage, questions, imageFile, baseImage]);

  function addQuestion(afterIndex) {
    if (hasResponses || loading) return;
    setQuestions(previous => {
      const next = [...previous];
      next.splice(Number.isInteger(afterIndex) ? afterIndex + 1 : next.length, 0, emptyQuestion());
      return next;
    });
  }

  function removeQuestion(index) {
    if (questions.length <= 1) return;

    setQuestions((previous) =>
      previous.filter((_, questionIndex) => questionIndex !== index)
    );
  }

  function updateQuestion(index, patch) {
    setQuestions((previous) =>
      previous.map((question, questionIndex) =>
        questionIndex === index ? { ...question, ...patch } : question
      )
    );
  }

  function addChoice(questionIndex) {
    setQuestions((previous) => {
      const clone = [...previous];
      const question = clone[questionIndex];
      const choices = question.choices || [];

      clone[questionIndex] = {
        ...question,
        choices: [...choices, { text: "" }],
      };

      return clone;
    });
  }

  function updateChoice(questionIndex, choiceIndex, text) {
    setQuestions((previous) => {
      const clone = [...previous];
      const question = clone[questionIndex];
      const choices = question.choices || [];

      clone[questionIndex] = {
        ...question,
        choices: choices.map((choice, index) =>
          index === choiceIndex ? { ...choice, text } : choice
        ),
      };

      return clone;
    });
  }

  function removeChoice(questionIndex, choiceIndex) {
    setQuestions((previous) => {
      const clone = [...previous];
      const question = clone[questionIndex];
      const choices = question.choices || [];

      clone[questionIndex] = {
        ...question,
        choices: choices.filter((_, index) => index !== choiceIndex),
        max_choices: question.max_choices == null ? null : Math.min(question.max_choices, choices.length - 1) || null,
      };

      return clone;
    });
  }

  function handleImageChange(event) {
    const file = event.target.files && event.target.files[0];

    if (!file) {
      setImageFile(null);
      return;
    }

    setImageFile(file);
    
  }

  function buildPayload() {
    return {
      title: title.trim(),
description: description.trim(),
thank_you_message: thankYouMessage.trim(),
      questions: questions.map((question, index) => {
        const questionPayload = {
          text: String(question.text || "").trim(),
          question_type: question.question_type || "text",
          order: index,
          max_choices: question.question_type === "multiple" ? question.max_choices ?? null : null,
        };

        if (editId && question.id) {
  questionPayload.id = question.id;
}

        questionPayload.choices = (question.choices || []).map((choice) => {
          const choicePayload = {
            text: String(choice.text || "").trim(),
          };

          if (editId && choice.id) {
  choicePayload.id = choice.id;
}

          return choicePayload;
        });

        return questionPayload;
      }),
    };
  }

  async function handleSave() {
    if (!ready || saving.current) return;
    setError(null);

    if (!title.trim()) {
      setError("Ajoute un titre à ton enquête avant de continuer.");
      return;
    }
    const validQuestions = questions.filter((question) =>
  String(question.text || "").trim()
);

if (validQuestions.length === 0) {
  setError(
    "Aucune question valide n’est présente. Retourne au générateur IA ou ajoute une question avant de créer l’enquête."
  );
  return;
}

    if (!hasResponses) {
      for (const [i, q] of questions.entries()) {
        if (!q.text.trim()) { setError(`Renseignez la question ${i+1}.`); return; }
        if (isChoiceQuestion(q) && (!q.choices.length || q.choices.some(c => !c.text.trim()))) { setError(`Complétez les choix de la question ${i+1}.`); return; }
        if (q.question_type === "multiple" && q.max_choices != null && (!Number.isInteger(q.max_choices) || q.max_choices < 1 || q.max_choices > q.choices.length)) { setError(`Limite invalide pour la question ${i+1}.`); return; }
      }
    }
    saving.current = true;
    try {
      setLoading(true);

      await queue.current;
      const payload = buildPayload();
      if (hasResponses) delete payload.questions;

      if (imageFile) {
        if (editId) {
          await updateSurveyWithImage(access, editId, payload, imageFile);
        } else {
          await createSurveyWithImage(access, payload, imageFile);
        }
      } else if (editId) {
        await updateSurvey(access, editId, payload);
      } else {
        await createSurvey(access, payload);
      }

      saved.current = true;
      try { await draftOperation(draftKey, "delete"); } catch { setDraftStatus("Enquête enregistrée, mais brouillon local non supprimé."); }
      if (!editId && !templateKey) clearAIPreview();
      nav("/surveys");
    } catch (saveError) {
      console.error("Erreur sauvegarde :", saveError);

      const message = saveError?.message || "Impossible d’enregistrer l’enquête.";
      setError(message);
    } finally {
      saving.current = false;
      setLoading(false);
    }
  }

  const isChoiceQuestion =
    (question) =>
      question.question_type === "single" ||
      question.question_type === "multiple";

  return (
    <main className="min-h-screen bg-[var(--bg-page)] py-8 md:py-12">
      <div className="mx-auto w-full max-w-5xl px-4 sm:px-6">
        <div className="mb-8 flex flex-col gap-5 rounded-2xl border border-slate-200 bg-[var(--card)] p-5 md:p-7 dark:border-slate-700 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <button
              type="button"
              onClick={() => nav(-1)}
              className="mb-4 text-sm font-semibold text-[var(--muted)] transition hover:text-blue-600 dark:hover:text-blue-200"
            >
              ← Retour
            </button>

            <p className="text-sm font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-300">
              {editId ? "Modification" : "Nouvelle enquête"}
            </p>

            <h1 className="mt-2 text-3xl font-extrabold text-[var(--text-default)] md:text-4xl">
              {editId ? "Modifier l’enquête" : "Créer votre enquête"}
            </h1>

            <p className="mt-3 max-w-2xl text-[var(--muted)]">
              Ajoutez un titre, vos questions et une image de couverture si
              vous le souhaitez.
            </p>
          </div>

        </div>

        {!editId && (
          <div className="mb-8 grid gap-4 sm:grid-cols-2">
            <Link to="/templates" className="group flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 no-underline transition hover:border-blue-400 hover:shadow-md dark:border-slate-700 dark:bg-slate-800" style={{textDecoration: "none"}}>
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300">
                <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 9h18M10 9v12"/></svg>
              </span>
              <div className="text-base font-bold text-slate-900 dark:text-slate-100">Partir d’un modèle</div>
              <div className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">Gagnez du temps avec des questionnaires prêts à personnaliser.</div>
              <span className="mt-auto text-sm font-semibold text-blue-700 dark:text-blue-300">Explorer les modèles <span aria-hidden="true">→</span></span>
            </Link>
            <Link to="/ai-chat" className="group flex flex-col gap-3 rounded-2xl border border-slate-700 bg-slate-900 p-5 no-underline transition hover:border-blue-400 hover:shadow-md" style={{textDecoration: "none"}}>
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#C6F36B] text-slate-900">
                <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3ZM20 2v4M18 4h4"/></svg>
              </span>
              <div className="text-base font-bold text-white">Générer avec l’IA</div>
              <div className="text-sm leading-relaxed text-slate-300">Décrivez votre besoin et obtenez un questionnaire adapté à vos objectifs.</div>
              <span className="mt-auto text-sm font-semibold text-[#C6F36B]">Utiliser l’IA <span aria-hidden="true">→</span></span>
            </Link>
          </div>
        )}

        {error && (
          <div className="mb-6 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm font-medium text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        <p role="status" className="mb-4 text-sm text-[var(--muted)]">{draftStatus}</p>
        {hasResponses && (
          <div className="mb-6 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 px-4 py-3 text-sm leading-6 text-amber-800 dark:text-amber-200">
            <strong>Questions verrouillées.</strong> Cette enquête est publiée, clôturée ou possède déjà
            des réponses : les questions ne peuvent plus être modifiées afin de
            préserver les statistiques.
          </div>
        )}

        <fieldset disabled={!ready || loading} className="min-w-0">
        <section className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-[var(--card)] p-5 shadow-sm md:p-7">
          <div className="mb-6 flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-5">
            <div>
              <h2 className="text-lg font-bold text-[var(--text-default)]">
                Informations générales
              </h2>
              <p className="mt-1 text-sm text-[var(--muted)]">
                Elles seront visibles par les participants.
              </p>
            </div>

            <span className="rounded-full bg-blue-50 dark:bg-blue-500/10 px-3 py-1 text-sm font-semibold text-blue-700 dark:text-blue-300">
              {questions.length} question{questions.length > 1 ? "s" : ""}
            </span>
          </div>

          <div className="grid gap-5">
            <div>
              <label className="mb-2 block text-sm font-semibold text-[var(--text-default)]">
                Titre de l’enquête <span className="text-red-500">*</span>
              </label>
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                className="w-full rounded-xl border border-[var(--input-border)] px-4 py-3 text-[var(--text-default)] outline-none transition placeholder:text-[var(--muted)] focus:border-blue-500 focus:ring-4 focus:ring-blue-100 dark:focus:ring-blue-500/20"
                placeholder="Ex. Satisfaction clients 2026"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-[var(--text-default)]">
                Description
              </label>
              <textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                className="w-full resize-y rounded-xl border border-[var(--input-border)] px-4 py-3 text-[var(--text-default)] outline-none transition placeholder:text-[var(--muted)] focus:border-blue-500 focus:ring-4 focus:ring-blue-100 dark:focus:ring-blue-500/20"
                rows={3}
                placeholder="Expliquez en quelques mots l’objectif de cette enquête."
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-[var(--text-default)]">
                Image de couverture <span className="text-[var(--muted)]">(optionnelle)</span>
              </label>

              {imagePreview && (
                <img
                  src={imagePreview}
                  alt="Prévisualisation de la couverture"
                  className="mb-3 h-40 w-full rounded-xl border border-slate-200 dark:border-slate-700 object-cover md:w-80"
                />
              )}

              <input
                type="file"
                accept="image/*"
                onChange={handleImageChange}
                className="block w-full text-sm text-[var(--muted)] file:mr-4 file:rounded-lg file:border-0 file:bg-blue-600 file:px-4 file:py-2.5 file:text-sm file:font-semibold file:text-white hover:file:bg-blue-700"
              />

              <p className="mt-2 text-xs text-[var(--muted)]">
                Formats recommandés : JPG ou PNG, dans une taille raisonnable.
              </p>
            </div>
          </div>
        </section>

        <section className="mt-8">
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xl font-bold text-[var(--text-default)]">Questions</h2>
              <p className="mt-1 text-sm text-[var(--muted)]">
                Construisez votre questionnaire une question à la fois.
              </p>
            </div>

            {!hasResponses && (
              <button
                type="button"
                onClick={addQuestion}
                disabled={loading}
                className="w-fit rounded-xl border border-blue-200 dark:border-blue-800 bg-[var(--card)] px-4 py-2.5 text-sm font-semibold text-blue-700 dark:text-blue-300 transition hover:bg-blue-50 dark:hover:bg-blue-500/10 disabled:cursor-not-allowed disabled:opacity-60"
              >
                + Ajouter une question
              </button>
            )}
          </div>

          <div className="space-y-5">
            {questions.map((question, questionIndex) => (
              <article
                key={question.localKey ?? question.id ?? questionIndex}
                className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-[var(--card)] p-5 shadow-sm md:p-6"
              >
                <div className="mb-5 flex flex-col gap-3 border-b border-slate-200 dark:border-slate-700 pb-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-50 dark:bg-blue-500/10 text-sm font-bold text-blue-700 dark:text-blue-300">
                      {questionIndex + 1}
                    </span>
                    <div>
                      <h3 className="font-bold text-[var(--text-default)]">
                        Question {questionIndex + 1}
                      </h3>
                      <p className="text-xs text-[var(--muted)]">
                        Choisissez le type de réponse attendu.
                      </p>
                    </div>
                  </div>

                  {!hasResponses && questions.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeQuestion(questionIndex)}
                      className="w-fit text-sm font-semibold text-red-600 dark:text-red-400 transition hover:text-red-800 dark:hover:text-red-300"
                    >
                      Supprimer
                    </button>
                  )}
                </div>

                <div className="grid gap-4">
                  <div>
                    <label className="mb-2 block text-sm font-semibold text-[var(--text-default)]">
                      Question
                    </label>
                    <input
                      value={question.text}
                      readOnly={hasResponses}
                      onChange={(event) =>
                        !hasResponses &&
                        updateQuestion(questionIndex, {
                          text: event.target.value,
                        })
                      }
                      className={`w-full rounded-xl border px-4 py-3 outline-none transition ${
                        hasResponses
                          ? "cursor-not-allowed border-slate-200 dark:border-slate-700 bg-[var(--bg-page)] text-[var(--muted)]"
                          : "border-[var(--input-border)] text-[var(--text-default)] focus:border-blue-500 focus:ring-4 focus:ring-blue-100 dark:focus:ring-blue-500/20"
                      }`}
                      placeholder="Ex. Comment évaluez-vous notre service ?"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-semibold text-[var(--text-default)]">
                      Type de réponse
                    </label>
                    <select
                      value={question.question_type}
                      disabled={hasResponses}
                      onChange={(event) =>
                        !hasResponses &&
                        updateQuestion(questionIndex, {
                          question_type: event.target.value,
                           max_choices: null,
                        })
                      }
                      className={`w-full rounded-xl border px-4 py-3 outline-none transition ${
                        hasResponses
                          ? "cursor-not-allowed border-slate-200 dark:border-slate-700 bg-[var(--bg-page)] text-[var(--muted)]"
                          : "border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--text-default)] focus:border-blue-500 focus:ring-4 focus:ring-blue-100 dark:focus:ring-blue-500/20"
                      }`}
                    >
                      {QUESTION_TYPES.map((type) => (
                        <option key={type.value} value={type.value}>
                          {type.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {question.question_type === "multiple" && (
                    <div className="rounded-xl border border-[var(--input-border)] p-3 text-sm text-[var(--text-default)]">
                      <label className="flex items-center gap-2">
                        <input type="checkbox" disabled={hasResponses || !question.choices.length} checked={question.max_choices != null} onChange={e => updateQuestion(questionIndex, {max_choices: e.target.checked ? 1 : null})} />
                        Limiter le nombre de réponses
                      </label>
                      {question.max_choices != null && <label className="mt-3 block">Nombre maximum de réponses
                        <select disabled={hasResponses} className="ml-3 rounded border border-[var(--input-border)] bg-[var(--input-bg)] p-2" value={question.max_choices} onChange={e => updateQuestion(questionIndex, {max_choices: Number(e.target.value)})}>
                          {Array.from({length: question.choices.length}, (_, i) => <option key={i+1} value={i+1}>{i+1}</option>)}
                        </select>
                      </label>}
                    </div>
                  )}
                  {isChoiceQuestion(question) && (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-[var(--bg-page)] p-4">
                      <div className="mb-3 flex items-center justify-between">
                        <div>
                          <h4 className="text-sm font-bold text-[var(--text-default)]">
                            Choix de réponse
                          </h4>
                          <p className="mt-1 text-xs text-[var(--muted)]">
                            Ajoutez les options proposées aux répondants.
                          </p>
                        </div>
                      </div>

                      <div className="space-y-2">
                        {(question.choices || []).map((choice, choiceIndex) => (
                          <div
                            key={choice.id ?? choiceIndex}
                            className="flex items-center gap-2"
                          >
                            <span className="text-sm text-[var(--muted)]">•</span>

                            <input
                              value={choice.text}
                              readOnly={hasResponses}
                              onChange={(event) =>
                                !hasResponses &&
                                updateChoice(
                                  questionIndex,
                                  choiceIndex,
                                  event.target.value
                                )
                              }
                              className={`min-w-0 flex-1 rounded-lg border px-3 py-2.5 text-sm outline-none ${
                                hasResponses
                                  ? "cursor-not-allowed border-slate-200 dark:border-slate-700 bg-[var(--bg-page)] text-[var(--muted)]"
                                  : "border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--text-default)] focus:border-blue-500"
                              }`}
                              placeholder={`Choix ${choiceIndex + 1}`}
                            />

                            {!hasResponses && (
                              <button
                                type="button"
                                onClick={() =>
                                  removeChoice(questionIndex, choiceIndex)
                                }
                                className="rounded-lg px-2 py-1 text-lg text-[var(--muted)] transition hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600 dark:hover:text-red-300"
                                aria-label={`Supprimer le choix ${choiceIndex + 1}`}
                              >
                                ×
                              </button>
                            )}
                          </div>
                        ))}
                      </div>

                      {!hasResponses && (
                        <button
                          type="button"
                          onClick={() => addChoice(questionIndex)}
                          className="mt-4 text-sm font-semibold text-blue-600 dark:text-blue-300 transition hover:text-blue-800 dark:hover:text-blue-200"
                        >
                          + Ajouter un choix
                        </button>
                      )}
                    </div>
                  )}
                </div>
                {!hasResponses && <button type="button" disabled={loading} onClick={() => addQuestion(questionIndex)} className="mt-5 w-full rounded-xl border border-dashed border-blue-400 py-3 text-sm font-semibold text-blue-600 dark:text-blue-300">+ Ajouter une question ici</button>}
              </article>
            ))}
          </div>
        </section>

        <section className="mt-8 rounded-2xl border border-slate-200 dark:border-slate-700 bg-[var(--card)] p-5 shadow-sm md:p-7">

  <h2 className="text-xl font-bold text-[var(--text-default)]">
    Message de fin de questionnaire
  </h2>

  <p className="mt-2 text-sm text-[var(--muted)]">
    Personnalisez le message de remerciement affiché
    aux participants après leur contribution.
  </p>

  <div className="mt-5">
    <label
      htmlFor="thank-you-message"
      className="mb-2 block text-sm font-semibold text-[var(--text-default)]"
    >
      Message personnalisé
      <span className="ml-1 font-normal text-[var(--muted)]">
        (facultatif)
      </span>
    </label>

    <textarea
      id="thank-you-message"
      value={thankYouMessage}
      onChange={(event) =>
        setThankYouMessage(event.target.value)
      }
      maxLength={2000}
      rows={6}
      placeholder="Merci sincèrement pour le temps accordé à cette enquête..."
      className="w-full resize-y rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] px-4 py-3 text-[var(--text-default)] outline-none transition placeholder:text-[var(--muted)] focus:border-blue-500 focus:ring-4 focus:ring-blue-100 dark:focus:ring-blue-500/20"
    />

    <div className="mt-2 flex flex-wrap justify-between gap-2 text-xs text-[var(--muted)]">
      <span>
        Un message standard sera affiché si ce champ reste vide.
      </span>

      <span>{thankYouMessage.length}/2000</span>
    </div>
  </div>

</section>

        </fieldset>
        <div className="sticky bottom-0 z-20 mt-8 border-t border-slate-200 dark:border-slate-700 bg-[var(--bg-page)] py-5 backdrop-blur">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-[var(--muted)]">
              {hasResponses
                ? "Les questions sont verrouillées."
                : "Vous pourrez modifier l’enquête plus tard, tant qu’elle reste en brouillon."}
            </p>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => nav(-1)}
                disabled={loading}
                className="rounded-xl border border-[var(--input-border)] bg-[var(--card)] px-4 py-3 text-sm font-semibold text-[var(--text-default)] transition hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-60"
              >
                Annuler
              </button>

              <button
                type="button"
                onClick={handleSave}
                disabled={loading}
                className="rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white text-on-brand transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading
                  ? "Enregistrement..."
                  : editId
                    ? "Enregistrer les modifications"
                    : "Créer l’enquête"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}