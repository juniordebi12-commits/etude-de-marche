import React, { useState } from "react";
import { useParams, Link } from "react-router-dom";
import * as templatesStore from "../data/templatesStore";
import TemplatesData, { PRESETS } from "../data/TemplatesData";

const types = { text: "Texte libre", single: "Choix unique", multiple: "Choix multiple", number: "Réponse numérique" };
const card = "rounded-2xl border border-[var(--input-border)] bg-[var(--card)]";
const primary = "inline-flex items-center justify-center rounded-xl bg-[#2563EB] px-5 py-3 text-sm font-semibold !text-white transition hover:bg-blue-700";
const secondary = "inline-flex items-center justify-center rounded-xl border border-[var(--input-border)] bg-[var(--card)] px-4 py-3 text-sm font-semibold !text-[var(--text-default)] hover:bg-[var(--input-bg)]";

function QuestionPreview({ question, index }) {
  const type = question.question_type || "text";
  const choices = Array.isArray(question.choices) ? question.choices : [];
  return (
    <li className={`${card} p-5 md:p-6`}>
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-100 font-bold text-blue-700 dark:bg-blue-950 dark:text-blue-300">{String(index + 1).padStart(2, "0")}</span>
        <span className="text-xs font-medium text-[var(--muted)]">{types[type] || type}{choices.length > 0 ? ` · ${choices.length} options` : ""}</span>
      </div>
      <h3 className="mt-4 font-semibold text-[var(--text-default)]">{question.text}</h3>
      {type === "single" || type === "multiple" ? (
        <div className="mt-4 space-y-2">
          {choices.map((choice, i) => (
            <div key={i} className="flex items-center gap-3 rounded-lg border border-[var(--input-border)] px-3 py-3 text-sm">
              <span aria-hidden="true" className={`h-4 w-4 shrink-0 border-2 border-[var(--muted)] ${type === "single" ? "rounded-full" : "rounded"}`} />
              <span>{typeof choice === "string" ? choice : choice.text}</span>
            </div>
          ))}
          {!choices.length && <p className="text-sm text-[var(--muted)]">Aucune option prédéfinie.</p>}
        </div>
      ) : (
        <div className={`mt-4 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] px-4 py-3 text-sm text-[var(--muted)] ${type === "text" ? "min-h-20" : ""}`} aria-label="Aperçu du champ de réponse">
          {type === "number" ? "Saisissez un nombre…" : "Votre réponse…"}
        </div>
      )}
    </li>
  );
}

export default function TemplatePreview() {
  const { id } = useParams();
  const [copyStatus, setCopyStatus] = useState("");
  const template = templatesStore.getTemplate(id);
  if (!template) return (
    <main className="min-h-screen bg-[var(--bg-page)] py-12 text-[var(--text-default)]">
      <div className="container"><div className={`${card} p-10 text-center`}><h1 className="text-xl font-bold">Modèle introuvable</h1><Link to="/templates" className={`${primary} mt-5`}>Retour aux modèles</Link></div></div>
    </main>
  );
  const preset = PRESETS?.[id] || TemplatesData?.PRESETS?.[id] || null;
  const questions = Array.isArray(template.questions) && template.questions.length ? template.questions : (preset?.questions || []);
  const rawImage = template.image || preset?.image;
  const imageUrl = typeof rawImage === "string" && rawImage ? rawImage : null;
  const category = template.category || "Général";
  const editorUrl = `/editor?template=${template.id}`;

  async function copyPreset() {
    try {
      await navigator.clipboard.writeText(JSON.stringify({ id: template.id, title: template.title, description: template.description, questions }, null, 2));
      setCopyStatus("Modèle copié dans le presse-papier.");
    } catch {
      setCopyStatus("Impossible de copier le modèle. Vérifiez les autorisations du navigateur.");
    }
  }

  return (
    <main className="min-h-screen bg-[var(--bg-page)] py-8 text-[var(--text-default)] md:py-12">
      <div className="container">
        <Link to="/templates" className="mb-6 inline-flex items-center gap-2 text-sm font-semibold !text-[var(--muted)] hover:!text-[var(--text-default)]">← Retour aux modèles</Link>
        <header className="overflow-hidden rounded-3xl bg-[#111827] p-6 text-white md:p-9">
          <div className={`grid items-center gap-7 ${imageUrl ? "md:grid-cols-[1fr_280px]" : ""}`}>
            <div>
              <p className="text-xs font-bold uppercase tracking-widest !text-[#C6F36B]">Aperçu du modèle</p>
              <h1 className="mt-3 text-3xl font-extrabold text-white md:text-4xl">{template.title}</h1>
              <p className="mt-4 max-w-2xl leading-7 !text-slate-300">{template.description || "Un questionnaire prêt à personnaliser selon vos besoins."}</p>
              <div className="mt-5 flex flex-wrap gap-3 text-sm text-slate-200"><span className="rounded-full bg-white/10 px-3 py-1">{category}</span><span className="rounded-full bg-white/10 px-3 py-1">{questions.length} question{questions.length !== 1 ? "s" : ""}</span></div>
              <Link to={editorUrl} className={`${primary} mt-6`}>Utiliser ce modèle →</Link>
            </div>
            {imageUrl && <img src={imageUrl} alt={template.title} loading="lazy" className="h-48 w-full rounded-2xl object-cover md:h-56" />}
          </div>
        </header>
        <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <section className="min-w-0">
            <h2 className="text-xl font-bold">Aperçu du questionnaire</h2>
            <p className="mb-5 mt-1 text-sm text-[var(--muted)]">Consultez les questions avant de personnaliser le modèle dans l’éditeur.</p>
            {questions.length ? <ol className="space-y-4">{questions.map((question, index) => <QuestionPreview key={index} question={question} index={index} />)}</ol> : <div className={`${card} p-6 text-sm text-[var(--muted)]`}>Aucune question prédéfinie pour ce modèle.</div>}
            <div className={`${card} mt-6 p-5`}>
              <h2 className="font-bold">Conseils pour utiliser ce modèle</h2>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-[var(--muted)]">
                <li>Adaptez les questions à votre public local : langue, unités et devises.</li>
                <li>Privilégiez des questions courtes et faciles à comprendre.</li>
                <li>Si vous souhaitez recontacter les répondants, informez-les de l’usage de leurs coordonnées.</li>
              </ul>
            </div>
          </section>
          <aside className="space-y-4 lg:sticky lg:top-24">
            <div className={`${card} p-5`}>
              <h2 className="font-bold">À propos du modèle</h2>
              <dl className="mt-4 space-y-4 text-sm">
                <div className="flex justify-between gap-3"><dt className="text-[var(--muted)]">Questions</dt><dd className="font-semibold">{questions.length}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-[var(--muted)]">Catégorie</dt><dd className="text-right font-semibold">{category}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-[var(--muted)]">Couverture</dt><dd>{imageUrl ? "Incluse" : "Aucune"}</dd></div>
              </dl>
              <div className="mt-5 space-y-2 border-t border-[var(--input-border)] pt-5 text-sm text-[var(--muted)]"><p>✓ Questions personnalisables</p><p>✓ Collecte en ligne et hors ligne</p></div>
              <div className="mt-5 flex flex-col gap-2">
                <Link to={editorUrl} className={primary}>Utiliser ce modèle</Link>
                <button type="button" onClick={copyPreset} className={secondary}>Copier le modèle (JSON)</button>
                {copyStatus && <p role="status" className="text-xs text-[var(--muted)]">{copyStatus}</p>}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
