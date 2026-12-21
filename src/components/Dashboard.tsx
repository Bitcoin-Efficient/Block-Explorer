"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatHashrate, formatTime } from "@/lib/format";
import type { Overview } from "@/lib/types";

export default function Dashboard() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [stratum, setStratum] = useState<{
    reachable: boolean;
    endpoint: string;
    extranonceSize: number | null;
    poolHashrate: string;
    error: string | null;
  } | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function refresh() {
      try {
        const response = await fetch("/api/overview", { cache: "no-store" });
        const data = await response.json() as Overview & { error?: string };
        if (!response.ok) throw new Error(data.error ?? "Could not load chain data.");
        if (active) {
          setOverview(data);
          setError("");
        }
      } catch (reason) {
        if (active) setError(reason instanceof Error ? reason.message : "Could not load chain data.");
      } finally {
        if (active) setLoading(false);
      }
    }
    async function refreshStratum() {
      try {
        const response = await fetch("/api/mining", { cache: "no-store" });
        const data = await response.json();
        if (active) setStratum(response.ok ? data : null);
      } catch {
        if (active) setStratum(null);
      }
    }
    void refresh();
    void refreshStratum();
    const timer = window.setInterval(refresh, 30_000);
    const stratumTimer = window.setInterval(refreshStratum, 30_000);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.clearInterval(stratumTimer);
    };
  }, []);

  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow"><span className="live-dot" /> LIVE CHAIN OVERVIEW</span>
          <h1>Proof of Computation,<br /><em>on the chain.</em></h1>
          <p>Every block tells a story. Follow Bitcoin Efficient in real time, from hashcash to proof of storage.</p>
        </div>
        <div className="hero-height">
          <span>BEST BLOCK</span>
          <strong>{overview ? overview.height.toLocaleString("en-US") : "—"}</strong>
          <span className={overview?.syncing ? "sync-status syncing" : "sync-status"}>
            <i /> {overview?.syncing ? "Node syncing" : overview ? "Node connected" : loading ? "Connecting to node" : "Node unavailable"}
          </span>
        </div>
        <div className="hero-mark" aria-hidden="true">B</div>
      </section>

      {error && (
        <div className="notice notice-error" role="alert">
          <strong>Explorer is waiting for its node.</strong>
          <span>{error} Configure the server-side RPC settings in <code>.env.local</code>; never expose RPC credentials to the browser.</span>
        </div>
      )}
      {overview?.warnings && <div className="notice notice-warn"><strong>Node warning</strong><span>{overview.warnings}</span></div>}

      <section className="stats-grid" aria-label="Chain statistics">
        <StatCard label="Chain height" value={overview?.height.toLocaleString("en-US") ?? "—"} note={overview ? `${overview.headers.toLocaleString("en-US")} headers` : "Waiting for node"} accent />
        <StatCard label="Network hashrate" value={overview ? formatHashrate(overview.networkHashrate) : "—"} note="Combined PoCP estimate" />
        <StatCard label="Difficulty" value={overview ? overview.difficulty.toLocaleString("en-US", { maximumFractionDigits: 2 }) : "—"} note="Current mining target" />
        <StatCard label="Connected peers" value={overview?.connections.toString() ?? "—"} note={overview ? `${overview.inboundConnections} inbound · ${overview.outboundConnections} outbound` : "Bitcoin Efficient network"} />
      </section>

      <div className="content-grid">
        <section className="panel blocks-panel">
          <div className="panel-heading">
            <div><span className="section-kicker">CHAIN ACTIVITY</span><h2>Latest blocks</h2></div>
            <span className="panel-meta">{overview ? `Every 30 seconds` : "Waiting for node"}</span>
          </div>
          {overview?.recentBlocks.length ? (
            <div className="block-list">
              {overview.recentBlocks.map((block) => (
                <Link className="block-row" href={`/block/${block.height}`} key={block.hash}>
                  <span className={`block-icon ${block.lane.toLowerCase()}`}>{block.lane === "PoST" ? "P" : block.lane === "Legacy" ? "·" : "H"}</span>
                  <span className="block-main">
                    <strong>Block {block.height.toLocaleString("en-US")}</strong>
                    <small>{block.transactionCount.toLocaleString("en-US")} transactions · {formatTime(block.time)}</small>
                  </span>
                  <span className={`lane-pill ${block.lane.toLowerCase()}`}>{block.lane}</span>
                  <span className="row-arrow">↗</span>
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState loading={loading} text="Recent blocks will appear when the node is connected." />
          )}
        </section>

        <div className="side-stack">
          <section className="panel" id="mining">
            <div className="panel-heading">
              <div><span className="section-kicker">PROOF OF COMPUTATION</span><h2>Mining lanes</h2></div>
              <span className="mini-mark">PoCP</span>
            </div>
            <div className="lane-chart">
              <div className="lane-total"><strong>{overview ? overview.recentLaneCounts.hashcash + overview.recentLaneCounts.post : "—"}</strong><span>recent blocks sampled</span></div>
              <div className="lane-counts">
                <LaneCount label="Hashcash" count={overview?.recentLaneCounts.hashcash} className="hashcash" />
                <LaneCount label="PoST" count={overview?.recentLaneCounts.post} className="post" />
              </div>
              <div className="lane-bar" aria-label="Recent mining lane distribution">
                <span className="hashcash-bar" style={{ width: `${lanePercent(overview, "hashcash")}%` }} />
                <span className="post-bar" style={{ width: `${lanePercent(overview, "post")}%` }} />
              </div>
              <p className="panel-footnote">Lane mix across the latest available blocks. Post-fork block versions identify each lane.</p>
              <div className="pool-endpoint">
                <span>SOLO STRATUM POOL</span>
                <a href={stratum?.endpoint ?? overview?.stratumUrl ?? "stratum+tcp://seed.bitcoinefficient.com:3333"}>
                  {stratum?.endpoint ?? overview?.stratumUrl ?? "stratum+tcp://seed.bitcoinefficient.com:3333"}
                </a>
                <small>{stratum?.reachable ? "Stratum live" : "Stratum status unavailable"} · Reported Hashcash capacity: {stratum?.poolHashrate ?? overview?.poolHashrate ?? "Over 210 TH/s"}</small>
              </div>
            </div>
          </section>

          <section className="panel network-panel" id="network">
            <div className="panel-heading">
              <div><span className="section-kicker">PEER-TO-PEER</span><h2>Network stats</h2></div>
              <span className="network-orbit" aria-hidden="true">◎</span>
            </div>
            <div className="network-stats">
              <div><span>Inbound peers</span><strong>{overview?.inboundConnections ?? "—"}</strong></div>
              <div><span>Outbound peers</span><strong>{overview?.outboundConnections ?? "—"}</strong></div>
              <div><span>Mempool</span><strong>{overview?.mempoolTransactions.toLocaleString("en-US") ?? "—"} <small>tx</small></strong></div>
              <div><span>Protocol</span><strong className="protocol-value">{overview?.clientVersion ?? "—"}</strong></div>
              <div><span>Public seed</span><strong className="protocol-value">{overview?.seedNode ?? "seed.bitcoinefficient.com"}</strong></div>
              <div><span>Stratum port</span><strong className="protocol-value">3333 / TCP</strong></div>
            </div>
          </section>
        </div>
      </div>

      <section className="index-banner">
        <div className="index-symbol">⌕</div>
        <div>
          <span className="section-kicker">ADDRESS EXPLORER</span>
          <strong>{overview?.addressIndex.height === null ? "Address index not started" : overview?.addressIndex.height !== undefined ? `Indexed through block ${overview.addressIndex.height.toLocaleString("en-US")}` : "Full address history"}</strong>
          <p>Address history is built locally from your node; the initial full-chain index may take time and disk space.</p>
        </div>
        <span className="index-chip">{overview?.addressIndex.blockCount ? "INDEXER ACTIVE" : "INDEXER SETUP REQUIRED"}</span>
      </section>
      <div className="chain-foot">
        <span>{overview ? `${overview.chain.toUpperCase()} NETWORK` : "BTCE MAINNET"}</span>
        <span>{overview ? `${(overview.verificationProgress * 100).toFixed(2)}% verified` : "Server-side RPC connection"}</span>
        <span>BTCE amounts · 5 decimal places</span>
      </div>
    </>
  );
}

function StatCard({ label, value, note, accent = false }: { label: string; value: string; note: string; accent?: boolean }) {
  return (
    <article className={`stat-card${accent ? " stat-card-accent" : ""}`}>
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{note}</small>
    </article>
  );
}

function LaneCount({ label, count, className }: { label: string; count?: number; className: string }) {
  return (
    <div className={`lane-count ${className}`}>
      <i />
      <span>{label}</span>
      <strong>{count ?? "—"}</strong>
    </div>
  );
}

function EmptyState({ loading, text }: { loading: boolean; text: string }) {
  return <div className="empty-state"><span className="empty-spinner" />{loading ? "Connecting to Bitcoin Efficient..." : text}</div>;
}

function lanePercent(overview: Overview | null, lane: "hashcash" | "post"): number {
  if (!overview) return 50;
  const total = overview.recentLaneCounts.hashcash + overview.recentLaneCounts.post;
  return total ? (overview.recentLaneCounts[lane] / total) * 100 : 0;
}
