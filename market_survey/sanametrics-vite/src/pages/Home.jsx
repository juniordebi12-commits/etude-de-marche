import React from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../api/useAuth";

function HeroPreview() {
  return (
    <div className="relative mx-auto w-full max-w-xl">
      <div className="absolute -inset-4 rounded-3xl bg-blue-300/30 blur-2xl dark:bg-blue-600/15" />

      <div className="relative rounded-3xl border border-slate-800 bg-[#111827] p-5 shadow-2xl md:p-7">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-[#C6F36B]">
              Étude en cours
            </div>
            <div className="mt-1 font-bold text-white">
              Satisfaction clients
            </div>
          </div>

          <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700">
            Active
          </span>
        </div>

        <div className="mb-5 grid grid-cols-3 gap-2 sm:gap-2 sm:p-3">
          <div className="rounded-xl bg-blue-500/15 p-2 sm:p-3">
            <div className="text-xs text-slate-400">Répondants</div>
            <div className="mt-1 text-xl font-extrabold text-blue-300">
              128
            </div>
          </div>

          <div className="rounded-xl bg-violet-500/15 p-2 sm:p-3">
            <div className="text-xs text-slate-400">Complétion</div>
            <div className="mt-1 text-xl font-extrabold text-violet-300">
              86%
            </div>
          </div>

          <div className="rounded-xl bg-emerald-500/15 p-2 sm:p-3">
            <div className="text-xs text-slate-400">Questions</div>
            <div className="mt-1 text-xl font-extrabold text-emerald-300">
              12
            </div>
          </div>
        </div>

        <div className="mb-3 flex items-center justify-between">
          <span className="text-sm font-semibold text-slate-100">
            Collecte cette semaine
          </span>
          <span className="text-sm font-bold text-[#C6F36B]">+32%</span>
        </div>

        <div className="flex h-28 items-end gap-2">
          {[35, 52, 42, 68, 55, 82, 94].map((height, index) => (
            <div
              key={index}
              className={`flex-1 rounded-t-lg ${index === 6 ? "bg-[#C6F36B]" : "bg-[#2563EB]"}`}
              style={{ height: `${height}%`, opacity: index === 6 ? 1 : 0.65 + index * 0.05 }}
            />
          ))}
        </div>

        <div className="mt-3 flex justify-between text-xs text-slate-400">
          <span>Lun.</span>
          <span>Mar.</span>
          <span>Mer.</span>
          <span>Jeu.</span>
          <span>Ven.</span>
          <span>Sam.</span>
          <span>Dim.</span>
        </div>
      </div>
    </div>
  );
}

function Hero({ loggedIn }) {
  const primaryTo = loggedIn ? "/editor" : "/register";
  const primaryLabel = loggedIn ? "Créer une enquête" : "Créer mon compte";
  const secondaryTo = loggedIn ? "/dashboard" : "/pricing";
  const secondaryLabel = loggedIn ? "Ouvrir le dashboard" : "Voir les tarifs";

  return (
    <section className="sanametric-hero relative isolate overflow-hidden bg-[#F5F7FA] dark:bg-[#111827]">
      <style>{`.sanametric-hero .hero-copy { color: #475569 !important; } .sanametric-hero .hero-secondary { color: #1e293b !important; } .dark .sanametric-hero .hero-copy, [data-theme="dark"] .sanametric-hero .hero-copy { color: #cbd5e1 !important; } .dark .sanametric-hero .hero-secondary, [data-theme="dark"] .sanametric-hero .hero-secondary { color: #f8fafc !important; }`}</style>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,rgba(37,99,235,0.12),transparent_55%)]" />
      {/* Decorative waves — independent of the footer */}
      <svg aria-hidden="true" focusable="false" viewBox="0 0 1440 180" preserveAspectRatio="none" className="pointer-events-none absolute bottom-0 left-0 -z-10 h-16 w-full sm:h-24 md:h-32">
        <defs>
          <linearGradient id="home-wave-blue" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#2563EB" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#93C5FD" stopOpacity="0.08" />
          </linearGradient>
        </defs>
        <path d="M0 0 C120 80 235 130 410 155 C490 167 550 175 650 180 H0 Z" fill="#60A5FA" className="opacity-10 dark:opacity-15" />
        <path d="M0 150 C100 165 170 100 285 116 C390 130 460 165 540 180 H0 Z" fill="url(#home-wave-blue)" className="opacity-90 dark:opacity-70" />
      </svg>
      <div className="container relative z-10 grid grid-cols-1 items-center gap-12 pt-14 pb-24 md:grid-cols-2 md:pt-24 md:pb-32">
        <div>
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-200">
            <span className="h-2 w-2 rounded-full bg-[#C6F36B] ring-1 ring-[#52751A]" />
            La plateforme d’études de terrain
          </div>

          <h1 className="text-4xl font-extrabold leading-tight text-slate-950 dark:text-white md:text-5xl">
            Créez, collectez et analysez vos enquêtes dans{" "}
            <span className="box-decoration-clone rounded-md bg-[#C6F36B] px-1.5 text-[#111827]">un seul outil.</span>
          </h1>

          <p className="hero-copy mt-6 max-w-xl text-base leading-7 text-slate-600 dark:text-slate-200 md:text-lg">
            SanaMetric vous aide à créer un questionnaire, collecter les
            réponses et produire des résultats clairs avec des exports Excel,
            PDF et une analyse assistée par IA.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link
              to={primaryTo}
              className="rounded-xl bg-[#2563EB] px-6 py-3 text-center font-semibold text-white text-on-brand shadow-lg shadow-blue-600/20 transition hover:bg-blue-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600"
            >
              {primaryLabel} <span aria-hidden="true" className="ml-2">→</span>
            </Link>

            <Link
              to={secondaryTo}
              className="hero-secondary rounded-xl border border-slate-300 bg-white px-6 py-3 text-center font-semibold text-slate-800 transition hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700"
            >
              {secondaryLabel}
            </Link>
          </div>

          <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-sm text-slate-600 dark:text-slate-300">
            <span><span aria-hidden="true" className="mr-1 font-bold text-[#52751A] dark:text-[#C6F36B]">✓</span>Collecte online et offline</span>
            <span><span aria-hidden="true" className="mr-1 font-bold text-[#52751A] dark:text-[#C6F36B]">✓</span>Dashboard clair</span>
            <span><span aria-hidden="true" className="mr-1 font-bold text-[#52751A] dark:text-[#C6F36B]">✓</span>Exports PDF et Excel</span>
          </div>
        </div>

        <HeroPreview />
      </div>
    </section>
  );
}

