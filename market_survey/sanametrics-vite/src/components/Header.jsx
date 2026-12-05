import React, { useEffect, useState } from "react";
import { Link, NavLink } from "react-router-dom";
import Logo from "../assets/LogoSana.png";
import { useAuth } from "../api/useAuth";

const navLinkClass = ({ isActive }) =>
  `rounded-lg px-3 py-2 text-sm font-medium transition ${isActive ? "bg-[#C6F36B]/10 !text-[#C6F36B]" : "!text-slate-300 hover:bg-white/10 hover:!text-white"}`;
const primaryClass = "inline-flex items-center justify-center rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-semibold !text-white transition hover:bg-[#1D4ED8]";
const outlineClass = "rounded-lg border border-slate-600 px-3 py-2 text-sm font-medium !text-slate-100 transition hover:bg-white/10";

export default function Header() {
  const { isAuthenticated, logout, access } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [dark, setDark] = useState(() => localStorage.getItem("theme") === "dark");
  const loggedIn = isAuthenticated || Boolean(access);
  const closeMobileMenu = () => setMobileOpen(false);
  const toggleTheme = () => setDark(value => !value);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("theme", dark ? "dark" : "light");
  }, [dark]);

  useEffect(() => {
    if (!mobileOpen) return;
    const handleKey = event => { if (event.key === "Escape") setMobileOpen(false); };
    const media = window.matchMedia("(min-width: 1024px)");
    const handleResize = event => { if (event.matches) setMobileOpen(false); };
    window.addEventListener("keydown", handleKey);
    media.addEventListener("change", handleResize);
    return () => {
      window.removeEventListener("keydown", handleKey);
      media.removeEventListener("change", handleResize);
    };
  }, [mobileOpen]);

  const links = loggedIn ? [
    ["/dashboard", "Dashboard"], ["/editor", "Créer une enquête"],
    ["/features", "Fonctionnalités"], ["/billing", "Crédits IA"]
  ] : [["/pricing", "Tarifs"], ["/about", "À propos"]];

  function Brand() {
    return <Link to="/" onClick={closeMobileMenu} className="flex shrink-0 items-center gap-2.5">
      <img src={Logo} alt="" className="h-8 w-8 object-contain" />
      <span className="text-lg font-bold tracking-tight !text-white">SanaMetric</span>
    </Link>;
  }

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-slate-800 !bg-[#111827] !text-white">
        <div className="container flex min-h-18 items-center justify-between gap-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <Brand />
            <nav aria-label="Navigation principale" className="ml-4 hidden items-center gap-1 lg:flex">
              {links.map(([to, label]) => <NavLink key={to} to={to} className={navLinkClass}>{label}</NavLink>)}
            </nav>
          </div>
          <div className="hidden shrink-0 items-center gap-2 lg:flex">
            <button type="button" onClick={toggleTheme} className={outlineClass} aria-label={dark ? "Passer au mode clair" : "Passer au mode sombre"} title="Changer le thème">
              <span className="text-[#C6F36B]">{dark ? "☀" : "☾"}</span>
            </button>
            {!loggedIn ? <>
              <NavLink to="/login" className={navLinkClass}>Se connecter</NavLink>
              <NavLink to="/register" className={primaryClass}>Commencer</NavLink>
            </> : <button type="button" onClick={logout} className={`${outlineClass} hover:!text-red-300`}>Déconnexion</button>}
          </div>
          <button type="button" onClick={() => setMobileOpen(true)} className={`${outlineClass} lg:hidden`} aria-label="Ouvrir le menu" aria-expanded={mobileOpen} aria-controls="mobile-navigation">☰</button>
        </div>
      </header>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 lg:hidden" onClick={closeMobileMenu}>
          <aside id="mobile-navigation" aria-label="Menu mobile" className="absolute right-0 top-0 flex h-full w-[85%] max-w-sm flex-col overflow-y-auto !bg-[#111827] p-6 !text-white shadow-2xl" onClick={event => event.stopPropagation()}>
            <div className="mb-8 flex items-center justify-between gap-2">
              <Brand />
              <button type="button" onClick={closeMobileMenu} className={outlineClass} aria-label="Fermer le menu">×</button>
            </div>
            <nav aria-label="Navigation mobile" className="flex flex-col gap-1">
              <div className="mb-2 text-xs font-bold uppercase tracking-wider text-[#C6F36B]">Navigation</div>
              {!loggedIn && <NavLink to="/features" onClick={closeMobileMenu} className={navLinkClass}>Fonctionnalités</NavLink>}
              {links.map(([to, label]) => <NavLink key={to} to={to} onClick={closeMobileMenu} className={navLinkClass}>{label}</NavLink>)}
            </nav>
            <div className="mt-auto border-t border-slate-700 pt-5">
              <button type="button" onClick={toggleTheme} className={`${outlineClass} mb-3 w-full text-left`}>{dark ? "☀ Passer au mode clair" : "☾ Passer au mode sombre"}</button>
              {!loggedIn ? <div className="grid grid-cols-2 gap-3">
                <Link to="/login" onClick={closeMobileMenu} className={`${outlineClass} text-center`}>Connexion</Link>
                <Link to="/register" onClick={closeMobileMenu} className={primaryClass}>Commencer</Link>
              </div> : <button type="button" onClick={() => { logout(); closeMobileMenu(); }} className="w-full rounded-lg border border-red-400/30 bg-red-500/10 px-4 py-2.5 text-left text-sm font-semibold !text-red-300">Déconnexion</button>}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
