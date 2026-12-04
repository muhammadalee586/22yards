import type { Metadata } from "next";
import { Plus_Jakarta_Sans, Barlow_Condensed } from "next/font/google";
import Providers from '@/providers/ThemeProviderProvider';
import Navbar from '@/components/Navbar';
import ToastContainer from '@/components/ui/ToastContainer';
import UndoBar from '@/components/ui/UndoBar';
import './globals.css';

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const barlowCondensed = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-barlow-condensed",
  display: "swap",
});

export const metadata: Metadata = {
  title: "22 Yards | The Floodlight Crease — Indoor Cricket Booking",
  description: "Lock certified indoor cricket bays with live daylight, dusk, and floodlight availability.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${plusJakartaSans.variable} ${barlowCondensed.variable}`}
      suppressHydrationWarning
    >
      <body className="bg-studio-ground text-studio-ink antialiased transition-colors duration-200 min-h-screen flex flex-col">
        <Providers>
          <Navbar />
          <ToastContainer />
          <UndoBar />
          <main className="flex-grow">
            {children}
          </main>
        </Providers>
      </body>
    </html>
  );
}
