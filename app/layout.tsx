import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { clerkConfigured } from "@/lib/auth";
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
  const tree = (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
  // Only wrap in ClerkProvider when keys are configured, so the app builds and
  // boots without Clerk set up yet (auth turns on when you add the keys).
  return clerkConfigured ? <ClerkProvider>{tree}</ClerkProvider> : tree;
}
