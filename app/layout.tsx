import "./globals.css";
import type { Metadata } from "next";
import Link from "next/link";
import Nav from "./_components/Nav";
import ThemeToggle from "./_components/ThemeToggle";
import { AccountMenu } from "./_components/Account";

export const metadata: Metadata = {
  title: "Klausel · Contract red flags",
  description: "Find likely invalid clauses in German rental, job and subscription contracts before you sign. Powered by open models on Nebius Token Factory.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem("klausel.theme");if(t)document.documentElement.dataset.theme=t}catch(e){}`,
          }}
        />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&family=Newsreader:ital,opsz,wght@0,6..72,400..700;1,6..72,400..600&display=swap"
        />
      </head>
      <body>
        <div className="wrap">
          <header className="top">
            <Link className="brand" href="/"><span className="dot" aria-hidden="true">§</span>Klausel</Link>
            <div className="navrow">
              <Nav />
              <AccountMenu />
              <ThemeToggle />
            </div>
          </header>
          {children}
        </div>
      </body>
    </html>
  );
}
