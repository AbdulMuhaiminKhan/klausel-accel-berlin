import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Klausel · Contract red flags",
  description: "Find likely invalid clauses in German rental and job contracts before you sign. Powered by open models on Nebius Token Factory.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div className="wrap">
          <header className="top">
            <a className="brand" href="/">Klausel<span>.</span></a>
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
