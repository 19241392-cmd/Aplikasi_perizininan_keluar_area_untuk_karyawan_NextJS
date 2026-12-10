import { Inter } from "next/font/google";
import "../styles/globals.css";
import "../styles/style.css";
import "../styles/auth.css";
import "../styles/mobile.css";
import "../styles/motion.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export const metadata = {
  title: "Sistem Perizinan Keluar Area | PT Pupuk Kujang",
  description: "Portal Sistem Perizinan Keluar Area Karyawan PT Pupuk Kujang Cikampek",
  icons: {
    icon: "/pupuk-kujang-cikampek-seeklogo.png",
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="id" className={inter.variable} suppressHydrationWarning>
      <head>
        <meta httpEquiv="Cache-Control" content="no-cache, no-store, must-revalidate" />
        <meta httpEquiv="Pragma" content="no-cache" />
        <meta httpEquiv="Expires" content="0" />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function () {
  try {
    if (localStorage.getItem('kujang_theme') === 'dark') {
      document.documentElement.classList.add('theme-dark');
      document.addEventListener('DOMContentLoaded', function () {
        if (document.body) document.body.classList.add('theme-dark');
      });
    }
  } catch (e) {}
})();`,
          }}
        />
      </head>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
