"use client";

import Link from "next/link";
import { useState } from "react";
import { useApp } from "@/app/components/app-provider";
import { Outcome } from "@/app/lib/types";

export default function AdminResolvePage() {
  const app = useApp();
  const [msg, setMsg] = useState<string | null>(null);
  const [rootMap, setRootMap] = useState<Record<string, string>>({});

  if (!app.isAdmin) {
    return (
      <main className="app-shell">
        <section className="panel stack">
          <h1 className="section-title">Resolve Market</h1>
          <p className="meta">Admin access required.</p>
          <Link href="/admin" className="btn outline" style={{ width: "fit-content" }}>
            Back
          </Link>
        </section>
      </main>
    );
  }

  const openMarkets = app.markets.filter((market) => !market.resolved);

  const resolve = async (marketId: bigint, outcome: Outcome) => {
    const root = rootMap[marketId.toString()] || "";
    const err = await app.resolveMarket(marketId, outcome, root);
    setMsg(err ?? `Resolved ${marketId.toString()} to ${outcome}`);
  };

  return (
    <main className="app-shell">
      <section className="panel stack">
        <h1 className="section-title">Resolve Markets</h1>
        <p className="meta">Set YES/NO and submit the Merkle root for claims.</p>

        {openMarkets.length === 0 ? <p className="meta">No open markets.</p> : null}

        {openMarkets.map((market) => (
          <article key={market.id.toString()} className="panel" style={{ borderRadius: 14 }}>
            <h3 style={{ margin: "2px 0 10px" }}>{market.question}</h3>
            <input
              value={rootMap[market.id.toString()] ?? ""}
              onChange={(event) =>
                setRootMap((prev) => ({
                  ...prev,
                  [market.id.toString()]: event.target.value
                }))
              }
              placeholder="Merkle root (0x...)"
            />
            <div className="grid2" style={{ marginTop: 8 }}>
              <button className="btn yes" onClick={() => void resolve(market.id, "YES")}>
                Resolve YES
              </button>
              <button className="btn no" onClick={() => void resolve(market.id, "NO")}>
                Resolve NO
              </button>
            </div>
          </article>
        ))}

        {msg ? <div className="meta">{msg}</div> : null}

        <Link href="/admin" className="small">
          Back
        </Link>
      </section>
    </main>
  );
}
