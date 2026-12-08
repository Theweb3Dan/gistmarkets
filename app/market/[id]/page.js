import MarketDetail from "../../../components/MarketDetail";
import { Suspense } from "react";
import { MARKETS } from "../../../lib/markets";
import onchain from "../../../lib/markets-onchain.json";

export function generateStaticParams() {
  const params = MARKETS.map((m) => ({ id: m.slug }));
  for (const v of Object.values(onchain)) {
    if (v && v.marketId !== undefined) params.push({ id: String(v.marketId) });
  }
  return params;
}

export default function MarketPage({ params }) {
  return (
    <Suspense>
      <MarketDetail id={params.id} />
    </Suspense>
  );
}
