import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HashRouter, Routes, Route, Navigate } from "react-router-dom";
import { lazy, Suspense } from "react";
import { AuthProvider } from "@/hooks/auth-provider";
import { ProjectProvider } from "@/hooks/project-provider";
import { ThemeProvider } from "@/components/theme-provider";
import Landing from "./pages/Landing";
import { ScrollToTop } from "./components/ScrollToTop";

// Every route is its own chunk: the marketing landing is the entry point, and it
// should not download the canvas editor, the advisor, the markdown renderer or
// Supabase to paint a hero.
const Index = lazy(() => import("./pages/Index"));
const Auth = lazy(() => import("./pages/Auth"));
const SharedProject = lazy(() => import("./pages/SharedProject"));
const Privacy = lazy(() => import("./pages/Privacy"));
const Roadmap = lazy(() => import("./pages/Roadmap"));
const Docs = lazy(() => import("./pages/Docs"));
const NotFound = lazy(() => import("./pages/NotFound"));

const queryClient = new QueryClient();

/** Shown while a route's chunk downloads; local chunks land in a frame or two. */
const RouteFallback = () => (
  <div className="flex min-h-dvh items-center justify-center bg-background" role="status">
    <span className="sr-only">Loading…</span>
    <span className="size-6 animate-spin rounded-full border-b-2 border-primary" aria-hidden="true" />
  </div>
);

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <ProjectProvider>
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          <TooltipProvider>
            <Toaster />
            <Sonner />
            <HashRouter>
              <ScrollToTop />
              <Suspense fallback={<RouteFallback />}>
                <Routes>
                  <Route path="/" element={<Landing />} />
                  <Route path="/app" element={<Index />} />
                  <Route path="/app/:projectId" element={<Index />} />
                  <Route path="/auth" element={<Auth />} />
                  <Route path="/share/:shareToken" element={<SharedProject />} />
                  <Route path="/privacy" element={<Privacy />} />
                  <Route path="/roadmap" element={<Roadmap />} />
                  <Route path="/docs" element={<Docs />} />
                  {/* The two earlier marketing pages are gone; their addresses
                      still reach the site rather than a 404. */}
                  <Route path="/v2" element={<Navigate to="/" replace />} />
                  <Route path="/v3" element={<Navigate to="/" replace />} />
                  {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
                  <Route path="*" element={<NotFound />} />
                </Routes>
              </Suspense>
            </HashRouter>
          </TooltipProvider>
        </ThemeProvider>
      </ProjectProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
