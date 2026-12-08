// GistMarkets — pm-AMM client helpers (browser-safe).
// The on-chain engine is the PREDICT pm-AMM (MIT, sparkfun-labs/pm-amm).
// We do NOT run our own program: every market, trade and claim below goes
// through the pm-AMM devnet program via @pm-amm/sdk.

import { Connection, PublicKey } from "@solana/web3.js";
import { PmAmmClient } from "@pm-amm/sdk";
import {
  priceFromReserves,
  i80f48ToNumber,
  estimateSwapOutput,
  poolValue,
} from "@pm-amm/sdk/math";
import { getAssociatedTokenAddress, getAccount } from "@solana/spl-token";
import { PROGRAM_ID, USDC_MINT, RPC_URL, FAUCET_URL } from "./markets";

const programId = new PublicKey(PROGRAM_ID);
const usdcMint = new PublicKey(USDC_MINT);

export function getConnection() {
  return new Connection(RPC_URL, "confirmed");
}

export function getReadOnlyClient() {
  return PmAmmClient.readOnly(getConnection(), programId, usdcMint);
}

export function getSignerClient(provider) {
  return PmAmmClient.fromProvider(provider, programId, usdcMint);
}

export function decodeName(name) {
  if (!name) return "";
  try {
    return Buffer.from(name).toString("utf8").replace(/\0/g, "").trim();
  } catch {
    return "";
  }
}

function bnToNumber(v) {
  if (v === null || v === undefined) return 0;
  if (typeof v === "number") return v;
  if (typeof v === "bigint") return Number(v);
  if (typeof v.toNumber === "function") {
    try {
      return v.toNumber();
    } catch {
      return Number(v.toString());
    }
  }
  return Number(v);
}

/** Fetch one market account and derive display state. Returns null on failure. */
export async function fetchMarketState(client, pdaString) {
  const pda = new PublicKey(pdaString);
  const m = await client.fetchMarket(pda);
  if (!m) return null;
  const nowSecs = Math.floor(Date.now() / 1000);
  const endTs = bnToNumber(m.endTs);
  const remaining = Math.max(endTs - nowSecs, 1);
  const lZero = i80f48ToNumber(m.lZero);
  const lEff = lZero * Math.sqrt(remaining);
  const reserveYes = i80f48ToNumber(m.reserveYes);
  const reserveNo = i80f48ToNumber(m.reserveNo);
  const price = priceFromReserves(reserveYes, reserveNo, lEff);
  // poolValue returns micro-USDC (raw units); display is whole USDC.
  const tvl = poolValue(price, lEff) / 1_000_000;
  return {
    pda: pdaString,
    marketId: bnToNumber(m.marketId),
    name: decodeName(m.name),
    authority: m.authority ? m.authority.toBase58() : null,
    yesMint: m.yesMint ? m.yesMint.toBase58() : null,
    noMint: m.noMint ? m.noMint.toBase58() : null,
    startTs: bnToNumber(m.startTs),
    endTs,
    resolved: !!m.resolved,
    winningSide: bnToNumber(m.winningSide),
    initialPriceBps: bnToNumber(m.initialPriceBps),
    price,
    yesPct: price,
    noPct: 1 - price,
    liquidity: tvl,
    reserveYes,
    reserveNo,
    lEff,
    raw: m,
  };
}

/** Estimate a USDC -> YES/NO buy. Returns {sharesOut, minOutMicro, priceAfter} or null. */
export function estimateBuy(state, side, usdcAmount) {
  if (!state || !usdcAmount || usdcAmount <= 0) return null;
  try {
    const amountInMicro = Math.round(usdcAmount * 1_000_000);
    // 2% protocol fee comes off the input; then 1% slippage guard.
    const { output, priceAfter } = estimateSwapOutput(
      state.reserveYes,
      state.reserveNo,
      state.lEff,
      amountInMicro * 0.98,
      side
    );
    return {
      sharesOut: output / 1_000_000,
      minOutMicro: Math.floor(output * 0.99),
      priceAfter,
      amountInMicro,
    };
  } catch {
    return null;
  }
}

export async function getTokenBalance(connection, owner, mintString) {
  try {
    const ata = await getAssociatedTokenAddress(
      new PublicKey(mintString),
      new PublicKey(owner)
    );
    const acc = await getAccount(connection, ata);
    return Number(acc.amount) / 1_000_000;
  } catch {
    return 0;
  }
}

export async function claimFaucet(pubkey) {
  const res = await fetch(FAUCET_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ wallet: pubkey }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    throw new Error(data.error || `Faucet request failed (${res.status})`);
  }
  return data; // { ok, signature, amount, sol }
}

export { programId, usdcMint };
