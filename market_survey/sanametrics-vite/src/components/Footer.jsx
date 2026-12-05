import React from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../api/useAuth";
import Logo from "../assets/LogoSana.png";

const linkClass = "text-sm text-slate-300 transition-colors hover:text-[#C6F36B] focus-visible:text-[#C6F36B]";

export default function Footer() {
  const { isAuthenticated, access } = useAuth();
  const loggedIn = isAuthenticated || Boolean(access);
  const currentYear = new Date().getFullYear();
  const ctaTo = loggedIn ? "/editor" : "/register";
  const ctaLabel = loggedIn ? "Créer une enquête" : "Créer mon compte";

  return (
    <footer className="relative isolate overflow-hidden bg-[#111827] text-slate-300">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-br from-[#111827] to-[#101F3B]" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#2563EB] via-[#C6F36B] to-transparent" />
      <svg aria-hidden="true" viewBox="0 0 800 160" preserveAspectRatio="none" className="pointer-events-none absolute bottom-0 left-0 -z-10 h-32 w-full max-w-3xl" >
        <path d="M0 90 C180 0 320 160 800 160 H0 Z" fill="#2563EB" opacity="0.09" />
      </svg>
      <div className="container py-12 md:py-16">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <Link to="/" className="flex w-fit items-center gap-2.5 no-underline">
              <img src={Logo} alt="" className="h-9 w-9 object-contain" />
              <span className="text-xl font-bold tracking-tight text-white">SanaMetric</span>
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-7 text-slate-300">
              Créez vos enquêtes, collectez vos données avec ou sans connexion Internet, puis transformez vos résultats en décisions.
            </p>
            <Link to={ctaTo} className="mt-5 inline-flex items-center gap-3 rounded-lg bg-[#2563EB] px-5 py-3 text-sm font-semibold text-on-brand transition-colors hover:bg-[#1D4ED8]">
              {ctaLabel}<span aria-hidden="true">→</span>
            </Link>
          </div>
          <div>
            <h3 className="mb-4 text-sm font-bold text-white">Découvrir</h3>
            <ul className="space-y-3">
              <li><Link to="/features" className={linkClass}>Fonctionnalités</Link></li>
              <li><Link to="/pricing" className={linkClass}>Tarifs</Link></li>
              {loggedIn && <li><Link to="/dashboard" className={linkClass}>Mon dashboard</Link></li>}
            </ul>
          </div>
          <div>
            <h3 className="mb-4 text-sm font-bold text-white">SanaMetric</h3>
            <ul className="space-y-3">
              <li><Link to="/about" className={linkClass}>À propos</Link></li>
              <li><a href="mailto:contact@sana.app" className={linkClass}>Nous contacter</a></li>
              {!loggedIn && <>
                <li><Link to="/login" className={linkClass}>Se connecter</Link></li>
                <li><Link to="/register" className={linkClass}>Créer un compte</Link></li>
              </>}
            </ul>
          </div>
        </div>
        <div className="mt-12 flex flex-col gap-4 border-t border-slate-700/70 pt-6 pb-12 text-xs md:flex-row md:items-center md:justify-between">
          <p className="m-0 text-slate-400">© {currentYear} SanaMetric. Tous droits réservés.</p>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {["Créer", "Collecter", "Analyser"].map((label) => (
              <span key={label} className="inline-flex items-center gap-2 text-slate-300">
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#C6F36B]" />{label}
              </span>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
