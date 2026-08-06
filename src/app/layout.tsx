import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DisputeFlow — AB Solutions",
  description: "Dispute & Compliance operations platform for AB Solutions.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
