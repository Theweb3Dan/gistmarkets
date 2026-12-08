// GistMarkets — market catalogue (editorial metadata).
// On-chain identity (marketId + PDA + tx) lives in markets-onchain.json,
// written by scripts/seed.cjs. A market with no on-chain entry yet renders
// in its "seeding" state — never faked as live.

export const PROGRAM_ID = "GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y";
export const USDC_MINT = "3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ";
export const RPC_URL =
  process.env.NEXT_PUBLIC_SOLANA_RPC || "https://api.devnet.solana.com";
export const FAUCET_URL = "https://pm-amm-devnet.vercel.app/api/faucet";
export const SOLSCAN_TX = (sig) =>
  `https://solscan.io/tx/${sig}?cluster=devnet`;
export const SOLSCAN_ACCOUNT = (addr) =>
  `https://solscan.io/account/${addr}?cluster=devnet`;

export const MARKETS = [
  {
    slug: "man-city-chelsea",
    question: "Will Man City beat Chelsea?",
    category: "Football",
    competition: "Premier League · Matchweek 15",
    fixture: "Man City v Chelsea · Sat 12 Dec, 6:30pm WAT",
    kickoffAt: "2026-12-12T17:30:00Z",
    endsAt: "2026-12-12T21:00:00Z",
    sourceLabel: "Official Premier League result",
    sourceUrl: "https://www.premierleague.com/results",
    resolution:
      "YES wins if Manchester City win the match. A draw or a Chelsea win resolves NO.",
    isTest: false,
  },
  {
    slug: "arsenal-bournemouth",
    question: "Will Arsenal beat Bournemouth?",
    category: "Football",
    competition: "Premier League · Matchweek 15",
    fixture: "Arsenal v Bournemouth · Sun 13 Dec, 3:00pm WAT",
    kickoffAt: "2026-12-13T14:00:00Z",
    endsAt: "2026-12-13T17:00:00Z",
    sourceLabel: "Official Premier League result",
    sourceUrl: "https://www.premierleague.com/results",
    resolution:
      "YES wins if Arsenal win the match. A draw or a Bournemouth win resolves NO.",
    isTest: false,
  },
  {
    slug: "man-utd-crystal-palace",
    question: "Will Man Utd beat Crystal Palace?",
    category: "Football",
    competition: "Premier League · Matchweek 15",
    fixture: "Crystal Palace v Man Utd · Sun 13 Dec, 8:00pm WAT",
    kickoffAt: "2026-12-13T19:00:00Z",
    endsAt: "2026-12-13T22:00:00Z",
    sourceLabel: "Official Premier League result",
    sourceUrl: "https://www.premierleague.com/results",
    resolution:
      "YES wins if Manchester United win the match. A draw or a Crystal Palace win resolves NO.",
    isTest: false,
  },
  {
    slug: "demo-test-market",
    question: "TEST — Will this demo market resolve YES?",
    category: "Test",
    competition: "Demo market · 10 minutes",
    fixture: "Created to prove the full loop: create → trade → resolve → claim.",
    endsAt: null, // set by the seed script (created + 1h)
    sourceLabel: "Demo market — resolved by the builder wallet",
    sourceUrl: "https://github.com/Theweb3Dan/gistmarkets",
    resolution:
      "TEST market only. It was created, traded, resolved YES and claimed on devnet to prove the loop works end to end. Not a real event.",
    isTest: true,
  },
];

export function getMarket(slug) {
  return MARKETS.find((m) => m.slug === slug) || null;
}

export function formatEndsIn(iso) {
  if (!iso) return "—";
  const end = new Date(iso).getTime();
  const now = Date.now();
  const diff = end - now;
  if (diff <= 0) return "Ended";
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m left`;
  const hours = Math.floor(mins / 60);
  if (hours < 48) return `${hours}h ${mins % 60}m left`;
  const days = Math.floor(hours / 24);
  return `${days}d ${hours % 24}h left`;
}

export function formatKickoff(iso) {
  if (!iso) return "—";
  const start = new Date(iso).getTime();
  const now = Date.now();
  const diff = start - now;
  if (diff <= 0) return "Kick-off passed";
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `Kicks off in ${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 48) return `Kicks off in ${hours}h ${mins % 60}m`;
  const days = Math.floor(hours / 24);
  return `Kicks off in ${days}d ${hours % 24}h`;
}

export function formatUsdc(n) {
  if (n === null || n === undefined || Number.isNaN(n)) return "—";
  return `$${Number(n).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatPct(p) {
  if (p === null || p === undefined || Number.isNaN(p)) return "—";
  return `${(p * 100).toFixed(1)}%`;
}
