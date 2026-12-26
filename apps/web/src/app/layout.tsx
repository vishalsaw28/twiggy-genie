import "./globals.css";
import type { ReactNode } from "react";
import { ServiceWorker } from "../components/service-worker";

export const viewport = { themeColor: "#153c34" };
export const metadata = {
  icons: { icon: "/icon-192.png", apple: "/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Twiggy Genie" },
  title: "Twiggy Genie • Food ordering",
  description: "Find a meal that fits your preferences, review your cart and track your order.",
};
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <ServiceWorker />
      </body>
    </html>
  );
}
