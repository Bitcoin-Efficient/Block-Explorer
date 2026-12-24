"use client";

import Link from "next/link";
import { getMiningLane, formatTime, shortHash } from "@/lib/format";
import type { RpcBlock, RpcTransaction } from "@/lib/types";
import { useJson } from "./useJson";

export default function BlockDetails({ id }: { id: string }) {
  const { data: block, error, loading } = useJson<RpcBlock>(`/api/blocks/${encodeURIComponent(id)}`);

  if (loading) return <LoadingCard label="Loading block from the node..." />;
  if (error || !block) return <ErrorCard title="Block unavailable" message={error || "No block data was returned."} />;

  const lane = getMiningLane(block.version, block.height);
  const transactions = block.tx.filter((tx): tx is RpcTransaction => typeof tx !== "string");
  return (
    <section className="detail-page">
      <div className="breadcrumb"><Link href="/">Explorer</Link><span>/</span><span>Block</span></div>
      <div className="detail-title">
        <div className="detail-icon block-detail-icon">{lane === "PoST" ? "P" : "H"}</div>
        <div><span className="section-kicker">BLOCK {block.height.toLocaleString("en-US")}</span><h1>Block details</h1></div>
        <span className={`lane-pill ${lane.toLowerCase()}`}>{lane} lane</span>
      </div>
      <div className="panel detail-panel">
        <DetailRow label="Block hash" value={<HashValue value={block.hash} />} />
        <DetailRow label="Height" value={block.height.toLocaleString("en-US")} />
        <DetailRow label="Confirmations" value={block.confirmations > 0 ? block.confirmations.toLocaleString("en-US") : "Unconfirmed"} />
        <DetailRow label="Timestamp" value={formatTime(block.time)} />
        <DetailRow label="Transactions" value={transactions.length.toLocaleString("en-US")} />
        <DetailRow label="Difficulty" value={block.difficulty.toLocaleString("en-US", { maximumFractionDigits: 8 })} />
        <DetailRow label="Version" value={`${block.version} (${block.versionHex ?? "hex unavailable"})`} />
        <DetailRow label="Bits" value={block.bits} mono />
        {block.size !== undefined && <DetailRow label="Size" value={`${block.size.toLocaleString("en-US")} bytes`} />}
        {block.weight !== undefined && <DetailRow label="Weight" value={`${block.weight.toLocaleString("en-US")} WU`} />}
        {block.previousblockhash && <DetailRow label="Previous block" value={<Link className="text-link mono" href={`/block/${block.height - 1}`}>{shortHash(block.previousblockhash)}</Link>} />}
        {block.nextblockhash && <DetailRow label="Next block" value={<Link className="text-link mono" href={`/block/${block.height + 1}`}>{shortHash(block.nextblockhash)}</Link>} />}
      </div>
      <div className="panel detail-list-panel">
        <div className="panel-heading"><div><span className="section-kicker">BLOCK CONTENTS</span><h2>Transactions</h2></div><span className="panel-meta">{transactions.length.toLocaleString("en-US")} total</span></div>
        <div className="tx-list">
          {transactions.map((tx, index) => (
            <Link href={`/tx/${tx.txid}?blockHash=${encodeURIComponent(block.hash)}`} className="tx-row" key={tx.txid}>
              <span className="tx-number">{String(index + 1).padStart(2, "0")}</span>
              <span className="tx-main"><strong>{shortHash(tx.txid, 14, 12)}</strong><small>{tx.vin.length} input{tx.vin.length === 1 ? "" : "s"} · {tx.vout.length} output{tx.vout.length === 1 ? "" : "s"}</small></span>
              <span className="row-arrow">↗</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

export function DetailRow({ label, value, mono = false }: { label: string; value: React.ReactNode; mono?: boolean }) {
  return <div className="detail-row"><span>{label}</span><strong className={mono ? "mono" : ""}>{value}</strong></div>;
}

export function HashValue({ value }: { value: string }) {
  return <span className="hash-value mono" title={value}>{value}</span>;
}

export function LoadingCard({ label }: { label: string }) {
  return <div className="detail-page"><div className="panel state-panel"><span className="empty-spinner" />{label}</div></div>;
}

export function ErrorCard({ title, message }: { title: string; message: string }) {
  return <div className="detail-page"><div className="notice notice-error"><strong>{title}</strong><span>{message}</span></div></div>;
}
