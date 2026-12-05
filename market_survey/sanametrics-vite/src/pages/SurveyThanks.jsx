// src/pages/SurveyThanks.jsx

import React, { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import html2canvas from "html2canvas-pro";
import jsPDF from "jspdf";
import Confetti from "react-confetti";
import { useAuth } from "../api/useAuth";
import { getSurveyForCollection } from "../api/useDashboard";

function answerLabel(answer, question) {
  if (answer?.answer_text != null && answer.answer_text !== "") {
    return String(answer.answer_text);
  }

  if (Array.isArray(answer?.selected_choices)) {
    return (
      answer.selected_choices
        .map((choice) => {
          const key = typeof choice === "object" ? choice?.id : choice;

          return (
            choice?.text ||
            choice?.label ||
            question?.choices?.find(
              (c) => String(c.id) === String(key)
            )?.text ||
            String(choice?.value ?? key ?? "")
          );
        })
        .filter(Boolean)
        .join(", ") || "—"
    );
  }

  return String(answer?.selected_choices ?? "—");
}

const secondary =
  "inline-flex items-center justify-center rounded-xl border border-[var(--input-border)] bg-[var(--card)] px-4 py-3 text-sm font-semibold !text-[var(--text-default)] hover:bg-[var(--bg-page)] transition";

const primary =
  "inline-flex items-center justify-center rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold !text-white hover:bg-blue-700 transition";

export default function SurveyThanks() {
  const { id } = useParams();
  const { access } = useAuth();
  const nav = useNavigate();
  const location = useLocation();

  const publicId = String(id || "").toLowerCase();

  const [survey, setSurvey] = useState(() => {
    const snapshot = location.state?.survey;

    return snapshot?.public_id === publicId
      ? snapshot
      : null;
  });

  const [showConfetti, setShowConfetti] = useState(
    () =>
      !window.matchMedia?.(
        "(prefers-reduced-motion: reduce)"
      )?.matches
  );

  const [exporting, setExporting] = useState(false);

  const receiptRef = useRef(null);

  const receiptNumber = useRef(
    location.state?.clientUuid
      ? `S-${location.state.clientUuid}`
      : "Non disponible"
  );

  const receiptDate = useRef(
    new Date().toLocaleString("fr-FR")
  );

  const passedAnswers = location.state?.answers || [];
  const passedRespondent = location.state?.respondent || null;

  const hasReceipt =
    Array.isArray(passedAnswers) &&
    passedAnswers.length > 0;

  const isInternalCollection =
    Boolean(access) && location.state?.isPublic === false;

  const isOnlineResponse = !isInternalCollection;

  useEffect(() => {
    let mounted = true;

    const snapshot = location.state?.survey;

    if (snapshot?.public_id === publicId) {
      setSurvey(snapshot);
    } else {
      setSurvey(null);

      if (publicId && hasReceipt) {
        getSurveyForCollection(null, publicId)
          .then((data) => {
            if (mounted) {
              setSurvey(data);
            }
          })
          .catch(() => {
            // Le récapitulatif reste accessible même
            // si le questionnaire n'est plus disponible.
          });
      }
    }

    return () => {
      mounted = false;
    };
  }, [publicId, location.state, hasReceipt]);

  async function downloadReceiptPdf() {
    if (!receiptRef.current || exporting || !hasReceipt) {
      return;
    }

    setExporting(true);

    try {
      const canvas = await html2canvas(receiptRef.current, {
        scale: 2,
        useCORS: true,
        backgroundColor: "#ffffff",

        onclone: (doc) => {
          doc.documentElement.classList.remove("dark");
          doc.documentElement.style.colorScheme = "light";
        },
      });

      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "pt",
        format: "a4",
      });

      const margin = 32;

      const width =
        pdf.internal.pageSize.getWidth() - 2 * margin;

      const height =
        pdf.internal.pageSize.getHeight() - 2 * margin;

      const sliceHeight = Math.max(
        1,
        Math.floor((height * canvas.width) / width)
      );

      for (
        let y = 0;
        y < canvas.height;
        y += sliceHeight
      ) {
        const slice = document.createElement("canvas");

        slice.width = canvas.width;

        slice.height = Math.min(
          sliceHeight,
          canvas.height - y
        );

        slice.getContext("2d").drawImage(
          canvas,
          0,
          y,
          slice.width,
          slice.height,
          0,
          0,
          slice.width,
          slice.height
        );

        if (y > 0) {
          pdf.addPage();
        }

        pdf.addImage(
          slice.toDataURL("image/png"),
          "PNG",
          margin,
          margin,
          width,
          (slice.height * width) / slice.width
        );
      }

      pdf.save(
        `confirmation_sanametric_${publicId}.pdf`
      );
    } catch (error) {
      console.error("Erreur PDF", error);

      alert(
        "Impossible de générer le récapitulatif PDF."
      );
    } finally {
      setExporting(false);
    }
  }

  return (
    <main className="min-h-screen bg-[var(--bg-page)] px-4 py-8 md:py-12 text-[var(--text-default)]">

      {hasReceipt && showConfetti && (
        <Confetti
          recycle={false}
          numberOfPieces={65}
          style={{ pointerEvents: "none" }}
          onConfettiComplete={() => setShowConfetti(false)}
        />
      )}

      <div className="mx-auto max-w-3xl space-y-4">

        <section
          ref={receiptRef}
          className="overflow-hidden rounded-2xl border border-[var(--input-border)] bg-[var(--card)] shadow-sm"
        >
          <div className="h-1 bg-blue-600" />

          <div className="p-5 md:p-8">

            <div className="text-center">

              <div
                className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-2xl font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                aria-hidden="true"
              >
                {hasReceipt ? "✓" : "i"}
              </div>

              <h1 className="text-2xl font-bold md:text-3xl">
                {!hasReceipt
                  ? "Récapitulatif indisponible"
                  : isOnlineResponse
                    ? "Merci pour votre participation !"
                    : "Réponse enregistrée avec succès !"}
              </h1>

              <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
                {!hasReceipt
                  ? "Aucune réponse à afficher pour cette session."
                  : survey?.title
                    ? `Votre réponse a été ajoutée à l’enquête « ${survey.title} ».`
                    : "Votre réponse a bien été enregistrée."}
              </p>

            </div>

            {hasReceipt && survey?.thank_you_message?.trim() && (
  <div className="mt-6 rounded-2xl border border-[var(--input-border)] bg-[var(--bg-page)] p-5 md:p-6">

    <p className="whitespace-pre-wrap break-words text-sm leading-7 text-[var(--text-default)] md:text-base">
      {survey.thank_you_message}
    </p>

  </div>
)}

            {hasReceipt && (
              <>
                <div className="mt-6 grid gap-3 rounded-xl border border-[var(--input-border)] bg-[var(--bg-page)] p-4 text-sm sm:grid-cols-2">

                  <div>
                    <p className="text-xs text-[var(--muted)]">
                      Référence locale
                    </p>

                    <div className="mt-1 font-mono font-semibold break-all">
                      {receiptNumber.current}
                    </div>
                  </div>

                  <div>
                    <p className="text-xs text-[var(--muted)]">
                      Date
                    </p>

                    <div className="mt-1 font-medium">
                      {receiptDate.current}
                    </div>
                  </div>

                  {isInternalCollection && passedRespondent?.interviewer_name && (
                    <div className="sm:col-span-2">
                      <p className="text-xs text-[var(--muted)]">Enquêteur</p>
                      <div className="mt-1 font-medium break-words">{passedRespondent.interviewer_name}</div>
                    </div>
                  )}
                  {passedRespondent?.participant_name && (
                    <div className="sm:col-span-2">

                      <p className="text-xs text-[var(--muted)]">
                        Participant
                      </p>

                      <div className="mt-1 font-medium break-words">
                        {passedRespondent.participant_name}
                      </div>

                    </div>
                  )}

                </div>

                <div className="mt-7 flex flex-wrap items-center justify-between gap-2">

                  <h2 className="font-bold">
                    Récapitulatif de vos réponses
                  </h2>

                  <span className="text-xs text-[var(--muted)]">
                    {passedAnswers.length} réponse
                    {passedAnswers.length > 1 ? "s" : ""}
                  </span>

                </div>

                <div className="mt-3 divide-y divide-[var(--input-border)] rounded-xl border border-[var(--input-border)]">

                  {passedAnswers.map((answer, index) => {
                    const question = survey?.questions?.find(
                      (q) =>
                        String(q.id) ===
                        String(
                          answer.question_id ??
                          answer.question?.id ??
                          answer.question
                        )
                    );

                    return (
                      <div
                        key={answer.question_id ?? index}
                        className="p-4 break-words"
                      >
                        <div className="text-xs font-semibold text-[var(--muted)]">
                          QUESTION{" "}
                          {String(index + 1).padStart(2, "0")}
                        </div>

                        <div className="mt-1 text-sm font-semibold">
                          {answer.question_text ||
                            question?.text ||
                            answer.question?.text ||
                            (typeof answer.question === "string"
                              ? answer.question
                              : `Question ${index + 1}`)}
                        </div>

                        <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[var(--muted)]">
                          {answerLabel(answer, question)}
                        </p>
                      </div>
                    );
                  })}

                </div>
              </>
            )}

          </div>
        </section>

        <div className="flex flex-col gap-3 rounded-2xl border border-[var(--input-border)] bg-[var(--card)] p-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">

          {hasReceipt && (
            <button
              type="button"
              disabled={exporting}
              onClick={downloadReceiptPdf}
              className={`${secondary} disabled:opacity-50`}
            >
              {exporting
                ? "Préparation du PDF…"
                : "Télécharger le PDF"}
            </button>
          )}

          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">

            <Link
              to={`/s/${publicId}`}
              className={secondary}
            >
              {isInternalCollection
                ? "Nouvelle saisie"
                : "Répondre à nouveau"}
            </Link>

            <button
              type="button"
              onClick={() =>
                nav(
                  isInternalCollection
                    ? "/surveys"
                    : "/"
                )
              }
              className={primary}
            >
              {isInternalCollection
                ? "Mes questionnaires"
                : "Terminer"}
            </button>

          </div>
        </div>

        <p className="text-center text-xs text-[var(--muted)]">
          Propulsé par SanaMetric
        </p>

      </div>
    </main>
  );
}