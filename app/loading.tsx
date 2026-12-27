import { Leaf } from "lucide-react";

export default function Loading() {
  return (
    <main className="loading-screen" role="status" aria-live="polite" aria-busy="true">
      <span className="loading-mark"><Leaf size={21} /></span>
      <p>Preparing your field workspace…</p>
      <span className="loading-line" aria-hidden="true" />
    </main>
  );
}
