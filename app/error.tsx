"use client";

import Link from "next/link";
import { AlertTriangle, RefreshCw } from "lucide-react";

export default function ErrorBoundary({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="not-found-page" role="alert">
      <div>
        <span className="brand-mark" style={{ display: "inline-grid" }}><AlertTriangle size={20} /></span>
        <h1>Something went wrong.</h1>
        <p>The page could not load. If you were saving a record, check your workspace before trying again.</p>
        <div className="error-actions">
          <button type="button" className="primary-link" onClick={reset}>Try again <RefreshCw size={15} /></button>
          <Link href="/">Back to FarmMind</Link>
        </div>
      </div>
    </main>
  );
}
