import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  title: 'SOS Pet · PaaS Comunitario de Búsqueda y Reencuentro de Mascotas',
  description:
    'Plataforma colaborativa con Geo-Fence de 2 km, privacidad de 300 m, avistamientos georreferenciados e IA-Match.',
  authors: [{ name: 'Jesc Lesther Farfán Franco', url: 'https://github.com/csejesc' }],
  creator: 'Jesc Lesther Farfán Franco',
};


export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
           <body className="min-h-full flex flex-col">
        <div className="flex-1">{children}</div>
        <footer className="border-t border-orange-200/70 bg-white/80 py-4 px-6 text-center text-xs text-neutral-500">
          Arquitectura &amp; Desarrollo Full-Stack por{' '}
          <a
            href="https://github.com/csejesc"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-neutral-800 hover:text-[#FF7A45]"
          >
            Jesc Lesther Farfán Franco
          </a>{' '}
          · Piloto académico en colaboración con UDLA
        </footer>
      </body>

    </html>
  );
}
