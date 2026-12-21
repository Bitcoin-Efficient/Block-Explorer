"use client";

import { useParams } from "next/navigation";
import TransactionDetails from "@/components/TransactionDetails";

export default function TransactionPage() {
  const { txid } = useParams<{ txid: string }>();
  return <TransactionDetails txid={txid} />;
}
