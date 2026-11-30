"use client";
import { useEffect, useState } from "react";
import { saveTheme, type Theme } from "@/lib/theme";

const DARK_DEVICE = "(prefers-color-scheme: dark)";

export function ThemeToggle() {
  // Unknown until the page runs in the browser, so neither button is marked on the server.
  const [theme, setTheme] = useState<Theme | null>(null);

  useEffect(() => {
    const device = window.matchMedia(DARK_DEVICE);
    const read = () => {
      const saved = document.documentElement.dataset.theme as Theme | undefined;
      setTheme(saved ?? (device.matches ? "dark" : "light"));
    };
    read();
    device.addEventListener("change", read);
    return () => device.removeEventListener("change", read);
  }, []);

  return (
    <div role="group" aria-label="Theme" className="theme-toggle">
      {(["light", "dark"] as const).map(option => (
        <button key={option} type="button" aria-pressed={theme === option} onClick={() => { saveTheme(option); setTheme(option); }}>
          {option === "light" ? "Light" : "Dark"}
        </button>
      ))}
    </div>
  );
}
