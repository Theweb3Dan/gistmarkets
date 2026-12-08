"use client";

import { useEffect, useMemo, useState, useCallback } from "react";
import { PublicKey } from "@solana/web3.js";
import { AnchorProvider } from "@anchor-lang/core";
import {
  useConnection,
  useWallet,
  useAnchorWallet,
} from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { estimateSwapOutput } from "@pm-amm/sdk/math";
import {
  getSignerClient,
  estimateBuy,
  getTokenBalance,
  claimFaucet,
} from "../lib/pmamm";
import { USDC_MINT, SOLSCAN_TX, formatUsdc } from "../lib/markets";

const PRESETS = [5, 10, 25];

function plainError(e) {
  const msg = (e && e.message) || String(e || "Unknown error");
  if (/user rejected/i.test(msg) || /User rejected/i.test(msg))
    return "You cancelled the transaction in your wallet. Nothing was traded.";
  if (/insufficient/i.test(msg))
    return "Not enough test USDC or SOL for fees. Claim test funds below and try again.";
  if (/slippage|0x1771|exceeds/i.test(msg))
    return "The price moved before your trade went through. Try a smaller amount.";
  if (/expired|ended/i.test(msg))
    return "This market has ended, so trading is closed.";
  if (/429|rate limit/i.test(msg))
    return "Devnet is busy right now. Wait a few seconds and retry.";
  return `Trade failed: ${msg.slice(0, 220)}`;
}

