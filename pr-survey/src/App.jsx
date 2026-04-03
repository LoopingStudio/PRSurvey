import { useState, useEffect, useCallback } from "react";
import { supabase } from "./supabase";

// ─── DATA ────────────────────────────────────────────────────────────────────

const SCENARIOS = [
  {
    id: 1,
    title: "Big Feature multi-repo",
    emoji: "🏗️",
    context:
      'Tu développes une grosse feature "Dark Mode" qui touche AppleLab, picta-ui et picta-domain. Tu veux une PR parente sur AppleLab pour orchestrer le tout.',
    prContext: {
      repo: "AppleLab",
      description: "PR parente qui regroupe l'ensemble du travail Dark Mode.",
      commits: [
        { type: "pr", text: "Merge PR #142 — [feat] Sidebar darkmode" },
        { type: "pr", text: "Merge PR #145 — [feat] Bump picta-ui & picta-domain" },
        { type: "pr", text: "Merge PR #148 — [feat] Settings toggle darkmode" },
      ],
      files: null,
      note: "Aucun commit direct — uniquement des merges de PRs.",
      diffStat: null,
    },
    steps: [
      {
        question: "Comment nommerais-tu la branche parente ?",
        type: "text",
        placeholder: "ex: feat/dark-mode, bigfeature/dark-mode, …",
      },
      {
        question: "Comment nommerais-tu la PR parente ?",
        type: "text",
        placeholder: "ex: [darkmode] Dark Mode, [feat] Dark Mode, …",
      },
      {
        question: "Cette PR mère a-t-elle besoin d'une review ?",
        type: "choice",
        options: ["Oui, toujours", "Non, pas de commit direct", "Ça dépend"],
      },
      {
        question: 'Si "ça dépend", de quoi ?',
        type: "text",
        placeholder: "Explique en une ligne (ou laisse vide)",
        optional: true,
      },
    ],
  },
  {
    id: 2,
    title: "Montée de version picta-ui + modifs locales",
    emoji: "🔄",
    context:
      "picta-ui a été modifié pour le Dark Mode (nouveau composant ButtonDarkMode). Tu crées une PR sur AppleLab qui bumpe le package SPM picta-ui ET adapte du code local pour intégrer le nouveau composant.",
    prContext: {
      repo: "AppleLab",
      description: "Bump du package SPM picta-ui + adaptations locales.",
      commits: [
        { type: "sync", text: "Create button darkmode (picta-ui 2.8.0 → 2.9.0)" },
        { type: "commit", text: "feat: integrate ButtonDarkMode in SettingsView" },
        { type: "commit", text: "fix: update ThemeManager with new color tokens" },
      ],
      files: [
        "Package.resolved (picta-ui 2.8.0 → 2.9.0)",
        "AppleLab/Views/Settings/SettingsView.swift",
        "AppleLab/Theme/ThemeManager.swift",
      ],
      diffStat: "+89 −22",
    },
    steps: [
      {
        question: "Comment nommerais-tu la branche ?",
        type: "text",
        placeholder: "ex: darkmode/bump-picta-ui, feat/integrate-button-dark, …",
      },
      {
        question: "Comment nommerais-tu la PR ?",
        type: "text",
        placeholder: "ex: [darkmode] Integrate ButtonDarkMode, …",
      },
      {
        question: "Review nécessaire ?",
        type: "choice",
        options: ["Oui", "Non", "Ça dépend"],
      },
      {
        question: "Pour toi, quel type de PR c'est ?",
        type: "choice",
        options: ["Une PR classique", "Une PR mère", "Un cas à part"],
      },
    ],
  },
  {
    id: 3,
    title: "PR qui ne fait QUE bumper des packages",
    emoji: "📥",
    context:
      "Même contexte Dark Mode, mais cette fois ta PR sur AppleLab ne fait QUE monter les versions des packages SPM picta-ui et picta-domain. Aucune modification de code local — le projet compile directement après les bumps.",
    prContext: {
      repo: "AppleLab",
      description: "Montée de version pure des packages SPM — aucun code local touché.",
      commits: [
        { type: "sync", text: "Create button darkmode (picta-ui 2.8.0 → 2.9.0)" },
        { type: "sync", text: "Create dark theme (picta-domain 1.4.0 → 1.5.0)" },
      ],
      files: [
        "Package.resolved (picta-ui 2.8.0 → 2.9.0)",
        "Package.resolved (picta-domain 1.4.0 → 1.5.0)",
      ],
      diffStat: "+6 −6 (uniquement Package.resolved)",
      note: "Aucune modification locale — le diff est uniquement la montée de version des packages SPM.",
    },
    steps: [
      {
        question: "Pour toi, quel type de PR c'est ?",
        type: "choice",
        options: [
          "Une PR mère — elle ne contient pas de commit direct local",
          "Une PR classique — elle a du contenu concret",
          "Autre chose",
        ],
      },
      {
        question: "Si tu devais la nommer, ce serait comment ?",
        type: "text",
        placeholder: "ex: [darkmode] Bump picta-ui & picta-domain, …",
      },
      {
        question: "Review nécessaire ?",
        type: "choice",
        options: ["Oui", "Non", "Ça dépend"],
      },
      {
        question:
          'Qu\'est-ce qui fait qu\'une PR est "mère" selon toi ? (en une phrase)',
        type: "text",
        placeholder: "Ta définition perso…",
      },
    ],
  },
];

