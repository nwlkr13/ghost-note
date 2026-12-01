import { Suspense, lazy } from "react";
import { kits } from "./data/kits.js";

const KitViewer = lazy(() => import("./components/KitViewer.jsx"));
const PlayDeck = lazy(() => import("./components/PlayDeck.jsx"));

export default function ShotPage({ id }) {
  const params = new URLSearchParams(window.location.search);
  const kit = kits.find((entry) => String(entry.id) === String(id));
  if (!kit) return null;
  const play = params.get("play") === "1";
  return (
    <div style={{ background: "#0a0a0a", height: "100vh", width: "100vw", display: "flex", flexDirection: "column" }}>
      <div style={{ flex: play ? "1 1 58%" : "1 1 auto", minHeight: 0 }}>
        <Suspense fallback={null}>
          <KitViewer kit={kit} fill spin={params.get("spin") === "1"} close={params.get("close") === "1"} />
        </Suspense>
      </div>
      {play ? (
        <div style={{ overflow: "auto", padding: 16, borderTop: "1px solid #1f1f1f" }}>
          <Suspense fallback={null}>
            <PlayDeck kit={kit} />
          </Suspense>
        </div>
      ) : null}
    </div>
  );
}
