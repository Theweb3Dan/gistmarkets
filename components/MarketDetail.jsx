"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { PublicKey } from "@solana/web3.js";
import { AnchorProvider } from "@anchor-lang/core";
import {
  useConnection,
  useWallet,
  useAnchorWallet,
} from "@solana/wallet-adapter-react";
import TradePanel from "./TradePanel";
import { getReadOnlyClient, fetchMarketState, getSignerClient } from "../lib/pmamm";
import {
  MARKETS,
  getMarket,
  formatEndsIn,
  formatKickoff,
  formatUsdc,
  formatPct,
  SOLSCAN_TX,
  SOLSCAN_ACCOUNT,
} from "../lib/markets";
import onchain from "../lib/markets-onchain.json";

function resolveById(id) {
  const bySlug = getMarket(id);
  if (bySlug) return { market: bySlug, entry: onchain[id] || null };
  if (/^\d+$/.test(id)) {
    const found = Object.entries(onchain).find(
      ([, v]) => v && String(v.marketId) === id
    );
    if (found) {
      const [slug, entry] = found;
      const meta = MARKETS.find((m) => m.slug === slug);
      if (meta) return { market: meta, entry };
      return {
        market: {
          slug,
          question: entry.name || `Market #${id}`,
          category: "Community",
          competition: "Community market",
          fixture: "",
          endsAt: null,
          sourceLabel: "See market details",
          sourceUrl: "https://github.com/Theweb3Dan/gistmarkets",
          resolution: "Resolved by the market creator from the stated source.",
          isTest: false,
        },
        entry,
      };
    }
  }
  return { market: null, entry: null };
}

