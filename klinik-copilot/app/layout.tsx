import Link from "next/link";
import "./globals.css";

export const metadata = { title: "Klinik Copilot" };
const menu = ["dashboard", "jadwal", "asisten", "persetujuan", "pasien", "log"];

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>
        <nav>{menu.map((m) => <Link key={m} href={`/${m}`}>{m}</Link>)}</nav>
        <main>{children}</main>
      </body>
    </html>
  );
}
