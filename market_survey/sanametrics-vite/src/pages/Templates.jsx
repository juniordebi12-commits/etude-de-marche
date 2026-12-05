import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import * as templatesStore from "../data/templatesStore";
import { PRESETS } from "../data/TemplatesData";

const surface = "border border-[var(--input-border)] bg-[var(--card)] text-[var(--text-default)]";
const secondary = "inline-flex items-center justify-center rounded-xl border border-[var(--input-border)] bg-[var(--card)] px-4 py-2.5 text-sm font-semibold !text-[var(--text-default)] transition hover:bg-blue-500/10";
const primary = "inline-flex items-center justify-center rounded-xl bg-[#2563EB] px-4 py-2.5 text-sm font-semibold !text-white transition hover:bg-blue-700";
function getQuestionCount(template) {
  return Array.isArray(template.questions) ? template.questions.length : PRESETS[template.id]?.questions?.length || 0;
}
function TemplateCard({ template }) {
  const count = getQuestionCount(template);
  return (
    <article className={`group flex h-full flex-col overflow-hidden rounded-2xl ${surface} transition hover:-translate-y-0.5 hover:shadow-lg hover:border-blue-500/50`}>
      <div className="relative h-44 overflow-hidden bg-slate-100 dark:bg-slate-800">
        {template.image ? <img src={template.image} alt={template.title} loading="lazy" className="h-full w-full object-cover transition duration-300 group-hover:scale-105" /> : (
          <div className="flex h-full items-center justify-center bg-gradient-to-br from-blue-100 to-slate-100 dark:from-blue-950 dark:to-slate-800 text-blue-600 dark:text-blue-300">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>
          </div>
        )}
        <span className="absolute left-4 top-4 rounded-full bg-[#111827]/90 px-3 py-1 text-xs font-medium text-white">{template.category || "Général"}</span>
      </div>
      <div className="flex flex-1 flex-col p-5">
        {count > 0 && <span className="mb-2 text-xs font-medium text-[var(--muted)]">{count} question{count > 1 ? "s" : ""}</span>}
        <h2 className="text-lg font-bold text-[var(--text-default)]">{template.title}</h2>
        <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{template.description || "Un modèle prêt à adapter à votre besoin."}</p>
        <div className="mt-auto grid gap-2 pt-6">
          <Link to={`/templates/${template.id}`} className={secondary}>Voir l’aperçu</Link>
          <Link to={`/editor?template=${template.id}`} className={primary}>Utiliser ce modèle <span aria-hidden="true" className="ml-2">→</span></Link>
        </div>
      </div>
    </article>
  );
}
export default function Templates() {
  const [allTemplates] = useState(() => templatesStore.getTemplates());
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");
  const categories = useMemo(() => {
    const counts = new Map();
    allTemplates.forEach((template) => {
      const category = template.category || "Général";
      counts.set(category, (counts.get(category) || 0) + 1);
    });
    return [{ key: "all", label: "Tous les modèles", count: allTemplates.length }, ...Array.from(counts.entries()).map(([label, count]) => ({ key: label, label, count }))];
  }, [allTemplates]);
  const filteredTemplates = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return allTemplates.filter((template) => {
      const category = template.category || "Général";
      const matchesCategory = activeCategory === "all" || category === activeCategory;
      const matchesQuery = !normalizedQuery || template.title?.toLowerCase().includes(normalizedQuery) || template.description?.toLowerCase().includes(normalizedQuery) || category.toLowerCase().includes(normalizedQuery);
      return matchesCategory && matchesQuery;
    });
  }, [allTemplates, activeCategory, query]);
  return (
    <main className="min-h-screen bg-[var(--bg-page)] py-8 text-[var(--text-default)] md:py-12">
      <div className="container">
        <section className="relative isolate overflow-hidden rounded-3xl bg-[#111827] px-6 py-10 text-white md:px-10 md:py-12">
          <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-32 -z-10 h-96 w-96 rounded-full bg-blue-600/20 blur-3xl" />
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-widest !text-[#C6F36B]">Bibliothèque de modèles</p>
              <h1 className="mt-3 text-3xl font-extrabold !text-white md:text-4xl">Ne partez plus de zéro.</h1>
              <p className="mt-4 leading-7 !text-slate-300">Choisissez un questionnaire prêt à personnaliser, adaptez les questions à votre contexte, puis publiez votre enquête.</p>
            </div>
            <Link to="/editor" className={`${primary} w-fit shrink-0`}>+ Créer une enquête vide</Link>
          </div>
        </section>
        <section aria-label="Filtres des modèles" className={`mt-6 rounded-2xl p-5 ${surface}`}>
          <label htmlFor="template-search" className="mb-2 block text-sm font-semibold">Rechercher un modèle</label>
          <div className="relative max-w-xl">
            <svg aria-hidden="true" className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7"/><path d="m16 16 4 4"/></svg>
            <input id="template-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Ex. satisfaction, RH, terrain..." className="w-full rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] py-3 pl-11 pr-11 text-sm text-[var(--text-default)] outline-none placeholder:text-[var(--muted)] focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20" />
            {query && <button type="button" onClick={() => setQuery("")} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md px-2 py-1 text-[var(--muted)] hover:bg-blue-500/10" aria-label="Effacer la recherche">×</button>}
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            {categories.map((category) => {
              const isActive = activeCategory === category.key;
              return <button key={category.key} type="button" aria-pressed={isActive} onClick={() => setActiveCategory(category.key)} className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${isActive ? "border-blue-600 bg-blue-600 !text-white" : "border-[var(--input-border)] bg-[var(--card)] text-[var(--muted)] hover:border-blue-500"}`}>
                {category.label}<span className={`ml-2 rounded-full px-1.5 py-0.5 text-xs ${isActive ? "bg-white/20 text-white" : "bg-blue-500/10 text-[var(--text-default)]"}`}>{category.count}</span>
              </button>;
            })}
          </div>
        </section>
        <section className="mt-8">
          <div className="mb-5">
            <h2 className="text-xl font-bold">{activeCategory === "all" ? "Tous les modèles" : activeCategory}</h2>
            <p aria-live="polite" className="mt-1 text-sm text-[var(--muted)]">{filteredTemplates.length} modèle{filteredTemplates.length > 1 ? "s" : ""} disponible{filteredTemplates.length > 1 ? "s" : ""}.</p>
          </div>
          {filteredTemplates.length > 0 ? <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{filteredTemplates.map((template) => <TemplateCard key={template.id} template={template} />)}</div> : (
            <div className={`rounded-2xl border-dashed px-6 py-14 text-center ${surface}`}>
              <h2 className="text-lg font-bold">Aucun modèle trouvé</h2>
              <p className="mt-2 text-sm text-[var(--muted)]">Essayez un autre mot-clé ou réinitialisez les filtres.</p>
              <button type="button" onClick={() => { setQuery(""); setActiveCategory("all"); }} className={`${secondary} mt-5`}>Afficher tous les modèles</button>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
