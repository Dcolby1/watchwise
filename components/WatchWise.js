"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { playPing, speak, stopSpeaking, isSpeechSupported } from "@/lib/audio";

const DEFAULT_DATA = {
  favorites: [],
  history: [],
  watchlist: [],
  recommendations: [],
  settings: { theme: "dark", soundEnabled: true },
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
    bg: "#07070A", surface: "#111118", card: "#1A1A24", border: "#2A2A38",
    text: "#EEEEF0", textSecondary: "#9898A6", textMuted: "#5C5C6E",
    accent: "#E8A838", accentSubtle: "rgba(232,168,56,0.1)",
    violet: "#9F7AEA", violetSubtle: "rgba(159,122,234,0.1)",
    success: "#34D399", successSubtle: "rgba(52,211,153,0.1)",
    warning: "#FBBF24", warningSubtle: "rgba(251,191,36,0.1)",
    error: "#F87171", errorSubtle: "rgba(248,113,113,0.1)",
    muted: "#6B7280", mutedSubtle: "rgba(107,114,128,0.1)",
    shadow: "0 4px 24px rgba(0,0,0,0.5)",
  },
  light: {
    bg: "#F8F7F4", surface: "#FFFFFF", card: "#FFFFFF", border: "#E8E6E1",
    text: "#1A1A2E", textSecondary: "#5A5A72", textMuted: "#9898A6",
    accent: "#C48A20", accentSubtle: "rgba(196,138,32,0.08)",
    violet: "#7C3AED", violetSubtle: "rgba(124,58,237,0.08)",
    success: "#059669", successSubtle: "rgba(5,150,105,0.08)",
    warning: "#D97706", warningSubtle: "rgba(217,119,6,0.08)",
    error: "#DC2626", errorSubtle: "rgba(220,38,38,0.08)",
    muted: "#6B7280", mutedSubtle: "rgba(107,114,128,0.06)",
    shadow: "0 2px 16px rgba(0,0,0,0.06)",
  },
};

const RATING_CYCLE = ["enjoyed", "neutral", "disliked", "not_interested"];

async function loadCloudData(userId) {
  const { data, error } = await supabase
    .from("user_data")
    .select("data")
    .eq("user_id", userId)
    .single();
  if (error && error.code === "PGRST116") return DEFAULT_DATA;
  if (error) throw error;
  return {
    ...DEFAULT_DATA,
    ...(data?.data || {}),
    settings: { ...DEFAULT_DATA.settings, ...(data?.data?.settings || {}) },
  };
}

async function saveCloudData(userId, appData) {
  const { error } = await supabase
    .from("user_data")
    .upsert({ user_id: userId, data: appData }, { onConflict: "user_id" });
  if (error) console.error("Save failed:", error);
}

function TypeBadge({ type }) {
  const c = TYPE_COLORS[type] || TYPE_COLORS.default;
  return (
    <span style={{
      background: c.bg, color: c.text, padding: "2px 10px", borderRadius: "999px",
      fontSize: "11px", fontWeight: 700, textTransform: "uppercase",
      letterSpacing: "0.08em", flexShrink: 0,
    }}>
      {type}
    </span>
  );
}

function RatingBadge({ rating, t }) {
  const meta = RATING_META[rating];
  if (!meta) return null;
  return (
    <span style={{
      fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: 6,
      background: t[meta.color + "Subtle"], color: t[meta.color],
    }}>
      {meta.icon} {meta.label}
    </span>
  );
}

