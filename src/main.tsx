import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import { holdSplash, releaseSplash } from "./lib/splash";
import "./index.css";

// Keep the opening screen up until the app has rendered and the web fonts are in.
holdSplash("boot");
createRoot(document.getElementById("root")!).render(<App />);
const fontsReady = document.fonts?.ready ?? Promise.resolve();
fontsReady.then(
  () => releaseSplash("boot"),
  () => releaseSplash("boot"),
);
