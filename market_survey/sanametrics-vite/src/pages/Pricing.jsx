import React from "react";
import { Link } from "react-router-dom";

const CREDIT_PACKS = [
  {
    id: "c1",
    name: "Découverte",
    credits: 10,
    price: "1 000 FCFA",
    unitPrice: "100 FCFA / crédit",
    description: "Pour découvrir les fonctions IA de SanaMetric.",
    examples: [
      "2 questionnaires IA ou 2 exports",
      "Ou 1 analyse IA",
      "Aucun abonnement",
    ],
  },
  {
    id: "c2",
    name: "Terrain",
    credits: 40,
    price: "3 000 FCFA",
    unitPrice: "75 FCFA / crédit",
    description: "Pour les équipes qui collectent régulièrement.",
    examples: [
      "8 questionnaires IA ou 8 exports",
      "Ou 5 analyses IA",
      "25 % moins cher par crédit",
    ],
  },
  {
    id: "c3",
    name: "Croissance",
    credits: 100,
    price: "6 000 FCFA",
    unitPrice: "60 FCFA / crédit",
    description: "Le meilleur équilibre pour suivre plusieurs enquêtes.",
    examples: [
      "20 questionnaires IA ou 20 exports",
      "Ou 12 analyses IA",
      "40 % moins cher par crédit",
    ],
    recommended: true,
  },
  {
    id: "c4",
    name: "Organisation",
    credits: 250,
    price: "12 000 FCFA",
    unitPrice: "48 FCFA / crédit",
    description: "Pour les organisations et équipes à fort volume.",
    examples: [
      "50 questionnaires IA ou 50 exports",
      "Ou 31 analyses IA",
      "Meilleur prix par crédit",
    ],
  },
];

