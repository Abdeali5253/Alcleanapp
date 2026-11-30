import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { authService } from "./lib/auth";
import { applyBrandToDocument, brand } from "./config/brand";

applyBrandToDocument();

async function bootstrap(): Promise<void> {
  const rootElement = document.getElementById("root");
  if (!rootElement) throw new Error("Application root element is missing");

  const root = createRoot(rootElement);
  root.render(
    <main
      aria-label={`Starting ${brand.name}`}
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        background: "#ffffff",
        color: "#374151",
        fontFamily: "system-ui, sans-serif",
      }}
    >
      <div style={{ textAlign: "center" }}>
        <img src={brand.logo} alt={brand.name} width="140" height="52" />
        <p>Starting securely…</p>
      </div>
    </main>,
  );

  try {
    await authService.whenReady();
  } catch (error) {
    // Authentication hydration fails closed to a logged-out session. The app
    // must still render so a native plugin/configuration problem is recoverable.
    console.error("[Bootstrap] Authentication initialization failed:", error);
  }

  root.render(<App />);
}

void bootstrap().catch((error) => {
  const rootElement = document.getElementById("root");
  if (rootElement) {
    rootElement.textContent = `${brand.name} could not start. Please reinstall or update the app.`;
  }
  console.error("[Bootstrap] Fatal startup error:", error);
});