export default function MarketDetail({ id }) {
  const searchParams = useSearchParams();
  const initialSide = searchParams.get("side") === "no" ? "no" : "yes";
  const { connection } = useConnection();
  const { connected, publicKey } = useWallet();
  const anchorWallet = useAnchorWallet();

  const { market, entry } = useMemo(() => resolveById(id), [id]);
  const [state, setState] = useState(null);
  const [loading, setLoading] = useState(!!entry);
  const [error, setError] = useState(null);
  const [resolveStatus, setResolveStatus] = useState(null);
  const [resolving, setResolving] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);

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
  }, [load, refreshTick]);

  const signerClient = useMemo(() => {
    if (!anchorWallet) return null;
    try {
      const provider = new AnchorProvider(connection, anchorWallet, {
        commitment: "confirmed",
      });
      return getSignerClient(provider);
    } catch {
      return null;
    }
  }, [anchorWallet, connection]);

  if (!market) {
    return (
      <div className="container">
        <div className="empty-state" style={{ marginTop: 48 }}>
          <h3>Market not found</h3>
          <p>
            There is no GistMarkets market with that link. It may not be
            created yet, or the link may be wrong.
          </p>
          <Link href="/" className="btn btn-primary">
            Back to markets
          </Link>
        </div>
      </div>
    );
  }

  const endsAt = market.endsAt || (state ? new Date(state.endTs * 1000).toISOString() : null);
  const isAuthority =
    connected && state && publicKey && state.authority === publicKey.toBase58();
  const ended = state ? Date.now() / 1000 > state.endTs : false;
  const question = state?.name && state.name !== market.question ? state.name : market.question;

  async function doResolve(side) {
    if (!signerClient || !entry) return;
    setResolving(true);
    setResolveStatus({ kind: "pending", text: "Resolving on-chain…" });
    try {
      const sig = await signerClient.send.resolveMarket(
        new PublicKey(entry.pda),
        side
      );
      setResolveStatus({
        kind: "success",
        text: `Market resolved ${side.toUpperCase()}.`,
        sig,
      });
      setRefreshTick((t) => t + 1);
    } catch (e) {
      setResolveStatus({
        kind: "error",
        text: `Resolve failed: ${(e.message || "").slice(0, 200)}`,
      });
    } finally {
      setResolving(false);
    }
  }

  return (
    <div className="container">
      <div className="detail-layout">
        <div>
          <Link href="/" className="back-link">
            ← All markets
          </Link>
          <div className="card-top" style={{ marginBottom: 12 }}>
            <span className={`chip${market.isTest ? " test" : ""}`}>
              {market.isTest ? "Test" : market.category}
            </span>
            <span className="ends-in">
              {state?.resolved
                ? state.winningSide === 1
                  ? "Resolved YES"
                  : "Resolved NO"
                : formatEndsIn(endsAt)}
            </span>
          </div>
          <h1 className="detail-question">{question}</h1>
          <p className="detail-sub">
            {market.competition}
            {market.fixture ? ` · ${market.fixture}` : ""}
            {market.kickoffAt ? ` · ${formatKickoff(market.kickoffAt)}` : ""}
          </p>

          {!entry && !loading && (
            <div className="detail-panel-box" style={{ marginBottom: 16 }}>
              <h2>How this resolves</h2>
              <p>{market.resolution}</p>
              <div className="kv">
                <span>Source</span>
                <span>
                  <a href={market.sourceUrl} target="_blank" rel="noopener noreferrer">
                    {market.sourceLabel} ↗
                  </a>
                </span>
              </div>
              <p style={{ marginTop: 16, marginBottom: 0 }}>
                This market is being created on Solana devnet. The live price
                and trading will appear here once it is live — check back
                shortly.
              </p>
            </div>
          )}

          {loading && (
            <>
              <div className="skeleton" style={{ height: 56, width: "60%", marginBottom: 12 }} />
              <div className="skeleton" style={{ height: 8, marginBottom: 24 }} />
              <div className="skeleton" style={{ height: 84 }} />
            </>
          )}

          {error && (
            <div className="error-state">
              <h3>Couldn&apos;t load this market</h3>
              <p>{error}</p>
              <button className="btn btn-ghost" onClick={() => { setLoading(true); setRefreshTick((t) => t + 1); }}>
                Retry
              </button>
            </div>
          )}

          {state && !loading && (
            <>
              <div className="detail-prob">
                <div>
                  <span className="prob-label">Yes</span>
                  <span className="prob yes">{formatPct(state.yesPct)}</span>
                </div>
                <div>
                  <span className="prob-label">No</span>
                  <span className="prob no">{formatPct(1 - state.yesPct)}</span>
                </div>
              </div>
              <div className="prob-bar" role="img" aria-label={`YES ${formatPct(state.yesPct)}`}>
                <div
                  className="prob-bar-fill"
                  style={{ width: `${Math.round(state.yesPct * 100)}%` }}
                />
              </div>

              <div className="detail-stats">
                <div className="stat">
                  <div className="stat-label">Liquidity</div>
                  <div className="stat-value">{formatUsdc(state.liquidity)}</div>
                  <div className="stat-sub">in the AMM pool</div>
                </div>
                <div className="stat">
                  <div className="stat-label">Ends</div>
                  <div className="stat-value">{formatEndsIn(endsAt)}</div>
                  <div className="stat-sub">
                    {endsAt ? new Date(endsAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—"}
                  </div>
                </div>
                <div className="stat">
                  <div className="stat-label">Status</div>
                  <div className="stat-value">
                    {state.resolved
                      ? state.winningSide === 1
                        ? "YES won"
                        : "NO won"
                      : ended
                        ? "Ended — awaiting resolve"
                        : "Live"}
                  </div>
                  <div className="stat-sub">on Solana devnet</div>
                </div>
              </div>

              <div className="detail-panel-box" style={{ marginBottom: 16 }}>
                <h2>How this resolves</h2>
                <p>{market.resolution}</p>
                <div className="kv">
                  <span>Source</span>
                  <span>
                    <a href={market.sourceUrl} target="_blank" rel="noopener noreferrer">
                      {market.sourceLabel} ↗
                    </a>
                  </span>
                </div>
                <div className="kv">
                  <span>Market ID</span>
                  <span>#{state.marketId}</span>
                </div>
                <div className="kv">
                  <span>Market account</span>
                  <span>
                    <a href={SOLSCAN_ACCOUNT(entry.pda)} target="_blank" rel="noopener noreferrer">
                      {entry.pda.slice(0, 8)}…{entry.pda.slice(-6)} ↗
                    </a>
                  </span>
                </div>
                <div className="kv">
                  <span>Created</span>
                  <span>
                    <a href={SOLSCAN_TX(entry.createSig)} target="_blank" rel="noopener noreferrer">
                      View creation tx ↗
                    </a>
                  </span>
                </div>
              </div>

              {isAuthority && ended && !state.resolved && (
                <div className="detail-panel-box">
                  <h2>Resolve this market</h2>
                  <p>
                    You created this market, and it has ended. Resolve it from
                    the source above — this is final and on-chain.
                  </p>
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    <button className="btn btn-yes" onClick={() => doResolve("yes")} disabled={resolving}>
                      {resolving ? "Resolving…" : "Resolve YES"}
                    </button>
                    <button className="btn btn-no" onClick={() => doResolve("no")} disabled={resolving}>
                      {resolving ? "Resolving…" : "Resolve NO"}
                    </button>
                  </div>
                  {resolveStatus && (
                    <div className={`trade-status ${resolveStatus.kind}`} role="status" style={{ marginTop: 12 }}>
                      {resolveStatus.text}{" "}
                      {resolveStatus.sig && (
                        <a href={SOLSCAN_TX(resolveStatus.sig)} target="_blank" rel="noopener noreferrer">
                          View on Solscan ↗
                        </a>
                      )}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        <TradePanel
          market={market}
          entry={entry}
          state={state}
          initialSide={initialSide}
          onTraded={() => setRefreshTick((t) => t + 1)}
        />
      </div>
    </div>
  );
}
