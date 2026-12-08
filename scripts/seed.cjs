// GistMarkets seed script (Node CJS).
// Creates the 3 seeded football markets + 1 short TEST market on Solana devnet
// via the PREDICT pm-AMM SDK, trades the TEST market, resolves it YES and
// claims — proving the full loop on-chain. Writes lib/markets-onchain.json
// and scripts/seed-results.json. Builder keypair is local-only (gitignored).
//
// Run: node scripts/seed.cjs
// Requires: @pm-amm/sdk, @solana/web3.js, @anchor-lang/core (installed).

const fs = require("fs");
const path = require("path");
const { Connection, Keypair, PublicKey } = require("@solana/web3.js");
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
const FAUCET = "https://pm-amm-devnet.vercel.app/api/faucet";

const ROOT = path.join(__dirname, "..");
const KEYPAIR_PATH = path.join(__dirname, ".builder-keypair.json");
const OUT_PATH = path.join(ROOT, "lib", "markets-onchain.json");
const RESULTS_PATH = path.join(__dirname, "seed-results.json");

const SEEDED = [
  {
    slug: "man-city-chelsea",
    name: "Will Man City beat Chelsea?",
    endsAt: "2026-12-12T21:00:00Z",
    depositUsdc: 100,
  },
  {
    slug: "arsenal-bournemouth",
    name: "Will Arsenal beat Bournemouth?",
    endsAt: "2026-12-13T17:00:00Z",
    depositUsdc: 100,
  },
  {
    slug: "man-utd-crystal-palace",
    name: "Will Man Utd beat Crystal Palace?",
    endsAt: "2026-12-13T22:00:00Z",
    depositUsdc: 100,
  },
];
const TEST_MARKET = {
  slug: "demo-test-market",
  name: "TEST - Will this demo market resolve YES?",
  durationSecs: 600, // pm-AMM rejects <~600s with InvalidDuration (6012); 300s failed on-chain 8 Dec
  depositUsdc: 25,
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function loadOrCreateKeypair() {
  if (fs.existsSync(KEYPAIR_PATH)) {
    const secret = Uint8Array.from(JSON.parse(fs.readFileSync(KEYPAIR_PATH, "utf8")));
    return Keypair.fromSecretKey(secret);
  }
  const kp = Keypair.generate();
  fs.writeFileSync(KEYPAIR_PATH, JSON.stringify(Array.from(kp.secretKey)));
  return kp;
}

async function faucet(wallet) {
  const res = await fetch(FAUCET, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ wallet }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) throw new Error(`faucet ${res.status}: ${JSON.stringify(data)}`);
  return data;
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

async function main() {
  const connection = new Connection(RPC, "confirmed");
  const kp = loadOrCreateKeypair();
  const pubkey = kp.publicKey.toBase58();
  console.log("builder wallet:", pubkey);
  const provider = new AnchorProvider(connection, new Wallet(kp), { commitment: "confirmed" });
  const client = PmAmmClient.fromProvider(provider, PROGRAM_ID, USDC_MINT);

  // 1. SOL for fees
  let sol = await connection.getBalance(kp.publicKey);
  console.log("SOL balance:", sol / 1e9);
  if (sol < 0.5e9) {
    try {
      const sig = await connection.requestAirdrop(kp.publicKey, 1e9);
      await connection.confirmTransaction(sig, "confirmed");
      console.log("airdrop 1 SOL:", sig);
    } catch (e) {
      console.log("airdrop failed (rate-limited?), continuing:", e.message.slice(0, 120));
    }
  }

  // 2. Test USDC from the pm-AMM faucet (1,000 per claim, 1/hour)
  try {
    const f = await faucet(pubkey);
    console.log("faucet:", JSON.stringify(f));
  } catch (e) {
    console.log("faucet failed (may already have claimed this hour):", e.message.slice(0, 160));
  }

  const results = { builder: pubkey, markets: {}, test: {}, createdAt: new Date().toISOString() };
  const existing = fs.existsSync(OUT_PATH) ? JSON.parse(fs.readFileSync(OUT_PATH, "utf8")) : {};

  // 3. Seeded markets (skip if already created in a previous run)
  for (const s of SEEDED) {
    if (existing[s.slug]) {
      console.log(`skip ${s.slug} — already on-chain as #${existing[s.slug].marketId}`);
      results.markets[s.slug] = existing[s.slug];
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
    const entry = {
      marketId,
      pda: marketPda,
      createSig: signature,
      name: s.name,
      endsAt: s.endsAt,
    };
    results.markets[s.slug] = entry;
    console.log(`  #${marketId} ${marketPda} tx ${signature}`);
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
  }
  const after = await marketPrice(client, testPda);
  console.log(`TEST price after trade: ${(after.price * 100).toFixed(2)}% (moved: ${before.price !== after.price})`);
  test.priceBefore = before.price;
  test.priceAfter = after.price;

  // 5. Wait for expiry, then resolve YES + claim.
  const waitMs = Math.max((after.endTs * 1000 - Date.now()) + 5000, 0);
  console.log(`waiting ${Math.round(waitMs / 1000)}s for TEST market to expire…`);
  await sleep(waitMs);
  if (!test.resolveSig) {
    const sig = await client.send.resolveMarket(testPda, "yes");
    test.resolveSig = sig;
    console.log(`TEST resolved YES: tx ${sig}`);
  }
  if (!test.claimSig) {
    const sig = await client.send.claimWinnings(testPda);
    test.claimSig = sig;
    console.log(`TEST claim: tx ${sig}`);
  }
  test.resolved = true;
  results.test = test;
  results.markets["demo-test-market"] = test;

  // 6. Write outputs
  const out = {};
  for (const s of [...SEEDED, TEST_MARKET]) {
    out[s.slug] = results.markets[s.slug] || null;
  }
  fs.writeFileSync(OUT_PATH, JSON.stringify(out, null, 2) + "\n");
  fs.writeFileSync(RESULTS_PATH, JSON.stringify(results, null, 2) + "\n");
  console.log("wrote", OUT_PATH, "and", RESULTS_PATH);
  console.log(JSON.stringify(results, null, 2));
}

main().catch((e) => {
  console.error("SEED FAILED:", e);
  process.exit(1);
});