const totalSteps = SCENARIOS.reduce((s, sc) => s + sc.steps.length, 0);

function getGlobalStep(sIdx, stIdx) {
  let c = 0;
  for (let i = 0; i < sIdx; i++) c += SCENARIOS[i].steps.length;
  return c + stIdx;
}

// ─── COMPONENTS ──────────────────────────────────────────────────────────────

const commitIcon = (t) => (t === "pr" ? "🔀" : t === "sync" ? "📥" : "●");
const commitColor = (t) =>
  t === "pr" ? "#a78bfa" : t === "sync" ? "#38bdf8" : "#94a3b8";

function PRContextBox({ ctx }) {
  return (
    <div
      style={{
        background: "rgba(0,0,0,0.25)",
        borderRadius: 10,
        padding: "12px 14px",
        marginBottom: 16,
        border: "1px solid rgba(255,255,255,0.06)",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 6,
          marginBottom: 8,
        }}
      >
        <span
          style={{
            fontSize: 11,
            fontWeight: 700,
            color: "#8b5cf6",
            fontFamily: "monospace",
          }}
        >
          {ctx.repo}
        </span>
        {ctx.diffStat && (
          <span
            style={{
              fontSize: 10,
              color: "#64748b",
              fontFamily: "monospace",
              marginLeft: "auto",
            }}
          >
            {ctx.diffStat}
          </span>
        )}
      </div>
      {ctx.description && (
        <div
          style={{
            fontSize: 12,
            color: "#94a3b8",
            marginBottom: 8,
          }}
        >
          {ctx.description}
        </div>
      )}
      {ctx.commits && (
        <div style={{ marginBottom: ctx.files ? 8 : 0 }}>
          <div
            style={{
              fontSize: 10,
              fontWeight: 600,
              color: "#64748b",
              marginBottom: 4,
              textTransform: "uppercase",
              letterSpacing: 0.5,
            }}
          >
            Commits
          </div>
          {ctx.commits.map((c, i) => (
            <div
              key={i}
              style={{
                fontSize: 12,
                color: commitColor(c.type),
                marginBottom: 3,
                display: "flex",
                alignItems: "flex-start",
                gap: 6,
                fontFamily: "monospace",
              }}
            >
              <span style={{ flexShrink: 0, fontSize: 11, marginTop: 1 }}>
                {commitIcon(c.type)}
              </span>
              <span>{c.text}</span>
            </div>
          ))}
        </div>
      )}
      {ctx.files && (
        <div>
          <div
            style={{
              fontSize: 10,
              fontWeight: 600,
              color: "#64748b",
              marginBottom: 4,
              textTransform: "uppercase",
              letterSpacing: 0.5,
            }}
          >
            Fichiers modifiés
          </div>
          {ctx.files.map((f, i) => (
            <div
              key={i}
              style={{
                fontSize: 11,
                color: "#94a3b8",
                fontFamily: "monospace",
                marginBottom: 2,
              }}
            >
              📄 {f}
            </div>
          ))}
        </div>
      )}
      {ctx.note && (
        <div
          style={{
            marginTop: 8,
            fontSize: 11,
            color: "#fbbf24",
            fontStyle: "italic",
            borderTop: "1px solid rgba(255,255,255,0.05)",
            paddingTop: 8,
          }}
        >
          ⚠️ {ctx.note}
        </div>
      )}
    </div>
  );
}

