export type AgeGroup = string;

export type OccupationOption =
  | 'Petani'
  | 'Pedagang'
  | 'PNS/ASN'
  | 'Karyawan'
  | 'Wiraswasta'
  | 'Guru/Pengajar'
  | 'IRT'
  | 'Lainnya';

export type UmrohDesire =
  | 'Sangat ingin'
  | 'Ingin, masih menimbang'
  | 'Belum terpikir dalam waktu dekat';

export type UmrohExperience =
  | 'Belum pernah'
  | 'Sudah pernah 1 kali'
  | 'Sudah pernah lebih dari 1 kali';

export type CompanionTarget =
  | 'Berangkat sendiri'
  | 'Pasangan (suami/istri)'
  | 'Orang tua'
  | 'Anak & keluarga'
  | 'Rombongan / majelis';

export type TimeTarget =
  | '<= 6 bulan'
  | '1 tahun'
  | '2–3 tahun'
  | '> 3 tahun'
  | 'Belum ada target waktu';

export type PlanningHistory =
  | 'Sudah pernah menabung khusus'
  | 'Baru sebatas niat & rencana'
  | 'Belum pernah merencanakan';

export type UrgencyLevel =
  | 'Sangat penting'
  | 'Cukup penting'
  | 'Belum terlalu mendesak';

export type InterestLevel =
  | 'Sangat berminat'
  | 'Ingin tahu dulu'
  | 'Belum berminat';

export type ContactConsent = 'Ya, bersedia' | 'Nanti saja / belum bersedia';

export type SalesCode = 'A' | 'B' | 'C' | 'D' | 'E';

export type SyncStatus = 'local' | 'synced' | 'error';

export interface SurveyRecord {
  id: string;
  isDummy?: boolean;
  createdAt: string;
  updatedAt: string;
  syncStatus: SyncStatus;
  syncedAt?: string;
  lastSyncError?: string;

  // Header metadata
  tanggalSurvei: string; // YYYY-MM-DD
  noForm: string;
  namaPetugas: string;

  // Bagian A — Identitas Responden
  namaLengkap: string;
  alamat: string;
  usia: AgeGroup | '';
  noWhatsapp: string; // formatted 62...
  pekerjaan: OccupationOption | '';
  pekerjaanLainnya: string;

  // Bagian B — Impian & Pengalaman Umroh (Situation)
  keinginanUmroh: UmrohDesire | '';
  pengalamanUmroh: UmrohExperience | '';
  inginMengajak: CompanionTarget | '';
  targetBerangkat: TimeTarget | '';

  // Bagian C — Kendala & Kebutuhan (Problem)
  kendalaUtama: string[]; // maks 2
  kendalaLainnya: string;
  infoDibutuhkan: string[]; // maks 2

  // Bagian D — Prioritas & Dampak (Implication)
  pernahMerencanakan: PlanningHistory | '';
  alasanBelumTerwujud: string;
  pentingnyaMerencanakan: UrgencyLevel | '';

  // Bagian E — Solusi & Kesiapan (Need-Payoff)
  minatPendampingan: InterestLevel | '';
  minatTabungan: InterestLevel | '';
  bersediaInfoPaket: ContactConsent | '';

  // Persetujuan Tindak Lanjut
  persetujuanTindakLanjut: boolean;
  namaKonfirmasi: string;
  tandaTanganDataUrl: string; // optional PNG data URL

  // Bagian F — Hasil Pemetaan Sales (Khusus Petugas)
  kodeSales: SalesCode | '';
  kodeDisarankan?: SalesCode | '';
  catatanPetugas: string;
}

export interface WebhookConfig {
  url: string;
  token: string;
  autoSync: boolean;
  defaultPetugas: string;
  recapWaNumber?: string;
}

export type WaTemplates = Record<SalesCode, string>;

