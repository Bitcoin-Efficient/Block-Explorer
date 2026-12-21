import type { Metadata } from "next";
import type { ReactNode } from "react";
import ExplorerFrame from "@/components/ExplorerFrame";
import "./globals.css";

export const metadata: Metadata = {
  title: "Bitcoin Efficient Explorer",
  description: "Explore Bitcoin Efficient blocks, transactions, addresses, mining, and network statistics.",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <ExplorerFrame>{children}</ExplorerFrame>
      </body>
    </html>
  );
}