function AutocompleteInput({ t, onSelect, value, onChange, soundEnabled }) {
  const [results, setResults] = useState([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(-1);
  const [searching, setSearching] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const debounceRef = useRef(null);
  const wrapperRef = useRef(null);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!value || value.trim().length < 2) {
      setResults([]);
      setShowDropdown(false);
      return;
    }
    setSearching(true);
    debounceRef.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(value)}`);
        const data = await res.json();
        setResults(data.results || []);
        setShowDropdown(true);
        setHighlightedIdx(-1);
      } catch (e) {
        console.error("Search failed:", e);
        setResults([]);
      }
      setSearching(false);
    }, 300);
    return () => clearTimeout(debounceRef.current);
  }, [value]);

  useEffect(() => {
    function handleClickOutside(e) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setShowDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelect = (item) => {
    onSelect(item.title);
    onChange("");
    setShowDropdown(false);
    setResults([]);
  };

  const handleKeyDown = (e) => {
    if (!showDropdown || results.length === 0) {
      if (e.key === "Enter" && value.trim()) {
        onSelect(value.trim());
        onChange("");
      }
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIdx((i) => (i + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIdx((i) => (i <= 0 ? results.length - 1 : i - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (highlightedIdx >= 0) handleSelect(results[highlightedIdx]);
      else if (value.trim()) {
        onSelect(value.trim());
        onChange("");
      }
    } else if (e.key === "Escape") {
      setShowDropdown(false);
    }
  };

  const handleSpeak = () => {
    if (!soundEnabled) return;
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    let textToRead;
    if (highlightedIdx >= 0 && results[highlightedIdx]) {
      const r = results[highlightedIdx];
      textToRead = `${r.title}, ${r.type}, ${r.year || "year unknown"}. ${r.overview || ""}`;
    } else if (value.trim()) {
      textToRead = value;
    } else {
      textToRead = "Type a title to search.";
    }
    speak(textToRead);
    setSpeaking(true);
    setTimeout(() => setSpeaking(false), 10000);
  };

  return (
    <div ref={wrapperRef} style={{ position: "relative", flex: 1, minWidth: 0 }}>
      <div style={{ display: "flex", gap: 6 }}>
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          onFocus={() => results.length > 0 && setShowDropdown(true)}
          placeholder="Type to search movies, shows, anime..."
          aria-label="Search for a movie, show, anime, or cartoon"
          autoComplete="off"
          style={{
            flex: 1, padding: "12px 16px", borderRadius: 12,
            border: `1px solid ${t.border}`, background: t.card, color: t.text,
            fontSize: 14, fontFamily: "inherit", outline: "none",
            transition: "border-color 0.2s", minWidth: 0,
          }}
          onFocusCapture={(e) => (e.target.style.borderColor = t.accent)}
          onBlurCapture={(e) => (e.target.style.borderColor = t.border)}
        />
        {isSpeechSupported() && (
          <button
            onClick={handleSpeak}
            type="button"
            aria-label={speaking ? "Stop reading" : "Read input aloud"}
            title={speaking ? "Stop reading" : "Read aloud"}
            style={{
              padding: "12px 14px", borderRadius: 12,
              border: `1px solid ${speaking ? t.accent : t.border}`,
              background: speaking ? t.accentSubtle : t.card,
              color: speaking ? t.accent : t.textSecondary,
              cursor: "pointer", fontFamily: "inherit", flexShrink: 0,
              fontSize: 16, lineHeight: 1, transition: "all 0.2s",
            }}
          >
            {speaking ? "🔊" : "🔉"}
          </button>
        )}
      </div>

      {showDropdown && (results.length > 0 || searching) && (
        <div role="listbox" style={{
          position: "absolute", top: "100%", left: 0, right: 0, marginTop: 6,
          background: t.card, border: `1px solid ${t.border}`, borderRadius: 12,
          boxShadow: t.shadow, zIndex: 50, maxHeight: 360, overflowY: "auto",
        }}>
          {searching && results.length === 0 && (
            <div style={{ padding: "14px 16px", color: t.textMuted, fontSize: 13, textAlign: "center" }}>
              Searching...
            </div>
          )}
          {results.map((r, idx) => (
            <div
              key={`${r.title}-${idx}`}
              role="option"
              aria-selected={highlightedIdx === idx}
              onClick={() => handleSelect(r)}
              onMouseEnter={() => setHighlightedIdx(idx)}
              style={{
                padding: "10px 14px",
                background: highlightedIdx === idx ? t.accentSubtle : "transparent",
                cursor: "pointer", display: "flex", alignItems: "center", gap: 12,
                borderBottom: idx < results.length - 1 ? `1px solid ${t.border}` : "none",
              }}
            >
              {r.poster ? (
                <img src={r.poster} alt="" style={{
                  width: 38, height: 56, objectFit: "cover", borderRadius: 6, flexShrink: 0,
                }} />
              ) : (
                <div style={{
                  width: 38, height: 56, borderRadius: 6, flexShrink: 0,
                  background: t.bg, display: "flex", alignItems: "center",
                  justifyContent: "center", fontSize: 20, opacity: 0.4,
                }}>🎬</div>
              )}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", marginBottom: 2 }}>
                  <span style={{
                    fontWeight: 600, fontSize: 14, color: t.text, fontFamily: "'Sora', sans-serif",
                  }}>{r.title}</span>
                  {r.year && <span style={{ fontSize: 12, color: t.textMuted }}>({r.year})</span>}
                  <TypeBadge type={r.type} />
                </div>
                {r.overview && (
                  <div style={{
                    fontSize: 12, color: t.textMuted, lineHeight: 1.4,
                    overflow: "hidden", textOverflow: "ellipsis",
                    display: "-webkit-box", WebkitLineClamp: 1, WebkitBoxOrient: "vertical",
                  }}>{r.overview}</div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function RecCard({ rec, t, onRate, onAddToWatchlist, inWatchlist, soundEnabled }) {
  const [expanded, setExpanded] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  const ratingButtons = [
    { key: "enjoyed", label: "Enjoyed", icon: "✓", color: "success" },
    { key: "neutral", label: "Neutral", icon: "—", color: "warning" },
    { key: "disliked", label: "Didn't Enjoy", icon: "✕", color: "error" },
    { key: "not_interested", label: "Not Interested", icon: "⊘", color: "muted" },
  ];

  const handleSpeakDetails = () => {
    if (!soundEnabled) return;
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    const text = `${rec.title}, ${rec.year ? `from ${rec.year}, ` : ""}${rec.type}.
      Synopsis: ${rec.synopsis}.
      Why it was recommended: ${rec.whyRecommended}.
      ${rec.triggerWarnings?.length ? `Trigger warnings include: ${rec.triggerWarnings.join(", ")}.` : ""}
      ${rec.whereToWatch?.length ? `Available on ${rec.whereToWatch.join(", ")}.` : ""}`;
    speak(text);
    setSpeaking(true);
    setTimeout(() => setSpeaking(false), 30000);
  };

  return (
    <div style={{
      background: t.card, border: `1px solid ${t.border}`, borderRadius: 16,
      overflow: "hidden", boxShadow: t.shadow,
    }}>
      <div style={{ padding: "20px 22px 16px" }}>
        <div style={{
          display: "flex", justifyContent: "space-between", alignItems: "flex-start",
          gap: 12, marginBottom: 10,
        }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h3 style={{
              margin: 0, fontSize: 18, fontWeight: 700, color: t.text,
              lineHeight: 1.3, fontFamily: "'Sora', sans-serif",
            }}>{rec.title}</h3>
            {rec.year && (
              <span style={{ color: t.textMuted, fontSize: 13, fontWeight: 500 }}>{rec.year}</span>
            )}
          </div>
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <TypeBadge type={rec.type} />
            {isSpeechSupported() && (
              <button
                onClick={handleSpeakDetails}
                aria-label={speaking ? "Stop reading recommendation" : "Read recommendation aloud"}
                style={{
                  background: speaking ? t.accentSubtle : "transparent",
                  border: `1px solid ${speaking ? t.accent : t.border}`,
                  borderRadius: 8, padding: "4px 8px", cursor: "pointer",
                  color: speaking ? t.accent : t.textMuted, fontSize: 13,
                  lineHeight: 1, fontFamily: "inherit",
                }}
              >
                {speaking ? "🔊" : "🔉"}
              </button>
            )}
          </div>
        </div>

        <p style={{ margin: "10px 0", color: t.textSecondary, fontSize: 14, lineHeight: 1.65 }}>
          {rec.synopsis}
        </p>

        <button
          onClick={() => setExpanded(!expanded)}
          style={{
            background: "none", border: "none", color: t.accent, fontSize: 13,
            fontWeight: 600, cursor: "pointer", padding: "4px 0",
            display: "flex", alignItems: "center", gap: 4, fontFamily: "inherit",
          }}
        >
          {expanded ? "Show less" : "More details"}{" "}
          <span style={{
            display: "inline-block", transition: "transform 0.2s",
            transform: expanded ? "rotate(180deg)" : "rotate(0deg)",
          }}>▾</span>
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

      <button
        onClick={() => onAddToWatchlist(rec)}
        disabled={inWatchlist}
        style={{
          width: "100%",
          padding: "12px",
          border: "none",
          borderTop: `1px solid ${t.border}`,
          background: inWatchlist ? t.violetSubtle : "transparent",
          color: t.violet,
          fontSize: 13,
          fontWeight: 700,
          cursor: inWatchlist ? "default" : "pointer",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 6,
          fontFamily: "inherit",
          transition: "background 0.15s",
        }}
        onMouseEnter={(e) => !inWatchlist && (e.currentTarget.style.background = t.violetSubtle)}
        onMouseLeave={(e) => !inWatchlist && (e.currentTarget.style.background = "transparent")}
      >
        <span style={{ fontSize: 15 }}>{inWatchlist ? "✓" : "+"}</span>
        {inWatchlist ? "Saved to Watchlist" : "Save to Watchlist"}
      </button>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", borderTop: `1px solid ${t.border}` }}>
        {ratingButtons.map((btn, idx) => (
          <button
            key={btn.key}
            onClick={() => onRate(rec, btn.key)}
            style={{
              padding: "13px 8px", background: "none", border: "none",
              borderRight: idx % 2 === 0 ? `1px solid ${t.border}` : "none",
              borderBottom: idx < 2 ? `1px solid ${t.border}` : "none",
              color: t[btn.color], fontSize: 12, fontWeight: 700, cursor: "pointer",
              display: "flex", alignItems: "center", justifyContent: "center",
              gap: 5, fontFamily: "inherit", transition: "background 0.15s",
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
    <div style={{
      background: t.card, border: `1px solid ${t.border}`, borderRadius: 14,
      padding: "16px 20px", display: "flex", justifyContent: "space-between",
      alignItems: "center", gap: 12, boxShadow: t.shadow,
    }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <span style={{
            fontWeight: 700, fontSize: 15, color: t.text, fontFamily: "'Sora', sans-serif",
          }}>{item.title}</span>
          <TypeBadge type={item.type} />
          <RatingBadge rating={item.rating} t={t} />
        </div>
        {item.synopsis && (
          <p style={{
            margin: "6px 0 0", color: t.textMuted, fontSize: 13, lineHeight: 1.5,
            overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
          }}>{item.synopsis}</p>
        )}
      </div>
      <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
        <button onClick={() => onCycleRating(item)} title="Cycle rating" style={{
          background: t.violetSubtle, border: "none", borderRadius: 8, padding: "8px 10px",
          cursor: "pointer", color: t.violet, fontSize: 14, fontWeight: 700,
        }}>↻</button>
        <button onClick={() => onDelete(item)} title="Remove from history" style={{
          background: t.errorSubtle, border: "none", borderRadius: 8, padding: "8px 10px",
          cursor: "pointer", color: t.error, fontSize: 14, fontWeight: 700,
        }}>✕</button>
      </div>
    </div>
  );
}

function WatchlistCard({ item, t, onRate, onRemove, soundEnabled }) {
  const [expanded, setExpanded] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  const ratingButtons = [
    { key: "enjoyed", label: "Enjoyed", icon: "✓", color: "success" },
    { key: "neutral", label: "Neutral", icon: "—", color: "warning" },
    { key: "disliked", label: "Didn't Enjoy", icon: "✕", color: "error" },
    { key: "not_interested", label: "Not Interested", icon: "⊘", color: "muted" },
  ];

  const handleSpeak = () => {
    if (!soundEnabled) return;
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    const text = `${item.title}, ${item.year ? `from ${item.year}, ` : ""}${item.type}.
      Synopsis: ${item.synopsis || ""}.
      ${item.whyRecommended ? `Why it was recommended: ${item.whyRecommended}.` : ""}
      ${item.triggerWarnings?.length ? `Trigger warnings include: ${item.triggerWarnings.join(", ")}.` : ""}
      ${item.whereToWatch?.length ? `Available on ${item.whereToWatch.join(", ")}.` : ""}`;
    speak(text);
    setSpeaking(true);
    setTimeout(() => setSpeaking(false), 30000);
  };

  return (
    <div style={{
      background: t.card, border: `1px solid ${t.border}`, borderRadius: 16,
      overflow: "hidden", boxShadow: t.shadow,
    }}>
      <div style={{ padding: "18px 22px 14px" }}>
        <div style={{
          display: "flex", justifyContent: "space-between", alignItems: "flex-start",
          gap: 12, marginBottom: 8,
        }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h3 style={{
              margin: 0, fontSize: 17, fontWeight: 700, color: t.text,
              lineHeight: 1.3, fontFamily: "'Sora', sans-serif",
            }}>{item.title}</h3>
            {item.year && (
              <span style={{ color: t.textMuted, fontSize: 13, fontWeight: 500 }}>{item.year}</span>
            )}
          </div>
          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <TypeBadge type={item.type} />
            {isSpeechSupported() && (
              <button
                onClick={handleSpeak}
                aria-label={speaking ? "Stop reading" : "Read aloud"}
                style={{
                  background: speaking ? t.accentSubtle : "transparent",
                  border: `1px solid ${speaking ? t.accent : t.border}`,
                  borderRadius: 8, padding: "4px 8px", cursor: "pointer",
                  color: speaking ? t.accent : t.textMuted, fontSize: 13,
                  lineHeight: 1, fontFamily: "inherit",
                }}
              >{speaking ? "🔊" : "🔉"}</button>
            )}
          </div>
        </div>

        {item.synopsis && (
          <p style={{ margin: "8px 0", color: t.textSecondary, fontSize: 13.5, lineHeight: 1.6 }}>
            {item.synopsis}
          </p>
        )}

        {(item.whyRecommended || item.triggerWarnings?.length || item.whereToWatch?.length) && (
          <button
            onClick={() => setExpanded(!expanded)}
            style={{
              background: "none", border: "none", color: t.accent, fontSize: 13,
              fontWeight: 600, cursor: "pointer", padding: "4px 0",
              display: "flex", alignItems: "center", gap: 4, fontFamily: "inherit",
            }}
          >
            {expanded ? "Show less" : "More details"}{" "}
            <span style={{
              display: "inline-block", transition: "transform 0.2s",
              transform: expanded ? "rotate(180deg)" : "rotate(0deg)",
            }}>▾</span>
          </button>
        )}

        {expanded && (
          <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 14 }}>
            {item.whyRecommended && (
              <div>
                <div style={detailLabel(t.violet)}>Why this was recommended</div>
                <p style={{ margin: 0, color: t.textSecondary, fontSize: 13, lineHeight: 1.6 }}>
                  {item.whyRecommended}
                </p>
              </div>
            )}
            {item.triggerWarnings?.length > 0 && (
              <div>
                <div style={detailLabel(t.error)}>⚠ Trigger Warnings</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {item.triggerWarnings.map((tw, i) => (
                    <span key={i} style={tagStyle(t.errorSubtle, t.error)}>{tw}</span>
                  ))}
                </div>
              </div>
            )}
            {item.whereToWatch?.length > 0 && (
              <div>
                <div style={detailLabel(t.success)}>Where to watch</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {item.whereToWatch.map((p, i) => (
                    <span key={i} style={{ ...tagStyle(t.successSubtle, t.success), fontWeight: 600 }}>{p}</span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <button
        onClick={() => onRemove(item)}
        style={{
          width: "100%", padding: "11px",
          border: "none", borderTop: `1px solid ${t.border}`,
          background: "transparent", color: t.textMuted,
          fontSize: 12, fontWeight: 600, cursor: "pointer",
          fontFamily: "inherit", transition: "all 0.15s",
        }}
        onMouseEnter={(e) => { e.currentTarget.style.background = t.errorSubtle; e.currentTarget.style.color = t.error; }}
        onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = t.textMuted; }}
      >
        Remove from Watchlist
      </button>

      <div style={{
        padding: "10px 16px",
        background: t.bg,
        fontSize: 11,
        fontWeight: 700,
        textTransform: "uppercase",
        letterSpacing: "0.08em",
        color: t.textMuted,
        textAlign: "center",
        borderTop: `1px solid ${t.border}`,
      }}>
        Watched it? Rate below
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr" }}>
        {ratingButtons.map((btn, idx) => (
          <button
            key={btn.key}
            onClick={() => onRate(item, btn.key)}
            style={{
              padding: "13px 8px", background: "none", border: "none",
              borderRight: idx % 2 === 0 ? `1px solid ${t.border}` : "none",
              borderBottom: idx < 2 ? `1px solid ${t.border}` : "none",
              color: t[btn.color], fontSize: 12, fontWeight: 700, cursor: "pointer",
              display: "flex", alignItems: "center", justifyContent: "center",
              gap: 5, fontFamily: "inherit", transition: "background 0.15s",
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

function TasteAnalysis({ favorites, history, t }) {
  const enjoyed = history.filter((h) => h.rating === "enjoyed");
  const neutral = history.filter((h) => h.rating === "neutral");
  const disliked = history.filter((h) => h.rating === "disliked");
  const notInterested = history.filter((h) => h.rating === "not_interested");

  const typeCounts = enjoyed.reduce((acc, item) => {
    acc[item.type] = (acc[item.type] || 0) + 1;
    return acc;
  }, {});
  const totalLikedWithType = Object.values(typeCounts).reduce((a, b) => a + b, 0);

  const dislikedWarnings = {};
  [...disliked, ...notInterested].forEach((item) => {
    (item.triggerWarnings || []).forEach((tw) => {
      dislikedWarnings[tw] = (dislikedWarnings[tw] || 0) + 1;
    });
  });
  const sortedWarnings = Object.entries(dislikedWarnings).sort((a, b) => b[1] - a[1]).slice(0, 5);

  const enjoyedPlatforms = {};
  enjoyed.forEach((item) => {
    (item.whereToWatch || []).forEach((p) => {
      enjoyedPlatforms[p] = (enjoyedPlatforms[p] || 0) + 1;
    });
  });
  const sortedPlatforms = Object.entries(enjoyedPlatforms).sort((a, b) => b[1] - a[1]).slice(0, 5);

  const isEmpty = favorites.length === 0 && history.length === 0;

  if (isEmpty) {
    return (
      <div style={{ textAlign: "center", padding: "60px 20px", color: t.textMuted }}>
        <div style={{ fontSize: 48, marginBottom: 16, opacity: 0.4 }}>📊</div>
        <p style={{ fontSize: 16, fontWeight: 600, color: t.textSecondary, marginBottom: 6 }}>
          No taste data yet
        </p>
        <p style={{ fontSize: 13 }}>Add favorites and rate recommendations to see your taste profile</p>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{
        background: t.card, border: `1px solid ${t.border}`, borderRadius: 14,
        padding: "20px 22px", boxShadow: t.shadow,
      }}>
        <div style={{ fontWeight: 700, fontSize: 14, color: t.text, marginBottom: 14 }}>
          Profile at a Glance
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 8 }}>
          {[
            { label: "Favorites", value: favorites.length, color: t.accent },
            { label: "Enjoyed", value: enjoyed.length, color: t.success },
            { label: "Neutral", value: neutral.length, color: t.warning },
            { label: "Avoided", value: disliked.length + notInterested.length, color: t.error },
          ].map((s) => (
            <div key={s.label} style={{
              textAlign: "center", padding: "12px 4px", background: t.bg, borderRadius: 10,
            }}>
              <div style={{
                fontSize: 22, fontWeight: 800, color: s.color, fontFamily: "'Sora', sans-serif",
              }}>{s.value}</div>
              <div style={{
                fontSize: 10, color: t.textMuted, fontWeight: 600, marginTop: 2,
                textTransform: "uppercase", letterSpacing: "0.06em",
              }}>{s.label}</div>
            </div>
          ))}
        </div>
      </div>

      {totalLikedWithType > 0 && (
        <div style={{
          background: t.card, border: `1px solid ${t.border}`, borderRadius: 14,
          padding: "20px 22px", boxShadow: t.shadow,
        }}>
          <div style={{ fontWeight: 700, fontSize: 14, color: t.text, marginBottom: 14 }}>
            What You Enjoy Most
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {Object.entries(typeCounts).sort((a, b) => b[1] - a[1]).map(([type, count]) => {
              const pct = Math.round((count / totalLikedWithType) * 100);
              const c = TYPE_COLORS[type] || TYPE_COLORS.default;
              return (
                <div key={type}>
                  <div style={{
                    display: "flex", justifyContent: "space-between",
                    alignItems: "center", marginBottom: 4,
                  }}>
                    <TypeBadge type={type} />
                    <span style={{ fontSize: 13, color: t.textMuted, fontWeight: 600 }}>
                      {count} • {pct}%
                    </span>
                  </div>
                  <div style={{ height: 8, background: t.bg, borderRadius: 4, overflow: "hidden" }}>
                    <div style={{
                      width: `${pct}%`, height: "100%", background: c.bg,
                      transition: "width 0.5s ease",
                    }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {(favorites.length > 0 || enjoyed.length > 0) && (
        <div style={{
          background: t.card, border: `1px solid ${t.border}`, borderRadius: 14,
          padding: "20px 22px", boxShadow: t.shadow,
        }}>
          <div style={{ fontWeight: 700, fontSize: 14, color: t.text, marginBottom: 4 }}>
            Titles You Like
          </div>
          <p style={{ color: t.textMuted, fontSize: 12, marginBottom: 12 }}>
            Combined favorites and titles rated as enjoyed
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {favorites.map((f) => (
              <span key={`fav-${f}`} style={{
                background: t.accentSubtle, color: t.accent, padding: "4px 10px",
                borderRadius: 8, fontSize: 12, fontWeight: 600,
              }}>★ {f}</span>
            ))}
            {enjoyed.map((e) => (
              <span key={`enj-${e.title}-${e.ratedAt}`} style={{
                background: t.successSubtle, color: t.success, padding: "4px 10px",
                borderRadius: 8, fontSize: 12, fontWeight: 600,
              }}>✓ {e.title}</span>
            ))}
          </div>
        </div>
      )}

      {sortedPlatforms.length > 0 && (
        <div style={{
          background: t.card, border: `1px solid ${t.border}`, borderRadius: 14,
          padding: "20px 22px", boxShadow: t.shadow,
        }}>
          <div style={{ fontWeight: 700, fontSize: 14, color: t.text, marginBottom: 4 }}>
            Where You Watch Most
          </div>
          <p style={{ color: t.textMuted, fontSize: 12, marginBottom: 12 }}>
            Platforms appearing most across enjoyed titles
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {sortedPlatforms.map(([platform, count]) => (
              <span key={platform} style={{
                background: t.successSubtle, color: t.success, padding: "5px 12px",
                borderRadius: 8, fontSize: 12, fontWeight: 600,
              }}>
                {platform} <span style={{ opacity: 0.7 }}>• {count}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {sortedWarnings.length > 0 && (
        <div style={{
          background: t.card, border: `1px solid ${t.border}`, borderRadius: 14,
          padding: "20px 22px", boxShadow: t.shadow,
        }}>
          <div style={{ fontWeight: 700, fontSize: 14, color: t.text, marginBottom: 4 }}>
            Themes You Tend to Avoid
          </div>
          <p style={{ color: t.textMuted, fontSize: 12, marginBottom: 12 }}>
            Trigger warnings most common in titles you disliked or skipped
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {sortedWarnings.map(([warning, count]) => (
              <span key={warning} style={{
                background: t.errorSubtle, color: t.error, padding: "5px 12px",
                borderRadius: 8, fontSize: 12, fontWeight: 500,
              }}>
                {warning} <span style={{ opacity: 0.7 }}>• {count}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {(disliked.length > 0 || notInterested.length > 0) && (
        <div style={{
          background: t.card, border: `1px solid ${t.border}`, borderRadius: 14,
          padding: "20px 22px", boxShadow: t.shadow,
        }}>
          <div style={{ fontWeight: 700, fontSize: 14, color: t.text, marginBottom: 12 }}>
            Titles You Don't Like
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {disliked.map((d) => (
              <span key={`dis-${d.title}-${d.ratedAt}`} style={{
                background: t.errorSubtle, color: t.error, padding: "4px 10px",
                borderRadius: 8, fontSize: 12, fontWeight: 600,
              }}>✕ {d.title}</span>
            ))}
            {notInterested.map((n) => (
              <span key={`ni-${n.title}-${n.ratedAt}`} style={{
                background: t.mutedSubtle, color: t.muted, padding: "4px 10px",
                borderRadius: 8, fontSize: 12, fontWeight: 600,
              }}>⊘ {n.title}</span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function detailLabel(color) {
  return {
    fontSize: 11, fontWeight: 700, textTransform: "uppercase",
    letterSpacing: "0.1em", color, marginBottom: 6,
  };
}
function tagStyle(bg, color) {
  return {
    background: bg, color, padding: "3px 10px", borderRadius: 8,
    fontSize: 12, fontWeight: 500,
  };
}

export default function WatchWise() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [startupError, setStartupError] = useState("");
  const [tab, setTab] = useState("discover");
  const [themeName, setThemeName] = useState("dark");
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [favorites, setFavorites] = useState([]);
  const [history, setHistory] = useState([]);
  const [watchlist, setWatchlist] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [inputVal, setInputVal] = useState("");
  const [error, setError] = useState(null);
  const [ready, setReady] = useState(false);
  const [historyFilter, setHistoryFilter] = useState("all");
  const dataRef = useRef(DEFAULT_DATA);
  const saveTimeout = useRef(null);

  const t = themes[themeName];

  useEffect(() => {
    let active = true;
    const timeout = setTimeout(() => {
      if (active) setStartupError("Connecting to your account is taking longer than usual.");
    }, 15000);
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, session) => {
      if (!active) return;
      clearTimeout(timeout);
      setStartupError("");
      setUser(session?.user ?? null);
      setAuthLoading(false);
    });
    return () => { active = false; clearTimeout(timeout); subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    setReady(false);
    const timeout = setTimeout(() => {
      if (active) setStartupError("Your library is taking longer than usual to load.");
    }, 15000);
    loadCloudData(user.id)
      .then((data) => {
        if (!active) return;
        setStartupError("");
        setFavorites(data.favorites || []);
        setHistory(data.history || []);
        setWatchlist(data.watchlist || []);
        setRecommendations(data.recommendations || []);
        setThemeName(data.settings?.theme || "dark");
        setSoundEnabled(data.settings?.soundEnabled !== false);
        dataRef.current = data;
        setReady(true);
      })
      .catch((err) => {
        console.error("Load error:", err);
        if (active) setStartupError("We couldn't load your saved library. Please check your connection and try again.");
      }).finally(() => clearTimeout(timeout));
    return () => { active = false; clearTimeout(timeout); };
  }, [user?.id]);

  useEffect(() => {
    if (!authLoading && !user) window.location.href = "/login";
  }, [authLoading, user]);

  useEffect(() => {
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.getVoices();
    }
  }, []);

  const persist = useCallback((updates) => {
    const merged = { ...dataRef.current, ...updates };
    dataRef.current = merged;
    if (saveTimeout.current) clearTimeout(saveTimeout.current);
    saveTimeout.current = setTimeout(() => {
      if (user) saveCloudData(user.id, merged);
    }, 500);
  }, [user]);

  const addFavorite = (title) => {
    const val = title.trim();
    if (!val) return;
    if (favorites.some((f) => f.toLowerCase() === val.toLowerCase())) return;
    const next = [...favorites, val];
    setFavorites(next);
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
        body: JSON.stringify({ favorites, history, watchlist }),
      });
      if (!res.ok) throw new Error("Request failed");
      const data = await res.json();
      setRecommendations(data.recommendations);
      persist({ recommendations: data.recommendations });
      if (soundEnabled) {
        try { playPing(); } catch (e) { /* silent */ }
      }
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
    const nextWatchlist = watchlist.filter((w) => w.title !== rec.title);
    setHistory(nextHistory);
    setRecommendations(nextRecs);
    setWatchlist(nextWatchlist);
    persist({ history: nextHistory, recommendations: nextRecs, watchlist: nextWatchlist });
  };

  const addToWatchlist = (rec) => {
    if (watchlist.some((w) => w.title.toLowerCase() === rec.title.toLowerCase())) return;
    const entry = { ...rec, addedAt: new Date().toISOString() };
    const next = [entry, ...watchlist];
    setWatchlist(next);
    persist({ watchlist: next });
  };

  const removeFromWatchlist = (item) => {
    const next = watchlist.filter(
      (w) => !(w.title === item.title && w.addedAt === item.addedAt)
    );
    setWatchlist(next);
    persist({ watchlist: next });
  };

  const cycleRating = (item) => {
    const idx = RATING_CYCLE.indexOf(item.rating);
    const next = RATING_CYCLE[(idx + 1) % RATING_CYCLE.length];
    const updated = history.map((h) =>
      h.title === item.title && h.ratedAt === item.ratedAt ? { ...h, rating: next } : h
    );
    setHistory(updated);
    persist({ history: updated });
  };

  const deleteHistoryItem = (item) => {
    const next = history.filter((h) => !(h.title === item.title && h.ratedAt === item.ratedAt));
    setHistory(next);
    persist({ history: next });
  };

  const clearAll = () => {
    setFavorites([]);
    setHistory([]);
    setWatchlist([]);
    setRecommendations([]);
    persist({
      favorites: [], history: [], watchlist: [], recommendations: [],
      settings: { theme: themeName, soundEnabled },
    });
  };

  const toggleTheme = () => {
    const next = themeName === "dark" ? "light" : "dark";
    setThemeName(next);
    persist({ settings: { theme: next, soundEnabled } });
  };

  const toggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    if (!next) stopSpeaking();
    persist({ settings: { theme: themeName, soundEnabled: next } });
  };

  const handleLogout = async () => {
    stopSpeaking();
    await supabase.auth.signOut();
    window.location.href = "/login";
  };

  const filteredHistory =
    historyFilter === "all" ? history : history.filter((h) => h.rating === historyFilter);

  if (startupError) {
    return <main style={{ minHeight: "100vh", display: "grid", placeContent: "center", padding: 24, background: t.bg, color: t.text, textAlign: "center" }}>
      <h1>WatchWise</h1>
      <p role="alert">{startupError}</p>
      <button style={mainBtnStyle(t, false)} onClick={() => window.location.reload()}>Try again</button>
    </main>;
  }
  if (authLoading || !ready) {
    return (
      <div style={{
        height: "100vh", display: "flex", alignItems: "center", justifyContent: "center",
        background: "#07070A", color: "#E8A838", fontFamily: "'Sora', sans-serif",
        fontSize: 18, gap: 12,
      }}>
        <span style={{
          width: 22, height: 22, border: "3px solid #E8A838", borderTopColor: "transparent",
          borderRadius: "50%", animation: "spin 0.8s linear infinite", display: "inline-block",
        }} />
        Loading...
      </div>
    );
  }

  if (!user) return null;

  const navItems = [
    { id: "discover", label: "Discover", icon: "◈" },
    { id: "watchlist", label: "Watchlist", icon: "★" },
    { id: "taste", label: "Taste", icon: "✦" },
    { id: "history", label: "History", icon: "▤" },
    { id: "settings", label: "Settings", icon: "⚙" },
  ];

  const historyFilters = ["all", "enjoyed", "neutral", "disliked", "not_interested"];

  return (
    <div style={{
      height: "100vh", width: "100vw", display: "flex", flexDirection: "column",
      background: t.bg, color: t.text, fontFamily: "'Plus Jakarta Sans', sans-serif",
      overflow: "hidden", transition: "background 0.35s, color 0.35s",
    }}>
      <header style={{
        padding: "14px 16px 10px", background: t.surface, borderBottom: `1px solid ${t.border}`,
        display: "flex", alignItems: "center", justifyContent: "space-between",
        flexShrink: 0, gap: 8, flexWrap: "wrap",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{
            width: 32, height: 32, borderRadius: 9,
            background: `linear-gradient(135deg, ${t.accent}, ${t.violet})`,
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 16, fontWeight: 800, color: "#fff",
            fontFamily: "'Sora', sans-serif", flexShrink: 0,
          }}>W</div>
          <span style={{
            fontFamily: "'Sora', sans-serif", fontWeight: 800, fontSize: 18,
            letterSpacing: "-0.02em",
            background: `linear-gradient(135deg, ${t.accent}, ${t.violet})`,
            WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
          }}>WatchWise</span>
        </div>
        <div style={{
          display: "flex", background: t.card, borderRadius: 10,
          border: `1px solid ${t.border}`, overflow: "hidden",
        }}>
          {navItems.map((n, idx) => (
            <button
              key={n.id}
              onClick={() => setTab(n.id)}
              style={{
                padding: "7px 11px",
                background: tab === n.id ? t.accentSubtle : "transparent",
                border: "none",
                color: tab === n.id ? t.accent : t.textMuted,
                fontWeight: tab === n.id ? 700 : 500, fontSize: 12, cursor: "pointer",
                fontFamily: "inherit", display: "flex", alignItems: "center", gap: 4,
                borderRight: idx < navItems.length - 1 ? `1px solid ${t.border}` : "none",
              }}
            >
              <span style={{ fontSize: 13 }}>{n.icon}</span>
              {n.label}
            </button>
          ))}
        </div>
      </header>

      <main style={{ flex: 1, overflow: "auto", padding: "20px 16px" }}>
        {tab === "discover" && (
          <div style={{ maxWidth: 720, margin: "0 auto" }}>
            <section style={{ marginBottom: 24 }}>
              <h2 style={sectionTitle(t)}>Your Favorites</h2>
              <p style={{ color: t.textMuted, fontSize: 13, marginBottom: 14 }}>
                Type to search the database, or press Enter to add a custom title.
              </p>
              <div style={{ display: "flex", gap: 8 }}>
                <AutocompleteInput
                  t={t} value={inputVal} onChange={setInputVal}
                  onSelect={addFavorite} soundEnabled={soundEnabled}
                />
              </div>
              {favorites.length > 0 && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 14 }}>
                  {favorites.map((f) => (
                    <span key={f} style={favChipStyle(t)}>
                      {f}
                      <span onClick={() => removeFavorite(f)} style={{
                        cursor: "pointer", fontSize: 14, opacity: 0.6, fontWeight: 800,
                      }}>×</span>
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
                    <RecCard
                      rec={rec}
                      t={t}
                      onRate={rateRec}
                      onAddToWatchlist={addToWatchlist}
                      inWatchlist={watchlist.some((w) => w.title === rec.title)}
                      soundEnabled={soundEnabled}
                    />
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

        {tab === "watchlist" && (
          <div style={{ maxWidth: 720, margin: "0 auto" }}>
            <div style={{
              display: "flex", justifyContent: "space-between", alignItems: "baseline",
              marginBottom: 6, flexWrap: "wrap", gap: 10,
            }}>
              <h2 style={{ ...sectionTitle(t), marginBottom: 0 }}>
                Watchlist{" "}
                <span style={{ color: t.textMuted, fontWeight: 500, fontSize: 13 }}>
                  {watchlist.length} title{watchlist.length !== 1 && "s"}
                </span>
              </h2>
            </div>
            <p style={{ color: t.textMuted, fontSize: 13, marginBottom: 20 }}>
              Saved titles to watch later. Rate them once you've seen them — they'll move to your history.
            </p>

            {watchlist.length === 0 ? (
              <div style={{ textAlign: "center", padding: "60px 20px", color: t.textMuted }}>
                <div style={{ fontSize: 48, marginBottom: 16, opacity: 0.4 }}>★</div>
                <p style={{
                  fontSize: 16, fontWeight: 600, color: t.textSecondary, marginBottom: 6,
                }}>
                  Your watchlist is empty
                </p>
                <p style={{ fontSize: 13 }}>
                  Tap "Save to Watchlist" on any recommendation to keep it for later
                </p>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                {watchlist.map((item, i) => (
                  <div
                    key={item.title + item.addedAt}
                    style={{ animation: `fadeUp 0.3s ease ${i * 0.04}s both` }}
                  >
                    <WatchlistCard
                      item={item}
                      t={t}
                      onRate={rateRec}
                      onRemove={removeFromWatchlist}
                      soundEnabled={soundEnabled}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === "taste" && (
          <div style={{ maxWidth: 720, margin: "0 auto" }}>
            <h2 style={{ ...sectionTitle(t), marginBottom: 6 }}>Your Taste Profile</h2>
            <p style={{ color: t.textMuted, fontSize: 13, marginBottom: 20 }}>
              An evolving picture of what you love — and what to avoid.
            </p>
            <TasteAnalysis favorites={favorites} history={history} t={t} />
          </div>
        )}

        {tab === "history" && (
          <div style={{ maxWidth: 720, margin: "0 auto" }}>
            <div style={{
              display: "flex", justifyContent: "space-between", alignItems: "center",
              marginBottom: 18, flexWrap: "wrap", gap: 10,
            }}>
              <h2 style={sectionTitle(t)}>
                Watch History{" "}
                <span style={{ color: t.textMuted, fontWeight: 500, fontSize: 13 }}>
                  {history.length} title{history.length !== 1 && "s"}
                </span>
              </h2>
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 16 }}>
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
                      fontSize: 12, fontWeight: historyFilter === f ? 700 : 500,
                      cursor: "pointer", fontFamily: "inherit",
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

        {tab === "settings" && (
          <div style={{ maxWidth: 520, margin: "0 auto" }}>
            <h2 style={{ ...sectionTitle(t), marginBottom: 24 }}>Settings</h2>

            <div style={settingsCard(t)}>
              <div style={{ fontWeight: 700, fontSize: 14, color: t.text, marginBottom: 4 }}>Account</div>
              <p style={{ color: t.textMuted, fontSize: 13, marginBottom: 14 }}>
                Signed in as <strong style={{ color: t.accent }}>{user.email}</strong>
              </p>
              <button onClick={handleLogout} style={outlineBtnStyle(t.error)}>Sign Out</button>
            </div>

            <div style={{ ...settingsCard(t), display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: 14, color: t.text }}>Appearance</div>
                <div style={{ color: t.textMuted, fontSize: 13, marginTop: 2 }}>
                  {themeName === "dark" ? "Dark mode" : "Light mode"}
                </div>
              </div>
              <button onClick={toggleTheme} aria-label="Toggle theme" style={toggleStyle(themeName === "dark", t)}>
                <div style={toggleKnob(themeName === "dark")} />
              </button>
            </div>

            <div style={{ ...settingsCard(t), display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: 14, color: t.text }}>Sound & Speech</div>
                <div style={{ color: t.textMuted, fontSize: 13, marginTop: 2 }}>
                  {soundEnabled ? "Ping & TTS enabled" : "All audio disabled"}
                </div>
              </div>
              <button onClick={toggleSound} aria-label="Toggle sound" style={toggleStyle(soundEnabled, t)}>
                <div style={toggleKnob(soundEnabled)} />
              </button>
            </div>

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

            <div style={settingsCard(t)}>
              <div style={{ fontWeight: 700, fontSize: 14, color: t.text, marginBottom: 6 }}>About WatchWise</div>
              <p style={{ color: t.textMuted, fontSize: 13, lineHeight: 1.6 }}>
                WatchWise uses Claude to learn your viewing preferences over time. Search powered by TMDB.
                Use the speaker buttons to have content read aloud.
              </p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

function sectionTitle(t) {
  return { fontFamily: "'Sora', sans-serif", fontSize: 16, fontWeight: 700, color: t.text, marginBottom: 4 };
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
function toggleStyle(on, t) {
  return {
    width: 52, height: 28, borderRadius: 14, border: "none",
    background: on ? `linear-gradient(135deg, ${t.accent}, ${t.violet})` : t.border,
    cursor: "pointer", position: "relative", transition: "background 0.3s", flexShrink: 0,
  };
}
function toggleKnob(on) {
  return {
    width: 22, height: 22, borderRadius: 11, background: "#fff",
    position: "absolute", top: 3, left: on ? 27 : 3,
    transition: "left 0.3s", boxShadow: "0 1px 4px rgba(0,0,0,0.2)",
  };
}
