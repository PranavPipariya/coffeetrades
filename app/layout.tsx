import "./globals.css";
import type { Metadata } from "next";
import { AppProvider } from "@/app/components/app-provider";
import { WalletProvider } from "@/app/components/wagmi-provider";

export const metadata: Metadata = {
  title: "Coffe & Trades",
  description: "On-chain collateralized prediction market with swipe UX"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <WalletProvider>
          <AppProvider>{children}</AppProvider>
        </WalletProvider>
      </body>
    </html>
  );
}
