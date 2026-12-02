import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Klausel · Contract red flags",
  description: "Find likely invalid clauses in German rental, job and subscription contracts before you sign. Powered by open models on Nebius Token Factory.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap"
        />
      </head>
      <body>
        <div className="wrap">
          <header className="top">
            <a className="brand" href="/"><span className="dot" aria-hidden="true" />Klausel</a>
            <nav>
              <a href="/">Check a contract</a>
              <a href="/eval">How we measured</a>
            </nav>
          </header>
          {children}
        </div>
      </body>
    </html>
  );
}
