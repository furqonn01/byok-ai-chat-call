"use client";

import { useEffect, useState } from "react";
import ChatApp from "./chat-app";

export default function AuthGate() {
  const [checking, setChecking] = useState(true);
  const [user, setUser] = useState(null);
  const [hasUsers, setHasUsers] = useState(true);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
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
        setHasUsers(data.hasUsers !== false);
        if (data.authenticated && data.user) {
          setUser(data.user);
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
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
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

        {!hasUsers && (
          <div className="hint" style={{ textAlign: "center" }}>
            Akun belum dibuat. Jalankan di terminal:{" "}
            <code>npm run regis</code> atau{" "}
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
              placeholder="Masukkan username"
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
                placeholder="Masukkan password"
                autoComplete="current-password"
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
            ) : (
              "Masuk"
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
