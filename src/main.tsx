import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import { AppProviders } from "@/providers/app-providers";
import { AppErrorBoundary } from "@/components/errors/app-error-boundary";
import { applyRenderMode } from "@/lib/runtime-compatibility";
import { z } from "zod";

// Avoid Zod's dynamic-code capability probe: the app is served with a strict
// report-only CSP, and the probe itself creates a browser console violation.
z.config({ jitless: true });

declare global {
  interface Window {
    __absensiAppReady?: boolean;
    __absensiInitialLoaderTimeout?: number;
    __absensiReloadFresh?: () => void;
  }
}

applyRenderMode();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AppErrorBoundary>
      <AppProviders>
        <App />
      </AppProviders>
    </AppErrorBoundary>
  </StrictMode>,
);
