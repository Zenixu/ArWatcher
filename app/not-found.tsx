import Link from 'next/link';

/**
 * Branded catch-all 404 for unmatched routes, so a typo lands on a useful screen
 * instead of the bare Next.js not-found page.
 *
 * @returns Full-screen notice with dashboard and landing links.
 */
export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#0D1526] px-4 py-10 text-[#F4F6F8]">
      <div className="w-full max-w-md rounded-xl border border-[#26344D] bg-[#16233A] p-6 text-center">
        <p className="text-xs font-extrabold tracking-[0.18em] text-[#E5322D] uppercase">ArWatcher</p>
        <p className="mt-4 text-4xl font-extrabold tracking-tight">404</p>
        <h1 className="mt-2 text-xl font-extrabold tracking-tight">Halaman tidak ditemukan</h1>
        <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">
          Alamat ini tidak ada. Kalau kamu mencari room, buka dashboard lalu masukkan kode 6 karakter
          atau pilih room publik.
        </p>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Link
            href="/dashboard"
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[#E5322D] px-4 text-sm font-bold text-white hover:bg-[#C92A26]"
          >
            Ke Dashboard
          </Link>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[#26344D] bg-[#1E2E4A] px-4 text-sm font-bold hover:border-[#F4F6F8]/40"
          >
            Beranda
          </Link>
        </div>
      </div>
    </main>
  );
}
