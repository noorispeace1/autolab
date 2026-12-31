import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { StoreProvider } from "@/context/store-context";
import { QueryProvider } from "@/components/providers/query-provider";
import { ZoomGuard } from "@/components/providers/zoom-guard";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  minimumScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: "AutoLab | Smart Garage Parts & Motorcycle Accessories",
  description:
    "100% genuine motorcycle spare parts, riding accessories, lubricants, and tires with fast nationwide delivery across Bangladesh.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full scroll-smooth antialiased`}
    >
      <body className="min-h-dvh flex flex-col bg-[#F8FAFC] text-neutral-900 overflow-x-clip">
        <ZoomGuard />
        <QueryProvider>
          <StoreProvider>
            {children}
            <Toaster theme="light" richColors position="bottom-right" />
          </StoreProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
