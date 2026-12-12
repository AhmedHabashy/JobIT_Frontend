import { lazy, Suspense, useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { AuthProvider } from "@/auth/AuthProvider";
import { RedirectIfAuthed, RequireAuth } from "@/auth/guards";
import { LanguageProvider } from "@/i18n/LanguageProvider";
import { ToastProvider } from "@/components/ToastProvider";
import { CreditsBannerProvider, useCredits } from "@/components/Banner";
import { setApiErrorHandlers } from "@/lib/apiClient";
import { supabase } from "@/lib/supabase";
import Landing from "@/pages/Landing";
import Login from "@/pages/Login";
import Workspace from "@/pages/Workspace";

// DEV ONLY: the chart fixture gallery. `import.meta.env.DEV` is a build-time
// constant, so the production build drops this import and the route entirely.
const ChartGallery = import.meta.env.DEV ? lazy(() => import("@/dev/ChartGallery")) : null;

/**
 * Bridges the decoupled apiClient error side-effects into React:
 * - forbidden (403)        → sign out + route to /login
 * - resources_exhausted    → flip the persistent out-of-credits banner
 */
function ApiErrorBridge() {
  const navigate = useNavigate();
  const { markOutOfCredits } = useCredits();

  useEffect(() => {
    setApiErrorHandlers({
      onForbidden: () => {
        void supabase.auth.signOut().finally(() => navigate("/login", { replace: true }));
      },
      onResourcesExhausted: (err) => markOutOfCredits(err.request_id),
    });
    return () => setApiErrorHandlers({});
  }, [navigate, markOutOfCredits]);

  return null;
}

function AppRoutes() {
  return (
    <>
      <ApiErrorBridge />
      <Routes>
        {/* Landing stays reachable when signed in so the workspace "Home"
            link works; the page adapts its CTAs for authed visitors. */}
        <Route path="/" element={<Landing />} />
        <Route
          path="/login"
          element={
            <RedirectIfAuthed>
              <Login />
            </RedirectIfAuthed>
          }
        />
        <Route
          path="/app"
          element={
            <RequireAuth>
              <Workspace />
            </RequireAuth>
          }
        />
        <Route
          path="/app/c/:sessionId"
          element={
            <RequireAuth>
              <Workspace />
            </RequireAuth>
          }
        />
        {ChartGallery ? (
          <Route
            path="/__charts"
            element={
              <Suspense fallback={null}>
                <ChartGallery />
              </Suspense>
            }
          />
        ) : null}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <LanguageProvider>
          <ToastProvider>
            <CreditsBannerProvider>
              <AppRoutes />
            </CreditsBannerProvider>
          </ToastProvider>
        </LanguageProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
