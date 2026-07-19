import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "The Alignment Engine",
  description: "A mirror. Not a verdict.",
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
