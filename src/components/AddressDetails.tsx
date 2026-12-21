"use client";

import Link from "next/link";
import { formatBtce, formatTime, shortHash } from "@/lib/format";
import type { AddressHistory } from "@/lib/types";
import { ErrorCard, LoadingCard } from "./BlockDetails";
import { useJson } from "./useJson";

const unitsToBtce = (units: number) => units / 100_000;

export default function AddressDetails({ address }: { address: string }) {
  const { data, error, loading } = useJson<AddressHistory>(`/api/addresses/${encodeURIComponent(address)}`);
  if (loading) return <LoadingCard label="Loading address history..." />;
  if (error || !data) return <ErrorCard title="Address history unavailable" message={error || "No address data was returned."} />;

  const indexCaughtUp = data.indexedHeight >= data.currentHeight;
  return (
    <section className="detail-page">
      <div className="breadcrumb"><Link href="/">Explorer</Link><span>/</span><span>Address</span></div>
      <div className="detail-title">
        <div className="detail-icon address-detail-icon">◎</div>
        <div><span className="section-kicker">ADDRESS</span><h1>Address details</h1></div>
      </div>
      {!indexCaughtUp && (
        <div className="notice notice-warn">
          <strong>Address index is catching up.</strong>
          <span>Balance and history are indexed through block {data.indexedHeight.toLocaleString("en-US")} of {data.currentHeight.toLocaleString("en-US")}.</span>
        </div>
      )}
      <div className="panel detail-panel address-panel">
        <div className="address-full mono">{data.address}</div>
        <div className="address-balance">
          <span>Indexed balance</span>
          <strong>{formatBtce(unitsToBtce(data.balanceUnits))} <small>BTCE</small></strong>
        </div>
        <div className="address-totals">
          <div><span>Total received</span><strong>{formatBtce(unitsToBtce(data.receivedUnits))} BTCE</strong></div>
          <div><span>Total sent</span><strong>{formatBtce(unitsToBtce(data.spentUnits))} BTCE</strong></div>
          <div><span>Transactions</span><strong>{data.history.length.toLocaleString("en-US")} recent</strong></div>
        </div>
      </div>
      <div className="panel detail-list-panel">
        <div className="panel-heading"><div><span className="section-kicker">ADDRESS ACTIVITY</span><h2>Latest transactions</h2></div><span className="panel-meta">up to 50 shown</span></div>
        {data.history.length ? (
          <div className="tx-list">
            {data.history.map((item) => {
              const received = item.receivedUnits / 100_000;
              const spent = item.spentUnits / 100_000;
              const net = received - spent;
              return (
                <Link className="history-row" href={`/tx/${item.txid}`} key={item.txid}>
                  <span className={`history-indicator ${net >= 0 ? "received" : "sent"}`}>{net >= 0 ? "↓" : "↑"}</span>
                  <span className="tx-main"><strong>{shortHash(item.txid, 14, 12)}</strong><small>Block {item.height.toLocaleString("en-US")} · {formatTime(item.time)}</small></span>
                  <strong className={`history-amount ${net >= 0 ? "received" : "sent"}`}>{net > 0 ? "+" : ""}{formatBtce(net)} BTCE</strong>
                  <span className="row-arrow">↗</span>
                </Link>
              );
            })}
          </div>
        ) : <div className="empty-state">No address activity was found in the indexed chain.</div>}
      </div>
      <p className="unit-note">Address balances and history are derived from indexed, confirmed outputs. Unconfirmed activity is not included.</p>
    </section>
  );
}
