"use client";

import { useParams } from "next/navigation";
import AddressDetails from "@/components/AddressDetails";

export default function AddressPage() {
  const { address } = useParams<{ address: string }>();
  return <AddressDetails address={address} />;
}
