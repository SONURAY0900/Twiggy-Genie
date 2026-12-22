import { createRoot } from "react-dom/client";
import { useEffect, useState } from "react";
import { Soup, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import "./index.css";

function App() {
  const [status, setStatus] = useState("Checking API");
  async function check() {
    setStatus("Checking API");
    try {
      const api = import.meta.env.VITE_API_URL || "http://localhost:8000";
      const response = await fetch(api + "/health", {
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok || (await response.json()).status !== "ok")
        throw Error();
      setStatus("API connected");
    } catch {
      setStatus("API unavailable");
    }
  }
  useEffect(() => {
    void check();
  }, []);
  return (
    <main className="grid min-h-screen place-items-center bg-orange-50 text-stone-900">
      <section className="p-8">
        <Soup className="mb-5 size-14 text-orange-700" />
        <h1 className="text-4xl font-bold tracking-tight">Twiggy Genie</h1>
        <p className="mt-2 text-stone-600">Development environment</p>
        <div className="mt-6 flex items-center gap-3 border-t border-orange-200 pt-5">
          <span
            className={cn(
              "size-2.5 rounded-full",
              status === "API connected" ? "bg-emerald-700" : "bg-orange-500",
            )}
          />
          <span role="status">{status}</span>
          <button
            aria-label="Check connection"
            className="ml-auto cursor-pointer rounded-full bg-white p-3 shadow-sm"
            onClick={check}
          >
            <RefreshCw size={16} />
          </button>
        </div>
      </section>
    </main>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
