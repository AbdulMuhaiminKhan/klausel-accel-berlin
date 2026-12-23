import "./globals.css";
import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import Link from "next/link";
import Nav from "./_components/Nav";
import ThemeToggle from "./_components/ThemeToggle";
import { AccountMenu } from "./_components/Account";

// Both fonts are served from our own domain, so opening the page sends nothing to a font host.
const sans = localFont({
  src: "./fonts/anek-latin.woff2",
  weight: "100 800",
  variable: "--font-sans",
  declarations: [{ prop: "font-stretch", value: "75% 125%" }],
});
const contract = localFont({
  src: [
    { path: "./fonts/stix-two-text.woff2", weight: "400 700", style: "normal" },
    { path: "./fonts/stix-two-text-italic.woff2", weight: "400 700", style: "italic" },
  ],
  variable: "--font-contract",
});

const title = "Klausel: check a German contract before you sign";
const description = "Find likely invalid clauses in German rental, job and subscription contracts before you sign. Powered by open models on Nebius Token Factory.";

export const metadata: Metadata = {
  metadataBase: new URL("https://klausel.vercel.app"),
  title,
  description,
  openGraph: { title, description, url: "/", siteName: "Klausel", type: "website" },
  twitter: { card: "summary_large_image", title, description },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#a9d6b5" },
    { media: "(prefers-color-scheme: dark)", color: "#1a4030" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${contract.variable}`} suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem("klausel.theme");if(t)document.documentElement.dataset.theme=t}catch(e){}`,
          }}
        />
      </head>
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <header className="top">
          <div className="wrap">
            <Link className="brand" href="/">
              Klausel
            </Link>
            <Nav />
            <div className="tools">
              <AccountMenu />
              <ThemeToggle />
            </div>
          </div>
        </header>
        <div id="main">{children}</div>
        <footer className="foot">
          <div className="wrap">
            <p>
              Klausel gives orientation, not legal advice. Before you act, check with a tenants’ association (Mieterverein), a
              trade union, a consumer advice centre (Verbraucherzentrale) or a lawyer.
            </p>
            <p>Built by Abdul Muhaimin Khan for Accel AI Innovate Berlin.</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
