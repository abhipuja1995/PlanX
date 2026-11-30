// The dark/light choice (specs/features/theme-switching). With no saved choice, CSS follows the device.
export type Theme = "dark" | "light";
export const THEME_KEY = "planx-theme";

// Runs in <head> before the first paint, so the other theme never flashes. Fixed text: no user or server data.
export const THEME_SCRIPT = `try{var t=localStorage.getItem("${THEME_KEY}");if(t==="dark"||t==="light")document.documentElement.dataset.theme=t}catch(e){}`;

// `env` is read inside the try: merely touching localStorage can throw when storage is blocked.
export function saveTheme(theme: Theme, env: { document: Document; localStorage: Storage } = window) {
  env.document.documentElement.dataset.theme = theme;
  try {
    env.localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Not remembered, but it applies until the page is reloaded.
  }
}
