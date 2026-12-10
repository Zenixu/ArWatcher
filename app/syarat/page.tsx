import type { Metadata } from 'next';
import { LegalPage } from '@/components/marketing/LegalPage';

export const metadata: Metadata = {
  title: 'Syarat Layanan — ArWatcher',
  description: 'Aturan penggunaan ArWatcher: tanggung jawab konten, upload sementara, dan ketersediaan layanan.',
};

/**
 * Public terms of service. Required live before the Google OAuth app can be
 * published; keep it aligned with the privacy policy and actual behaviour.
 *
 * @returns Rendered /syarat route.
 */
export default function SyaratPage() {
  return (
    <LegalPage
      title="Syarat Layanan"
      updated="10 Desember 2026"
      intro="Dengan memakai ArWatcher, kamu menyetujui syarat berikut. ArWatcher adalah layanan nonton bersama berbasis room yang dikelola secara pribadi, bukan layanan streaming komersial."
      sections={[
        {
          heading: 'Layanan',
          body: (
            <p>
              ArWatcher memungkinkan sekelompok pengguna menonton video yang sama secara sinkron di
              dalam room, dengan kontrol playback oleh host, chat, reaksi, dan penanda momen.
              Video berasal dari YouTube atau file yang diunggah host; ArWatcher tidak menyediakan
              katalog film sendiri.
            </p>
          ),
        },
        {
          heading: 'Akun',
          body: (
            <p>
              Kamu bertanggung jawab menjaga keamanan akun dan kata sandimu, serta atas aktivitas
              yang terjadi melalui akunmu. Gunakan alamat email yang benar agar pemulihan akun
              dapat dilakukan. Akun demo, bila disediakan pengelola untuk keperluan mencoba, hanya
              untuk pengujian — jangan menyimpan data penting di akun demo karena isinya dapat
              dihapus atau diatur ulang sewaktu-waktu.
            </p>
          ),
        },
        {
          heading: 'Tanggung jawab konten',
          body: (
            <>
              <p>
                Kamu bertanggung jawab penuh atas konten yang kamu unggah, tautkan, atau bagikan
                di room, termasuk memastikan kamu berhak menayangkannya kepada peserta room.
                Gunakan hanya sumber video yang legal dan memiliki izin penayangan.
              </p>
              <p>Dilarang memakai ArWatcher untuk:</p>
              <ul className="list-disc space-y-1 pl-5">
                <li>Konten yang melanggar hukum atau hak cipta pihak lain.</li>
                <li>Mengganggu, melecehkan, atau merugikan pengguna lain.</li>
                <li>
                  Mencoba mengakses room, akun, atau sistem tanpa izin, termasuk menebak kode room
                  secara massal.
                </li>
                <li>Menyalahgunakan layanan hingga mengganggu ketersediaannya bagi pengguna lain.</li>
              </ul>
            </>
          ),
        },
        {
          heading: 'Upload bersifat sementara',
          body: (
            <p>
              File yang diunggah (maksimal 3 GiB per file) dihapus otomatis saat room ditutup,
              saat media diganti, atau paling lama 3 jam setelah diunggah. ArWatcher bukan layanan
              penyimpanan: file yang terhapus tidak dapat dipulihkan, jadi simpan salinan aslinya
              di tempatmu sendiri.
            </p>
          ),
        },
        {
          heading: 'Ketersediaan layanan',
          body: (
            <p>
              ArWatcher berjalan di server pribadi dan disediakan apa adanya, tanpa jaminan
              ketersediaan (uptime), kecepatan, atau bebas gangguan. Layanan dapat berhenti,
              berubah, atau dihentikan sewaktu-waktu, termasuk room dan data di dalamnya.
            </p>
          ),
        },
        {
          heading: 'Penindakan',
          body: (
            <p>
              Host dapat membisukan chat, mengeluarkan peserta, atau menutup room yang dikelolanya.
              Pengelola dapat menutup room atau menonaktifkan akun yang melanggar syarat ini tanpa
              pemberitahuan terlebih dahulu bila pelanggarannya jelas.
            </p>
          ),
        },
        {
          heading: 'Privasi',
          body: (
            <p>
              Cara kami menangani data dijelaskan di{' '}
              <a href="/privasi" className="font-semibold text-[var(--moment-text)] hover:underline">
                Kebijakan Privasi
              </a>
              , yang merupakan bagian dari syarat ini.
            </p>
          ),
        },
        {
          heading: 'Perubahan syarat',
          body: (
            <p>
              Syarat ini dapat berubah. Versi terbaru diterbitkan di halaman ini dengan tanggal
              pembaruan yang baru, dan penggunaan layanan setelah perubahan berarti kamu menyetujui
              versi terbaru.
            </p>
          ),
        },
        {
          heading: 'Kontak',
          body: (
            <p>
              Pertanyaan soal syarat ini dapat dikirim ke{' '}
              <a
                href="mailto:aruthtale@gmail.com"
                className="font-semibold text-[var(--moment-text)] hover:underline"
              >
                aruthtale@gmail.com
              </a>
              .
            </p>
          ),
        },
      ]}
    />
  );
}
