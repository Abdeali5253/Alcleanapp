import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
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

  root.render(<App />);
}

void bootstrap().catch((error) => {
  const rootElement = document.getElementById("root");
  if (rootElement) {
    rootElement.textContent = `${brand.name} could not start. Please reinstall or update the app.`;
  }
  console.error("[Bootstrap] Fatal startup error:", error);
});
