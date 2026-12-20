import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HelmetProvider } from "react-helmet-async";
import App from "../App";
import { AuthProvider } from "../context/AuthContext";
import { ToastProvider } from "../components/Toast";
import { api, ensureCsrf } from "../api/client";

export function renderApp(path = "/") {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 0, gcTime: 0 } } });
  return render(
    <HelmetProvider>
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={[path]}>
          <AuthProvider><ToastProvider><App /></ToastProvider></AuthProvider>
        </MemoryRouter>
      </QueryClientProvider>
    </HelmetProvider>
  );
}

/** Ends any server-side session between tests (cookies live in jsdom's jar). */
export async function endSession() {
  await ensureCsrf();
  await api.post("/auth/logout/").catch(() => {});
}
