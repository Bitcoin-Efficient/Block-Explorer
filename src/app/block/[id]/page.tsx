"use client";

import { useParams } from "next/navigation";
import BlockDetails from "@/components/BlockDetails";

export default function BlockPage() {
  const { id } = useParams<{ id: string }>();
  return <BlockDetails id={id} />;
}
