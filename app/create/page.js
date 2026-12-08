"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AnchorProvider } from "@anchor-lang/core";
import {
  useConnection,
  useWallet,
  useAnchorWallet,
} from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { getSignerClient } from "../../lib/pmamm";
import { SOLSCAN_TX, SOLSCAN_ACCOUNT } from "../../lib/markets";

const DURATIONS = [
  { label: "1 hour — demo / test", secs: 3600 },
  { label: "1 day", secs: 86400 },
  { label: "3 days", secs: 3 * 86400 },
  { label: "7 days", secs: 7 * 86400 },
];

export default function CreatePage() {
  const { connection } = useConnection();
  const { connected } = useWallet();
  const anchorWallet = useAnchorWallet();
  const { setVisible } = useWalletModal();

  const [question, setQuestion] = useState("");
  const [durationSecs, setDurationSecs] = useState(86400);
  const [initialPrice, setInitialPrice] = useState(50);
  const [deposit, setDeposit] = useState(25);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(null);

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

  const valid =
    question.trim().length >= 8 &&
    question.trim().length <= 64 &&
    initialPrice >= 1 &&
    initialPrice <= 99 &&
    deposit >= 1;

  async function create() {
    if (!signerClient || !valid) return;
    setBusy(true);
    setStatus({ kind: "pending", text: "Creating your market on devnet…" });
    try {
      const { marketId, marketPda, signature } =
        await signerClient.send.createMarket({
          name: question.trim(),
          durationSecs,
          initialPriceBps: Math.round(initialPrice * 100),
          depositUsdc: deposit,
        });
      setStatus({
        kind: "success",
        text: `Market #${marketId} is live on devnet.`,
        marketId,
        marketPda,
        signature,
      });
    } catch (e) {
      const msg = (e.message || "").slice(0, 220);
      setStatus({
        kind: "error",
        text: /user rejected/i.test(msg)
          ? "You cancelled the transaction in your wallet. Nothing was created."
          : /insufficient/i.test(msg)
            ? "Not enough test USDC or SOL for fees. Claim test funds from a market page first."
            : `Could not create the market: ${msg}`,
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container">
      <section className="section" style={{ maxWidth: 720 }}>
        <p className="eyebrow">Community markets</p>
        <h1
          style={{
            margin: "0 0 8px",
            fontSize: 36,
            fontWeight: 800,
            letterSpacing: "-0.03em",
          }}
        >
          Create a market
        </h1>
        <p style={{ color: "var(--muted)", margin: "0 0 24px" }}>
          One question, one end time, one source of truth. Your market opens
          at the price you set and trades on the pm-AMM. You resolve it when
          it ends.
        </p>

        {!connected ? (
          <div className="form-card">
            <p style={{ margin: "0 0 16px", color: "var(--muted)" }}>
              Connect Phantom or Solflare on Solana devnet to create a market.
            </p>
            <button
              className="btn btn-primary"
              onClick={() => setVisible(true)}
            >
              Connect wallet
            </button>
          </div>
        ) : (
          <div className="form-card">
            <div className="form-field">
              <label htmlFor="q">Your question</label>
              <input
                id="q"
                className="text-input"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Will Arsenal beat Bournemouth?"
                maxLength={64}
              />
              <p className="field-hint">
                8–64 characters. Ask it so it has one clear YES / NO answer.
              </p>
            </div>

            <div className="form-field">
              <label htmlFor="dur">How long it runs</label>
              <select
                id="dur"
                className="select-input"
                value={durationSecs}
                onChange={(e) => setDurationSecs(Number(e.target.value))}
              >
                {DURATIONS.map((d) => (
                  <option key={d.secs} value={d.secs}>
                    {d.label}
                  </option>
                ))}
              </select>
              <p className="field-hint">
                Trading closes at the end time. You resolve it after that.
              </p>
            </div>

            <div className="form-field">
              <label htmlFor="price">
                Opening YES price — {initialPrice}%
              </label>
              <input
                id="price"
                className="text-input"
                type="range"
                min="1"
                max="99"
                value={initialPrice}
                onChange={(e) => setInitialPrice(Number(e.target.value))}
              />
              <p className="field-hint">
                Your opening call on the probability. The crowd moves it from
                here.
              </p>
            </div>

            <div className="form-field">
              <label htmlFor="dep">Bootstrap liquidity (test USDC)</label>
              <input
                id="dep"
                className="text-input"
                type="number"
                min="1"
                step="1"
                value={deposit}
                onChange={(e) => setDeposit(parseFloat(e.target.value) || 0)}
              />
              <p className="field-hint">
                Seeds the AMM pool so the first trades have a fair price.
                Claim test USDC from any market page if you need more.
              </p>
            </div>

            <button
              className="btn btn-primary btn-block"
              onClick={create}
              disabled={!valid || busy}
            >
              {busy ? "Creating on devnet…" : "Create market"}
            </button>
            {!valid && question.length > 0 && (
              <p className="trade-hint">
                Check the question (8–64 characters), price (1–99%) and
                deposit (at least 1 test USDC).
              </p>
            )}

            {status && (
              <div
                className={`trade-status ${status.kind}`}
                role="status"
                style={{ marginTop: 16 }}
              >
                {status.text}
                {status.signature && (
                  <>
                    {" "}
                    <a
                      href={SOLSCAN_TX(status.signature)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      View creation tx ↗
                    </a>
                  </>
                )}
                {status.marketPda && (
                  <div style={{ marginTop: 8 }}>
                    Market account:{" "}
                    <a
                      href={SOLSCAN_ACCOUNT(status.marketPda)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {status.marketPda.slice(0, 8)}…{status.marketPda.slice(-6)} ↗
                    </a>
                    {" · "}
                    <Link href={`/market/${status.marketId}`}>
                      Open your market →
                    </Link>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
