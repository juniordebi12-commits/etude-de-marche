import React, { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useAuth } from "../api/useAuth";
import {
  getSurvey,
  publishSurvey,
  closeSurvey,
  getResponsesBySurvey,
  listRespondents,
  deleteRespondent,
  deleteResponsesByRespondent,
} from "../api/useDashboard";
import { API_BASE } from "../api/useApi";
import * as templatesStore from "../data/templatesStore";
import templatesData from "../data/TemplatesData";

const TEMPLATE_IMAGES_FULL = {
  satisfaction: "https://images.unsplash.com/photo-1517245386807-bb43f82c33c4",
  nps: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e",
  feedback: "https://images.unsplash.com/photo-1492724441997-5dc865305da7",
  "etude-de-marche":
    "https://images.unsplash.com/photo-1454165804606-c3d57bc86b40",
  "evaluation-formation":
    "https://images.unsplash.com/photo-1503676260728-1c00da094a0b",
  "suivi-terrain":
    "https://images.unsplash.com/photo-1484820540004-14229fe36ca4",
};

function normalizeImageUrl(image) {
  if (!image || typeof image !== "string") return null;

  if (image.startsWith("http://") || image.startsWith("https://")) {
    return image;
  }

  return `${API_BASE}${image}`;
}

function getSurveyCover(survey) {
  const uploadedImage = normalizeImageUrl(survey?.image);
  if (uploadedImage) return uploadedImage;

  const possibleKeys = [
    survey?.template,
    survey?.template_key,
    survey?.slug,
    survey?.type,
  ].filter(Boolean);

  for (const key of possibleKeys) {
    const storedTemplate = templatesStore.getTemplate(String(key));

    if (storedTemplate?.image) return storedTemplate.image;

    const defaultTemplate = (templatesData?.TEMPLATES || []).find(
      (template) =>
        String(template.id).toLowerCase() === String(key).toLowerCase()
    );

    if (defaultTemplate?.image) return defaultTemplate.image;
  }

  const content = `${survey?.title || ""} ${
    survey?.description || ""
  }`.toLowerCase();

  if (content.includes("satisfaction") && content.includes("client")) {
    return TEMPLATE_IMAGES_FULL.satisfaction;
  }

  if (content.includes("nps") || content.includes("net promoter")) {
    return TEMPLATE_IMAGES_FULL.nps;
  }

  if (content.includes("formation")) {
    return TEMPLATE_IMAGES_FULL["evaluation-formation"];
  }

  if (content.includes("terrain")) {
    return TEMPLATE_IMAGES_FULL["suivi-terrain"];
  }

  if (content.includes("marché") || content.includes("etude de marche")) {
    return TEMPLATE_IMAGES_FULL["etude-de-marche"];
  }

  return null;
}