function ProgressBar({ current, total }) {
  return (
    <div style={{ display: "flex", gap: 3, marginBottom: 24 }}>
      {Array.from({ length: total }, (_, i) => (
        <div
          key={i}
          style={{
            flex: 1,
            height: 4,
            borderRadius: 2,
            background:
              i <= current
                ? "linear-gradient(90deg, #6366f1, #8b5cf6)"
                : "rgba(255,255,255,0.06)",
            transition: "background 0.3s",
          }}
        />
      ))}
    </div>
  );
}

function StepView({ step, answer, setAnswer, onNext, onBack, isLast }) {
  const filled =
    step.optional || (answer && (typeof answer !== "string" || answer.trim()));
  return (
    <div>
      <p
        style={{
          fontSize: 15,
          fontWeight: 500,
          color: "#e2e8f0",
          lineHeight: 1.5,
          marginBottom: 14,
        }}
      >
        {step.question}
      </p>
      {step.type === "choice" ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {step.options.map((opt) => (
            <button
              key={opt}
              onClick={() => setAnswer(opt)}
              style={{
                padding: "11px 14px",
                borderRadius: 10,
                border:
                  answer === opt
                    ? "2px solid #8b5cf6"
                    : "1px solid rgba(255,255,255,0.08)",
                background:
                  answer === opt ? "rgba(139,92,246,0.1)" : "transparent",
                color: "#e2e8f0",
                cursor: "pointer",
                fontSize: 13,
                textAlign: "left",
                transition: "all 0.15s",
              }}
            >
              {opt}
            </button>
          ))}
        </div>
      ) : (
        <input
          type="text"
          value={answer || ""}
          onChange={(e) => setAnswer(e.target.value)}
          placeholder={step.placeholder}
          style={{
            width: "100%",
            padding: "11px 14px",
            borderRadius: 10,
            border: "1px solid rgba(255,255,255,0.08)",
            background: "rgba(255,255,255,0.03)",
            color: "#e2e8f0",
            fontSize: 14,
            outline: "none",
            boxSizing: "border-box",
          }}
        />
      )}
      {step.optional && (
        <div style={{ fontSize: 11, color: "#64748b", marginTop: 4 }}>
          Optionnel — tu peux passer
        </div>
      )}
      <div
        style={{
          marginTop: 20,
          display: "flex",
          justifyContent: "space-between",
        }}
      >
        {onBack ? (
          <button
            onClick={onBack}
            style={{
              padding: "10px 20px",
              borderRadius: 8,
              border: "1px solid rgba(255,255,255,0.08)",
              background: "transparent",
              color: "#94a3b8",
              fontSize: 14,
              cursor: "pointer",
            }}
          >
            ← Retour
          </button>
        ) : (
          <div />
        )}
        <button
          onClick={onNext}
          disabled={!filled}
          style={{
            padding: "10px 28px",
            borderRadius: 8,
            border: "none",
            background: filled
              ? "linear-gradient(135deg, #6366f1, #8b5cf6)"
              : "rgba(255,255,255,0.05)",
            color: filled ? "#fff" : "#555",
            fontSize: 14,
            fontWeight: 600,
            cursor: filled ? "pointer" : "not-allowed",
          }}
        >
          {isLast ? "Envoyer mes réponses" : "Suivant →"}
        </button>
      </div>
    </div>
  );
}