export const DEFAULT_WA_TEMPLATES: WaTemplates = {
  A: `Assalamu'alaikum warahmatullahi wabarakatuh, Bapak/Ibu {nama}.\n\nPerkenalkan kembali, saya {petugas} dari Pejuang Baitullah. Terima kasih atas waktu silaturahmi dan kesediaannya mengisi Survei Baitullah.\n\nMenindaklanjuti rencana umroh Bapak/Ibu{mengajak}{target}, izin kami membagikan informasi resmi paket dan jadwal keberangkatan terdekat yang amanah dan nyaman.\n\nKira-kira jadwal bulan apa yang paling sesuai agar kami kirimkan rinciannya?\n\nSemoga Allah mudahkan setiap langkah menuju Baitullah. Wassalamu'alaikum warahmatullahi wabarakatuh.`,
  B: `Assalamu'alaikum warahmatullahi wabarakatuh, Bapak/Ibu {nama}.\n\nSaya {petugas} dari Pejuang Baitullah. Terima kasih sudah berbagi niat baik dan cerita impian umrohnya pada Survei Baitullah.\n\nAgar rencana umroh{mengajak}{target} bisa terwujud dengan tenang, kami siap membantu membuatkan simulasi perencanaan sederhana yang ringan dan realistis sesuai kemampuan keluarga.\n\nApakah Bapak/Ibu berkenan jika kami kirimkan gambaran simulasinya?\n\nBarakallahu fiikum, wassalamu'alaikum warahmatullahi wabarakatuh.`,
  C: `Assalamu'alaikum warahmatullahi wabarakatuh, Bapak/Ibu {nama}.\n\nSaya {petugas} dari Pejuang Baitullah. Terima kasih banyak atas kehangatan silaturahminya saat Survei Baitullah.\n\nMenyambung obrolan mengenai persiapan dana umroh, izin kami membagikan informasi Program Tabungan Umroh Resmi perusahaan yang transparan, aman, dan bisa dimulai secara bertahap tanpa memberatkan.\n\nJika Bapak/Ibu berkenan melihat ketentuannya, insyaAllah kami kirimkan ringkasannya ya.\n\nWassalamu'alaikum warahmatullahi wabarakatuh.`,
  D: `Assalamu'alaikum warahmatullahi wabarakatuh, Bapak/Ibu {nama}.\n\nSaya {petugas} dari Pejuang Baitullah. Terima kasih atas waktu dan doa baiknya dalam kegiatan Survei Baitullah.\n\nTidak mengapa jika saat ini masih dalam tahap menimbang dan mempersiapkan niat. Sesekali izin kami berbagi panduan ringan seputar persiapan umroh, tips menata niat, dan informasi resmi agar bermanfaat saat waktunya tiba.\n\nSemoga Allah lapangkan rezeki dan kesehatan Bapak/Ibu sekeluarga. Wassalamu'alaikum warahmatullahi wabarakatuh.`,
  E: `Assalamu'alaikum warahmatullahi wabarakatuh, Bapak/Ibu {nama}.\n\nSaya {petugas} dari Pejuang Baitullah. Terima kasih sebesar-besarnya atas keramahan dan waktu yang telah Bapak/Ibu luangkan untuk berdiskusi singkat bersama kami.\n\nKami mendoakan semoga Bapak/Ibu sekeluarga senantiasa diberi kesehatan, keberkahan rezeki, ketenangan hati, serta kelak diundang Allah menuju Baitullah pada waktu terbaik-Nya.\n\nMohon maaf apabila ada kata yang kurang berkenan. Wassalamu'alaikum warahmatullahi wabarakatuh.`,
};

export const DEFAULT_PETUGAS = 'Ust. Fitra M Huda, S. Sos.';

export const AGE_OPTIONS: AgeGroup[] = Array.from(
  { length: 100 },
  (_, i) => `${i + 1} th`
);

export const OCCUPATION_OPTIONS: OccupationOption[] = [
  'Petani',
  'Pedagang',
  'PNS/ASN',
  'Karyawan',
  'Wiraswasta',
  'Guru/Pengajar',
  'IRT',
  'Lainnya',
];

export const UMROH_DESIRE_OPTIONS: UmrohDesire[] = [
  'Sangat ingin',
  'Ingin, masih menimbang',
  'Belum terpikir dalam waktu dekat',
];

export const UMROH_EXPERIENCE_OPTIONS: UmrohExperience[] = [
  'Belum pernah',
  'Sudah pernah 1 kali',
  'Sudah pernah lebih dari 1 kali',
];

export const COMPANION_OPTIONS: CompanionTarget[] = [
  'Berangkat sendiri',
  'Pasangan (suami/istri)',
  'Orang tua',
  'Anak & keluarga',
  'Rombongan / majelis',
];

export const TIME_TARGET_OPTIONS: TimeTarget[] = [
  '<= 6 bulan',
  '1 tahun',
  '2–3 tahun',
  '> 3 tahun',
  'Belum ada target waktu',
];

export const OBSTACLE_OPTIONS: string[] = [
  'Biaya belum mencukupi',
  'Belum tahu cara mengatur tabungan',
  'Bingung memilih travel yang amanah',
  'Waktu kerja / keluarga belum memungkinkan',
  'Kendala usia / kesehatan',
  'Lainnya',
];

export const INFO_NEEDED_OPTIONS: string[] = [
  'Rincian biaya & jadwal keberangkatan',
  'Program tabungan umroh resmi',
  'Legalitas & fasilitas travel',
  'Persyaratan dokumen (paspor/vaksin)',
  'Panduan persiapan & manasik umroh',
];

