import "./globals.css";
import type { ReactNode } from "react";
export const metadata = {
  title: "Twiggy Genie • Food ordering",
  description: "Find a meal that fits your preferences, review your cart and track your order.",
};
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
