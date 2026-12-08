// GistMarkets seed script — RESILIENT version (scripts/seed-resilient.cjs).
// Same flow as scripts/seed.cjs, but with two fixes for this VM:
//  1. The stock @pm-amm/sdk send path confirms via websocket subscription,
//     which breaks through the egress proxy (ws EPROTO errors) — a tx can
//     land on-chain while the SDK reports a 30s timeout. We monkey-patch
//     client.sendIxs to send the raw tx and poll getSignatureStatuses over
//     HTTPS until confirmed/finalized (up to 120s, fresh blockhash retries).
//     marketId is fixed inside the instructions, so a retry can never create
//     a duplicate market — it would fail with "already in use" instead.
//  2. Progress is written to lib/markets-onchain.json + scripts/seed-results.json
//     after EVERY step, so a crash never loses a market that already landed.
//     Re-running resumes from the saved file (seeded markets skipped).
//
// Run: node scripts/seed-resilient.cjs
// Requires: 2 SOL + 1,000 mock USDC already in the builder wallet (no faucet calls).

const fs = require("fs");
const path = require("path");
const { Connection, Keypair, PublicKey, Transaction } = require("@solana/web3.js");
const { AnchorProvider, Wallet } = require("@anchor-lang/core");
const { PmAmmClient } = require("@pm-amm/sdk");
const {
  priceFromReserves,
  i80f48ToNumber,
  estimateSwapOutput,
} = require("@pm-amm/sdk/math");

const PROGRAM_ID = new PublicKey("GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y");
const USDC_MINT = new PublicKey("3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ");
const RPC = "https://api.devnet.solana.com";

const ROOT = path.join(__dirname, "..");
const KEYPAIR_PATH = path.join(__dirname, ".builder-keypair.json");
const OUT_PATH = path.join(ROOT, "lib", "markets-onchain.json");
const RESULTS_PATH = path.join(__dirname, "seed-results.json");