function FeatureIcon({ type, className = "h-6 w-6" }) {
  const paths = {
    form: <><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/></>,
    collect: <><rect x="7" y="2" width="10" height="20" rx="2"/><path d="m10 12 2 2 4-5M11 18h2"/></>,
    chart: <><path d="M4 3v17h17M8 15v-4M13 15V7M18 15V4"/></>,
  };
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className={className}>{paths[type]}</svg>;
}

function WorkflowSection() {
  const steps = [
    { number: "01", icon: "form", title: "Créez votre enquête", description: "Partez d’un modèle, créez vos questions ou utilisez l’IA pour obtenir une première structure." },
    { number: "02", icon: "collect", title: "Partagez et collectez", description: "Collectez vos réponses sur le terrain, avec ou sans connexion Internet, puis synchronisez-les." },
    { number: "03", icon: "chart", title: "Analysez et exportez", description: "Suivez vos indicateurs, consultez les graphiques et exportez vos résultats en Excel ou PDF." },
  ];
  return (
    <section className="relative isolate overflow-hidden border-y border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top,rgba(37,99,235,0.08),transparent_65%)]" />
      <div className="container py-16 md:py-24">
        <div className="mx-auto max-w-2xl text-center">
          <p className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-200"><span className="h-2 w-2 rounded-full bg-[#C6F36B] ring-1 ring-[#52751A]"/> UN PARCOURS SIMPLE</p>
          <h2 className="mt-4 text-2xl font-bold text-slate-950 dark:text-white md:text-3xl">De la question à la décision, <span className="text-blue-700 dark:text-blue-300">sans complication.</span></h2>
          <p className="mt-4 text-slate-600 dark:text-slate-300">Tout ce dont vous avez besoin pour mener une enquête utile et exploiter ses résultats.</p>
        </div>
        <div className="relative mt-12 grid gap-5 md:grid-cols-3">
          <div aria-hidden="true" className="absolute left-[16%] right-[16%] top-10 hidden border-t-2 border-dashed border-blue-300 dark:border-blue-800 md:block"/>
          {steps.map(step => (
            <article key={step.number} className="relative rounded-2xl border border-slate-200 bg-[#F5F7FA] p-6 shadow-sm transition motion-safe:hover:-translate-y-1 hover:border-blue-400 hover:shadow-lg dark:border-slate-700 dark:bg-[#111827]">
              <div className="flex items-center justify-between"><span className="grid h-12 w-12 place-items-center rounded-xl bg-[#111827] text-[#C6F36B] dark:bg-blue-950"><FeatureIcon type={step.icon}/></span><span className="rounded-lg bg-[#C6F36B] px-3 py-1 text-lg font-extrabold text-[#111827]">{step.number}</span></div>
              <h3 className="mt-6 text-lg font-bold text-slate-900 dark:text-white">{step.title}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">{step.description}</p>
              <div aria-hidden="true" className="mt-5 h-1 w-10 rounded-full bg-blue-600"/>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function FeaturePreview({ type }) {
  return <div aria-hidden="true" className="flex min-h-36 flex-col justify-center gap-3 rounded-xl border border-slate-700 bg-[#111827] p-4 text-xs text-slate-200">
    {type === "form" && <><div className="flex items-center justify-between"><span>Questionnaire</span><span className="rounded bg-[#C6F36B] px-2 py-1 font-bold text-[#111827]">IA</span></div>{["Question 01", "Question 02"].map(q => <div key={q} className="flex items-center gap-2 rounded-md bg-slate-800 p-2"><span className="h-3 w-3 rounded border border-blue-400"/>{q}<span className="ml-auto h-1.5 w-10 rounded bg-slate-600"/></div>)}</>}
    {type === "collect" && <><div className="flex items-center gap-2"><FeatureIcon type="collect"/><span>Collecte terrain</span></div><div className="rounded-lg bg-slate-800 p-3"><div className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-[#C6F36B]"/> Mode hors connexion</div><div className="mt-2 text-slate-400">Synchronisation au retour du réseau</div></div></>}
    {type === "chart" && <><div className="flex justify-between"><span>Analyse des résultats</span><span className="font-bold text-[#C6F36B]">IA</span></div><div className="flex h-16 items-end gap-2">{[35,65,48,80,95].map((h,i)=><span key={i} style={{height:`${h}%`}} className={`flex-1 rounded-t ${i===4 ? "bg-[#C6F36B]" : "bg-blue-600"}`}/>)}</div><div className="flex gap-2"><span className="rounded bg-slate-800 px-2 py-1">Excel</span><span className="rounded bg-slate-800 px-2 py-1">PDF</span></div></>}
  </div>;
}

function CoreFeaturesSection() {
  const features = [
    { icon: "form", title: "Création accélérée", text: "Utilisez l’éditeur, partez d’un modèle ou demandez à l’IA de préparer votre questionnaire." },
    { icon: "collect", title: "Collecte online et offline", text: "Collectez les réponses sur le terrain et centralisez-les pour suivre l’avancement de vos enquêtes." },
    { icon: "chart", title: "Résultats exploitables", text: "Visualisez les graphiques, obtenez une synthèse IA et exportez vos résultats en Excel ou PDF." },
  ];
  return (
    <section className="relative isolate overflow-hidden bg-[#F5F7FA] dark:bg-[#111827]">
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,rgba(37,99,235,0.10),transparent_60%)]"/>
      <div className="container py-16 md:py-24">
        <div className="max-w-2xl">
          <p className="text-xs font-bold tracking-wider text-blue-700 dark:text-blue-300">L’ESSENTIEL POUR DÉMARRER</p>
          <h2 className="mt-3 text-2xl font-bold text-slate-950 dark:text-white md:text-3xl">Un outil simple pour <span className="box-decoration-clone rounded bg-[#C6F36B] px-1 text-[#111827]">comprendre votre marché.</span></h2>
          <p className="mt-5 leading-7 text-slate-600 dark:text-slate-300">Les outils essentiels pour mener une enquête de qualité et prendre des décisions à partir de données réelles.</p>
        </div>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {features.map(feature => <article key={feature.icon} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-400 hover:shadow-lg dark:border-slate-700 dark:bg-slate-900"><FeaturePreview type={feature.icon}/><div className="mt-5 flex items-center gap-2 text-blue-700 dark:text-blue-300"><FeatureIcon type={feature.icon}/><h3 className="font-bold text-slate-900 dark:text-white">{feature.title}</h3></div><p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">{feature.text}</p></article>)}
        </div>
      </div>
    </section>
  );
}

function FinalCallToAction({ loggedIn }) {
  const destination = loggedIn ? "/editor" : "/register";
  const label = loggedIn ? "Créer une enquête" : "Commencer gratuitement";
  return (
    <section className="bg-[#F5F7FA] pb-16 dark:bg-[#111827] md:pb-24">
      <div className="container">
        <div className="relative isolate overflow-hidden rounded-3xl border border-slate-700 bg-[#111827] px-6 py-12 shadow-xl md:px-12 md:py-16">
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,rgba(37,99,235,0.40),transparent_70%)]"/>
          <svg aria-hidden="true" viewBox="0 0 1000 140" preserveAspectRatio="none" className="pointer-events-none absolute bottom-0 left-0 -z-10 h-20 w-full"><path d="M0 30 C180 160 290 10 480 95 S790 140 1000 140 H0Z" fill="#2563EB" opacity=".25"/><path d="M0 105 C160 135 240 35 400 90 S650 140 1000 140 H0Z" fill="#60A5FA" opacity=".18"/></svg>
          <div className="mx-auto flex max-w-4xl flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div><p className="text-sm font-semibold text-[#C6F36B]">Commencez simplement</p><h2 className="mt-3 text-2xl font-bold text-white md:text-3xl">Prêt à mieux comprendre votre marché ?</h2><p className="mt-3 max-w-2xl text-sm leading-7 text-slate-200">Créez une première enquête et retrouvez ses résultats dans votre dashboard.</p></div>
            <Link to={destination} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-6 py-3 font-semibold text-white text-on-brand shadow-lg transition hover:bg-blue-500">{label}<span aria-hidden="true">→</span></Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function Home() {
  const { isAuthenticated, access } = useAuth();
  const loggedIn = isAuthenticated || Boolean(access);

  return (
    <div className="bg-[#F5F7FA] dark:bg-[#111827]">
      <Hero loggedIn={loggedIn} />
      <WorkflowSection />
      <CoreFeaturesSection />
      <FinalCallToAction loggedIn={loggedIn} />
    </div>
  );
}