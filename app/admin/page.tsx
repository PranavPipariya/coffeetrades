"use client";

import Link from "next/link";
import { useApp } from "@/app/components/app-provider";

export default function AdminLanding() {
  const app = useApp();

  if (!app.isAdmin) {
    return (
      <main className="app-shell">
        <section className="panel stack">
          <h1 className="section-title">Admin Console</h1>
          <p className="meta">Connect using the market owner wallet to access create/resolve controls.</p>
          <Link href="/" className="btn primary" style={{ width: "fit-content" }}>
            Back to App
          </Link>
        </section>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <section className="panel stack">
        <h1 className="section-title">Admin Console</h1>
        <p className="meta">Create markets and resolve outcomes.</p>
        <div className="small">Owner: {app.adminAddress}</div>
        <div className="grid2">
          <Link href="/admin/create" className="btn primary" style={{ textAlign: "center" }}>
            CREATE
          </Link>
          <Link href="/admin/resolve" className="btn outline" style={{ textAlign: "center" }}>
            RESOLVE
          </Link>
        </div>
        <Link href="/" className="small">
          Return to user app
        </Link>
      </section>
    </main>
  );
}
