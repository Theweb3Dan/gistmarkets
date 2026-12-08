"use client";

import Link from "next/link";
import { useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import Mark from "./Mark";

function shortAddr(addr) {
  return addr ? `${addr.slice(0, 4)}…${addr.slice(-4)}` : "";
}

export default function Header() {
  const { connected, publicKey, disconnect } = useWallet();
  const { setVisible } = useWalletModal();

  return (
    <header className="site-header">
      <div className="container site-header-inner">
        <Link href="/" className="wordmark" aria-label="GistMarkets home">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
            <Mark size={28} />
            <span>
              Gist<span className="dot">.</span>
              <span className="markets">Markets</span>
            </span>
          </span>
          <span className="devnet-pill">Solana devnet</span>
        </Link>
        <div className="header-right">
          <Link href="/create" className="btn btn-ghost btn-sm header-create">
            Create market
          </Link>
          {connected ? (
            <button
              className="wallet-btn connected"
              onClick={() => disconnect()}
              title="Click to disconnect"
            >
              {shortAddr(publicKey?.toBase58())}
            </button>
          ) : (
            <button className="wallet-btn" onClick={() => setVisible(true)}>
              Connect wallet
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
