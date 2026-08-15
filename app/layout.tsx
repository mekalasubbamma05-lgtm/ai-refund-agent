import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Refund Desk — AI Customer Support Agent",
  description:
    "An AI agent that reviews e-commerce refund requests against policy and either approves or denies them, with a live reasoning trace.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
