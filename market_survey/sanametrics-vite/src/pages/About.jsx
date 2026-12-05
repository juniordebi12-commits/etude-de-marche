import React from "react";
import { Link } from "react-router-dom";

const values = [
  { number: "01", title: "Vision", text: "Rendre la collecte et l’analyse de données accessibles à toutes les équipes, même sans profil technique." },
  { number: "02", title: "Mission", text: "Offrir une plateforme simple, fiable et adaptée au terrain pour construire des enquêtes et agir plus vite." },
  { number: "03", title: "Valeurs", text: "Simplicité, fiabilité, transparence dans l’usage des données et recherche d’un impact concret." },
];
const strengths = ["Adapté aux conditions de connexion limitée", "Conçu pour les équipes et collecteurs multi-sites", "Exports Excel et PDF prêts à partager", "Pensé pour l’Afrique et les réalités du terrain"];

export default function About() {
  return (
    <main className="min-h-screen bg-[var(--bg-page)] text-[var(--text-default)]">
      <section className="relative overflow-hidden bg-[#111827] text-white">
        <div aria-hidden="true" className="pointer-events-none absolute -right-32 -top-40 h-96 w-96 rounded-full border-[48px] border-blue-500/10" />
        <div className="container relative py-16 md:py-24">
          <div className="max-w-3xl">
            <p className="mb-5 text-xs font-semibold uppercase tracking-[0.22em] text-[#C6F36B]">À propos de SanaMetric</p>
            <h1 className="text-4xl font-extrabold leading-tight tracking-tight text-white md:text-6xl">Des données utiles,<br /><span className="text-[#C6F36B]">des décisions plus justes.</span></h1>
            <p className="mt-6 max-w-2xl text-base leading-8 text-slate-300 md:text-lg">SanaMetric aide les organisations à créer des enquêtes, collecter des informations sur le terrain et transformer leurs réponses en décisions concrètes.</p>
            <div className="mt-8 flex flex-wrap gap-3 text-sm">
              {["Pensé pour le terrain", "Données centralisées", "Analyse accessible"].map(item => <span key={item} className="rounded-full border border-slate-600 bg-white/5 px-4 py-2 text-slate-200">{item}</span>)}
            </div>
          </div>
        </div>
        <svg aria-hidden="true" viewBox="0 0 1440 40" preserveAspectRatio="none" className="block h-6 w-full md:h-10"><path d="M0 25 Q360 0 720 22 T1440 15 V40 H0Z" fill="var(--bg-page)" /></svg>
      </section>
      <section className="container py-12 md:py-16">
        <div className="mb-8 max-w-2xl">
          <p className="text-sm font-semibold text-blue-700 dark:text-blue-300">Notre engagement</p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight md:text-3xl">Un outil conçu pour les réalités concrètes</h2>
        </div>
        <div className="grid gap-5 md:grid-cols-3">
          {values.map(value => <article key={value.number} className="rounded-2xl border border-[var(--input-border)] bg-[var(--card)] p-6 transition hover:border-blue-500/70">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-sm font-bold text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">{value.number}</span>
            <h3 className="mt-5 text-xl font-bold">{value.title}</h3>
            <p className="mt-3 text-sm leading-7 text-[var(--muted)]">{value.text}</p>
          </article>)}
        </div>
      </section>
      <section className="container pb-12 md:pb-16">
        <div className="grid gap-8 rounded-3xl border border-[var(--input-border)] bg-[var(--card)] p-7 md:grid-cols-[1.2fr_1fr] md:items-center md:p-10">
          <div>
            <p className="text-sm font-semibold text-blue-700 dark:text-blue-300">Une solution ancrée dans le réel</p>
            <h2 className="mt-2 text-2xl font-bold md:text-3xl">Un outil né du terrain</h2>
            <p className="mt-4 max-w-xl text-sm leading-7 text-[var(--muted)] md:text-base">SanaMetric ne se limite pas à créer des formulaires. La plateforme accompagne les études de marché, le feedback client, les enquêtes internes et les évaluations de projets, de la collecte jusqu’au rapport final.</p>
          </div>
          <ul className="space-y-4 rounded-2xl bg-[var(--bg-page)] p-5 text-sm">
            {strengths.map(item => <li key={item} className="flex items-start gap-3"><span aria-hidden="true" className="font-bold text-blue-700 dark:text-blue-300">✓</span><span>{item}</span></li>)}
          </ul>
        </div>
      </section>
      <section className="container pb-16 md:pb-20">
        <div className="flex flex-col items-start justify-between gap-7 rounded-3xl bg-[#111827] px-7 py-10 text-white md:flex-row md:items-center md:px-10">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-[#C6F36B]">Commencez simplement</p>
            <h2 className="mt-2 text-2xl font-bold text-white md:text-3xl">Prêt à mieux comprendre votre marché ?</h2>
            <p className="mt-3 text-slate-300">Créez votre première enquête et suivez vos résultats depuis votre tableau de bord.</p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-3 md:flex-col">
            <Link to="/editor" className="rounded-xl bg-[#C6F36B] px-5 py-3 text-center text-sm font-semibold no-underline transition hover:bg-[#D7FA95]" style={{ color: "#111827" }}>Créer une enquête</Link>
            <Link to="/features" className="rounded-xl border border-slate-600 px-5 py-3 text-center text-sm font-semibold no-underline transition hover:bg-slate-800" style={{ color: "#F1F5F9" }}>Voir les fonctionnalités</Link>
          </div>
        </div>
      </section>
    </main>
  );
}