export default function TradePanel({ market, entry, state, onTraded, initialSide }) {
  const { connection } = useConnection();
  const { connected, publicKey } = useWallet();
  const anchorWallet = useAnchorWallet();
  const { setVisible } = useWalletModal();

  const [mode, setMode] = useState("buy"); // buy | sell
  const [side, setSide] = useState(initialSide === "no" ? "no" : "yes");
  const [amount, setAmount] = useState(10);
  const [preset, setPreset] = useState(10);
  const [status, setStatus] = useState(null); // {kind, text, sig}
  const [busy, setBusy] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [balances, setBalances] = useState({ usdc: 0, yes: 0, no: 0 });
  const [faucetBusy, setFaucetBusy] = useState(false);
  const [faucetMsg, setFaucetMsg] = useState(null);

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

  const refreshBalances = useCallback(async () => {
    if (!publicKey || !state) return;
    const [usdc, yes, no] = await Promise.all([
      getTokenBalance(connection, publicKey, USDC_MINT),
      state.yesMint
        ? getTokenBalance(connection, publicKey, state.yesMint)
        : Promise.resolve(0),
      state.noMint
        ? getTokenBalance(connection, publicKey, state.noMint)
        : Promise.resolve(0),
    ]);
    setBalances({ usdc, yes, no });
  }, [connection, publicKey, state]);

  useEffect(() => {
    refreshBalances();
  }, [refreshBalances]);

  // Market not on-chain yet: show a clear disabled panel, never a blank one.
  if (!entry) {
    return (
      <aside
        className={`trade-panel${sheetOpen ? " open" : ""}`}
        aria-label="Trade panel"
      >
        <button
          className="sheet-handle"
          onClick={() => setSheetOpen(!sheetOpen)}
          aria-label={sheetOpen ? "Close trade panel" : "Open trade panel"}
        />
        <button
          className="sheet-bar"
          onClick={() => setSheetOpen(!sheetOpen)}
          type="button"
        >
          <span className="sheet-price">Not live yet</span>
          <span className="sheet-cta">{sheetOpen ? "Close" : "Trade"}</span>
        </button>
        <h2>Trade this market</h2>
        <p className="panel-sub">
          Test USDC only — no real money. Prices move with every trade.
        </p>
        <button className="btn btn-primary btn-block" disabled>
          Trading not open yet
        </button>
        <p className="trade-hint">
          This market is being created on Solana devnet. Trading opens once it
          is live — check back shortly.
        </p>
      </aside>
    );
  }

  if (!state) {
    return (
      <aside
        className={`trade-panel${sheetOpen ? " open" : ""}`}
        aria-label="Trade panel"
      >
        <button
          className="sheet-handle"
          onClick={() => setSheetOpen(!sheetOpen)}
          aria-label={sheetOpen ? "Close trade panel" : "Open trade panel"}
        />
        <button
          className="sheet-bar"
          onClick={() => setSheetOpen(!sheetOpen)}
          type="button"
        >
          <span className="sheet-price">Loading market…</span>
          <span className="sheet-cta">{sheetOpen ? "Close" : "Trade"}</span>
        </button>
        <div className="skeleton" style={{ height: 28, marginBottom: 12 }} />
        <div className="skeleton" style={{ height: 48, marginBottom: 12 }} />
        <div className="skeleton" style={{ height: 84 }} />
      </aside>
    );
  }

  const resolved = state.resolved;
  const winningSide = state.winningSide; // 1 = YES, 2 = NO
  const myWinningBalance = winningSide === 1 ? balances.yes : balances.no;
  const mySideBalance = side === "yes" ? balances.yes : balances.no;

  // --- Estimates ---
  let estimate = null;
  let estError = null;
  if (mode === "buy" && amount > 0) {
    estimate = estimateBuy(state, side, amount);
    if (!estimate) estError = "Could not estimate this trade.";
  } else if (mode === "sell" && amount > 0) {
    try {
      const amountInMicro = Math.round(amount * 1_000_000);
      const { output, priceAfter } = estimateSwapOutput(
        state.reserveYes,
        state.reserveNo,
        state.lEff,
        amountInMicro,
        side
      );
      estimate = {
        sharesOut: (output * 0.98) / 1_000_000, // USDC out, after 2% fee
        minOutMicro: Math.floor(output * 0.98 * 0.99),
        priceAfter,
        amountInMicro,
      };
    } catch {
      estError = "Could not estimate this trade.";
    }
  }

  const canTrade =
    connected &&
    !!signerClient &&
    !resolved &&
    amount > 0 &&
    !busy &&
    !!estimate &&
    (mode === "buy" ? balances.usdc >= amount : mySideBalance >= amount);

  const disabledReason = !connected
    ? "Connect a wallet to trade."
    : resolved
      ? "This market is resolved — trading is closed."
      : mode === "buy" && balances.usdc < amount
        ? `You need ${formatUsdc(amount)} test USDC. Claim test funds below.`
        : mode === "sell" && mySideBalance < amount
          ? `You only hold ${mySideBalance.toFixed(2)} ${side.toUpperCase()} shares.`
          : !estimate
            ? "Enter an amount to see your price."
            : null;

  async function doTrade() {
    if (!canTrade || !signerClient) return;
    setBusy(true);
    setStatus({ kind: "pending", text: "Waiting for your wallet to sign…" });
    try {
      const pda = new PublicKey(entry.pda);
      let sig;
      if (mode === "buy") {
        const direction = side === "yes" ? "usdcToYes" : "usdcToNo";
        sig = await signerClient.send.swap(
          pda,
          direction,
          estimate.amountInMicro,
          estimate.minOutMicro
        );
      } else {
        const direction = side === "yes" ? "yesToUsdc" : "noToUsdc";
        sig = await signerClient.send.swap(
          pda,
          direction,
          estimate.amountInMicro,
          estimate.minOutMicro
        );
      }
      setStatus({
        kind: "success",
        text:
          mode === "buy"
            ? `Bought ~${estimate.sharesOut.toFixed(2)} ${side.toUpperCase()} shares.`
            : `Sold ${amount} ${side.toUpperCase()} shares for ~${formatUsdc(estimate.sharesOut)}.`,
        sig,
      });
      await refreshBalances();
      if (onTraded) onTraded();
    } catch (e) {
      setStatus({ kind: "error", text: plainError(e) });
    } finally {
      setBusy(false);
    }
  }

  async function doClaim() {
    if (!signerClient) return;
    setBusy(true);
    setStatus({ kind: "pending", text: "Claiming your winnings…" });
    try {
      const sig = await signerClient.send.claimWinnings(
        new PublicKey(entry.pda)
      );
      setStatus({
        kind: "success",
        text: "Winnings claimed to your wallet.",
        sig,
      });
      await refreshBalances();
      if (onTraded) onTraded();
    } catch (e) {
      setStatus({ kind: "error", text: plainError(e) });
    } finally {
      setBusy(false);
    }
  }

  async function doFaucet() {
    if (!publicKey) return;
    setFaucetBusy(true);
    setFaucetMsg(null);
    try {
      const data = await claimFaucet(publicKey.toBase58());
      setFaucetMsg(
        `Claimed ${data.amount || 1000} test USDC${data.sol ? ` + ${data.sol} devnet SOL` : ""}.`
      );
      await refreshBalances();
    } catch (e) {
      setFaucetMsg(
        e.message && /429/.test(e.message)
          ? "Faucet limit: one claim per wallet per hour. Try again later."
          : `Faucet failed: ${(e.message || "").slice(0, 160)}`
      );
    } finally {
      setFaucetBusy(false);
    }
  }

  const yesPct = state.yesPct;

  return (
    <aside
      className={`trade-panel${sheetOpen ? " open" : ""}`}
      aria-label="Trade panel"
    >
      <button
        className="sheet-handle"
        onClick={() => setSheetOpen(!sheetOpen)}
        aria-label={sheetOpen ? "Close trade panel" : "Open trade panel"}
      />
      <button
        className="sheet-bar"
        onClick={() => setSheetOpen(!sheetOpen)}
        type="button"
      >
        <span className="sheet-price">
          <span className="yes">YES {(yesPct * 100).toFixed(0)}%</span>
          {"  ·  "}
          <span className="no">NO {((1 - yesPct) * 100).toFixed(0)}%</span>
        </span>
        <span className="sheet-cta">{sheetOpen ? "Close" : "Trade"}</span>
      </button>

      <h2>{resolved ? "Market resolved" : "Trade this market"}</h2>
      <p className="panel-sub">
        {resolved
          ? winningSide === 1
            ? "YES won. If you hold YES shares, claim your $1 per share below."
            : "NO won. If you hold NO shares, claim your $1 per share below."
          : "Test USDC only — no real money. Prices move with every trade."}
      </p>

      {!connected ? (
        <>
          <button
            className="btn btn-primary btn-block"
            onClick={() => setVisible(true)}
          >
            Connect wallet to trade
          </button>
          <p className="trade-hint">
            Phantom or Solflare, on Solana devnet. You&apos;ll claim 1,000
            test USDC from the faucet once connected.
          </p>
        </>
      ) : resolved ? (
        <>
          <div className="balance-row">
            <span>
              Your winnings balance:{" "}
              <b style={{ color: "var(--text)" }}>
                {myWinningBalance.toFixed(2)}{" "}
                {winningSide === 1 ? "YES" : "NO"} shares
              </b>
            </span>
          </div>
          <button
            className="btn btn-primary btn-block"
            onClick={doClaim}
            disabled={busy || myWinningBalance <= 0}
          >
            {busy
              ? "Claiming…"
              : myWinningBalance > 0
                ? `Claim ${formatUsdc(myWinningBalance)}`
                : "Nothing to claim"}
          </button>
          <p className="trade-hint">
            Winners get $1 in test USDC per winning share.
          </p>
        </>
      ) : (
        <>
          <div className="balance-row">
            <span>
              Balance: <b style={{ color: "var(--text)" }}>{formatUsdc(balances.usdc)}</b> test USDC
              {" · "}
              {balances.yes.toFixed(2)} YES · {balances.no.toFixed(2)} NO
            </span>
            <button onClick={doFaucet} disabled={faucetBusy}>
              {faucetBusy ? "Claiming…" : "Get test USDC"}
            </button>
          </div>
          {faucetMsg && <p className="trade-hint">{faucetMsg}</p>}

          <div className="side-toggle" role="group" aria-label="Side">
            <button
              className={`side-btn yes${side === "yes" ? " active" : ""}`}
              onClick={() => setSide("yes")}
            >
              YES {(yesPct * 100).toFixed(1)}%
            </button>
            <button
              className={`side-btn no${side === "no" ? " active" : ""}`}
              onClick={() => setSide("no")}
            >
              NO {((1 - yesPct) * 100).toFixed(1)}%
            </button>
          </div>

          <div className="presets" role="group" aria-label="Amount presets">
            {PRESETS.map((p) => (
              <button
                key={p}
                className={`preset-btn${preset === p ? " active" : ""}`}
                onClick={() => {
                  setPreset(p);
                  setAmount(p);
                }}
              >
                {mode === "buy" ? `$${p}` : `${p}`}
              </button>
            ))}
            <button
              className={`preset-btn${preset === null ? " active" : ""}`}
              onClick={() => setPreset(null)}
            >
              Custom
            </button>
          </div>

          <input
            className="amount-input"
            type="number"
            min="0"
            step="1"
            inputMode="decimal"
            value={amount === 0 ? "" : amount}
            onChange={(e) => {
              setPreset(null);
              setAmount(parseFloat(e.target.value) || 0);
            }}
            placeholder={mode === "buy" ? "Amount in test USDC" : "Shares to sell"}
            aria-label={mode === "buy" ? "Amount in test USDC" : "Shares to sell"}
          />

          <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
            <button
              className="btn btn-ghost btn-sm"
              style={{ flex: 1, borderColor: mode === "buy" ? "var(--violet)" : undefined }}
              onClick={() => setMode("buy")}
            >
              Buy
            </button>
            <button
              className="btn btn-ghost btn-sm"
              style={{ flex: 1, borderColor: mode === "sell" ? "var(--violet)" : undefined }}
              onClick={() => setMode("sell")}
              disabled={mySideBalance <= 0}
              title={mySideBalance <= 0 ? `You hold no ${side.toUpperCase()} shares to sell` : ""}
            >
              Sell
            </button>
          </div>

          {estimate && !estError && (
            <p className="trade-est">
              {mode === "buy" ? (
                <>
                  You&apos;ll get <b>~{estimate.sharesOut.toFixed(2)} {side.toUpperCase()} shares</b>
                  {" · "}price after <b>{(estimate.priceAfter * 100).toFixed(1)}%</b>
                  {" · "}2% protocol fee included
                </>
              ) : (
                <>
                  You&apos;ll get <b>~{formatUsdc(estimate.sharesOut)}</b>
                  {" · "}price after <b>{(estimate.priceAfter * 100).toFixed(1)}%</b>
                  {" · "}2% protocol fee included
                </>
              )}
            </p>
          )}
          {estError && <p className="trade-est">{estError}</p>}

          <button
            className={`btn btn-block ${side === "yes" ? "btn-yes" : "btn-no"}`}
            onClick={doTrade}
            disabled={!canTrade}
          >
            {busy
              ? "Confirm in wallet…"
              : mode === "buy"
                ? `Buy ${side.toUpperCase()} — ${formatUsdc(amount || 0)}`
                : `Sell ${amount || 0} ${side.toUpperCase()}`}
          </button>
          {disabledReason && (
            <p className="trade-hint">{disabledReason}</p>
          )}

          {status && (
            <div className={`trade-status ${status.kind}`} role="status">
              {status.text}{" "}
              {status.sig && (
                <a
                  href={SOLSCAN_TX(status.sig)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  View on Solscan ↗
                </a>
              )}
            </div>
          )}
        </>
      )}
    </aside>
  );
}
