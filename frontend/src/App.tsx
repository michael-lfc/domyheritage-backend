import Router from "./routes";
import ErrorBoundary from "./debug/ErrorBoundary";

export default function App() {
  return (
    <ErrorBoundary>
      <Router />
    </ErrorBoundary>
  );
}
