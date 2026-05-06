import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Beach Pinball 🏄",
  description: "Surf's up! A beach-themed pinball game.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full">
      <body className="min-h-full flex flex-col bg-sky-400">{children}</body>
    </html>
  );
}
