"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";

export default function LoginPage() {
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [confirmationSent, setConfirmationSent] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (mode === "signup") {
        const { error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: window.location.origin,
          },
        });
        if (signUpError) throw signUpError;
        setConfirmationSent(true);
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (signInError) throw signInError;
        window.location.href = "/";
      }
    } catch (err) {
      setError(err.message);
    }
    setLoading(false);
  };

  if (confirmationSent) {
    return (
      <div style={styles.container}>
        <div style={styles.card}>
          <div style={styles.logoRow}>
            <div style={styles.logoIcon}>W</div>
            <span style={styles.logoText}>WatchWise</span>
          </div>
          <div style={{ textAlign: "center", padding: "20px 0" }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>✉️</div>
            <h2 style={{ color: "#EEEEF0", fontSize: 20, fontFamily: "'Sora', sans-serif", marginBottom: 8 }}>
              Check your email
            </h2>
            <p style={{ color: "#9898A6", fontSize: 14, lineHeight: 1.6 }}>
              We sent a confirmation link to <strong style={{ color: "#E8A838" }}>{email}</strong>.
              Click the link to activate your account, then come back here to log in.
            </p>
            <button
              onClick={() => { setConfirmationSent(false); setMode("login"); }}
              style={{ ...styles.button, marginTop: 24 }}
            >
              Back to Login
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Sora:wght@400;500;600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        input::placeholder { color: #5C5C6E; }
        body { background: #07070A; }
      `}</style>

      <div style={styles.card}>
        <div style={styles.logoRow}>
          <div style={styles.logoIcon}>W</div>
          <span style={styles.logoText}>WatchWise</span>
        </div>

        <h2 style={styles.heading}>
          {mode === "login" ? "Welcome back" : "Create your account"}
        </h2>
        <p style={styles.subheading}>
          {mode === "login"
            ? "Sign in to access your personalized recommendations"
            : "Start getting AI-powered recommendations in seconds"}
        </p>

        <div onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div>
            <label style={styles.label}>Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
              style={styles.input}
              onFocus={(e) => (e.target.style.borderColor = "#E8A838")}
              onBlur={(e) => (e.target.style.borderColor = "#2A2A38")}
            />
          </div>
          <div>
            <label style={styles.label}>Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === "signup" ? "At least 6 characters" : "Your password"}
              required
              minLength={6}
              style={styles.input}
              onFocus={(e) => (e.target.style.borderColor = "#E8A838")}
              onBlur={(e) => (e.target.style.borderColor = "#2A2A38")}
            />
          </div>

          {error && (
            <div style={styles.error}>{error}</div>
          )}

          <button
            onClick={handleSubmit}
            disabled={loading || !email || !password}
            style={{
              ...styles.button,
              opacity: loading || !email || !password ? 0.5 : 1,
              cursor: loading ? "wait" : "pointer",
            }}
          >
            {loading ? (
              <span style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
                <span style={{
                  width: 16, height: 16,
                  border: "2px solid #fff",
                  borderTopColor: "transparent",
                  borderRadius: "50%",
                  animation: "spin 0.8s linear infinite",
                  display: "inline-block",
                }} />
                {mode === "login" ? "Signing in..." : "Creating account..."}
              </span>
            ) : mode === "login" ? "Sign In" : "Create Account"}
          </button>
        </div>

        <div style={styles.switchRow}>
          <span style={{ color: "#5C5C6E" }}>
            {mode === "login" ? "Don't have an account?" : "Already have an account?"}
          </span>
          <button
            onClick={() => { setMode(mode === "login" ? "signup" : "login"); setError(null); }}
            style={styles.switchButton}
          >
            {mode === "login" ? "Sign up" : "Log in"}
          </button>
        </div>
      </div>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

const styles = {
  container: {
    minHeight: "100vh",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#07070A",
    padding: 20,
    fontFamily: "'Plus Jakarta Sans', sans-serif",
  },
  card: {
    width: "100%",
    maxWidth: 400,
    background: "#111118",
    border: "1px solid #2A2A38",
    borderRadius: 20,
    padding: "36px 32px",
  },
  logoRow: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    marginBottom: 28,
  },
  logoIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    background: "linear-gradient(135deg, #E8A838, #9F7AEA)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 20,
    fontWeight: 800,
    color: "#fff",
    fontFamily: "'Sora', sans-serif",
  },
  logoText: {
    fontFamily: "'Sora', sans-serif",
    fontWeight: 800,
    fontSize: 24,
    letterSpacing: "-0.02em",
    background: "linear-gradient(135deg, #E8A838, #9F7AEA)",
    WebkitBackgroundClip: "text",
    WebkitTextFillColor: "transparent",
  },
  heading: {
    color: "#EEEEF0",
    fontSize: 22,
    fontWeight: 700,
    fontFamily: "'Sora', sans-serif",
    textAlign: "center",
    marginBottom: 6,
  },
  subheading: {
    color: "#5C5C6E",
    fontSize: 14,
    textAlign: "center",
    marginBottom: 24,
    lineHeight: 1.5,
  },
  label: {
    display: "block",
    color: "#9898A6",
    fontSize: 13,
    fontWeight: 600,
    marginBottom: 6,
  },
  input: {
    width: "100%",
    padding: "12px 16px",
    borderRadius: 12,
    border: "1px solid #2A2A38",
    background: "#1A1A24",
    color: "#EEEEF0",
    fontSize: 14,
    fontFamily: "'Plus Jakarta Sans', sans-serif",
    outline: "none",
    transition: "border-color 0.2s",
  },
  button: {
    width: "100%",
    padding: "14px",
    borderRadius: 12,
    border: "none",
    background: "linear-gradient(135deg, #E8A838, #9F7AEA)",
    color: "#fff",
    fontWeight: 700,
    fontSize: 15,
    fontFamily: "'Sora', sans-serif",
    cursor: "pointer",
    marginTop: 4,
  },
  error: {
    background: "rgba(248,113,113,0.1)",
    color: "#F87171",
    padding: "10px 14px",
    borderRadius: 10,
    fontSize: 13,
    fontWeight: 500,
    textAlign: "center",
  },
  switchRow: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 20,
    fontSize: 13,
  },
  switchButton: {
    background: "none",
    border: "none",
    color: "#E8A838",
    fontWeight: 700,
    fontSize: 13,
    cursor: "pointer",
    fontFamily: "inherit",
  },
};
