import { useState, useEffect } from "react";
export function ResultsState({
  error,
  retry,
}: {
  error: Error | null;
  retry: () => void;
}) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 3000);
    return () => clearTimeout(t);
  }, []);
  if (error)
    return (
      <div role="alert" className="py-8 text-center">
        <p>{error.message}</p>
        <button className="cta mt-4" onClick={retry}>
          Retry
        </button>
      </div>
    );
  return (
    <div role="status">
      {slow ? "The server is waking up…" : "Loading…"}
      <div className="listings motion-safe:animate-pulse mt-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="rounded-3xl h-48 bg-stone-400/20" />
        ))}
      </div>
    </div>
  );
}
