import { RouterProvider } from "@tanstack/react-router";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { applySavedTheme } from "@/features/theme/theme-preference";
import { router } from "@/router";
import "./main.css";

const root = document.querySelector("#root");
if (!root) {
  throw new Error("index.html has no #root element");
}

applySavedTheme();
createRoot(root).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
