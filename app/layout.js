import "./globals.css";
import "@solana/wallet-adapter-react-ui/styles.css";
import SolanaWalletProvider from "../components/WalletProvider";
import Header from "../components/Header";

export const metadata = {
  metadataBase: new URL("https://theweb3dan.github.io/gistmarkets"),
  title: "GistMarkets — Trade the gist.",
  description:
    "Prediction markets for the football, music and stories Nigerians actually argue about — starting with Premier League Matchweek 15. Built on Solana devnet with the PREDICT pm-AMM. Test USDC only — no real money.",
  icons: { icon: "/favicon.svg" },
  openGraph: {
    title: "GistMarkets — Trade the gist.",
    description:
      "Prediction markets for the football, music and stories Nigerians actually argue about — starting with Premier League Matchweek 15.",
    type: "website",
    images: [{ url: "/og.png", width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    title: "GistMarkets — Trade the gist.",
    description:
      "Prediction markets for the football, music and stories Nigerians actually argue about — starting with Premier League Matchweek 15.",
    images: ["/og.png"],
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <SolanaWalletProvider>
          <Header />
          <main>{children}</main>
          <footer className="site-footer">
            <div className="container">
              <p>
                <strong style={{ color: "var(--text-2)" }}>
                  GistMarkets
                </strong>{" "}
                — prediction markets for the gist. Built on Solana devnet with
                the PREDICT pm-AMM. All funds are test USDC on devnet.
              </p>
              <p className="fine">
                Devnet only · No real money · 18+ only · Prediction markets
                are unregulated in Nigeria and this demo is not a licensed
                betting product. Never trade with money you cannot afford to
                lose.
              </p>
            </div>
          </footer>
        </SolanaWalletProvider>
      </body>
    </html>
  );
}
