import React, { useState, useEffect } from "react";
import { useAuth } from "../api/useAuth";
import {
  useLocation,
  useNavigate,
  Link,
} from "react-router-dom";


const field =
  "mt-2 w-full rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] px-4 py-3 text-sm text-[var(--text-default)]";


// ==============================
// Affichage des erreurs
// ==============================

function FieldError({ messages, id }) {
  if (!messages?.length) return null;

  return (
    <div
      id={id}
      role="alert"
      className="mt-2 space-y-1 text-xs text-red-600 dark:text-red-400"
    >
      {messages.map((message, index) => (
        <p key={index}>{message}</p>
      ))}
    </div>
  );
}


export default function AuthSplit() {

  const { login, register, loading } = useAuth();

  const location = useLocation();
  const navigate = useNavigate();

  const isRegister =
    location.pathname.includes("register");

  const [loginForm, setLoginForm] = useState({
    username: "",
    password: "",
  });

  const [registerForm, setRegisterForm] = useState({
    username: "",
    email: "",
    password: "",
  });

  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const form = isRegister
    ? registerForm
    : loginForm;

  const setForm = isRegister
    ? setRegisterForm
    : setLoginForm;

  const disabled = busy || loading;


  // ==============================
  // Changement de page
  // ==============================

  useEffect(() => {
    setError(null);
    setFieldErrors({});
    setShowPassword(false);
  }, [isRegister]);


  function switchMode() {
    setError(null);
    setNotice(null);
    setFieldErrors({});
    setShowPassword(false);

    navigate(
      isRegister ? "/login" : "/register"
    );
  }


  // ==============================
  // Modification des champs
  // ==============================

  function updateField(name, value) {

    setForm(previous => ({
      ...previous,
      [name]: value,
    }));

    setFieldErrors(previous => {
      const next = { ...previous };
      delete next[name];
      return next;
    });

    setError(null);
    setNotice(null);
  }


  function fieldClass(name) {
    return `${field} ${
      fieldErrors[name]?.length
        ? "!border-red-500"
        : ""
    }`;
  }


  // ==============================
  // Erreurs renvoyées par Django
  // ==============================

  function displayApiErrors(
    result,
    fallbackMessage
  ) {

    if (result?.status === 429) {
      setError(
        "Trop de tentatives. Veuillez patienter avant de réessayer."
      );
      return;
    }

    const payload = result?.errors;
    const errors = {};

    for (const name of [
      "username",
      "email",
      "password",
    ]) {

      const value = payload?.[name];

      if (Array.isArray(value)) {
        errors[name] = value.map(String);
      } else if (typeof value === "string") {
        errors[name] = [value];
      }
    }

    setFieldErrors(errors);

    if (typeof payload?.detail === "string") {
      setError(payload.detail);
      return;
    }

    if (Array.isArray(payload?.non_field_errors)) {
      setError(
        payload.non_field_errors.join(" ")
      );
      return;
    }

    if (Object.keys(errors).length > 0) {
      return;
    }

    setError(
      typeof result?.error === "string"
        ? result.error
        : fallbackMessage
    );
  }


  // ==============================
  // Validation locale
  // ==============================

  function validateForm() {

    const errors = {};

    if (!form.username.trim()) {
      errors.username = [
        isRegister
          ? "Veuillez renseigner votre nom d’utilisateur."
          : "Veuillez renseigner votre email ou nom d’utilisateur.",
      ];
    }

    if (isRegister) {

      if (!form.email.trim()) {
        errors.email = [
          "Veuillez renseigner votre adresse email.",
        ];
      } else if (
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
          form.email.trim()
        )
      ) {
        errors.email = [
          "Veuillez saisir une adresse email valide.",
        ];
      }
    }

    if (!form.password.trim()) {
      errors.password = [
        "Veuillez renseigner votre mot de passe.",
      ];
    } else if (
      isRegister &&
      form.password.length < 8
    ) {
      errors.password = [
        "Le mot de passe doit contenir au moins 8 caractères.",
      ];
    }

    setFieldErrors(errors);

    return Object.keys(errors).length === 0;
  }


  // ==============================
  // Soumission du formulaire
  // ==============================

  async function handleSubmit(e) {

    e.preventDefault();

    if (disabled) return;

    setError(null);
    setNotice(null);
    setFieldErrors({});

    if (!validateForm()) return;

    setBusy(true);

    try {

      if (isRegister) {

        const res = await register(
          form.username,
          form.password,
          form.email
        );

        if (!res?.ok) {

          displayApiErrors(
            res,
            "Impossible de créer le compte."
          );

          return;
        }
      }

      const res = await login(
        form.username,
        form.password
      );

      if (res?.ok) {

        navigate("/dashboard", {
          replace: true,
        });

      } else if (isRegister) {

        setLoginForm({
          username: form.username,
          password: "",
        });

        setRegisterForm({
          username: "",
          email: "",
          password: "",
        });

        navigate("/login", {
          replace: true,
        });

        setNotice(
          "Votre compte a été créé. Vous pouvez maintenant vous connecter."
        );

      } else {

        displayApiErrors(
          res,
          "Nom d’utilisateur, email ou mot de passe incorrect."
        );
      }

    } catch {

      setError(
        "Une erreur est survenue. Veuillez réessayer."
      );

    } finally {

      setBusy(false);
    }
  }


  return (
    <main className="min-h-screen bg-[var(--bg-page)] text-[var(--text-default)]">

      <div className="container py-8 md:py-16">

        <div className="mx-auto max-w-5xl overflow-hidden rounded-3xl border border-[var(--input-border)] bg-[var(--card)] shadow-sm md:grid md:grid-cols-[0.95fr_1.05fr]">

          {/* Présentation */}

          <aside className="relative overflow-hidden bg-[#111827] p-7 md:flex md:min-h-[520px] md:flex-col md:justify-center md:p-12">

            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-32 -right-24 h-80 w-80 rounded-full border-[40px] border-blue-500/15"
            />

            <div className="relative">

              <Link
                to="/"
                className="text-xl font-extrabold tracking-tight"
                style={{ color: "#fff" }}
              >
                Sana
                <span className="text-[#C6F36B]">
                  Metric
                </span>
              </Link>

              <p className="mt-8 text-xs font-semibold uppercase tracking-widest text-[#C6F36B]">
                De la collecte à la décision
              </p>

              <h1 className="mt-3 text-3xl font-extrabold leading-tight text-white md:text-4xl">
                {isRegister
                  ? "Donnez vie à vos idées."
                  : "Vos données. Vos décisions."}
              </h1>

              <p className="mt-4 max-w-sm text-sm leading-7 text-slate-300">
                Créez vos enquêtes, collectez sur le
                terrain et exploitez vos résultats
                depuis un seul espace.
              </p>

              <div className="mt-8 hidden space-y-3 text-sm text-slate-200 md:block">

                {[
                  "Création d’enquêtes",
                  "Collecte sur le terrain",
                  "Analyse des résultats",
                ].map(item => (

                  <div
                    key={item}
                    className="flex gap-3"
                  >
                    <span className="text-[#C6F36B]">
                      ✓
                    </span>

                    {item}
                  </div>

                ))}

              </div>
            </div>
          </aside>


          {/* Authentification */}

          <section className="flex flex-col justify-center p-6 sm:p-10 md:p-12">

            <div
              className="mb-7 grid grid-cols-2 gap-1 rounded-xl bg-[var(--bg-page)] p-1"
              aria-label="Authentification"
            >

              {[false, true].map(mode => (

                <button
                  key={String(mode)}
                  type="button"
                  disabled={disabled}
                  aria-pressed={mode === isRegister}
                  onClick={() => {
                    if (mode !== isRegister) {
                      switchMode();
                    }
                  }}
                  className={`rounded-lg px-3 py-2.5 text-sm font-semibold ${
                    mode === isRegister
                      ? "bg-[#2563EB] text-white"
                      : "text-[var(--muted)]"
                  }`}
                >
                  {mode
                    ? "Inscription"
                    : "Connexion"}
                </button>

              ))}

            </div>

            <h2 className="text-2xl font-bold md:text-3xl">
              {isRegister
                ? "Créer un compte"
                : "Heureux de vous retrouver"}
            </h2>

            <p className="mt-2 text-sm text-[var(--muted)]">
              {isRegister
                ? "Commencez votre première enquête."
                : "Connectez-vous à votre espace de travail."}
            </p>


            <form
              onSubmit={handleSubmit}
              noValidate
              className="mt-7 space-y-5"
            >

              {/* Nom d'utilisateur */}

              <div>

                <label
                  htmlFor="auth-username"
                  className="block text-sm font-medium"
                >
                  {isRegister
                    ? "Nom d’utilisateur"
                    : "Email ou nom d’utilisateur"}
                </label>

                <input
                  id="auth-username"
                  className={fieldClass("username")}
                  autoComplete="username"
                  required
                  disabled={disabled}
                  value={form.username}
                  aria-invalid={Boolean(
                    fieldErrors.username?.length
                  )}
                  aria-describedby={
                    fieldErrors.username?.length
                      ? "username-error"
                      : undefined
                  }
                  onChange={e =>
                    updateField(
                      "username",
                      e.target.value
                    )
                  }
                  placeholder={
                    isRegister
                      ? "Votre nom d’utilisateur"
                      : "Votre email ou nom d’utilisateur"
                  }
                />

                <FieldError
                  id="username-error"
                  messages={fieldErrors.username}
                />

              </div>


              {/* Adresse email */}

              {isRegister && (

                <div>

                  <label
                    htmlFor="auth-email"
                    className="block text-sm font-medium"
                  >
                    Adresse e-mail
                  </label>

                  <input
                    id="auth-email"
                    type="email"
                    className={fieldClass("email")}
                    autoComplete="email"
                    required
                    disabled={disabled}
                    value={form.email}
                    aria-invalid={Boolean(
                      fieldErrors.email?.length
                    )}
                    aria-describedby={
                      fieldErrors.email?.length
                        ? "email-error"
                        : undefined
                    }
                    onChange={e =>
                      updateField(
                        "email",
                        e.target.value
                      )
                    }
                    placeholder="vous@exemple.com"
                  />

                  <FieldError
                    id="email-error"
                    messages={fieldErrors.email}
                  />

                </div>

              )}


              {/* Mot de passe */}

              <div>

                <label
                  htmlFor="auth-password"
                  className="text-sm font-medium"
                >
                  Mot de passe
                </label>

                <div className="relative">

                  <input
                    id="auth-password"
                    type={
                      showPassword
                        ? "text"
                        : "password"
                    }
                    className={`${fieldClass("password")} pr-24`}
                    autoComplete={
                      isRegister
                        ? "new-password"
                        : "current-password"
                    }
                    required
                    disabled={disabled}
                    value={form.password}
                    aria-invalid={Boolean(
                      fieldErrors.password?.length
                    )}
                    aria-describedby={
                      fieldErrors.password?.length
                        ? "password-error"
                        : undefined
                    }
                    onChange={e =>
                      updateField(
                        "password",
                        e.target.value
                      )
                    }
                    placeholder="Votre mot de passe"
                  />

                  <button
                    type="button"
                    aria-pressed={showPassword}
                    onClick={() =>
                      setShowPassword(v => !v)
                    }
                    className="absolute right-3 top-1/2 mt-1 -translate-y-1/2 text-xs font-semibold text-blue-700 dark:text-blue-300"
                  >
                    {showPassword
                      ? "Masquer"
                      : "Afficher"}
                  </button>

                </div>

                <FieldError
                  id="password-error"
                  messages={fieldErrors.password}
                />

              </div>


              {/* Erreur générale */}

              {error && (

                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200"
                >
                  {error}
                </div>

              )}


              {/* Message de confirmation */}

              {notice && (

                <div
                  role="status"
                  className="rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-800 dark:border-green-900 dark:bg-green-950/40 dark:text-green-200"
                >
                  {notice}
                </div>

              )}


              {/* Bouton principal */}

              <button
                type="submit"
                disabled={disabled}
                style={{ color: "#fff" }}
                className="w-full rounded-xl bg-[#2563EB] px-5 py-3 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
              >

                {disabled
                  ? (
                    isRegister
                      ? "Création en cours…"
                      : "Connexion en cours…"
                  )
                  : (
                    isRegister
                      ? "Créer mon compte"
                      : "Se connecter"
                  )}

              </button>

            </form>


            <p className="mt-6 text-center text-sm text-[var(--muted)]">

              {isRegister
                ? "Déjà un compte ?"
                : "Pas encore de compte ?"}

              {" "}

              <button
                type="button"
                disabled={disabled}
                onClick={switchMode}
                className="font-semibold text-blue-700 dark:text-blue-300"
              >
                {isRegister
                  ? "Se connecter"
                  : "Créer un compte"}
              </button>

            </p>

          </section>

        </div>

      </div>

    </main>
  );
}