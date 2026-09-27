import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";
import { ChurchProvider } from "@/components/church-provider";
import { ConfirmProvider } from "@/components/confirm-provider";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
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
        className={`${geistSans.variable} ${geistMono.variable} antialiased min-h-screen flex flex-col`}
      >
        <ChurchProvider>
          <ConfirmProvider>
            {children}
          </ConfirmProvider>
        </ChurchProvider>
        <Toaster theme="light" richColors position="top-center" closeButton />
      </body>
    </html>
  );
}
