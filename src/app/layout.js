import { Inter } from "next/font/google";
import "../styles/globals.css";
import "../styles/auth.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata = {
  title: "Sistem Perizinan Keluar Area | PT Pupuk Kujang",
  description: "Portal Sistem Perizinan Keluar Area Karyawan PT Pupuk Kujang Cikampek",
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
  icons: {
    icon: "/pupuk-kujang-cikampek-seeklogo.png",
  },
};

// [PANDUAN:ENTRY-POINT] Mengonfigurasi font, viewport aksesibel, metadata, serta skrip inisialisasi tema gelap/terang pada root layout Next.js.
export default function RootLayout({ children }) {
  return (
    <html lang="id" className={inter.variable} suppressHydrationWarning>
      <head>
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
