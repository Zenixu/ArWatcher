import type { Metadata } from 'next';
import { LegalPage } from '@/components/marketing/LegalPage';

export const metadata: Metadata = {
  title: 'Kebijakan Privasi — ArWatcher',
  description:
    'Data apa yang dikumpulkan ArWatcher, untuk apa dipakai, dan berapa lama disimpan.',
};

/**
 * Public privacy policy. Required live before the Google OAuth app can be
 * published; keep it honest and in sync with what the code actually stores.
 *
 * @returns Rendered /privasi route.
 */
export default function PrivasiPage() {
  return (
    <LegalPage
      title="Kebijakan Privasi"
      updated="10 Desember 2026"
      intro="ArWatcher adalah aplikasi nonton bersama berbasis room yang dikelola secara pribadi. Halaman ini menjelaskan data apa yang kami kumpulkan, untuk apa data itu dipakai, dan berapa lama data itu disimpan. Kami tidak menjual data pengguna dan tidak menampilkan iklan."
      sections={[
        {
          heading: 'Data akun',
          body: (
            <>
              <p>
                Saat kamu mendaftar dengan email, kami menyimpan alamat email, nama tampilan, dan
                kata sandi dalam bentuk hash (bukan teks asli). Saat kamu masuk dengan Google, kami
                menerima alamat email, nama, dan foto profil dari akun Google kamu, lalu
                menyimpannya sebagai profil ArWatcher agar kamu bisa dikenali peserta room lain.
              </p>
              <p>
                Kami tidak menerima dan tidak menyimpan kata sandi Google kamu. Akses Google hanya
                dipakai untuk proses masuk (login), bukan untuk membaca email, drive, atau data
                Google lain.
              </p>
            </>
          ),
        },
        {
          heading: 'Cookie dan sesi',
          body: (
            <p>
              Kami memakai satu cookie sesi <span className="mono text-sm">httpOnly</span> agar
              kamu tetap masuk setelah login. Cookie ini tidak bisa dibaca JavaScript di browser
              dan tidak dipakai untuk iklan atau pelacakan lintas situs. Preferensi tampilan
              (tema, ukuran teks) disimpan di browser kamu sendiri.
            </p>
          ),
        },
        {
          heading: 'Data penggunaan room',
          body: (
            <p>
              Agar room berfungsi, kami menyimpan room yang kamu buat atau ikuti, pesan chat di
              dalam room, reaksi, antrean tonton, dan momen yang kamu tandai (termasuk catatan
              dan detik videonya). Data ini hanya terlihat oleh peserta room yang bersangkutan.
              Room publik tampil di dashboard pengguna lain sebatas judul dan statusnya; room
              privat hanya bisa dimasuki dengan kode room.
            </p>
          ),
        },
        {
          heading: 'Upload file lokal',
          body: (
            <p>
              Host dapat mengunggah file video (maksimal 3 GiB per file) dan subtitle untuk
              diputar bersama. File upload bersifat sementara: file dihapus otomatis saat room
              ditutup, saat media diganti, atau paling lama 3 jam setelah diunggah. Jangan
              mengunggah file yang tidak boleh dilihat peserta room, dan jangan menjadikan
              ArWatcher sebagai tempat penyimpanan atau cadangan file.
            </p>
          ),
        },
        {
          heading: 'Video YouTube',
          body: (
            <p>
              Video YouTube diputar melalui embed resmi YouTube. Saat video diputar, YouTube
              (Google) dapat menerima data teknis seperti alamat IP dan data pemutaran sesuai
              kebijakan privasi Google. Pilihan bahasa subtitle berlaku per pengguna dan tidak
              dibagikan ke peserta lain.
            </p>
          ),
        },
        {
          heading: 'Keamanan',
          body: (
            <p>
              Kata sandi disimpan sebagai hash, sesi memakai cookie httpOnly, dan akses room
              dibatasi oleh kode room serta keanggotaan. Meski begitu, ArWatcher berjalan di
              server pribadi dan tidak dapat menjamin keamanan setara layanan komersial besar.
              Gunakan kata sandi yang tidak dipakai di layanan penting lain.
            </p>
          ),
        },
        {
          heading: 'Hak kamu',
          body: (
            <p>
              Kamu dapat meminta penghapusan akun beserta data yang terkait, atau bertanya soal
              data yang kami simpan, melalui email{' '}
              <a
                href="mailto:aruthtale@gmail.com"
                className="font-semibold text-[var(--moment-text)] hover:underline"
              >
                aruthtale@gmail.com
              </a>
              . Permintaan akan kami proses secara manual secepat yang kami bisa.
            </p>
          ),
        },
        {
          heading: 'Perubahan kebijakan',
          body: (
            <p>
              Jika kebijakan ini berubah, versi terbaru akan diterbitkan di halaman ini dengan
              tanggal pembaruan yang baru. Perubahan besar akan diumumkan melalui aplikasi bila
              memungkinkan.
            </p>
          ),
        },
      ]}
    />
  );
}