export const PLANNING_HISTORY_OPTIONS: PlanningHistory[] = [
  'Sudah pernah menabung khusus',
  'Baru sebatas niat & rencana',
  'Belum pernah merencanakan',
];

export const URGENCY_OPTIONS: UrgencyLevel[] = [
  'Sangat penting',
  'Cukup penting',
  'Belum terlalu mendesak',
];

export const INTEREST_OPTIONS: InterestLevel[] = [
  'Sangat berminat',
  'Ingin tahu dulu',
  'Belum berminat',
];

export const CONSENT_OPTIONS: ContactConsent[] = [
  'Ya, bersedia',
  'Nanti saja / belum bersedia',
];

export const SALES_CODE_META: Record<
  SalesCode,
  {
    label: string;
    shortTitle: string;
    description: string;
    followUpHint: string;
    accentClass: string;
    textClass: string;
    dotColor: string;
  }
> = {
  A: {
    label: 'Kode A — Siap Berangkat / Prioritas Utama',
    shortTitle: 'Siap Berangkat',
    description: 'Target <= 6–12 bulan, sangat berminat & bersedia info paket/jadwal.',
    followUpHint: 'Kirim brosur paket, jadwal terdekat, & tawarkan konsultasi kursi.',
    accentClass: 'bg-[#E6F4EC] border-[#1B5E4A]/30',
    textClass: 'text-[#1B5E4A]',
    dotColor: '#1B5E4A',
  },
  B: {
    label: 'Kode B — Potensi Terencana (1–2 Tahun)',
    shortTitle: 'Perencanaan',
    description: 'Niat kuat namun butuh simulasi rencana keberangkatan & pendampingan.',
    followUpHint: 'Kirim simulasi perencanaan biaya & jadwal sesuai target waktu.',
    accentClass: 'bg-[#FBF6EA] border-[#B58B3B]/40',
    textClass: 'text-[#87621D]',
    dotColor: '#B58B3B',
  },
  C: {
    label: 'Kode C — Minat Tabungan Resmi',
    shortTitle: 'Tabungan Resmi',
    description: 'Kendala biaya utama, terbuka pada program tabungan resmi perusahaan.',
    followUpHint: 'Kirim info skema tabungan ringan & mekanisme legalitas resmi.',
    accentClass: 'bg-[#EEF3F0] border-[#4F6D5A]/35',
    textClass: 'text-[#395443]',
    dotColor: '#4F6D5A',
  },
  D: {
    label: 'Kode D — Edukasi & Pemupuk Niat',
    shortTitle: 'Edukasi Ringan',
    description: 'Masih menimbang atau target > 3 tahun; perlu sapaan & edukasi berkala.',
    followUpHint: 'Bagikan bacaan persiapan umroh, kisah inspiratif, & doa kebaikan.',
    accentClass: 'bg-[#F4F1EA] border-[#8A8170]/30',
    textClass: 'text-[#5C5446]',
    dotColor: '#8A8170',
  },
  E: {
    label: 'Kode E — Silaturahmi & Titipan Doa',
    shortTitle: 'Silaturahmi',
    description: 'Belum berencana dalam waktu dekat atau belum bersedia dihubungi terkait paket.',
    followUpHint: 'Ucapkan terima kasih atas waktunya & kirim doa terbaik.',
    accentClass: 'bg-[#F6F5F2] border-[#B5B0A6]/40',
    textClass: 'text-[#5E5B55]',
    dotColor: '#9C968B',
  },
};

export const BANNER_IMAGE_PATH =
  '/src/assets/images/baitullah_courtyard_dawn_1798036209854.jpg';

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createEmptyRecord(defaultPetugas = DEFAULT_PETUGAS): SurveyRecord {
  const now = new Date().toISOString();
  return {
    id: `sb-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: now,
    updatedAt: now,
    syncStatus: 'local',
    tanggalSurvei: getTodayISO(),
    noForm: '',
    namaPetugas: defaultPetugas,
    namaLengkap: '',
    alamat: '',
    usia: '',
    noWhatsapp: '',
    pekerjaan: '',
    pekerjaanLainnya: '',
    keinginanUmroh: '',
    pengalamanUmroh: '',
    inginMengajak: '',
    targetBerangkat: '',
    kendalaUtama: [],
    kendalaLainnya: '',
    infoDibutuhkan: [],
    pernahMerencanakan: '',
    alasanBelumTerwujud: '',
    pentingnyaMerencanakan: '',
    minatPendampingan: '',
    minatTabungan: '',
    bersediaInfoPaket: '',
    persetujuanTindakLanjut: false,
    namaKonfirmasi: '',
    tandaTanganDataUrl: '',
    kodeSales: '',
    kodeDisarankan: '',
    catatanPetugas: '',
  };
}