const SEEDED = [
  { slug: "man-city-chelsea", name: "Will Man City beat Chelsea?", endsAt: "2026-12-12T21:00:00Z", depositUsdc: 100 },
  { slug: "arsenal-bournemouth", name: "Will Arsenal beat Bournemouth?", endsAt: "2026-12-13T17:00:00Z", depositUsdc: 100 },
  { slug: "man-utd-crystal-palace", name: "Will Man Utd beat Crystal Palace?", endsAt: "2026-12-13T22:00:00Z", depositUsdc: 100 },
];
const TEST_MARKET = {
  slug: "demo-test-market",
  name: "TEST - Will this demo market resolve YES?",
  // 600s: the pm-AMM program rejects shorter durations (InvalidDuration,
  // error 6012 — 300s failed on-chain). 600s simulates clean; min is 300–600s.
  durationSecs: 600,
  depositUsdc: 25,
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function loadKeypair() {
  const secret = Uint8Array.from(JSON.parse(fs.readFileSync(KEYPAIR_PATH, "utf8")));
  return Keypair.fromSecretKey(secret);
}

async function marketPrice(client, pda) {
  const m = await client.fetchMarket(pda);
  const now = Math.floor(Date.now() / 1000);
  const endTs = m.endTs.toNumber();
  const lEff = i80f48ToNumber(m.lZero) * Math.sqrt(Math.max(endTs - now, 1));
  const price = priceFromReserves(
    i80f48ToNumber(m.reserveYes),
    i80f48ToNumber(m.reserveNo),
    lEff
  );
  return { price, lEff, reserveYes: i80f48ToNumber(m.reserveYes), reserveNo: i80f48ToNumber(m.reserveNo), endTs, m };
}

// HTTPS-polling send: replaces the SDK's ws-based provider.sendAndConfirm.
function patchSendIxs(connection, kp, client) {
  client.sendIxs = async (ixs, signers = []) => {
    let lastErr = null;
    for (let attempt = 1; attempt <= 3; attempt++) {
      const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash("confirmed");
      const tx = new Transaction().add(...ixs);
      tx.feePayer = kp.publicKey;
      tx.recentBlockhash = blockhash;
      tx.sign(kp, ...signers);
      const raw = tx.serialize();
      let sig;
      try {
        sig = await connection.sendRawTransaction(raw, { skipPreflight: false, maxRetries: 0 });
      } catch (e) {
        lastErr = e;
        console.log(`  send attempt ${attempt} rejected: ${String(e.message || e).slice(0, 140)}`);
        await sleep(2000);
        continue;
      }
      console.log(`  sent ${sig} (attempt ${attempt}), polling HTTPS for confirmation…`);
      const start = Date.now();
      while (Date.now() - start < 120000) {
        await sleep(2000);
        let st = null;
        try {
          st = (await connection.getSignatureStatuses([sig])).value[0];
        } catch (e) {
          console.log(`  poll error (retrying): ${String(e.message || e).slice(0, 100)}`);
          continue;
        }
        if (st) {
          if (st.err) throw new Error(`tx ${sig} failed on-chain: ${JSON.stringify(st.err)}`);
          if (st.confirmationStatus === "confirmed" || st.confirmationStatus === "finalized") {
            console.log(`  confirmed (${st.confirmationStatus}) in ${Math.round((Date.now() - start) / 1000)}s`);
            return sig;
          }
        }
        // If the blockhash expired, the tx can never land — rebuild + resend.
        try {
          const valid = await connection.isBlockhashValid(blockhash);
          if (!valid) {
            console.log(`  blockhash expired before confirmation; resending with fresh blockhash…`);
            break;
          }
        } catch (_) { /* ignore, keep polling */ }
      }
      // Poll loop ended without confirmation: check one last time whether it landed.
      try {
        const st = (await connection.getSignatureStatuses([sig])).value[0];
        if (st && !st.err && (st.confirmationStatus === "confirmed" || st.confirmationStatus === "finalized")) {
          console.log(`  confirmed on final check (${st.confirmationStatus})`);
          return sig;
        }
        if (st && st.err) throw new Error(`tx ${sig} failed on-chain: ${JSON.stringify(st.err)}`);
        // Unknown status + blockhash still valid => keep waiting in next attempt loop iteration
        // by re-sending is unsafe-ish, but the instructions are idempotent for
        // createMarket (same marketId/PDA => "already in use" if it landed).
        // Before resending, verify the tx is truly not on-chain:
        const txInfo = await connection.getTransaction(sig, { maxSupportedTransactionVersion: 0 }).catch(() => null);
        if (txInfo && !txInfo.meta.err) {
          console.log(`  tx found on-chain via getTransaction despite poll miss — accepting ${sig}`);
          return sig;
        }
      } catch (e) {
        if (e.message && e.message.startsWith("tx ")) throw e;
        console.log(`  final status check inconclusive: ${String(e.message || e).slice(0, 100)}`);
      }
      lastErr = new Error(`tx ${sig} not confirmed after 120s poll`);
      console.log(`  ${lastErr.message}; retrying send (attempt ${attempt + 1}/3)…`);
    }
    throw lastErr;
  };
}

async function main() {
  const connection = new Connection(RPC, "confirmed");
  const kp = loadKeypair();
  const pubkey = kp.publicKey.toBase58();
  console.log("builder wallet:", pubkey);
  const sol = await connection.getBalance(kp.publicKey);
  console.log("SOL balance:", sol / 1e9);
  if (sol < 0.5e9) throw new Error("not enough SOL to seed — need >= 0.5");

  const provider = new AnchorProvider(connection, new Wallet(kp), { commitment: "confirmed" });
  const client = PmAmmClient.fromProvider(provider, PROGRAM_ID, USDC_MINT);
  patchSendIxs(connection, kp, client);

  const existing = fs.existsSync(OUT_PATH) ? JSON.parse(fs.readFileSync(OUT_PATH, "utf8")) : {};
  const results = { builder: pubkey, markets: {}, test: {}, createdAt: new Date().toISOString() };

  const save = () => {
    const out = {};
    for (const s of [...SEEDED, TEST_MARKET]) out[s.slug] = results.markets[s.slug] || existing[s.slug] || null;
    fs.writeFileSync(OUT_PATH, JSON.stringify(out, null, 2) + "\n");
    fs.writeFileSync(RESULTS_PATH, JSON.stringify(results, null, 2) + "\n");
  };
  // Seed results.markets from existing so resume keeps prior entries.
  for (const s of [...SEEDED, TEST_MARKET]) if (existing[s.slug]) results.markets[s.slug] = existing[s.slug];

  // 3. Seeded markets (skip if already created in a previous run)
  for (const s of SEEDED) {
    if (existing[s.slug]) {
      console.log(`skip ${s.slug} — already on-chain as #${existing[s.slug].marketId}`);
      continue;
    }
    const durationSecs = Math.floor((new Date(s.endsAt).getTime() - Date.now()) / 1000);
    console.log(`creating ${s.slug} (${durationSecs}s)…`);
    const { marketId, marketPda, signature } = await client.send.createMarket({
      name: s.name,
      durationSecs,
      initialPriceBps: 5000,
      depositUsdc: s.depositUsdc,
    });
    results.markets[s.slug] = { marketId, pda: marketPda, createSig: signature, name: s.name, endsAt: s.endsAt };
    console.log(`  #${marketId} ${marketPda} tx ${signature}`);
    save();
    await sleep(1500);
  }

  // 4. TEST market: create, trade, wait for expiry, resolve YES, claim.
  let test = existing["demo-test-market"] && !existing["demo-test-market"].resolved
    ? existing["demo-test-market"]
    : null;
  if (!test) {
    console.log("creating TEST market (300s)…");
    const { marketId, marketPda, signature } = await client.send.createMarket({
      name: TEST_MARKET.name,
      durationSecs: TEST_MARKET.durationSecs,
      initialPriceBps: 5000,
      depositUsdc: TEST_MARKET.depositUsdc,
    });
    test = { marketId, pda: marketPda, createSig: signature, name: TEST_MARKET.name };
    console.log(`  TEST #${marketId} ${marketPda} tx ${signature}`);
    results.markets["demo-test-market"] = test;
    save();
  }
  const testPda = new PublicKey(test.pda);
  const before = await marketPrice(client, testPda);
  console.log(`TEST price before trade: ${(before.price * 100).toFixed(2)}%`);

  if (!test.tradeSig) {
    const amountInMicro = 10_000_000; // 10 test USDC
    const { output } = estimateSwapOutput(
      before.reserveYes,
      before.reserveNo,
      before.lEff,
      amountInMicro * 0.98,
      "yes"
    );
    const minOut = Math.floor(output * 0.99);
    const sig = await client.send.swap(testPda, "usdcToYes", amountInMicro, minOut);
    test.tradeSig = sig;
    test.tradeSharesOut = output / 1e6;
    console.log(`TEST buy 10 YES: tx ${sig}, est shares ~${test.tradeSharesOut.toFixed(2)}`);
    results.markets["demo-test-market"] = test;
    save();
  }
  const after = await marketPrice(client, testPda);
  console.log(`TEST price after trade: ${(after.price * 100).toFixed(2)}% (moved: ${before.price !== after.price})`);
  test.priceBefore = before.price;
  test.priceAfter = after.price;
  results.markets["demo-test-market"] = test;
  save();

  // 5. Wait for expiry, then resolve YES + claim.
  const waitMs = Math.max((after.endTs * 1000 - Date.now()) + 5000, 0);
  console.log(`waiting ${Math.round(waitMs / 1000)}s for TEST market to expire…`);
  await sleep(waitMs);
  if (!test.resolveSig) {
    const sig = await client.send.resolveMarket(testPda, "yes");
    test.resolveSig = sig;
    console.log(`TEST resolved YES: tx ${sig}`);
    results.markets["demo-test-market"] = test;
    save();
  }
  if (!test.claimSig) {
    const sig = await client.send.claimWinnings(testPda);
    test.claimSig = sig;
    console.log(`TEST claim: tx ${sig}`);
    results.markets["demo-test-market"] = test;
    save();
  }
  test.resolved = true;
  results.test = test;
  results.markets["demo-test-market"] = test;
  save();

  console.log("wrote", OUT_PATH, "and", RESULTS_PATH);
  console.log(JSON.stringify(results, null, 2));
}

main().catch((e) => {
  console.error("SEED FAILED:", e);
  process.exit(1);
});
