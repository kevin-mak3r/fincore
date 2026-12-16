import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { demo } from "./api";
import { BrowserRouter, HashRouter } from "react-router-dom";
import { App } from "./app";
import "@fontsource-variable/inter/wght.css";
import "./style.css";
const Router = demo ? HashRouter : BrowserRouter;
const client = new QueryClient({
  defaultOptions: { queries: { retry: false, staleTime: 15000 } },
});
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={client}>
    <Router>
      <App />
    </Router>
  </QueryClientProvider>,
);
