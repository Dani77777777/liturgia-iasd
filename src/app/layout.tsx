import type { Metadata } from "next";
import { Atkinson_Hyperlegible, Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";
import { ConfirmProvider } from "@/components/confirm-provider";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Only the app uses it (globals.css), so the projection doesn't wait for it.
const atkinson = Atkinson_Hyperlegible({
  variable: "--font-atkinson",
  subsets: ["latin"],
  weight: ["400", "700"],
  preload: false,
});

export const metadata: Metadata = {
  title: "Liturgia IASD",
  description: "Sistema de Gestão de Liturgia",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-PT">
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${atkinson.variable} antialiased min-h-screen flex flex-col`}
      >
        <ConfirmProvider>
          {children}
        </ConfirmProvider>
        <Toaster theme="light" richColors position="top-center" closeButton mobileOffset={{ top: 16, bottom: "5.5rem" }} />
      </body>
    </html>
  );
}