function formatDate(value) {
  if (!value) return "Date inconnue";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Date inconnue";

  return date.toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function downloadCsvFile(filename, rows, headers) {
  if (!rows?.length) {
    alert("Aucune donnée à exporter.");
    return;
  }

  const columns = headers?.length ? headers : Object.keys(rows[0]);

  const csv = [
    columns.join(","),
    ...rows.map((row) =>
      columns
        .map((column) => {
          const value =
            row[column] == null
              ? ""
              : typeof row[column] === "object"
                ? JSON.stringify(row[column])
                : String(row[column]);

          const safeValue = /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(value) ? "'" + value : value;
          return `"${safeValue.replace(/"/g, '""')}"`;
        })
        .join(",")
    ),
  ].join("\n");

  const blob = new Blob([csv], {
    type: "text/csv;charset=utf-8;",
  });

  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;

  document.body.appendChild(link);
  link.click();
  link.remove();

  URL.revokeObjectURL(link.href);
}

const statusLabels = { draft: "Brouillon", published: "Publié", closed: "Clôturé" };
const statusColors = {
  draft: "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300",
  published: "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300",
  closed: "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300",
};

export default function SurveyDetails() {
  const { id } = useParams();
  const { user } = useAuth();
  return <SurveyDetailsContent key={`${user?.id ?? "anonymous"}:${id}`} />;
}

function SurveyDetailsContent() {
  const { id } = useParams();
  const nav = useNavigate();
  const { access } = useAuth();

  const [survey, setSurvey] = useState(null);
  const [responses, setResponses] = useState([]);
  const [respondents, setRespondents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [changingStatus, setChangingStatus] = useState(false);
  const [interviewerName, setInterviewerName] = useState("");
  const statusLock = useRef(false);
  const canCollect = survey?.status === "published" && Boolean(survey?.public_id);
  const publicSurveyUrl = canCollect ? `${window.location.origin}/s/${survey.public_id}` : "";

  const requestVersion = useRef(0);
  const reloadData = useCallback(async () => {
    const version = ++requestVersion.current;
    setLoading(true);
    setError("");
    setSurvey(null);
    setResponses([]);
    setRespondents([]);
    try {
      const surveyData = await getSurvey(access, id);
      if (!surveyData) throw new Error("Enquête inaccessible.");
      if (version !== requestVersion.current) return;
      const [responsesData, respondentsData] = await Promise.all([
        getResponsesBySurvey(access, id),
        listRespondents(access, `?survey=${id}`),
      ]);
      if (version !== requestVersion.current) return;
      setSurvey(surveyData);
      setInterviewerName(surveyData.interviewer_name || surveyData.owner || "");
      setResponses(Array.isArray(responsesData) ? responsesData : responsesData?.results || []);
      setRespondents(Array.isArray(respondentsData) ? respondentsData : respondentsData?.results || []);
    } catch (err) {
      if (version !== requestVersion.current) return;
      setError([401, 403, 404].includes(err?.status)
        ? "Cette enquête n’existe pas ou vous ne disposez pas des autorisations nécessaires."
        : "Impossible de charger cette enquête. Veuillez réessayer.");
    } finally {
      if (version === requestVersion.current) setLoading(false);
    }
  }, [access, id]);

  useEffect(() => {
    reloadData();
    return () => { requestVersion.current += 1; };
  }, [reloadData]);

  async function changeStatus(action) {
    if (statusLock.current || !survey) return;
    if (action === "publish" && (survey.status !== "draft" || !survey.questions?.length)) return;
    if (action === "close" && survey.status !== "published") return;
    const message = action === "publish"
      ? "Publier cette enquête ? Vérifiez les questions avant publication."
      : "Clôturer cette enquête ? Les nouvelles réponses, y compris celles encore hors connexion, pourront être refusées. Vérifiez les synchronisations avant de continuer.";
    if (!window.confirm(message)) return;
    statusLock.current = true;
    setChangingStatus(true);
    try {
      await (action === "publish" ? publishSurvey(access, id, interviewerName.trim()) : closeSurvey(access, id));
      await reloadData();
    } catch (err) {
      alert(err?.message || "Impossible de modifier le statut.");
      await reloadData();
    } finally {
      statusLock.current = false;
      setChangingStatus(false);
    }
  }

  async function copyShareLink() {
    if (!canCollect || statusLock.current) return;
    const url = publicSurveyUrl;

    try {
      await navigator.clipboard.writeText(url);
      alert("Lien copié.");
    } catch {
      alert(`Copie ce lien : ${url}`);
    }
  }

  function shareSurvey() {
    if (!canCollect || statusLock.current) return;
    const url = publicSurveyUrl;

    if (navigator.share) {
      navigator
        .share({
          title: survey?.title || "Enquête SanaMetric",
          text: "Réponds à cette enquête.",
          url,
        })
        .catch(() => {});
      return;
    }

    copyShareLink();
  }

  async function handleDeleteRespondent(respondentId, name) {
    const confirmed = window.confirm(
      `Supprimer ${name || "ce répondant"} et ses réponses ?`
    );

    if (!confirmed) return;

    try {
      await deleteRespondent(access, respondentId);
      await reloadData();
    } catch (deleteError) {
      try {
        await deleteResponsesByRespondent(access, respondentId);
        await deleteRespondent(access, respondentId).catch(() => {});
        await reloadData();
      } catch {
        alert("Impossible de supprimer ce répondant.");
      }
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--bg-page)] py-16">
        <div className="container text-[var(--muted)]">
          Chargement de l’enquête…
        </div>
      </div>
    );
  }

  if (error || !survey) {
    return (
      <div className="min-h-screen bg-[var(--bg-page)] py-16">
        <div className="container">
          <div className="rounded-2xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-6 text-red-700 dark:text-red-300">
            <h2 className="font-bold">Enquête inaccessible</h2>
            <p>{error || "Enquête introuvable."}</p>
            <Link to="/surveys" className="mt-4 inline-block font-semibold">Retour à mes enquêtes</Link>
          </div>
        </div>
      </div>
    );
  }

  const cover = getSurveyCover(survey);
  const questionCount = (survey.questions || []).length;

  return (
    <main className="min-h-screen bg-[var(--bg-page)] py-6 md:py-8">
      <div className="container">
        <button
          type="button"
          onClick={() => nav("/surveys")}
          className="mb-5 text-sm font-semibold text-[var(--muted)] transition hover:text-blue-600 dark:hover:text-blue-400"
        >
          ← Retour aux enquêtes
        </button>

        <section className="overflow-hidden rounded-3xl border border-[var(--input-border)] bg-[var(--card)] shadow-sm">
          <div className="p-4 md:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
              {cover && (
                <img src={cover} alt="" className="h-32 w-full rounded-xl border border-[var(--input-border)] bg-[var(--bg-page)] object-contain sm:h-36 sm:w-44 sm:shrink-0" />
              )}
              <div className="min-w-0 flex-1">
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    statusColors[survey.status] || "bg-slate-100 text-slate-700"
                  }`}
                >
                  {statusLabels[survey.status] || "Statut inconnu"}
                </span>

                <h1 className="mt-2 break-words text-2xl font-bold text-[var(--text-default)] md:text-3xl">
                  {survey.title || `Enquête ${id}`}
                </h1>

                {survey.description && (
                  <p className="mt-3 leading-7 text-[var(--muted)]">
                    {survey.description}
                  </p>
                )}

                <p className="mt-2 text-sm text-[var(--muted)]">
                  Créée le {formatDate(survey.created_at)}
                </p>

              <div className="mt-4 max-w-md">
                <label htmlFor="interviewer-name" className="block text-sm font-semibold text-[var(--text-default)]">Nom de l’enquêteur</label>
                <input id="interviewer-name" value={interviewerName} maxLength={150}
                  readOnly={survey.status !== "draft"} disabled={changingStatus}
                  onChange={(event) => setInterviewerName(event.target.value)}
                  placeholder={survey.owner || "Nom du propriétaire"}
                  className="mt-2 w-full rounded-xl border border-[var(--input-border)] bg-[var(--card)] px-4 py-3 text-sm text-[var(--text-default)]" />
                <p className="mt-1 text-xs text-[var(--muted)]">{survey.status === "draft" ? "Attribué automatiquement à chaque réponse. Modifiable avant publication uniquement." : "Nom verrouillé après publication."}</p>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {canCollect && !changingStatus && (<Link
                  to={`/s/${survey.public_id}`}
                  className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-on-brand transition hover:bg-blue-700"
                >
                  Collecter des réponses
                </Link>)}

                {survey.status === "draft" && !changingStatus && (<Link
                  to={`/editor?edit=${id}`}
                  className="rounded-xl border border-[var(--input-border)] bg-[var(--card)] px-5 py-3 text-sm font-semibold text-[var(--text-default)] transition hover:bg-[var(--bg-page)]"
                >
                  Modifier
                </Link>)}
                {survey.status === "draft" && (
                  <button type="button" disabled={changingStatus || !questionCount} onClick={() => changeStatus("publish")} className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">Publier</button>
                )}
                {survey.status === "published" && (
                  <button type="button" disabled={changingStatus} onClick={() => changeStatus("close")} className="rounded-xl border border-red-300 px-5 py-3 text-sm font-semibold text-red-600 dark:text-red-300 disabled:opacity-50">Clôturer</button>
                )}
              </div>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-[var(--input-border)] bg-[var(--bg-page)] p-4">
                <div className="text-sm text-[var(--muted)]">Questions</div>
                <div className="mt-1 text-2xl font-extrabold text-[var(--text-default)]">
                  {questionCount}
                </div>
              </div>

              <div className="rounded-xl border border-[var(--input-border)] bg-[var(--bg-page)] p-4">
                <div className="text-sm text-[var(--muted)]">Réponses enregistrées</div>
                <div className="mt-1 text-2xl font-extrabold text-[var(--text-default)]">
                  {responses.length}
                </div>
              </div>

              <div className="rounded-xl border border-[var(--input-border)] bg-[var(--bg-page)] p-4">
                <div className="text-sm text-[var(--muted)]">Répondants</div>
                <div className="mt-1 text-2xl font-extrabold text-[var(--text-default)]">
                  {respondents.length}
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className="mt-6 grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
          <section className="rounded-2xl border border-[var(--input-border)] bg-[var(--card)] p-5 shadow-sm md:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-sm font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  Partage
                </p>
                <h2 className="mt-2 text-xl font-bold text-[var(--text-default)]">
                  Diffuser cette enquête
                </h2>
                <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
                  {canCollect ? "Copiez le lien ou partagez-le directement par WhatsApp, e-mail ou message." : survey.status === "closed" ? "Cette enquête est clôturée. La collecte est désactivée." : "Publiez cette enquête pour activer son lien public."}
                </p>
              </div>

              <button
                type="button"
                onClick={shareSurvey}
                disabled={!canCollect || changingStatus}
                className="w-fit rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 px-4 py-2.5 text-sm font-semibold text-blue-700 dark:text-blue-300 transition hover:bg-blue-100 dark:hover:bg-blue-900/50"
              >
                Partager
              </button>
            </div>

            <div className="mt-5 flex flex-col gap-2 sm:flex-row">
              <input
                readOnly
                value={publicSurveyUrl}
                placeholder="Lien disponible après publication"
                className="min-w-0 flex-1 rounded-xl border border-[var(--input-border)] bg-[var(--bg)] px-4 py-3 text-sm text-[var(--muted)]"
              />

              <button
                type="button"
                onClick={copyShareLink}
                disabled={!canCollect || changingStatus}
                className="rounded-xl border border-[var(--input-border)] bg-[var(--card)] px-4 py-3 text-sm font-semibold text-[var(--text-default)] transition hover:bg-[var(--bg-page)]"
              >
                Copier le lien
              </button>
            </div>
          </section>

          <section className="rounded-2xl border border-[var(--input-border)] bg-[var(--card)] p-5 shadow-sm md:p-6">
            <p className="text-sm font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              Résultats
            </p>

            <h2 className="mt-2 text-xl font-bold text-[var(--text-default)]">
              Analyser et exporter
            </h2>

            <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
              Consulte les graphiques, lance une analyse IA et télécharge les
              exports PDF ou Excel directement depuis l’analyse.
            </p>

            <Link
              to={`/dashboard/survey/${id}`}
              className="mt-5 inline-flex rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-on-brand transition hover:bg-blue-700"
            >
              Voir l’analyse →
            </Link>
          </section>
        </div>

        <section className="mt-6 rounded-2xl border border-[var(--input-border)] bg-[var(--card)] p-5 shadow-sm md:p-6">
          <div className="flex flex-col gap-3 border-b border-[var(--input-border)] pb-5 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="text-xl font-bold text-[var(--text-default)]">Répondants</h2>
              <p className="mt-1 text-sm text-[var(--muted)]">
                Les personnes ayant envoyé au moins une réponse à cette enquête.
              </p>
            </div>

            {responses.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  const rows = responses.map((response) => ({
                    id: response.id,
                    respondent:
                      typeof response.respondent === "object"
                        ? response.respondent?.id || ""
                        : response.respondent || "",
                    question:
                      typeof response.question === "object"
                        ? response.question?.text || response.question?.id || ""
                        : response.question || "",
                    answer_text: response.answer_text || "",
                    selected_choices: Array.isArray(response.selected_choices)
                      ? response.selected_choices
                          .map((choice) =>
                            typeof choice === "object"
                              ? choice.text || choice.id
                              : choice
                          )
                          .join(" | ")
                      : "",
                    created_at: response.created_at || "",
                  }));

                  downloadCsvFile(
                    `reponses_enquete_${id}.csv`,
                    rows,
                    [
                      "id",
                      "respondent",
                      "question",
                      "answer_text",
                      "selected_choices",
                      "created_at",
                    ]
                  );
                }}
                className="w-fit rounded-xl border border-[var(--input-border)] bg-[var(--card)] px-4 py-2.5 text-sm font-semibold text-[var(--text-default)] transition hover:bg-[var(--bg-page)]"
              >
                Exporter les réponses CSV
              </button>
            )}
          </div>

          {respondents.length === 0 ? (
            <div className="py-10 text-center">
              <div className="text-3xl">◌</div>
              <h3 className="mt-3 font-bold text-[var(--text-default)]">
                Aucun répondant pour le moment
              </h3>
              <p className="mt-2 text-sm text-[var(--muted)]">
                Partage le lien du formulaire pour démarrer la collecte.
              </p>
            </div>
          ) : (
            <div className="mt-4 divide-y divide-[var(--input-border)]">
              {respondents.map((respondent) => {
                const interviewer =
                  respondent.interviewer_name || "Réponse en ligne";
                const participant = respondent.participant_name || "";

                return (
                  <div
                    key={String(respondent.id)}
                    className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold text-[var(--text-default)]">
                          {interviewer}
                        </h3>

                        {interviewer === "Réponse en ligne" && (
                          <span className="rounded-full bg-blue-50 dark:bg-blue-950/40 px-2 py-0.5 text-[11px] font-bold uppercase text-blue-700 dark:text-blue-300">
                            Public
                          </span>
                        )}
                      </div>

                      <p className="mt-1 text-sm text-[var(--muted)]">
                        {participant
                          ? `Participant : ${participant}`
                          : "Participant non renseigné"}
                      </p>

                      <p className="mt-1 text-xs text-[var(--muted)]">
                        {formatDate(respondent.created_at)}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        handleDeleteRespondent(respondent.id, interviewer)
                      }
                      className="w-fit text-sm font-semibold text-red-600 dark:text-red-400 transition hover:text-red-800 dark:hover:text-red-300"
                    >
                      Supprimer
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}