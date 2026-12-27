import Link from "next/link";
import { Leaf, ArrowRight } from "lucide-react";

export default function NotFound() {
  return (
    <main className="not-found-page">
      <div>
        <span className="brand-mark" style={{ display: "inline-grid" }}><Leaf size={20} /></span>
        <h1>Field not found.</h1>
        <p>The page you are looking for is not part of this field.</p>
        <Link href="/" className="primary-link">Return to FarmMind <ArrowRight size={16} /></Link>
      </div>
    </main>
  );
}