function CreditPack({ pack }) {
  return (
    <article
      className={`relative flex flex-col rounded-2xl border p-6 ${
        pack.recommended
          ? "border-blue-500 bg-[var(--card)] ring-1 ring-blue-500"
          : "border-[var(--input-border)] bg-[var(--card)]"
      }`}
    >
      {pack.recommended && (
        <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-blue-600 px-3 py-1 text-xs font-bold text-white">
          Recommandé
        </span>
      )}

      <div className="pb-7">
        <p className="text-sm font-medium text-blue-700 dark:text-blue-300">{pack.name}</p>

        <div className="mt-3 flex items-end gap-2">
          <span className="text-4xl font-extrabold text-[var(--text-default)]">
            {pack.credits}
          </span>
          <span className="pb-1 text-sm text-[var(--muted)]">crédits</span>
        </div>

        <p className="mt-3 text-sm leading-6 text-[var(--muted)]">
          {pack.description}
        </p>

        <div className="mt-6 border-y border-[var(--input-border)] py-4">
          <p className="text-2xl font-bold text-[var(--text-default)]">{pack.price}</p>
          <p className="mt-1 text-xs text-[var(--muted)]">{pack.unitPrice}</p>
        </div>

        <ul className="mt-5 space-y-3 text-sm text-[var(--text-default)]">
          {pack.examples.map((item) => (
            <li key={item} className="flex gap-2">
              <span className="font-bold text-blue-700 dark:text-blue-300">✓</span>
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>

      <Link
        to={`/billing?pack=${pack.id}`}
        className="mt-auto block rounded-xl bg-blue-600 px-4 py-3 text-center text-sm font-semibold transition hover:bg-blue-500"
        style={{ color: "#FFFFFF" }}
      >
        Choisir ce pack
      </Link>
    </article>
  );
}

export default function Pricing() {
  return (
    <main className="min-h-screen bg-[var(--bg-page)] text-[var(--text-default)]">
      <section className="bg-[#111827] border-b border-slate-800">
  <div className="container py-14 md:py-16">
    <div className="mx-auto max-w-3xl text-center">
      <p
        className="text-xs font-semibold uppercase tracking-[0.22em]"
        style={{ color: "#C6F36B" }}
      >
        Crédits IA SanaMetric
      </p>

      <h1
        className="mt-4 text-4xl font-extrabold leading-tight md:text-5xl"
        style={{ color: "#FFFFFF" }}
      >
        Payez uniquement <span className="text-[#C6F36B]">ce que vous utilisez.</span>
      </h1>

      <p
        className="mx-auto mt-5 max-w-2xl text-base leading-8 md:text-lg"
        style={{ color: "#CBD5E1" }}
      >
        Achetez des crédits une seule fois et utilisez-les quand vous en avez
        besoin. Aucun abonnement, aucune limite mensuelle.
      </p>
    </div>
  </div>
</section>
      <section className="container py-14 md:py-20">
        <div className="mx-auto mb-10 max-w-3xl text-center">
          <p className="text-sm font-medium text-blue-700 dark:text-blue-300">
            Des crédits utiles, pas des fonctionnalités bloquées
          </p>

          <h2 className="mt-2 text-2xl font-bold text-[var(--text-default)] md:text-3xl">
            Vos enquêtes restent accessibles
          </h2>

          <p className="mx-auto mt-3 max-w-2xl text-sm leading-7 text-[var(--muted)]">
            Créer, partager, collecter et consulter vos enquêtes reste
            disponible. Les crédits servent à la génération IA, à l’analyse IA
            et aux exports professionnels.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          {CREDIT_PACKS.map((pack) => (
            <CreditPack key={pack.id} pack={pack} />
          ))}
        </div>
      </section>

      <section className="container pb-14 md:pb-20">
        <div className="grid gap-5 md:grid-cols-3">
          <article className="rounded-2xl border border-[var(--input-border)] bg-[var(--card)] p-7">
            <p className="text-sm font-semibold text-blue-700 dark:text-blue-300">
              Génération de questionnaire
            </p>

            <h2 className="mt-2 text-xl font-bold text-[var(--text-default)]">
              5 crédits par génération
            </h2>

            <p className="mt-3 text-sm leading-7 text-[var(--muted)]">
              Décrivez votre besoin et l’IA propose un questionnaire structuré
              que vous pouvez relire et modifier avant de l’envoyer vers
              l’éditeur.
            </p>
          </article>

          <article className="rounded-2xl border border-[var(--input-border)] bg-[var(--card)] p-7">
            <p className="text-sm font-semibold text-blue-700 dark:text-blue-300">
              Analyse d’enquête
            </p>

            <h2 className="mt-2 text-xl font-bold text-[var(--text-default)]">
              8 crédits par analyse
            </h2>

            <p className="mt-3 text-sm leading-7 text-[var(--muted)]">
              Choisissez une enquête et obtenez une synthèse lisible, les
              tendances importantes, les points d’attention et des
              recommandations concrètes.
            </p>
          </article>

          <article className="rounded-2xl border border-[var(--input-border)] bg-[var(--card)] p-7">
            <p className="text-sm font-semibold text-blue-700 dark:text-blue-300">
              Exports professionnels
            </p>

            <h2 className="mt-2 text-xl font-bold text-[var(--text-default)]">
              5 crédits par export
            </h2>

            <p className="mt-3 text-sm leading-7 text-[var(--muted)]">
              Téléchargez un rapport PDF ou un fichier Excel de vos résultats
              et analyses, prêt à partager avec votre équipe.
            </p>
          </article>
        </div>
      </section>

      <section className="border-y border-[var(--input-border)] bg-[var(--bg)]">
        <div className="container grid gap-8 py-12 md:grid-cols-[1fr_1.2fr] md:py-16">
          <div>
            <p className="text-sm font-semibold text-blue-700 dark:text-blue-300">
              Questions fréquentes
            </p>

            <h2 className="mt-2 text-2xl font-bold text-[var(--text-default)]">
              Simple et transparent
            </h2>
          </div>

          <div className="space-y-6">
            <div>
              <h3 className="font-semibold text-[var(--text-default)]">
                Les crédits expirent-ils chaque mois ?
              </h3>
              <p className="mt-1 text-sm leading-6 text-[var(--muted)]">
                Non. Les crédits achetés restent disponibles sur votre compte :
                il ne s’agit pas d’un abonnement mensuel.
              </p>
            </div>

            <div>
              <h3 className="font-semibold text-[var(--text-default)]">
                Puis-je utiliser SanaMetric sans crédits ?
              </h3>
              <p className="mt-1 text-sm leading-6 text-[var(--muted)]">
                Oui. Vous pouvez créer, collecter et consulter vos enquêtes
                sans crédit. Les crédits servent aux fonctions IA et aux
                exports professionnels PDF ou Excel.
              </p>
            </div>

            <div>
              <h3 className="font-semibold text-[var(--text-default)]">
                Comment connaître mon solde ?
              </h3>
              <p className="mt-1 text-sm leading-6 text-[var(--muted)]">
                Votre solde et l’historique des utilisations seront affichés
                dans votre espace crédits.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="container py-14 md:py-20">
        <div className="flex flex-col items-start justify-between gap-6 rounded-3xl border border-slate-700 bg-[#111827] p-8 md:flex-row md:items-center md:p-10">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold text-white md:text-3xl">
              Commencez avec vos premières idées.
            </h2>

            <p className="mt-3 text-slate-300">
              Créez une enquête manuellement ou laissez l’IA vous proposer une
              première version en quelques secondes.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              to="/ai-chat"
              className="rounded-xl bg-[#C6F36B] px-5 py-3 text-sm font-semibold transition hover:bg-[#B4E45A]"
              style={{ color: "#111827" }}
            >
              Générer avec l’IA
            </Link>

            <Link
              to="/billing"
              style={{ color: "#FFFFFF" }}
              className="rounded-xl border border-slate-600 px-5 py-3 text-sm font-semibold text-white transition hover:border-slate-400 hover:bg-slate-800"
            >
              Voir mon solde
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
