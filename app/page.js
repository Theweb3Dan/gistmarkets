import Link from "next/link";
import MarketCard from "../components/MarketCard";
import { MARKETS } from "../lib/markets";

export default function Home() {
  const football = MARKETS.filter((m) => !m.isTest);
  const test = MARKETS.filter((m) => m.isTest);

  return (
    <div className="container">
      <section className="hero">
        <p className="eyebrow">
          <span className="live-dot">●</span> Live on Solana devnet · Premier
          League Matchweek 15
        </p>
        <h1>
          Trade the <span className="gist">gist</span>.
        </h1>
        <p className="hero-sub">
          Prediction markets for the football, music and stories Nigerians
          actually argue about — starting with Premier League Matchweek 15.
          Buy YES or NO, watch the price move, claim $1 per winning share.
        </p>
        <div className="hero-actions">
          <Link href="#markets" className="btn btn-primary">
            See this weekend&apos;s markets
          </Link>
          <Link href="/create" className="btn btn-ghost">
            Create a market
          </Link>
        </div>
      </section>

      <section className="section" id="markets">
        <div className="section-head">
          <h2 className="section-title">This weekend</h2>
          <p className="section-note">Prices live from the pm-AMM · devnet</p>
        </div>
        <div className="markets-grid">
          {football.map((m) => (
            <MarketCard key={m.slug} market={m} />
          ))}
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2 className="section-title">Demo market</h2>
          <p className="section-note">
            Proves the full loop: create → trade → resolve → claim
          </p>
        </div>
        <div className="markets-grid">
          {test.map((m) => (
            <MarketCard key={m.slug} market={m} />
          ))}
        </div>
      </section>

      <section className="section">
        <div className="section-head">
          <h2 className="section-title">How it works</h2>
        </div>
        <div className="steps">
          <div className="step">
            <span className="step-num">1</span>
            <h3>Connect &amp; claim test funds</h3>
            <p>
              Connect Phantom or Solflare on devnet, then claim 1,000 test
              USDC from the faucet. No real money, ever.
            </p>
          </div>
          <div className="step">
            <span className="step-num">2</span>
            <h3>Buy YES or NO</h3>
            <p>
              Every market trades against the pm-AMM, so the price is the
              crowd&apos;s probability — and it moves with every trade you
              make.
            </p>
          </div>
          <div className="step">
            <span className="step-num">3</span>
            <h3>Claim when it resolves</h3>
            <p>
              Markets resolve from a stated public source — the official
              Premier League result. Winners claim $1 per winning share.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
