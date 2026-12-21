"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { FormEvent, ReactNode } from "react";
import { useState } from "react";

export default function ExplorerFrame({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [searchError, setSearchError] = useState("");
  const [searching, setSearching] = useState(false);

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!query.trim()) {
      setSearchError("Enter a block height, block hash, transaction ID, or address.");
      return;
    }

    setSearching(true);
    setSearchError("");
    try {
      const response = await fetch(`/api/search?q=${encodeURIComponent(query.trim())}`);
      const result = await response.json() as { href?: string; error?: string };
      if (!response.ok || !result.href) {
        setSearchError(result.error ?? "Search could not be completed.");
        return;
      }
      router.push(result.href);
      setQuery("");
    } catch {
      setSearchError("Could not reach the explorer server. Try again.");
    } finally {
      setSearching(false);
    }
  }

  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          <Link className="brand" href="/" aria-label="Bitcoin Efficient Explorer home">
            <Image src="/bitcoin-efficient-logo.png" alt="" width={42} height={42} priority />
            <span className="brand-copy">
              <strong>Bitcoin Efficient</strong>
              <small>BLOCK EXPLORER</small>
            </span>
          </Link>
          <nav className="top-nav" aria-label="Main navigation">
            <Link href="/">Explorer</Link>
            <Link href="/#mining">Mining</Link>
            <Link href="/#network">Network</Link>
          </nav>
          <span className="network-chip"><i /> BTCE MAINNET</span>
        </div>
      </header>
      <main className="page-wrap">
        <form className="search-form" onSubmit={search}>
          <label className="sr-only" htmlFor="explorer-search">Search the Bitcoin Efficient chain</label>
          <span className="search-icon" aria-hidden="true">⌕</span>
          <input
            id="explorer-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by block height, block hash, transaction ID, or address"
            autoComplete="off"
          />
          <button type="submit" disabled={searching}>{searching ? "Searching..." : "Search"}</button>
        </form>
        {searchError && <p className="search-error" role="alert">{searchError}</p>}
        {children}
        <footer className="site-footer">
          <span>Bitcoin Efficient · Proof of Computation</span>
          <span>Explorer data is served by a Bitcoin Efficient node.</span>
        </footer>
      </main>
    </>
  );
}
