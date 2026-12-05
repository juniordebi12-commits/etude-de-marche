import React, { useEffect, useState } from "react";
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
  return { text: "", question_type: "text", choices: [] };
}

const QUESTION_TYPES = [
  { value: "text", label: "Texte libre" },
  { value: "single", label: "Choix unique" },
  { value: "multiple", label: "Choix multiple" },
  { value: "number", label: "Réponse numérique" },
];

export default function Editor() {
  const { access } = useAuth();
  const [searchParams] = useSearchParams();
  const nav = useNavigate();

  const editId = searchParams.get("edit");
  const templateKey = searchParams.get("template");

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [thankYouMessage, setThankYouMessage] = useState("");
  const [questions, setQuestions] = useState([emptyQuestion()]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState("");
  const [hasResponses, setHasResponses] = useState(false);

  useEffect(() => {
    if (!editId && !templateKey) {
      const aiDraft = loadAIPreviewFromSession();

      if (aiDraft) {
        setTitle(aiDraft.title || "");
        setDescription(aiDraft.description || "");
        setThankYouMessage(aiDraft.thank_you_message || "");

        if (aiDraft.image) {
          setImagePreview(aiDraft.image);
        }

        if (Array.isArray(aiDraft.questions) && aiDraft.questions.length > 0) {
          const now = Date.now();
setQuestions(
  aiDraft.questions.map((question, index) => {
    const rawType = question.question_type || question.type || "text";

    const questionType =
      rawType === "single" ||
      rawType === "multiple" ||
      rawType === "number"
        ? rawType
        : "text";

    const sourceChoices =
      question.choices || question.options || question.answers || [];

    return {
      id: now + index,
      text:
        question.text ||
        question.label ||
        question.question ||
        question.title ||
        "",
      question_type: questionType,
      choices: sourceChoices.map((choice, choiceIndex) => ({
        id: now + index * 100 + choiceIndex,
        text:
          typeof choice === "string"
            ? choice
            : choice.text || choice.label || choice.value || "",
      })),
    };
  })
);
        } else {
          setQuestions([emptyQuestion()]);
        }

        clearAIPreview();
        return;
      }
    }

    if (editId) {
      setLoading(true);

      getSurvey(access, editId)
        .then((data) => {
          setTitle(data.title || "");
          setDescription(data.description || "");
          setThankYouMessage(data.thank_you_message || "");
          setHasResponses(Boolean(data.has_responses));

          const loadedQuestions = (data.questions || []).map((question) => ({
            id: question.id,
            text: question.text || "",
            question_type: question.question_type || "text",
            choices: (question.choices || []).map((choice) => ({
              id: choice.id,
              text: choice.text || "",
            })),
          }));

          setQuestions(
            loadedQuestions.length ? loadedQuestions : [emptyQuestion()]
          );

          if (data.image) {
            setImagePreview(data.image);
          }

          setLoading(false);
        })
        .catch(() => {
          setError("Impossible de charger l’enquête.");
          setLoading(false);
        });

      return;
    }

    if (templateKey) {
      const preset = PRESETS[templateKey] || getTemplate(templateKey);
      if (!preset) {
        setQuestions([emptyQuestion()]);
        return;
      }

      setTitle(preset.title || "");
      setDescription(preset.description || "");
      setThankYouMessage(preset.thank_you_message || ""); 

      if (preset.image) {
        setImagePreview(preset.image);
      }

      if (Array.isArray(preset.questions) && preset.questions.length > 0) {
        const now = Date.now();

        setQuestions(
          preset.questions.map((question, index) => ({
            id: now + index,
            text: question.text || "",
            question_type: question.question_type || "text",
            choices: (question.choices || []).map((choice, choiceIndex) => ({
              id: now + index * 100 + choiceIndex,
              text: choice.text || "",
            })),
          }))
        );
      } else {
        setQuestions([emptyQuestion()]);
      }
    }
  }, [editId, templateKey, access]);

  function addQuestion() {
    setQuestions((previous) => [...previous, emptyQuestion()]);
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
    setImagePreview(URL.createObjectURL(file));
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

    try {
      setLoading(true);

      const payload = buildPayload();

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

      nav("/surveys");
    } catch (saveError) {
      console.error("Erreur sauvegarde :", saveError);

      let message = "Impossible d’enregistrer l’enquête.";

      if (saveError?.payload) {
        try {
          message =
            typeof saveError.payload === "string"
              ? saveError.payload
              : JSON.stringify(saveError.payload);
        } catch {
          message = "Une erreur serveur est survenue.";
        }
      } else if (saveError?.message) {
        message = saveError.message;
      }

      setError(message);
    } finally {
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

        {hasResponses && (
          <div className="mb-6 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 px-4 py-3 text-sm leading-6 text-amber-800 dark:text-amber-200">
            <strong>Questions verrouillées.</strong> Cette enquête possède déjà
            des réponses : les questions ne peuvent plus être modifiées afin de
            préserver les statistiques.
          </div>
        )}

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
                key={question.id ?? questionIndex}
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

        <div className="sticky bottom-0 z-20 mt-8 border-t border-slate-200 dark:border-slate-700 bg-[var(--bg-page)] py-5 backdrop-blur">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-[var(--muted)]">
              {hasResponses
                ? "Les questions sont verrouillées car des réponses existent déjà."
                : "Vous pourrez modifier l’enquête plus tard, tant qu’elle ne contient pas de réponse."}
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