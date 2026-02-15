"use client";

import { useState } from "react";
import Link from "next/link";
import { useApp } from "@/app/components/app-provider";

export default function AdminCreatePage() {
  const app = useApp();
  const [question, setQuestion] = useState("");
  const [closesAt, setClosesAt] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  if (!app.isAdmin) {
    return (
      <main className="app-shell">
        <section className="panel stack">
          <h1 className="section-title">Create Market</h1>
          <p className="meta">Admin access required.</p>
          <Link href="/admin" className="btn outline" style={{ width: "fit-content" }}>
            Back
          </Link>
        </section>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <section className="panel stack">
        <h1 className="section-title">Create Market</h1>
        <label>
          Question
          <input value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Will BTC hit $1M this year?" />
        </label>
        <label>
          Close date/time
          <input type="datetime-local" value={closesAt} onChange={(event) => setClosesAt(event.target.value)} />
        </label>
        <button
          className="btn primary"
          onClick={async () => {
            const err = await app.createMarket(question, closesAt);
            setMsg(err ?? "Market created.");
            if (!err) {
              setQuestion("");
              setClosesAt("");
            }
          }}
        >
          Publish market
        </button>
        {msg ? <div className="meta">{msg}</div> : null}
        <Link href="/admin" className="small">
          Back
        </Link>
      </section>
    </main>
  );
}
