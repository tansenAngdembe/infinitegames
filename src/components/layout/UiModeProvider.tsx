"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { FEATURE_FLAGS } from "@/lib/featureFlags";

export type UiShellMode = "roblox" | "classic";

interface UiModeContextValue {
  uiMode: UiShellMode;
  isNewUI: boolean;
  setUiMode: (mode: UiShellMode) => void;
  toggleUiMode: () => void;
}

const DEFAULT_MODE: UiShellMode = FEATURE_FLAGS.newUI ? "roblox" : "classic";

const UiModeContext = createContext<UiModeContextValue>({
  uiMode: DEFAULT_MODE,
  isNewUI: DEFAULT_MODE === "roblox",
  setUiMode: () => {},
  toggleUiMode: () => {},
});

const UI_MODE_STORAGE_KEY = "playgrid_ui_mode_v1";
const UI_MODE_EVENT = "playgrid-ui-mode-updated";

function getUiModeSnapshot(): UiShellMode {
  if (typeof window === "undefined") return DEFAULT_MODE;
  try {
    const raw = window.localStorage.getItem(UI_MODE_STORAGE_KEY);
    if (raw === "classic") return "classic";
    if (raw === "roblox") return "roblox";
    return DEFAULT_MODE;
  } catch {
    return DEFAULT_MODE;
  }
}

function getServerUiModeSnapshot(): UiShellMode {
  return DEFAULT_MODE;
}

function subscribeUiMode(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(UI_MODE_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(UI_MODE_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

export function UiModeProvider({ children }: { children: ReactNode }) {
  const uiMode = useSyncExternalStore(
    subscribeUiMode,
    getUiModeSnapshot,
    getServerUiModeSnapshot
  );

  useEffect(() => {
    document.documentElement.dataset.uiShell = uiMode;
  }, [uiMode]);

  const setUiMode = useCallback((next: UiShellMode) => {
    try {
      window.localStorage.setItem(UI_MODE_STORAGE_KEY, next);
      window.dispatchEvent(new CustomEvent(UI_MODE_EVENT));
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const toggleUiMode = useCallback(() => {
    const next: UiShellMode = getUiModeSnapshot() === "roblox" ? "classic" : "roblox";
    setUiMode(next);
  }, [setUiMode]);

  return (
    <UiModeContext.Provider
      value={{
        uiMode,
        isNewUI: uiMode === "roblox",
        setUiMode,
        toggleUiMode,
      }}
    >
      <div data-ui-shell={uiMode} className="flex min-h-[100dvh] flex-col">
        {children}
      </div>
    </UiModeContext.Provider>
  );
}

export function useUiMode() {
  return useContext(UiModeContext);
}
