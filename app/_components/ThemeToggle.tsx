"use client";
import { useEffect, useState } from "react";

type Theme = "light" | "dark";

// Follows the system until the visitor picks; the pick is remembered on this device only.
export default function ThemeToggle() {
  const [theme, setTheme] = useState<Theme | null>(null);

  useEffect(() => {
    const set = document.documentElement.dataset.theme as Theme | undefined;
    setTheme(set ?? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"));
  }, []);

  function flip() {
    const next: Theme = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("klausel.theme", next);
    } catch {}
    setTheme(next);
  }

  return (
    <button className="theme" onClick={flip} aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"} title="Light or dark">
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" />
      </svg>
    </button>
  );
}
