"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { getReadOnlyClient, fetchMarketState } from "../lib/pmamm";
import { formatEndsIn, formatKickoff, formatUsdc, formatPct } from "../lib/markets";
import onchain from "../lib/markets-onchain.json";

function SkeletonCard({ question }) {
  return (
    <article className="market-card" aria-busy="true">
      <div className="card-top">
        <span className="chip">Football</span>
        <span className="ends-in">Loading…</span>
      </div>
      <h3 className="card-question">{question}</h3>
      <div className="skeleton" style={{ height: 40 }} />
      <div className="skeleton" style={{ height: 8 }} />
      <div className="skeleton" style={{ height: 20, width: "70%" }} />
      <div className="card-actions">
        <button className="btn btn-yes" disabled>
          Buy YES
        </button>
        <button className="btn btn-no" disabled>
          Buy NO
        </button>
      </div>
    </article>
  );
}

export default function MarketCard({ market }) {
  const entry = onchain[market.slug];
  const [state, setState] = useState(null);
  const [loading, setLoading] = useState(!!entry);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    if (!entry) return;
    setError(null);
    try {
      const client = getReadOnlyClient();
      const s = await fetchMarketState(client, entry.pda);
      if (!s) throw new Error("Market account not found on devnet.");
      setState(s);
    } catch (e) {
      setError(e.message || "Could not load this market.");
    } finally {
      setLoading(false);
    }
  }, [entry]);

  useEffect(() => {
    load();
    const t = setInterval(load, 30000);
    return () => clearInterval(t);
  }, [load]);

  // Not on-chain yet: seeding state, never faked as live.
  if (!entry) {
    return (
      <article className="market-card">
        <div className="card-top">
          <span className="chip">{market.category}</span>
          <span className="ends-in">{formatKickoff(market.kickoffAt)}</span>
        </div>
        <h3 className="card-question">{market.question}</h3>
        <p style={{ margin: 0, color: "var(--muted)", fontSize: 14 }}>
          This market is being created on Solana devnet. Check back shortly —
          the live price will appear here.
        </p>
        <div className="card-actions">
          <Link href={`/market/${market.slug}`} className="btn btn-ghost btn-block">
            View market
          </Link>
        </div>
      </article>
    );
  }

  if (loading) return <SkeletonCard question={market.question} />;

  if (error || !state) {
    return (
      <article className="market-card">
        <div className="card-top">
          <span className="chip">{market.category}</span>
          <span className="ends-in">{formatEndsIn(market.endsAt)}</span>
        </div>
        <h3 className="card-question">{market.question}</h3>
        <div className="error-state" style={{ padding: 16 }}>
          <p style={{ margin: "0 0 12px" }}>
            Couldn&apos;t load the live price from devnet.
          </p>
          <button className="btn btn-ghost btn-sm" onClick={load}>
            Retry
          </button>
        </div>
      </article>
    );
  }

  const yesPct = state.yesPct;
  const resolved = state.resolved;

  return (
    <article className={`market-card${market.isTest ? " test" : ""}`}>
      <div className="card-top">
        <span className={`chip${market.isTest ? " test" : ""}`}>
          {market.isTest ? "Test" : market.category}
        </span>
        <span className="ends-in">
          {resolved
            ? state.winningSide === 1
              ? "Resolved YES"
              : "Resolved NO"
            : formatEndsIn(market.endsAt)}
        </span>
      </div>
      <h3 className="card-question">{market.question}</h3>
      <div>
        <div className="prob-row">
          <div>
            <span className="prob-label">Yes</span>
            <span className="prob yes">{formatPct(yesPct)}</span>
          </div>
          <div>
            <span className="prob-label">No</span>
            <span className="prob no">{formatPct(1 - yesPct)}</span>
          </div>
        </div>
        <div
          className="prob-bar"
          role="img"
          aria-label={`YES ${formatPct(yesPct)}, NO ${formatPct(1 - yesPct)}`}
          style={{ marginTop: 12 }}
        >
          <div
            className="prob-bar-fill"
            style={{ width: `${Math.round(yesPct * 100)}%` }}
          />
        </div>
      </div>
      <div className="card-meta">
        <span>
          Liquidity <b>{formatUsdc(state.liquidity)}</b>
        </span>
        <span>
          <b>{formatKickoff(market.kickoffAt)}</b>
        </span>
        <span>
          Ends <b>{formatEndsIn(market.endsAt)}</b>
        </span>
      </div>
      <p className="card-source">
        Resolves from:{" "}
        <a href={market.sourceUrl} target="_blank" rel="noopener noreferrer">
          {market.sourceLabel}
        </a>
      </p>
      <div className="card-actions">
        <Link
          href={`/market/${market.slug}?side=yes`}
          className="btn btn-yes"
        >
          Buy YES
        </Link>
        <Link href={`/market/${market.slug}?side=no`} className="btn btn-no">
          Buy NO
        </Link>
      </div>
    </article>
  );
}
