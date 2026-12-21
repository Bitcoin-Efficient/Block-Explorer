"use client";

import Link from "next/link";
import { formatBtce, formatTime, shortHash } from "@/lib/format";
import type { RpcTransaction } from "@/lib/types";
import { DetailRow, ErrorCard, HashValue, LoadingCard } from "./BlockDetails";
import { useJson } from "./useJson";

interface TransactionData extends RpcTransaction {
  indexedHeight: number | null;
}

export default function TransactionDetails({ txid }: { txid: string }) {
  const { data: transaction, error, loading } = useJson<TransactionData>(`/api/transactions/${encodeURIComponent(txid)}`);
  if (loading) return <LoadingCard label="Loading transaction from the node..." />;
  if (error || !transaction) return <ErrorCard title="Transaction unavailable" message={error || "No transaction data was returned."} />;

  const outputTotal = transaction.vout.reduce((total, output) => total + output.value, 0);
  const blockHeight = transaction.indexedHeight;
  return (
    <section className="detail-page">
      <div className="breadcrumb"><Link href="/">Explorer</Link><span>/</span><span>Transaction</span></div>
      <div className="detail-title">
        <div className="detail-icon tx-detail-icon">↗</div>
        <div><span className="section-kicker">TRANSACTION</span><h1>Transaction details</h1></div>
      </div>
      <div className="panel detail-panel">
        <DetailRow label="Transaction ID" value={<HashValue value={transaction.txid} />} />
        {transaction.blockhash && <DetailRow label="Block" value={<Link className="text-link mono" href={blockHeight !== null ? `/block/${blockHeight}` : `/block/${transaction.blockhash}`}>{blockHeight !== null ? `Block ${blockHeight.toLocaleString("en-US")}` : shortHash(transaction.blockhash)}</Link>} />}
        <DetailRow label="Confirmations" value={transaction.confirmations ? transaction.confirmations.toLocaleString("en-US") : "Unconfirmed"} />
        {(transaction.blocktime ?? transaction.time) && <DetailRow label="Timestamp" value={formatTime(transaction.blocktime ?? transaction.time!)} />}
        <DetailRow label="Version" value={transaction.version.toString()} />
        {transaction.size !== undefined && <DetailRow label="Size" value={`${transaction.size.toLocaleString("en-US")} bytes`} />}
        {transaction.weight !== undefined && <DetailRow label="Weight" value={`${transaction.weight.toLocaleString("en-US")} WU`} />}
        <DetailRow label="Lock time" value={transaction.locktime.toLocaleString("en-US")} />
      </div>
      <div className="io-grid">
        <section className="panel io-panel">
          <div className="panel-heading"><div><span className="section-kicker">SOURCES</span><h2>Inputs</h2></div><span className="panel-meta">{transaction.vin.length}</span></div>
          {transaction.vin.map((input, index) => (
            <div className="io-row" key={`${input.txid ?? "coinbase"}-${input.vout ?? index}`}>
              <span className="io-index">{String(index + 1).padStart(2, "0")}</span>
              <span className="io-detail">
                {input.txid ? <><Link className="text-link mono" href={`/tx/${input.txid}`}>{shortHash(input.txid)}</Link><small>Output {input.vout}</small></> : <><strong>Coinbase reward</strong><small className="mono">{input.coinbase?.slice(0, 30) ?? "Coinbase input"}</small></>}
              </span>
            </div>
          ))}
        </section>
        <section className="panel io-panel">
          <div className="panel-heading"><div><span className="section-kicker">DESTINATIONS</span><h2>Outputs</h2></div><strong className="io-total">{formatBtce(outputTotal)} BTCE</strong></div>
          {transaction.vout.map((output) => {
            const address = output.scriptPubKey.address ?? output.scriptPubKey.addresses?.[0];
            return (
              <div className="io-row" key={output.n}>
                <span className="io-index">{String(output.n + 1).padStart(2, "0")}</span>
                <span className="io-detail">
                  {address ? <Link className="text-link mono" href={`/address/${encodeURIComponent(address)}`}>{shortHash(address, 12, 8)}</Link> : <strong>{output.scriptPubKey.type ?? "Unspendable / non-address output"}</strong>}
                  <small>Output {output.n}</small>
                </span>
                <strong className="io-amount">{formatBtce(output.value)} <small>BTCE</small></strong>
              </div>
            );
          })}
        </section>
      </div>
      <p className="unit-note">Amounts are Bitcoin Efficient (BTCE), displayed to five decimal places.</p>
    </section>
  );
}
