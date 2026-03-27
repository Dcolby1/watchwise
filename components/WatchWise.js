"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/lib/supabase";

const DEFAULT_DATA = {
  favorites: [],
  history: [],
  recommendations: [],
  settings: { theme: "dark" },
};

const TYPE_COLORS = {
  anime: { bg: "#7C3AED", text: "#fff" },
  movie: { bg: "#D97706", text: "#fff" },
  show: { bg: "#0891B2", text: "#fff" },
  cartoon: { bg: "#DB2777", text: "#fff" },
  default: { bg: "#6B7280", text: "#fff" },
};

const RATING_META = {
  enjoyed: { label: "Enjoyed", color: "success", icon: "✓" },
  neutral: { label: "Neutral", color: "warning", icon: "—" },
  disliked: { label: "Didn't enjoy", color: "error", icon: "✕" },
  not_interested: { label: "Not interested", color: "muted", icon: "⊘" },
};

const themes = {
  dark: {
    bg: "#07070A",
    surface: "#111118",
    card: "#1A1A24",
    border: "#2A2A38",
    text: "#EEEEF0",
    textSecondary: "#9898A6",
    textMuted: "#5C5C6E",
    accent: "#E8A838",
    accentSubtle: "rgba(232,168,56,0.1)",
    violet: "#9F7AEA",
    violetSubtle: "rgba(159,122,234,0.1)",
    success: "#34D399",
    successSubtle: "rgba(52,211,153,0.1)",
    warning: "#FBBF24",
    warningSubtle: "rgba(251,191,36,0.1)",
    error: "#F87171",
    errorSubtle: "rgba(248,113,113,0.1)",
    muted: "#6B7280",
    mutedSubtle: "rgba(107,114,128,0.1)",
    shadow: "0 4px 24px rgba(0,0,0,0.5)",
  },
  light: {
    bg: "#F8F7F4",
    surface: "#FFFFFF",
    card: "#FFFFFF",
    border: "#E8E6E1",
    text: "#1A1A2E",
    textSecondary: "#5A5A72",
    textMuted: "#9898A6",
    accent: "#C48A20",
    accentSubtle: "rgba(196,138,32,0.08)",
    violet: "#7C3AED",
    violetSubtle: "rgba(124,58,237,0.08)",
    success: "#059669",
    successSubtle: "rgba(5,150,105,0.08)",
    warning: "#D97706",
    warningSubtle: "rgba(217,119,6,0.08)",
    error: "#DC2626",
    errorSubtle: "rgba(220,38,38,0.08)",
    muted: "#6B7280",
    mutedSubtle: "rgba(107,114,128,0.06)",
    shadow: "0 2px 16px rgba(0,0,0,0.06)",
  },
};

// --- Supabase data helpers ---
async function loadCloudData(userId) {
  const { data, error } = await supabase
    .from("user_data")
    .select("data")
    .eq("user_id", userId)
    .single();

  if (error && error.code === "PGRST116") return DEFAULT_DATA; // no row yet
  if (error) throw error;
  return data?.data || DEFAULT_DATA;
}

async function saveCloudData(userId, appData) {
  const { error } = await supabase
    .from("user_data")
    .upsert(
      { user_id: userId, data: appData },
      { onConflict: "user_id" }
    );
  if (error) console.error("Save failed:", error);
}

// --- Components ---
function TypeBadge({ type }) {
  const c = TYPE_COLORS[type] || TYPE_COLORS.default;
  return (
    <span
      style={{
        background: c.bg,
        color: c.text,
        padding: "2px 10px",
        borderRadius: "999px",
        fontSize: "11px",
        fontWeight: 700,
        textTransform: "uppercase",
        letterSpacing: "0.08em",
        flexShrink: 0,
      }}
    >
      {type}
    </span>
  );
}

function RatingBadge({ rating, t }) {
  const meta = RATING_META[rating];
  if (!meta) return null;
  return (
    <span
      style={{
        fontSize: 11,
        fontWeight: 700,
        padding: "2px 8px",
        borderRadius: 6,
        background: t[meta.color + "Subtle"],
        color: t[meta.color],
      }}
    >
      {meta.icon} {meta.label}
    </span>
  );
}

