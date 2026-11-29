import type { Metadata, Viewport } from "next";
import "katex/dist/katex.min.css";
import "./globals.css";
import { APP_NAME, THEME_COOKIE } from "@/config/constants";
import { BASE } from "@/lib/url";
import localFont from "next/font/local";
import { cookies } from "next/headers";
import TopBar from "@/components/TopBar";

// Trois rôles : le texte et les chiffres (Geist), les titres (Bricolage Grotesque), les codes à recopier (Geist Mono).
// Polices incluses dans le projet (src/app/fonts, alphabet latin, licence OFL) : le lancement ne dépend plus de Google Fonts.
const texte = localFont({ src: "./fonts/geist.woff2", weight: "100 900", variable: "--nf-texte", display: "swap" });
const titre = localFont({ src: "./fonts/bricolage.woff2", weight: "700 800", variable: "--nf-titre", display: "swap" });
const code = localFont({ src: "./fonts/geist-mono.woff2", weight: "100 900", variable: "--nf-code", display: "swap" });

// Application installable (« Ajouter à l'écran d'accueil ») : manifeste + icônes PNG (Android) et apple-touch-icon (iPhone).
export const metadata: Metadata = {
  title: APP_NAME, description: "Révisions gamifiées entre amis", manifest: `${BASE}/manifest.webmanifest`,
  icons: { icon: `${BASE}/icon.svg`, apple: `${BASE}/apple-touch-icon.png` },
  appleWebApp: { capable: true, title: APP_NAME, statusBarStyle: "default" },
};
export const viewport: Viewport = {
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#f4f7fb" }, { media: "(prefers-color-scheme: dark)", color: "#181c21" }],
  colorScheme: "light dark", width: "device-width", initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // thème choisi avec le bouton du haut ; sans choix, celui du système (prefers-color-scheme)
  const theme = (await cookies()).get(THEME_COOKIE)?.value;
  return (
    <html lang="fr" data-theme={theme === "clair" || theme === "sombre" ? theme : undefined} className={`${texte.variable} ${titre.variable} ${code.variable}`}>
      <body className="font-sans antialiased">
        <TopBar />
        {children}
      </body>
    </html>
  );
}
