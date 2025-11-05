import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Smart Resource Scheduler - CPU Process Scheduling Simulator",
  description: "AI-Enhanced CPU Process Scheduling Simulator with real-time visualization. Supports FCFS, SJF, Priority, Round Robin, and ML-Based algorithms.",
  keywords: ["CPU Scheduling", "Process Scheduling", "Operating Systems", "FCFS", "SJF", "Round Robin", "Priority Scheduling", "Simulation"],
  authors: [{ name: "OS Scheduler Team" }],
  openGraph: {
    title: "Smart Resource Scheduler",
    description: "AI-Enhanced CPU Process Scheduling Simulator",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Smart Resource Scheduler",
    description: "AI-Enhanced CPU Process Scheduling Simulator",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
      >
        {children}
        <Toaster />
      </body>
    </html>
  );
}