function RecCard({ rec, t, onRate }) {
  const [expanded, setExpanded] = useState(false);

  const ratingButtons = [
    { key: "enjoyed", label: "Enjoyed", icon: "✓", color: "success" },
    { key: "neutral", label: "Neutral", icon: "—", color: "warning" },
    { key: "disliked", label: "Didn't Enjoy", icon: "✕", color: "error" },
    { key: "not_interested", label: "Not Interested", icon: "⊘", color: "muted" },
  ];

  return (
    <div
      style={{
        background: t.card,
        border: `1px solid ${t.border}`,
        borderRadius: 16,
        overflow: "hidden",
        boxShadow: t.shadow,
      }}
    >
      <div style={{ padding: "20px 22px 16px" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: 12,
            marginBottom: 10,
          }}
        >
          <div style={{ flex: 1, minWidth: 0 }}>
            <h3
              style={{
                margin: 0,
                fontSize: 18,
                fontWeight: 700,
                color: t.text,
                lineHeight: 1.3,
                fontFamily: "'Sora', sans-serif",
              }}
            >
              {rec.title}
            </h3>
            {rec.year && (
              <span style={{ color: t.textMuted, fontSize: 13, fontWeight: 500 }}>
                {rec.year}
              </span>
            )}
          </div>
          <TypeBadge type={rec.type} />
        </div>

        <p style={{ margin: "10px 0", color: t.textSecondary, fontSize: 14, lineHeight: 1.65 }}>
          {rec.synopsis}
        </p>

        <button
          onClick={() => setExpanded(!expanded)}
          style={{
            background: "none",
            border: "none",
            color: t.accent,
            fontSize: 13,
            fontWeight: 600,
            cursor: "pointer",
            padding: "4px 0",
            display: "flex",
            alignItems: "center",
            gap: 4,
            fontFamily: "inherit",
          }}
        >
          {expanded ? "Show less" : "More details"}{" "}
          <span
            style={{
              display: "inline-block",
              transition: "transform 0.2s",
              transform: expanded ? "rotate(180deg)" : "rotate(0deg)",
            }}
          >
            ▾
          </span>
        </button>

        {expanded && (
          <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 14 }}>
            <div>
              <div style={detailLabel(t.violet)}>Why this was recommended</div>
              <p style={{ margin: 0, color: t.textSecondary, fontSize: 13, lineHeight: 1.6 }}>
                {rec.whyRecommended}
              </p>
            </div>
            {rec.triggerWarnings?.length > 0 && (
              <div>
                <div style={detailLabel(t.error)}>⚠ Trigger Warnings</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {rec.triggerWarnings.map((tw, i) => (
                    <span key={i} style={tagStyle(t.errorSubtle, t.error)}>{tw}</span>
                  ))}
                </div>
              </div>
            )}
            {rec.whereToWatch?.length > 0 && (
              <div>
                <div style={detailLabel(t.success)}>Where to watch</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {rec.whereToWatch.map((p, i) => (
                    <span key={i} style={{ ...tagStyle(t.successSubtle, t.success), fontWeight: 600 }}>{p}</span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 4-button rating bar */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          borderTop: `1px solid ${t.border}`,
        }}
      >
        {ratingButtons.map((btn, idx) => (
          <button
            key={btn.key}
            onClick={() => onRate(rec, btn.key)}
            style={{
              padding: "13px 8px",
              background: "none",
              border: "none",
              borderRight: idx % 2 === 0 ? `1px solid ${t.border}` : "none",
              borderBottom: idx < 2 ? `1px solid ${t.border}` : "none",
              color: t[btn.color],
              fontSize: 12,
              fontWeight: 700,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 5,
              fontFamily: "inherit",
              transition: "background 0.15s",
            }}
            onMouseEnter={(e) => (e.currentTarget.style.background = t[btn.color + "Subtle"])}
            onMouseLeave={(e) => (e.currentTarget.style.background = "none")}
          >
            <span style={{ fontSize: 15 }}>{btn.icon}</span> {btn.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function HistoryCard({ item, t, onCycleRating, onDelete }) {
  return (
    <div
      style={{
        background: t.card,
        border: `1px solid ${t.border}`,
        borderRadius: 14,
        padding: "16px 20px",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: 12,
        boxShadow: t.shadow,
      }}
    >
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <span
            style={{
              fontWeight: 700,
              fontSize: 15,
              color: t.text,
              fontFamily: "'Sora', sans-serif",
            }}
          >
            {item.title}
          </span>
          <TypeBadge type={item.type} />
          <RatingBadge rating={item.rating} t={t} />
        </div>
        {item.synopsis && (
          <p
            style={{
              margin: "6px 0 0",
              color: t.textMuted,
              fontSize: 13,
              lineHeight: 1.5,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {item.synopsis}
          </p>
        )}
      </div>
      <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
        <button
          onClick={() => onCycleRating(item)}
          title="Cycle rating"
          style={{
            background: t.violetSubtle,
            border: "none",
            borderRadius: 8,
            padding: "8px 10px",
            cursor: "pointer",
            color: t.violet,
            fontSize: 14,
            fontWeight: 700,
          }}
        >
          ↻
        </button>
        <button
          onClick={() => onDelete(item)}
          title="Remove from history"
          style={{
            background: t.errorSubtle,
            border: "none",
            borderRadius: 8,
            padding: "8px 10px",
            cursor: "pointer",
            color: t.error,
            fontSize: 14,
            fontWeight: 700,
          }}
        >
          ✕
        </button>
      </div>
    </div>
  );
}

// Helpers
function detailLabel(color) {
  return {
    fontSize: 11,
    fontWeight: 700,
    textTransform: "uppercase",
    letterSpacing: "0.1em",
    color,
    marginBottom: 6,
  };
}

function tagStyle(bg, color) {
  return {
    background: bg,
    color,
    padding: "3px 10px",
    borderRadius: 8,
    fontSize: 12,
    fontWeight: 500,
  };
}

const RATING_CYCLE = ["enjoyed", "neutral", "disliked", "not_interested"];

// --- Main App ---
export default function WatchWise() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [tab, setTab] = useState("discover");
  const [themeName, setThemeName] = useState("dark");
  const [favorites, setFavorites] = useState([]);
  const [history, setHistory] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [inputVal, setInputVal] = useState("");
  const [error, setError] = useState(null);
  const [ready, setReady] = useState(false);
  const [historyFilter, setHistoryFilter] = useState("all");
  const dataRef = useRef(DEFAULT_DATA);
  const saveTimeout = useRef(null);

  const t = themes[themeName];

  // Auth listener
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      setAuthLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  // Load data when user is available
  useEffect(() => {
    if (!user) return;
    loadCloudData(user.id)
      .then((data) => {
        setFavorites(data.favorites || []);
        setHistory(data.history || []);
        setRecommendations(data.recommendations || []);
        setThemeName(data.settings?.theme || "dark");
        dataRef.current = data;
        setReady(true);
      })
      .catch((err) => {
        console.error("Load error:", err);
        setReady(true);
      });
  }, [user]);

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!authLoading && !user) {
      window.location.href = "/login";
    }
  }, [authLoading, user]);

  const persist = useCallback(
    (updates) => {
      const merged = { ...dataRef.current, ...updates };
      dataRef.current = merged;
      // Debounce cloud save
      if (saveTimeout.current) clearTimeout(saveTimeout.current);
      saveTimeout.current = setTimeout(() => {
        if (user) saveCloudData(user.id, merged);
      }, 500);
    },
    [user]
  );

  const addFavorite = () => {
    const val = inputVal.trim();
    if (!val) return;
    if (favorites.some((f) => f.toLowerCase() === val.toLowerCase())) return;
    const next = [...favorites, val];
    setFavorites(next);
    setInputVal("");
    persist({ favorites: next });
  };

  const removeFavorite = (title) => {
    const next = favorites.filter((f) => f !== title);
    setFavorites(next);
    persist({ favorites: next });
  };

  const fetchRecs = async () => {
    if (favorites.length === 0) {
      setError("Add at least one favorite to get recommendations!");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/recommend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ favorites, history }),
      });
      if (!res.ok) throw new Error("Request failed");
      const data = await res.json();
      setRecommendations(data.recommendations);
      persist({ recommendations: data.recommendations });
    } catch (e) {
      console.error(e);
      setError("Something went wrong. Please try again.");
    }
    setLoading(false);
  };

  const rateRec = (rec, rating) => {
    const entry = { ...rec, rating, ratedAt: new Date().toISOString() };
    const nextHistory = [entry, ...history];
    const nextRecs = recommendations.filter((r) => r.title !== rec.title);
    setHistory(nextHistory);
    setRecommendations(nextRecs);
    persist({ history: nextHistory, recommendations: nextRecs });
  };

  const cycleRating = (item) => {
    const currentIdx = RATING_CYCLE.indexOf(item.rating);
    const nextRating = RATING_CYCLE[(currentIdx + 1) % RATING_CYCLE.length];
    const next = history.map((h) =>
      h.title === item.title && h.ratedAt === item.ratedAt
        ? { ...h, rating: nextRating }
        : h
    );
    setHistory(next);
    persist({ history: next });
  };

  const deleteHistoryItem = (item) => {
    const next = history.filter(
      (h) => !(h.title === item.title && h.ratedAt === item.ratedAt)
    );
    setHistory(next);
    persist({ history: next });
  };

  const clearAll = () => {
    setFavorites([]);
    setHistory([]);
    setRecommendations([]);
    persist({
      favorites: [],
      history: [],
      recommendations: [],
      settings: { theme: themeName },
    });
  };

  const toggleTheme = () => {
    const next = themeName === "dark" ? "light" : "dark";
    setThemeName(next);
    persist({ settings: { theme: next } });
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    window.location.href = "/login";
  };

  const filteredHistory =
    historyFilter === "all"
      ? history
      : history.filter((h) => h.rating === historyFilter);

  if (authLoading || !ready) {
    return (
      <div
        style={{
          height: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#07070A",
          color: "#E8A838",
          fontFamily: "'Sora', sans-serif",
          fontSize: 18,
          gap: 12,
        }}
      >
        <span
          style={{
            width: 22,
            height: 22,
            border: "3px solid #E8A838",
            borderTopColor: "transparent",
            borderRadius: "50%",
            animation: "spin 0.8s linear infinite",
            display: "inline-block",
          }}
        />
        Loading...
      </div>
    );
  }

  if (!user) return null;

  const navItems = [
    { id: "discover", label: "Discover", icon: "◈" },
    { id: "history", label: "History", icon: "▤" },
    { id: "settings", label: "Settings", icon: "⚙" },
  ];

  const historyFilters = ["all", "enjoyed", "neutral", "disliked", "not_interested"];

  return (
    <div
      style={{
        height: "100vh",
        width: "100vw",
        display: "flex",
        flexDirection: "column",
        background: t.bg,
        color: t.text,
        fontFamily: "'Plus Jakarta Sans', sans-serif",
        overflow: "hidden",
        transition: "background 0.35s, color 0.35s",
      }}
    >
      {/* Header */}
      <header
        style={{
          padding: "16px 16px 12px",
          background: t.surface,
          borderBottom: `1px solid ${t.border}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexShrink: 0,
          gap: 8,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div
            style={{
              width: 32,
              height: 32,
              borderRadius: 9,
              background: `linear-gradient(135deg, ${t.accent}, ${t.violet})`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 16,
              fontWeight: 800,
              color: "#fff",
              fontFamily: "'Sora', sans-serif",
              flexShrink: 0,
            }}
          >
            W
          </div>
          <span
            style={{
              fontFamily: "'Sora', sans-serif",
              fontWeight: 800,
              fontSize: 18,
              letterSpacing: "-0.02em",
              background: `linear-gradient(135deg, ${t.accent}, ${t.violet})`,
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
            }}
          >
            WatchWise
          </span>
        </div>
        <div
          style={{
            display: "flex",
            background: t.card,
            borderRadius: 10,
            border: `1px solid ${t.border}`,
            overflow: "hidden",
          }}
        >
          {navItems.map((n, idx) => (
            <button
              key={n.id}
              onClick={() => setTab(n.id)}
              style={{
                padding: "7px 12px",
                background: tab === n.id ? t.accentSubtle : "transparent",
                border: "none",
                color: tab === n.id ? t.accent : t.textMuted,
                fontWeight: tab === n.id ? 700 : 500,
                fontSize: 12,
                cursor: "pointer",
                fontFamily: "inherit",
                display: "flex",
                alignItems: "center",
                gap: 4,
                borderRight: idx < navItems.length - 1 ? `1px solid ${t.border}` : "none",
              }}
            >
              <span style={{ fontSize: 13 }}>{n.icon}</span>
              {n.label}
            </button>
          ))}
        </div>
      </header>

      {/* Content */}
      <main style={{ flex: 1, overflow: "auto", padding: "20px 16px" }}>
        {/* DISCOVER TAB */}
        {tab === "discover" && (
          <div style={{ maxWidth: 720, margin: "0 auto" }}>
            <section style={{ marginBottom: 24 }}>
              <h2 style={sectionTitle(t)}>Your Favorites</h2>
              <p style={{ color: t.textMuted, fontSize: 13, marginBottom: 14 }}>
                Add shows, movies, anime, or cartoons you love.
              </p>
              <div style={{ display: "flex", gap: 8 }}>
                <input
                  value={inputVal}
                  onChange={(e) => setInputVal(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && addFavorite()}
                  placeholder="e.g. Attack on Titan, Breaking Bad..."
                  style={inputStyle(t)}
                  onFocus={(e) => (e.target.style.borderColor = t.accent)}
                  onBlur={(e) => (e.target.style.borderColor = t.border)}
                />
                <button onClick={addFavorite} style={addBtnStyle(t)}>
                  + Add
                </button>
              </div>
              {favorites.length > 0 && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 14 }}>
                  {favorites.map((f) => (
                    <span key={f} style={favChipStyle(t)}>
                      {f}
                      <span
                        onClick={() => removeFavorite(f)}
                        style={{ cursor: "pointer", fontSize: 14, opacity: 0.6, fontWeight: 800 }}
                      >
                        ×
                      </span>
                    </span>
                  ))}
                </div>
              )}
            </section>

            <button onClick={fetchRecs} disabled={loading} style={mainBtnStyle(t, loading)}>
              {loading ? (
                <>
                  <span style={spinnerStyle(t.accent)} />
                  Analyzing your taste...
                </>
              ) : recommendations.length > 0 ? (
                "◈ Refresh Recommendations"
              ) : (
                "◈ Get Recommendations"
              )}
            </button>

            {error && <div style={errorBanner(t)}>{error}</div>}

            {recommendations.length > 0 && (
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                <h2 style={sectionTitle(t)}>Recommended for You</h2>
                {recommendations.map((rec, i) => (
                  <div key={rec.title + i} style={{ animation: `fadeUp 0.4s ease ${i * 0.07}s both` }}>
                    <RecCard rec={rec} t={t} onRate={rateRec} />
                  </div>
                ))}
              </div>
            )}

            {!loading && recommendations.length === 0 && favorites.length > 0 && (
              <div style={{ textAlign: "center", padding: "48px 20px", color: t.textMuted }}>
                <div style={{ fontSize: 40, marginBottom: 12 }}>◈</div>
                <p style={{ fontSize: 15, fontWeight: 500 }}>
                  Hit the button above to discover your next binge
                </p>
              </div>
            )}

            {favorites.length === 0 && !loading && (
              <div style={{ textAlign: "center", padding: "48px 20px", color: t.textMuted }}>
                <div style={{ fontSize: 48, marginBottom: 16, opacity: 0.4 }}>🎬</div>
                <p style={{ fontSize: 16, fontWeight: 600, color: t.textSecondary, marginBottom: 6 }}>
                  Add your favorites to get started
                </p>
                <p style={{ fontSize: 13 }}>Movies, shows, anime, cartoons — anything you love</p>
              </div>
            )}
          </div>
        )}

        {/* HISTORY TAB */}
        {tab === "history" && (
          <div style={{ maxWidth: 720, margin: "0 auto" }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 18,
                flexWrap: "wrap",
                gap: 10,
              }}
            >
              <h2 style={sectionTitle(t)}>
                Watch History{" "}
                <span style={{ color: t.textMuted, fontWeight: 500, fontSize: 13 }}>
                  {history.length} title{history.length !== 1 && "s"}
                </span>
              </h2>
            </div>

            {/* Filter chips */}
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 6,
                marginBottom: 16,
              }}
            >
              {historyFilters.map((f) => {
                const label = f === "all" ? "All" : f === "not_interested" ? "Not Interested" : f.charAt(0).toUpperCase() + f.slice(1);
                return (
                  <button
                    key={f}
                    onClick={() => setHistoryFilter(f)}
                    style={{
                      padding: "6px 14px",
                      border: `1px solid ${historyFilter === f ? t.accent : t.border}`,
                      borderRadius: 20,
                      background: historyFilter === f ? t.accentSubtle : "transparent",
                      color: historyFilter === f ? t.accent : t.textMuted,
                      fontSize: 12,
                      fontWeight: historyFilter === f ? 700 : 500,
                      cursor: "pointer",
                      fontFamily: "inherit",
                    }}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            {filteredHistory.length === 0 ? (
              <div style={{ textAlign: "center", padding: "60px 20px", color: t.textMuted }}>
                <div style={{ fontSize: 40, marginBottom: 12, opacity: 0.3 }}>▤</div>
                <p style={{ fontSize: 14, fontWeight: 500 }}>
                  {history.length === 0 ? "No watch history yet — rate some recommendations!" : "No items match this filter"}
                </p>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {filteredHistory.map((item, i) => (
                  <div key={item.title + item.ratedAt} style={{ animation: `fadeUp 0.3s ease ${i * 0.04}s both` }}>
                    <HistoryCard item={item} t={t} onCycleRating={cycleRating} onDelete={deleteHistoryItem} />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* SETTINGS TAB */}
        {tab === "settings" && (
          <div style={{ maxWidth: 520, margin: "0 auto" }}>
            <h2 style={{ ...sectionTitle(t), marginBottom: 24 }}>Settings</h2>

            {/* Account */}
            <div style={settingsCard(t)}>
              <div style={{ fontWeight: 700, fontSize: 14, color: t.text, marginBottom: 4 }}>Account</div>
              <p style={{ color: t.textMuted, fontSize: 13, marginBottom: 14 }}>
                Signed in as <strong style={{ color: t.accent }}>{user.email}</strong>
              </p>
              <button onClick={handleLogout} style={outlineBtnStyle(t.error)}>
                Sign Out
              </button>
            </div>

            {/* Theme */}
            <div style={{ ...settingsCard(t), display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: 14, color: t.text }}>Appearance</div>
                <div style={{ color: t.textMuted, fontSize: 13, marginTop: 2 }}>
                  {themeName === "dark" ? "Dark mode" : "Light mode"}
                </div>
              </div>
              <button onClick={toggleTheme} style={toggleStyle(themeName, t)}>
                <div
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: 11,
                    background: "#fff",
                    position: "absolute",
                    top: 3,
                    left: themeName === "dark" ? 27 : 3,
                    transition: "left 0.3s",
                    boxShadow: "0 1px 4px rgba(0,0,0,0.2)",
                  }}
                />
              </button>
            </div>

            {/* Stats */}
            <div style={settingsCard(t)}>
              <div style={{ fontWeight: 700, fontSize: 14, color: t.text, marginBottom: 14 }}>Your Stats</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 8 }}>
                {[
                  { label: "Favorites", value: favorites.length, color: t.accent },
                  { label: "Enjoyed", value: history.filter((h) => h.rating === "enjoyed").length, color: t.success },
                  { label: "Neutral", value: history.filter((h) => h.rating === "neutral").length, color: t.warning },
                  { label: "Disliked", value: history.filter((h) => h.rating === "disliked").length, color: t.error },
                ].map((s) => (
                  <div key={s.label} style={{ textAlign: "center", padding: "12px 4px", background: t.bg, borderRadius: 10 }}>
                    <div style={{ fontSize: 22, fontWeight: 800, color: s.color, fontFamily: "'Sora', sans-serif" }}>
                      {s.value}
                    </div>
                    <div
                      style={{
                        fontSize: 10,
                        color: t.textMuted,
                        fontWeight: 600,
                        marginTop: 2,
                        textTransform: "uppercase",
                        letterSpacing: "0.06em",
                      }}
                    >
                      {s.label}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Data */}
            <div style={settingsCard(t)}>
              <div style={{ fontWeight: 700, fontSize: 14, color: t.text, marginBottom: 4 }}>Data Management</div>
              <p style={{ color: t.textMuted, fontSize: 13, marginBottom: 14 }}>
                Your data is stored securely in the cloud and syncs across all your devices.
              </p>
              <button
                onClick={() => {
                  if (window.confirm("Erase all favorites, history, and recommendations?")) clearAll();
                }}
                style={outlineBtnStyle(t.error)}
              >
                Clear All Data
              </button>
            </div>

            {/* About */}
            <div style={settingsCard(t)}>
              <div style={{ fontWeight: 700, fontSize: 14, color: t.text, marginBottom: 6 }}>About WatchWise</div>
              <p style={{ color: t.textMuted, fontSize: 13, lineHeight: 1.6 }}>
                WatchWise uses AI to learn your viewing preferences over time. Rate titles as enjoyed,
                neutral, disliked, or not interested — each signal shapes smarter future recommendations.
                Powered by Claude.
              </p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

// --- Style helpers ---
function sectionTitle(t) {
  return { fontFamily: "'Sora', sans-serif", fontSize: 16, fontWeight: 700, color: t.text, marginBottom: 4 };
}
function inputStyle(t) {
  return {
    flex: 1, padding: "12px 16px", borderRadius: 12, border: `1px solid ${t.border}`,
    background: t.card, color: t.text, fontSize: 14, fontFamily: "inherit", outline: "none",
    transition: "border-color 0.2s", minWidth: 0,
  };
}
function addBtnStyle(t) {
  return {
    padding: "12px 20px", borderRadius: 12, border: "none",
    background: `linear-gradient(135deg, ${t.accent}, ${t.violet})`, color: "#fff",
    fontWeight: 700, fontSize: 14, cursor: "pointer", fontFamily: "inherit", whiteSpace: "nowrap", flexShrink: 0,
  };
}
function favChipStyle(t) {
  return {
    background: t.accentSubtle, color: t.accent, padding: "6px 12px", borderRadius: 10,
    fontSize: 13, fontWeight: 600, display: "flex", alignItems: "center", gap: 6,
  };
}
function mainBtnStyle(t, loading) {
  return {
    width: "100%", padding: "16px", borderRadius: 14, border: `2px solid ${t.accent}`,
    background: loading ? t.accentSubtle : "transparent", color: t.accent, fontWeight: 800,
    fontSize: 15, cursor: loading ? "wait" : "pointer", fontFamily: "'Sora', sans-serif",
    letterSpacing: "0.02em", marginBottom: 24, display: "flex", alignItems: "center",
    justifyContent: "center", gap: 10,
  };
}
function spinnerStyle(color) {
  return {
    width: 18, height: 18, border: `2px solid ${color}`, borderTopColor: "transparent",
    borderRadius: "50%", animation: "spin 0.8s linear infinite", display: "inline-block",
  };
}
function errorBanner(t) {
  return {
    background: t.errorSubtle, color: t.error, padding: "12px 16px", borderRadius: 12,
    fontSize: 14, fontWeight: 500, marginBottom: 20, textAlign: "center",
  };
}
function settingsCard(t) {
  return {
    background: t.card, border: `1px solid ${t.border}`, borderRadius: 14,
    padding: "18px 22px", marginBottom: 14,
  };
}
function outlineBtnStyle(color) {
  return {
    padding: "10px 18px", borderRadius: 10, border: `1px solid ${color}`,
    background: "transparent", color, fontWeight: 700, fontSize: 13, cursor: "pointer",
    fontFamily: "inherit",
  };
}
function toggleStyle(themeName, t) {
  return {
    width: 52, height: 28, borderRadius: 14, border: "none",
    background: themeName === "dark" ? `linear-gradient(135deg, ${t.accent}, ${t.violet})` : t.border,
    cursor: "pointer", position: "relative", transition: "background 0.3s", flexShrink: 0,
  };
}
