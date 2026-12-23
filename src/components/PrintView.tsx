import React from 'react';
import { Printer, X } from 'lucide-react';
import { SALES_CODE_META, SalesCode, SurveyRecord } from '../types/survey';
import { displayOccupation, formatDateID } from '../utils/surveyHelpers';

interface PrintViewProps {
  record: SurveyRecord;
  onClose: () => void;
}

export const PrintView: React.FC<PrintViewProps> = ({ record, onClose }) => {
  const codeMeta = record.kodeSales
    ? SALES_CODE_META[record.kodeSales as SalesCode]
    : null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-[#F7F4EC] print:static print:inset-auto print:bg-white">
      {/* Top Preview Controls (hidden when printing) */}
      <div className="no-print sticky top-0 z-10 flex flex-col gap-2.5 border-b border-[#DFD9C9] bg-white/95 px-4 py-3 pt-safe backdrop-blur-sm sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-6">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-[#1B2420]">
            Pratinjau Cetak A4/F4 — {record.namaLengkap}
          </p>
          <p className="text-xs text-[#4B5851]">
            Gunakan menu cetak perangkat untuk menyimpan sebagai PDF.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[42px] flex-1 sm:flex-initial items-center justify-center gap-2 rounded-xl bg-[#1B5E4A] px-4 text-xs font-semibold text-white hover:bg-[#144738] transition-colors whitespace-nowrap"
          >
            <Printer className="h-4 w-4 shrink-0" />
            Cetak / Simpan PDF
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#DFD9C9] bg-white px-3.5 text-xs font-medium text-[#1B2420] hover:bg-[#F7F4EC] transition-colors whitespace-nowrap"
          >
            <X className="h-4 w-4 shrink-0" />
            Tutup
          </button>
        </div>
      </div>

      {/* Printable A4 / F4 Sheet */}
      <div className="mx-auto my-4 sm:my-6 max-w-[210mm] px-3 sm:px-4 pb-safe print:my-0 print:px-0">
        <article className="print-sheet rounded-2xl border border-[#DFD9C9] bg-white p-5 sm:p-8 shadow-sm text-[#1B2420] space-y-5">
          {/* Kop Formulir */}
          <header className="border-b-2 border-[#1B5E4A] pb-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
              <div>
                <p className="text-[11px] font-semibold tracking-wider text-[#87621D]">
                  PEJUANG BAITULLAH
                </p>
                <h1 className="font-display mt-1 text-xl sm:text-2xl font-bold text-[#1B5E4A]">
                  FORMULIR SURVEI BAITULLAH
                </h1>
                <p className="text-xs text-[#4B5851]">
                  Pemetaan Impian, Minat, dan Kesiapan Umroh Masyarakat
                </p>
              </div>
              <div className="text-left sm:text-right text-xs text-[#4B5851] space-y-0.5 shrink-0">
                <p>
                  No. Form:{' '}
                  <span className="font-mono-num font-semibold text-[#1B2420]">
                    {record.noForm || '-'}
                  </span>
                </p>
                <p>
                  Tanggal:{' '}
                  <span className="font-mono-num font-medium text-[#1B2420]">
                    {formatDateID(record.tanggalSurvei)}
                  </span>
                </p>
                <p>
                  Petugas:{' '}
                  <span className="font-medium text-[#1B2420]">
                    {record.namaPetugas || '-'}
                  </span>
                </p>
              </div>
            </div>
          </header>

          {/* Bagian A */}
          <PrintSection title="Bagian A — Identitas Responden">
            <PrintRow label="Nama Lengkap" value={record.namaLengkap || '-'} />
            <PrintRow label="Alamat / Dusun / Desa" value={record.alamat || '-'} />
            <PrintRow label="Usia" value={record.usia || '-'} />
            <PrintRow label="No. WhatsApp" value={record.noWhatsapp || '-'} mono />
            <PrintRow label="Pekerjaan" value={displayOccupation(record)} />
          </PrintSection>

          {/* Bagian B */}
          <PrintSection title="Bagian B — Impian & Pengalaman Umroh (Situation)">
            <PrintRow label="Keinginan Umroh" value={record.keinginanUmroh || '-'} />
            <PrintRow label="Pengalaman Umroh" value={record.pengalamanUmroh || '-'} />
            <PrintRow label="Ingin Mengajak" value={record.inginMengajak || '-'} />
            <PrintRow label="Target Berangkat" value={record.targetBerangkat || '-'} />
          </PrintSection>

          {/* Bagian C */}
          <PrintSection title="Bagian C — Kendala & Kebutuhan (Problem)">
            <PrintRow
              label="Kendala Utama (Maks. 2)"
              value={
                record.kendalaUtama.length > 0
                  ? record.kendalaUtama
                      .map((k) =>
                        k === 'Lainnya' && record.kendalaLainnya
                          ? `Lainnya (${record.kendalaLainnya})`
                          : k
                      )
                      .join(', ')
                  : '-'
              }
            />
            <PrintRow
              label="Informasi Dibutuhkan"
              value={
                record.infoDibutuhkan.length > 0
                  ? record.infoDibutuhkan.join(', ')
                  : '-'
              }
            />
          </PrintSection>

          {/* Bagian D */}
          <PrintSection title="Bagian D — Prioritas & Dampak (Implication)">
            <PrintRow
              label="Pernah Merencanakan"
              value={record.pernahMerencanakan || '-'}
            />
            <PrintRow
              label="Alasan Belum Terwujud"
              value={record.alasanBelumTerwujud || '-'}
            />
            <PrintRow
              label="Pentingnya Merencanakan"
              value={record.pentingnyaMerencanakan || '-'}
            />
          </PrintSection>

          {/* Bagian E */}
          <PrintSection title="Bagian E — Solusi & Kesiapan (Need-Payoff)">
            <PrintRow
              label="Minat Pendampingan"
              value={record.minatPendampingan || '-'}
            />
            <PrintRow
              label="Minat Tabungan Resmi"
              value={record.minatTabungan || '-'}
            />
            <PrintRow
              label="Bersedia Info Paket & Jadwal"
              value={record.bersediaInfoPaket || '-'}
            />
          </PrintSection>

          {/* Persetujuan */}
          <PrintSection title="Persetujuan Tindak Lanjut Responden">
            <p className="text-xs text-[#4B5851] leading-relaxed">
              Status persetujuan:{' '}
              <strong className="text-[#1B2420]">
                {record.persetujuanTindakLanjut
                  ? 'Menyetujui penggunaan data untuk informasi resmi.'
                  : 'Belum / tidak memberikan persetujuan.'}
              </strong>{' '}
              Pendataan ini sukarela dan bukan kewajiban mendaftar.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-6 pt-2 text-xs">
              <div>
                <p className="text-[#4B5851]">Responden,</p>
                <div className="my-2 flex h-16 items-end">
                  {record.tandaTanganDataUrl ? (
                    <img
                      src={record.tandaTanganDataUrl}
                      alt="Tanda tangan responden"
                      className="max-h-14 object-contain"
                    />
                  ) : (
                    <span className="text-[10px] text-[#9BA09D] italic">
                      (Tanpa tanda tangan digital)
                    </span>
                  )}
                </div>
                <p className="border-t border-[#C7BFA9] pt-1 font-medium">
                  {record.namaKonfirmasi || record.namaLengkap || '__________________'}
                </p>
              </div>
              <div>
                <p className="text-[#4B5851]">Petugas Lapangan,</p>
                <div className="my-2 h-16" />
                <p className="border-t border-[#C7BFA9] pt-1 font-medium">
                  {record.namaPetugas || '__________________'}
                </p>
              </div>
            </div>
          </PrintSection>

          {/* Bagian F — Khusus Petugas */}
          <section className="rounded-xl border border-[#B58B3B]/50 bg-[#FBF6EA] p-4 space-y-2">
            <h2 className="text-xs font-bold uppercase tracking-wide text-[#705014]">
              Bagian F — Hasil Pemetaan Sales (Khusus Petugas)
            </h2>
            <p className="text-sm font-semibold text-[#1B2420]">
              {codeMeta ? codeMeta.label : 'Belum diberi Kode A–E'}
            </p>
            <p className="text-xs text-[#3F4B45] leading-relaxed whitespace-pre-wrap">
              <strong className="text-[#1B2420]">
                Catatan Obrolan / Momen Emosional / Titipan Doa:
              </strong>{' '}
              {record.catatanPetugas || '-'}
            </p>
          </section>

          <footer className="border-t border-[#EFEBE0] pt-3 text-center text-[10px] text-[#6B736E]">
            Dokumen resmi pemetaan masyarakat · Pejuang Baitullah · Data dijaga kerahasiaannya.
          </footer>
        </article>
      </div>
    </div>
  );
};

const PrintSection: React.FC<{ title: string; children: React.ReactNode }> = ({
  title,
  children,
}) => (
  <section className="space-y-1.5">
    <h2 className="border-b border-[#DFD9C9] pb-1 text-xs font-bold text-[#1B5E4A]">
      {title}
    </h2>
    <div className="space-y-1 pt-0.5">{children}</div>
  </section>
);

const PrintRow: React.FC<{ label: string; value: string; mono?: boolean }> = ({
  label,
  value,
  mono,
}) => (
  <div className="grid grid-cols-12 gap-2 text-xs leading-relaxed">
    <div className="col-span-5 text-[#4B5851] sm:col-span-4">{label}</div>
    <div
      className={`col-span-7 font-medium text-[#1B2420] sm:col-span-8 ${
        mono ? 'font-mono-num' : ''
      }`}
    >
      : {value}
    </div>
  </div>
);
