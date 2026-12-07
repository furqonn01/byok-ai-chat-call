"use client";

import { useEffect, useState } from "react";
import ChatApp from "./chat-app";

export default function AuthGate() {
  const [checking, setChecking] = useState(true);
  const [user, setUser] = useState(null);
  const [allowRegister, setAllowRegister] = useState(false);
  const [hasUsers, setHasUsers] = useState(true);
  const [mode, setMode] = useState("login"); // "login" | "register"
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        const data = await res.json();
        if (!active) return;
        const canRegister = data.allowRegister === true;
        setAllowRegister(canRegister);
        setHasUsers(data.hasUsers !== false);
        if (data.authenticated && data.user) {
          setUser(data.user);
        } else if (data.hasUsers === false && canRegister) {
          setMode("register");
        }
      } catch {
        /* tetap di halaman login */
      } finally {
        if (active) setChecking(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (mode === "register" && password !== confirmPassword) {
      setError("Konfirmasi password tidak cocok.");
      return;
    }

    setSubmitting(true);
    try {
      const endpoint =
        mode === "register" ? "/api/auth/register" : "/api/auth/login";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Autentikasi gagal.");
        return;
      }
      setUser(data.user);
      setPassword("");
      setConfirmPassword("");
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      /* abaikan error jaringan saat logout */
    }
    setUser(null);
    setPassword("");
    setConfirmPassword("");
    setMode("login");
  };

  if (checking) {
    return (
      <div className="auth-screen">
        <div className="auth-card auth-loading">
          <span className="spinner" aria-label="Memeriksa sesi" />
          <span>Memeriksa sesi…</span>
        </div>
      </div>
    );
  }

  if (user) {
    return <ChatApp user={user} onLogout={handleLogout} />;
  }

  const pwRules = {
    length: password.length >= 10,
    upper: /[A-Z]/.test(password),
    lower: /[a-z]/.test(password),
    digit: /[0-9]/.test(password),
  };

  return (
    <div className="auth-screen">
      <div className="auth-card">
        <div className="auth-brand">
          <div className="auth-logo">
            <i className="bi bi-shield-lock-fill" aria-hidden="true" />
          </div>
          <h1>Sharkie AI Chat-Call</h1>
          <p>Masuk dengan akun lokal terenkripsi (HttpOnly Session)</p>
        </div>

        {allowRegister && (
          <div className="auth-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "login"}
              className={mode === "login" ? "active" : ""}
              onClick={() => {
                setMode("login");
                setError("");
              }}
            >
              Masuk
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "register"}
              className={mode === "register" ? "active" : ""}
              onClick={() => {
                setMode("register");
                setError("");
              }}
            >
              Daftar
            </button>
          </div>
        )}

        {!hasUsers && !allowRegister && (
          <div className="hint" style={{ textAlign: "center" }}>
            Akun belum dibuat. Jalankan di terminal:{" "}
            <code>npm run setup -- --password=PasswordKuat123</code>
          </div>
        )}

        <form className="auth-form" onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="auth-username">Username</label>
            <input
              id="auth-username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="frqnnugroho"
              autoComplete="username"
              required
              autoFocus
            />
          </div>

          <div className="field">
            <label htmlFor="auth-password">Password</label>
            <div className="api-key-wrap">
              <input
                id="auth-password"
                type={showPass ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 10 karakter"
                autoComplete={
                  mode === "register" ? "new-password" : "current-password"
                }
                required
              />
              <button
                type="button"
                className="icon-btn key-toggle"
                aria-label={
                  showPass ? "Sembunyikan password" : "Tampilkan password"
                }
                onClick={() => setShowPass((v) => !v)}
              >
                <i
                  className={showPass ? "bi bi-eye-slash" : "bi bi-eye"}
                  aria-hidden="true"
                />
              </button>
            </div>
          </div>

          {mode === "register" && (
            <>
              <div className="field">
                <label htmlFor="auth-confirm">Konfirmasi Password</label>
                <input
                  id="auth-confirm"
                  type={showPass ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ulangi password"
                  autoComplete="new-password"
                  required
                />
              </div>

              <ul className="auth-pw-rules" aria-label="Syarat password">
                <li className={pwRules.length ? "ok" : ""}>
                  <i
                    className={`bi ${pwRules.length ? "bi-check-circle-fill" : "bi-circle"}`}
                    aria-hidden="true"
                  />{" "}
                  Minimal 10 karakter
                </li>
                <li className={pwRules.upper ? "ok" : ""}>
                  <i
                    className={`bi ${pwRules.upper ? "bi-check-circle-fill" : "bi-circle"}`}
                    aria-hidden="true"
                  />{" "}
                  Huruf besar (A–Z)
                </li>
                <li className={pwRules.lower ? "ok" : ""}>
                  <i
                    className={`bi ${pwRules.lower ? "bi-check-circle-fill" : "bi-circle"}`}
                    aria-hidden="true"
                  />{" "}
                  Huruf kecil (a–z)
                </li>
                <li className={pwRules.digit ? "ok" : ""}>
                  <i
                    className={`bi ${pwRules.digit ? "bi-check-circle-fill" : "bi-circle"}`}
                    aria-hidden="true"
                  />{" "}
                  Angka (0–9)
                </li>
              </ul>
            </>
          )}

          {error && (
            <div className="error-banner auth-error" role="alert">
              <i className="bi bi-exclamation-triangle-fill" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            className="btn primary auth-submit"
            disabled={submitting}
          >
            {submitting ? (
              <span className="spinner" aria-label="Memproses" />
            ) : mode === "register" ? (
              "Buat Akun & Masuk"
            ) : (
              "Masuk"
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
