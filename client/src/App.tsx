import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import DashboardLayout from "./components/DashboardLayout";
import { ThemeProvider } from "./contexts/ThemeContext";
import { QuizSessionProvider } from "./contexts/QuizSessionContext";
import Assistant from "./pages/Assistant";
import Analytics from "./pages/Analytics";
import Home from "./pages/Home";
import Materials from "./pages/Materials";
import Planner from "./pages/Planner";
import QuizPage from "./pages/QuizPage";
import SharePage from "./pages/SharePage";
import Settings from "./pages/Settings";

function WithDashboard({ children }: { children: React.ReactNode }) {
  return <DashboardLayout>{children}</DashboardLayout>;
}

function Router() {
  return (
    <Switch>
      <Route path="/share/:token" component={SharePage} />
      <Route path="/">
        <WithDashboard>
          <Home />
        </WithDashboard>
      </Route>
      <Route path="/materials">
        <WithDashboard>
          <Materials />
        </WithDashboard>
      </Route>
      <Route path="/assistant">
        <WithDashboard>
          <Assistant />
        </WithDashboard>
      </Route>
      <Route path="/planner">
        <WithDashboard>
          <Planner />
        </WithDashboard>
      </Route>
      <Route path="/analytics">
        <WithDashboard>
          <Analytics />
        </WithDashboard>
      </Route>
      <Route path="/settings">
        <WithDashboard>
          <Settings />
        </WithDashboard>
      </Route>
      <Route path="/quiz/:id">
        <WithDashboard>
          <QuizPage />
        </WithDashboard>
      </Route>
      <Route path="/404" component={NotFound} />
      <Route component={NotFound} />
    </Switch>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="system" switchable>
        <TooltipProvider>
          <QuizSessionProvider>
            <Toaster />
            <Router />
          </QuizSessionProvider>
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