function ResultsView({ allResponses }) {
  if (!allResponses || allResponses.length === 0) {
    return (
      <div style={{ textAlign: "center", color: "#64748b", padding: 20 }}>
        Aucune réponse pour le moment.
      </div>
    );
  }
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      {SCENARIOS.map((sc) => (
        <div key={sc.id}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              marginBottom: 12,
            }}
          >
            <span style={{ fontSize: 18 }}>{sc.emoji}</span>
            <h3
              style={{
                margin: 0,
                fontSize: 15,
                fontWeight: 600,
                color: "#f1f5f9",
              }}
            >
              {sc.title}
            </h3>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {sc.steps.map((step, si) => {
              const key = `${sc.id}-${si}`;
              const values = allResponses
                .map((r) => ({ name: r.name, val: r.answers?.[key] }))
                .filter((r) => r.val);
              if (values.length === 0) return null;
              const isChoice = step.type === "choice";
              let grouped = {};
              if (isChoice)
                values.forEach((v) => {
                  grouped[v.val] = grouped[v.val] || [];
                  grouped[v.val].push(v.name);
                });
              const uniqueVals = isChoice
                ? Object.keys(grouped)
                : [
                    ...new Set(
                      values.map((v) => v.val.toLowerCase().trim())
                    ),
                  ];
              const allSame = uniqueVals.length === 1;
              return (
                <div
                  key={key}
                  style={{
                    background: "rgba(0,0,0,0.2)",
                    borderRadius: 10,
                    padding: "12px 14px",
                    border: `1px solid ${
                      allSame
                        ? "rgba(34,197,94,0.2)"
                        : values.length > 1
                        ? "rgba(245,158,11,0.2)"
                        : "rgba(255,255,255,0.06)"
                    }`,
                  }}
                >
                  <div
                    style={{
                      fontSize: 12,
                      color: "#94a3b8",
                      marginBottom: 8,
                    }}
                  >
                    {step.question}
                  </div>
                  {values.length > 1 && allSame && (
                    <div
                      style={{
                        fontSize: 11,
                        color: "#4ade80",
                        marginBottom: 6,
                        fontWeight: 600,
                      }}
                    >
                      ✓ Consensus
                    </div>
                  )}
                  {values.length > 1 && !allSame && (
                    <div
                      style={{
                        fontSize: 11,
                        color: "#fbbf24",
                        marginBottom: 6,
                        fontWeight: 600,
                      }}
                    >
                      ⚡ Divergence
                    </div>
                  )}
                  {isChoice ? (
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 4,
                      }}
                    >
                      {Object.entries(grouped)
                        .sort((a, b) => b[1].length - a[1].length)
                        .map(([val, names]) => (
                          <div key={val}>
                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: 8,
                              }}
                            >
                              <div
                                style={{
                                  flex: 1,
                                  background: "rgba(255,255,255,0.04)",
                                  borderRadius: 6,
                                  overflow: "hidden",
                                  height: 28,
                                  position: "relative",
                                }}
                              >
                                <div
                                  style={{
                                    height: "100%",
                                    width: `${
                                      (names.length / values.length) * 100
                                    }%`,
                                    background:
                                      "linear-gradient(90deg, rgba(99,102,241,0.3), rgba(139,92,246,0.3))",
                                    borderRadius: 6,
                                  }}
                                />
                                <span
                                  style={{
                                    position: "absolute",
                                    left: 8,
                                    top: "50%",
                                    transform: "translateY(-50%)",
                                    fontSize: 12,
                                    color: "#e2e8f0",
                                  }}
                                >
                                  {val}
                                </span>
                              </div>
                              <span
                                style={{
                                  fontSize: 12,
                                  color: "#8b5cf6",
                                  fontWeight: 600,
                                  minWidth: 20,
                                  textAlign: "right",
                                }}
                              >
                                {names.length}
                              </span>
                            </div>
                            <div
                              style={{
                                fontSize: 10,
                                color: "#64748b",
                                marginTop: 2,
                                marginLeft: 4,
                                marginBottom: 4,
                              }}
                            >
                              {names.join(", ")}
                            </div>
                          </div>
                        ))}
                    </div>
                  ) : (
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 4,
                      }}
                    >
                      {values.map((r, ri) => (
                        <div
                          key={ri}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 8,
                          }}
                        >
                          <span
                            style={{
                              fontSize: 11,
                              color: "#8b5cf6",
                              fontWeight: 600,
                              minWidth: 60,
                              flexShrink: 0,
                            }}
                          >
                            {r.name}
                          </span>
                          <span
                            style={{
                              fontSize: 12,
                              color: "#e2e8f0",
                              fontFamily: "monospace",
                              background: "rgba(255,255,255,0.04)",
                              padding: "4px 8px",
                              borderRadius: 6,
                              wordBreak: "break-word",
                            }}
                          >
                            {r.val}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── APP ─────────────────────────────────────────────────────────────────────

export default function App() {
  const [screen, setScreen] = useState("intro");
  const [name, setName] = useState("");
  const [sIdx, setSIdx] = useState(0);
  const [stIdx, setStIdx] = useState(0);
  const [answers, setAnswers] = useState({});
  const [allResponses, setAllResponses] = useState([]);
  const [loading, setLoading] = useState(false);

  const sc = SCENARIOS[sIdx];
  const step = sc?.steps[stIdx];
  const gStep = getGlobalStep(sIdx, stIdx);
  const aKey = `${sc?.id}-${stIdx}`;

  const loadResponses = useCallback(async () => {
    const { data, error } = await supabase
      .from("responses")
      .select("*")
      .order("created_at", { ascending: true });
    if (!error && data) setAllResponses(data);
  }, []);

  useEffect(() => {
    loadResponses();
  }, [loadResponses]);

  const submitResponse = async () => {
    setLoading(true);
    const { error } = await supabase
      .from("responses")
      .insert({ name: name || "Anonyme", answers });

    if (!error) {
      await loadResponses();
    }
    setLoading(false);
    setScreen("submitted");
  };

  const back = () => {
    if (stIdx > 0) setStIdx(stIdx - 1);
    else if (sIdx > 0) {
      const prevSc = SCENARIOS[sIdx - 1];
      setSIdx(sIdx - 1);
      setStIdx(prevSc.steps.length - 1);
    }
  };

  const canGoBack = sIdx > 0 || stIdx > 0;

  const next = () => {
    if (stIdx < sc.steps.length - 1) setStIdx(stIdx + 1);
    else if (sIdx < SCENARIOS.length - 1) {
      setSIdx(sIdx + 1);
      setStIdx(0);
    } else submitResponse();
  };

  const resetSurvey = () => {
    setSIdx(0);
    setStIdx(0);
    setAnswers({});
    setName("");
    setScreen("intro");
  };

  // ── Intro ──────────────────────────────────────────────────────────────────

  if (screen === "intro") {
    return (
      <div
        style={{
          minHeight: "100vh",
          background: "#0f0f23",
          color: "#e2e8f0",
          fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
          padding: "20px 16px",
          maxWidth: 560,
          margin: "0 auto",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
        }}
      >
        <div style={{ textAlign: "center", marginBottom: 32 }}>
          <div
            style={{
              fontSize: 11,
              color: "#8b5cf6",
              fontWeight: 700,
              letterSpacing: 1.5,
              marginBottom: 6,
            }}
          >
            GLANCE — CONVENTION PR
          </div>
          <h1
            style={{
              fontSize: 24,
              fontWeight: 700,
              margin: "0 0 10px",
              color: "#f1f5f9",
            }}
          >
            Comment tu nommerais tes PRs ?
          </h1>
          <p
            style={{
              fontSize: 14,
              color: "#94a3b8",
              lineHeight: 1.6,
              margin: 0,
            }}
          >
            3 scénarios, quelques questions chacun. Pas de bonne réponse — on
            veut juste voir où l'équipe est alignée et où elle diverge.
          </p>
        </div>
        <div style={{ marginBottom: 20 }}>
          <label
            style={{
              fontSize: 13,
              fontWeight: 500,
              display: "block",
              marginBottom: 6,
            }}
          >
            Ton prénom
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Pour identifier tes réponses"
            style={{
              width: "100%",
              padding: "11px 14px",
              borderRadius: 10,
              border: "1px solid rgba(255,255,255,0.08)",
              background: "rgba(255,255,255,0.03)",
              color: "#e2e8f0",
              fontSize: 14,
              outline: "none",
              boxSizing: "border-box",
            }}
          />
        </div>
        <div style={{ display: "flex", gap: 10, flexDirection: "column" }}>
          <button
            onClick={() => setScreen("survey")}
            disabled={!name.trim()}
            style={{
              padding: "12px",
              borderRadius: 10,
              border: "none",
              background: name.trim()
                ? "linear-gradient(135deg, #6366f1, #8b5cf6)"
                : "rgba(255,255,255,0.05)",
              color: name.trim() ? "#fff" : "#555",
              fontSize: 15,
              fontWeight: 600,
              cursor: name.trim() ? "pointer" : "not-allowed",
            }}
          >
            Commencer le sondage
          </button>
          {allResponses.length > 0 && (
            <button
              onClick={() => setScreen("results")}
              style={{
                padding: "12px",
                borderRadius: 10,
                border: "1px solid rgba(255,255,255,0.08)",
                background: "transparent",
                color: "#8b5cf6",
                fontSize: 14,
                fontWeight: 500,
                cursor: "pointer",
              }}
            >
              Voir les résultats ({allResponses.length} réponse
              {allResponses.length > 1 ? "s" : ""})
            </button>
          )}
        </div>
      </div>
    );
  }

  // ── Submitted ──────────────────────────────────────────────────────────────

  if (screen === "submitted") {
    return (
      <div
        style={{
          minHeight: "100vh",
          background: "#0f0f23",
          color: "#e2e8f0",
          fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
          padding: "20px 16px",
          maxWidth: 560,
          margin: "0 auto",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          textAlign: "center",
        }}
      >
        <div style={{ fontSize: 48, marginBottom: 12 }}>🎉</div>
        <h2 style={{ fontSize: 22, fontWeight: 700, margin: "0 0 8px" }}>
          Merci {name} !
        </h2>
        <p style={{ color: "#94a3b8", fontSize: 14, marginBottom: 24 }}>
          Tes réponses ont été enregistrées.
        </p>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <button
            onClick={() => {
              loadResponses();
              setScreen("results");
            }}
            style={{
              padding: "12px",
              borderRadius: 10,
              border: "none",
              background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
              color: "#fff",
              fontSize: 15,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Voir les résultats
          </button>
          <button
            onClick={resetSurvey}
            style={{
              padding: "12px",
              borderRadius: 10,
              border: "1px solid rgba(255,255,255,0.08)",
              background: "transparent",
              color: "#94a3b8",
              fontSize: 14,
              cursor: "pointer",
            }}
          >
            Quelqu'un d'autre veut répondre
          </button>
        </div>
      </div>
    );
  }

  // ── Results ────────────────────────────────────────────────────────────────

  if (screen === "results") {
    return (
      <div
        style={{
          minHeight: "100vh",
          background: "#0f0f23",
          color: "#e2e8f0",
          fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
          padding: "20px 16px",
          maxWidth: 600,
          margin: "0 auto",
        }}
      >
        <div style={{ textAlign: "center", marginBottom: 24 }}>
          <div
            style={{
              fontSize: 11,
              color: "#8b5cf6",
              fontWeight: 700,
              letterSpacing: 1.5,
              marginBottom: 2,
            }}
          >
            GLANCE — CONVENTION PR
          </div>
          <h1
            style={{
              fontSize: 20,
              fontWeight: 700,
              margin: "0 0 4px",
              color: "#f1f5f9",
            }}
          >
            Résultats
          </h1>
          <p style={{ fontSize: 13, color: "#94a3b8", margin: 0 }}>
            {allResponses.length} réponse
            {allResponses.length > 1 ? "s" : ""} collectée
            {allResponses.length > 1 ? "s" : ""}
          </p>
        </div>
        <ResultsView allResponses={allResponses} />
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 10,
            marginTop: 24,
            alignItems: "center",
          }}
        >
          <button
            onClick={resetSurvey}
            style={{
              padding: "10px 28px",
              borderRadius: 8,
              border: "1px solid rgba(255,255,255,0.08)",
              background: "transparent",
              color: "#8b5cf6",
              fontSize: 14,
              fontWeight: 500,
              cursor: "pointer",
            }}
          >
            ← Nouveau répondant
          </button>
        </div>
      </div>
    );
  }

  // ── Survey ─────────────────────────────────────────────────────────────────

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#0f0f23",
        color: "#e2e8f0",
        fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
        padding: "20px 16px",
        maxWidth: 560,
        margin: "0 auto",
      }}
    >
      <div style={{ textAlign: "center", marginBottom: 20 }}>
        <div
          style={{
            fontSize: 11,
            color: "#8b5cf6",
            fontWeight: 700,
            letterSpacing: 1.5,
            marginBottom: 2,
          }}
        >
          GLANCE — CONVENTION PR
        </div>
        <div style={{ fontSize: 13, color: "#94a3b8" }}>{name}</div>
      </div>
      <ProgressBar current={gStep} total={totalSteps} />
      <div
        style={{
          background: "rgba(255,255,255,0.02)",
          borderRadius: 14,
          padding: 22,
          border: "1px solid rgba(255,255,255,0.06)",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            marginBottom: 4,
          }}
        >
          <span style={{ fontSize: 22 }}>{sc.emoji}</span>
          <span
            style={{
              fontSize: 11,
              fontWeight: 700,
              color: "#8b5cf6",
              letterSpacing: 1,
            }}
          >
            SCÉNARIO {sIdx + 1}/{SCENARIOS.length}
          </span>
        </div>
        <h2
          style={{
            fontSize: 17,
            fontWeight: 600,
            margin: "0 0 6px",
            color: "#f1f5f9",
          }}
        >
          {sc.title}
        </h2>
        <p
          style={{
            fontSize: 13,
            color: "#94a3b8",
            lineHeight: 1.6,
            marginBottom: 16,
          }}
        >
          {sc.context}
        </p>
        <PRContextBox ctx={sc.prContext} />
        <div
          style={{
            fontSize: 11,
            color: "#64748b",
            fontWeight: 500,
            marginBottom: 12,
          }}
        >
          Question {stIdx + 1} / {sc.steps.length}
        </div>
        <StepView
          step={step}
          answer={answers[aKey]}
          setAnswer={(v) => setAnswers((p) => ({ ...p, [aKey]: v }))}
          onNext={next}
          onBack={canGoBack ? back : null}
          isLast={
            sIdx === SCENARIOS.length - 1 && stIdx === sc.steps.length - 1
          }
        />
      </div>
      {loading && (
        <div
          style={{
            textAlign: "center",
            marginTop: 16,
            color: "#8b5cf6",
            fontSize: 13,
          }}
        >
          Enregistrement…
        </div>
      )}
    </div>
  );
}