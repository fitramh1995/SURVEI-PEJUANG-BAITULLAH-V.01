import {
  DEFAULT_WA_TEMPLATES,
  SALES_CODE_META,
  SalesCode,
  SurveyRecord,
  WaTemplates,
  WebhookConfig,
} from '../types/survey';

/**
 * Format Indonesian phone numbers automatically to 62... format.
 */
export function formatWhatsapp62(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('62')) {
    return digits;
  }
  if (digits.startsWith('0')) {
    return '62' + digits.slice(1);
  }
  if (digits.startsWith('8')) {
    return '62' + digits;
  }
  return digits;
}

export function formatDateID(isoDate: string): string {
  if (!isoDate) return '-';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const months = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
  ];
  const monthIdx = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  if (Number.isNaN(monthIdx) || Number.isNaN(day) || !months[monthIdx]) {
    return isoDate;
  }
  return `${day} ${months[monthIdx]} ${parts[0]}`;
}

export function displayOccupation(record: SurveyRecord): string {
  if (!record.pekerjaan) return '-';
  if (record.pekerjaan === 'Lainnya' && record.pekerjaanLainnya.trim()) {
    return `Lainnya (${record.pekerjaanLainnya.trim()})`;
  }
  return record.pekerjaan;
}

/**
 * Optional heuristic recommendation for Sales Code A–E based on sections B–E.
 * Field officer always retains final manual override control.
 */
export function suggestSalesCode(record: SurveyRecord): {
  code: SalesCode;
  reason: string;
} {
  const bersedia = record.bersediaInfoPaket === 'Ya, bersedia';
  const tidakBersedia =
    record.bersediaInfoPaket === 'Nanti saja / belum bersedia';
  const ingin = record.keinginanUmroh;
  const target = record.targetBerangkat;
  const pendampingan = record.minatPendampingan;
  const tabungan = record.minatTabungan;
  const penting = record.pentingnyaMerencanakan;
  const kendalaBiaya = record.kendalaUtama.some((k) =>
    k.toLowerCase().includes('biaya') || k.toLowerCase().includes('tabungan')
  );

  // Code E: low readiness / declined follow-up
  if (
    tidakBersedia &&
    (ingin === 'Belum terpikir dalam waktu dekat' ||
      pendampingan === 'Belum berminat')
  ) {
    return {
      code: 'E',
      reason:
        'Responden belum terpikir berangkat dalam waktu dekat atau belum bersedia menerima tindak lanjut.',
    };
  }

  // Code A: hot lead
  if (
    bersedia &&
    ingin === 'Sangat ingin' &&
    (target === '<= 6 bulan' || target === '1 tahun') &&
    (pendampingan === 'Sangat berminat' ||
      record.pernahMerencanakan === 'Sudah pernah menabung khusus')
  ) {
    return {
      code: 'A',
      reason:
        'Keinginan sangat kuat, target keberangkatan dekat (<= 1 tahun), serta bersedia menerima info paket dan jadwal.',
    };
  }

  // Code C: savings interest
  if (
    tabungan === 'Sangat berminat' ||
    (kendalaBiaya && tabungan === 'Ingin tahu dulu' && bersedia)
  ) {
    return {
      code: 'C',
      reason:
        'Kendala biaya/pengaturan dana muncul sebagai prioritas dan responden berminat pada program tabungan resmi.',
    };
  }

  // Code B: warm planning lead
  if (
    bersedia &&
    (target === '1 tahun' || target === '2–3 tahun') &&
    (penting === 'Sangat penting' ||
      penting === 'Cukup penting' ||
      pendampingan === 'Sangat berminat' ||
      pendampingan === 'Ingin tahu dulu')
  ) {
    return {
      code: 'B',
      reason:
        'Target waktu jelas (1–3 tahun) dan terbuka terhadap pendampingan perencanaan umroh.',
    };
  }

  // Code E fallback if explicitly declined contact
  if (tidakBersedia) {
    return {
      code: 'E',
      reason:
        'Responden memilih belum bersedia menerima info paket saat ini — cukup jaga silaturahmi & doa.',
    };
  }

  // Code D: education & nurturing
  return {
    code: 'D',
    reason:
      'Masih membutuhkan edukasi ringan, penguatan niat, dan informasi bertahap sesuai ritme keluarga.',
  };
}

/**
 * Generates warm, respectful Indonesian WhatsApp follow-up templates tailored to Codes A–E.
 * Supports custom user-edited templates with placeholders: {nama}, {petugas}, {mengajak}, {target}.
 */
export function buildWhatsappMessage(
  record: SurveyRecord,
  customTemplates?: Partial<WaTemplates>
): string {
  const nama = record.namaLengkap.trim() || 'Bapak/Ibu';
  const petugas = record.namaPetugas.trim() || 'Ust. Fitra M Huda, S. Sos.';
  const code = (record.kodeSales || 'D') as SalesCode;
  const targetText = record.targetBerangkat
    ? ` dengan rencana waktu sekitar ${record.targetBerangkat}`
    : '';
  const companionText =
    record.inginMengajak && record.inginMengajak !== 'Berangkat sendiri'
      ? ` bersama ${record.inginMengajak.toLowerCase()}`
      : '';

  const template =
    customTemplates?.[code]?.trim() || DEFAULT_WA_TEMPLATES[code] || DEFAULT_WA_TEMPLATES.D;

  return template
    .replace(/\{nama\}/g, nama)
    .replace(/\{petugas\}/g, petugas)
    .replace(/\{mengajak\}/g, companionText)
    .replace(/\{target\}/g, targetText);
}

export function buildWhatsappUrl(
  record: SurveyRecord,
  customTemplates?: Partial<WaTemplates>,
  overrideMessage?: string
): string {
  const number = formatWhatsapp62(record.noWhatsapp);
  const text =
    overrideMessage !== undefined
      ? overrideMessage
      : buildWhatsappMessage(record, customTemplates);
  const message = encodeURIComponent(text);
  if (!number) {
    return `https://wa.me/?text=${message}`;
  }
  return `https://wa.me/${number}?text=${message}`;
}

/**
 * Formats a clean, WhatsApp-ready recap of a single survey record for archiving & follow-up.
 */
export function buildSingleRecapText(record: SurveyRecord): string {
  const code = record.kodeSales as SalesCode | '';
  const codeMeta = code ? SALES_CODE_META[code] : null;
  const waNumber = formatWhatsapp62(record.noWhatsapp);
  const waLink = waNumber ? `https://wa.me/${waNumber}` : '-';
  const kendalaList =
    record.kendalaUtama.length > 0
      ? record.kendalaUtama
          .map((k) =>
            k === 'Lainnya' && record.kendalaLainnya.trim()
              ? `Lainnya (${record.kendalaLainnya.trim()})`
              : k
          )
          .join(', ')
      : '-';
  const infoList =
    record.infoDibutuhkan.length > 0 ? record.infoDibutuhkan.join(', ') : '-';

  const lines = [
    '*REKAP HASIL SURVEI BAITULLAH*',
    'Pejuang Baitullah',
    '────────────────────',
    `Tanggal: ${formatDateID(record.tanggalSurvei)}`,
    record.noForm ? `No. Form: ${record.noForm}` : '',
    `Petugas: ${record.namaPetugas || '-'}`,
    '',
    '*A. Identitas Responden*',
    `• Nama: ${record.namaLengkap || '-'}`,
    `• Alamat: ${record.alamat || '-'}`,
    `• Usia: ${record.usia || '-'}`,
    `• Pekerjaan: ${displayOccupation(record)}`,
    `• No. WA: ${waNumber || '-'}`,
    waNumber ? `• Link Follow Up: ${waLink}` : '',
    '',
    '*B. Impian & Pengalaman*',
    `• Keinginan: ${record.keinginanUmroh || '-'}`,
    `• Pengalaman: ${record.pengalamanUmroh || '-'}`,
    `• Mengajak: ${record.inginMengajak || '-'}`,
    `• Target Waktu: ${record.targetBerangkat || '-'}`,
    '',
    '*C. Kendala & Kebutuhan*',
    `• Kendala Utama: ${kendalaList}`,
    `• Info Dibutuhkan: ${infoList}`,
    '',
    '*D. Prioritas & Dampak*',
    `• Pernah Rencanakan: ${record.pernahMerencanakan || '-'}`,
    record.alasanBelumTerwujud.trim()
      ? `• Alasan Belum Terwujud: ${record.alasanBelumTerwujud.trim()}`
      : '',
    `• Pentingnya Mulai: ${record.pentingnyaMerencanakan || '-'}`,
    '',
    '*E. Solusi & Kesiapan*',
    `• Pendampingan: ${record.minatPendampingan || '-'}`,
    `• Tabungan Resmi: ${record.minatTabungan || '-'}`,
    `• Bersedia Info Paket: ${record.bersediaInfoPaket || '-'}`,
    `• Persetujuan Data: ${record.persetujuanTindakLanjut ? 'Ya, setuju' : 'Belum / tidak'}`,
    '',
    '*F. Hasil Pemetaan & Follow Up*',
    `• Kode Sales: ${codeMeta ? `Kode ${code} — ${codeMeta.shortTitle}` : 'Belum di-kode'}`,
    codeMeta ? `• Tindak Lanjut: ${codeMeta.followUpHint}` : '',
    record.catatanPetugas.trim()
      ? `• Catatan / Titipan Doa: ${record.catatanPetugas.trim()}`
      : '',
  ];

  return lines.filter((line) => line !== undefined && line !== null).join('\n').replace(/\n{3,}/g, '\n\n');
}

/**
 * Formats a clean batch WhatsApp recap of multiple survey records with KPI summary.
 */
export function buildBatchRecapText(
  records: SurveyRecord[],
  filterNote?: string
): string {
  const total = records.length;
  const counts: Record<SalesCode, number> = { A: 0, B: 0, C: 0, D: 0, E: 0 };
  let bersedia = 0;

  records.forEach((r) => {
    if (r.kodeSales && r.kodeSales in counts) {
      counts[r.kodeSales as SalesCode]++;
    }
    if (r.bersediaInfoPaket === 'Ya, bersedia') bersedia++;
  });

  const pctBersedia = total > 0 ? Math.round((bersedia / total) * 100) : 0;
  const todayStr = formatDateID(new Date().toISOString().slice(0, 10));

  const headerLines = [
    '*REKAP DATA SURVEI BAITULLAH*',
    'Pejuang Baitullah',
    `Dicetak/Dikirim: ${todayStr}`,
    filterNote ? `Filter: ${filterNote}` : '',
    '────────────────────',
    '*Ringkasan:*',
    `• Total Responden: ${total}`,
    `• Kode A (Siap): ${counts.A}`,
    `• Kode B (Rencana): ${counts.B}`,
    `• Kode C (Tabungan): ${counts.C}`,
    `• Kode D (Edukasi): ${counts.D}`,
    `• Kode E (Doa): ${counts.E}`,
    `• Bersedia Dihubungi: ${bersedia}/${total} (${pctBersedia}%)`,
    '────────────────────',
  ].filter(Boolean);

  if (records.length === 0) {
    return [...headerLines, '', 'Belum ada data responden pada pilihan ini.'].join('\n');
  }

  const itemLines = records.map((r, idx) => {
    const code = r.kodeSales as SalesCode | '';
    const meta = code ? SALES_CODE_META[code] : null;
    const wa = formatWhatsapp62(r.noWhatsapp);
    const parts = [
      `*${idx + 1}. ${r.namaLengkap || 'Tanpa Nama'}* (${code ? `Kode ${code} · ${meta?.shortTitle}` : 'Belum di-kode'})`,
      `   Alamat: ${r.alamat || '-'}`,
      `   Usia/Kerja: ${r.usia || '-'} · ${displayOccupation(r)}`,
      `   Target: ${r.targetBerangkat || '-'} · Info Paket: ${r.bersediaInfoPaket === 'Ya, bersedia' ? 'Bersedia' : 'Belum'}`,
      wa ? `   WA: https://wa.me/${wa}` : '   WA: -',
      meta ? `   Follow Up: ${meta.followUpHint}` : '',
      r.catatanPetugas.trim()
        ? `   Catatan: ${r.catatanPetugas.trim().replace(/\s+/g, ' ').slice(0, 120)}`
        : '',
    ];
    return parts.filter(Boolean).join('\n');
  });

  return [...headerLines, '', ...itemLines.map((b) => b + '\n')].join('\n').trim();
}

export function buildRecapWhatsappUrl(
  targetNumber: string,
  text: string
): string {
  const number = formatWhatsapp62(targetNumber);
  const encoded = encodeURIComponent(text);
  if (!number) {
    return `https://wa.me/?text=${encoded}`;
  }
  return `https://wa.me/${number}?text=${encoded}`;
}

/**
 * CSV export compatible with Excel & Google Sheets (with UTF-8 BOM).
 */
const CSV_HEADERS: Array<{ key: string; label: string }> = [
  { key: 'noForm', label: 'No. Form' },
  { key: 'tanggalSurvei', label: 'Tanggal Survei' },
  { key: 'namaPetugas', label: 'Nama Petugas' },
  { key: 'namaLengkap', label: 'Nama Lengkap' },
  { key: 'alamat', label: 'Alamat / Dusun / Desa' },
  { key: 'usia', label: 'Usia' },
  { key: 'noWhatsapp', label: 'No. WhatsApp' },
  { key: 'pekerjaan', label: 'Pekerjaan' },
  { key: 'pekerjaanLainnya', label: 'Pekerjaan Lainnya' },
  { key: 'keinginanUmroh', label: 'Keinginan Umroh' },
  { key: 'pengalamanUmroh', label: 'Pengalaman Umroh' },
  { key: 'inginMengajak', label: 'Ingin Mengajak' },
  { key: 'targetBerangkat', label: 'Target Berangkat' },
  { key: 'kendalaUtama', label: 'Kendala Utama' },
  { key: 'kendalaLainnya', label: 'Kendala Lainnya' },
  { key: 'infoDibutuhkan', label: 'Informasi Dibutuhkan' },
  { key: 'pernahMerencanakan', label: 'Pernah Merencanakan' },
  { key: 'alasanBelumTerwujud', label: 'Alasan Belum Terwujud' },
  { key: 'pentingnyaMerencanakan', label: 'Pentingnya Merencanakan' },
  { key: 'minatPendampingan', label: 'Minat Pendampingan' },
  { key: 'minatTabungan', label: 'Minat Tabungan Resmi' },
  { key: 'bersediaInfoPaket', label: 'Bersedia Info Paket' },
  { key: 'persetujuanTindakLanjut', label: 'Persetujuan Tindak Lanjut' },
  { key: 'namaKonfirmasi', label: 'Nama Konfirmasi' },
  { key: 'kodeSales', label: 'Kode Sales' },
  { key: 'catatanPetugas', label: 'Catatan Petugas / Titipan Doa' },
  { key: 'syncStatus', label: 'Status Sinkron' },
];

function csvEscape(val: unknown): string {
  const str = String(val ?? '');
  if (/[",\n\r;]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportRecordsToCsv(records: SurveyRecord[]): void {
  const headerLine = CSV_HEADERS.map((h) => csvEscape(h.label)).join(',');
  const rows = records.map((r) =>
    CSV_HEADERS.map((h) => {
      const value = r[h.key as keyof SurveyRecord];
      if (Array.isArray(value)) return csvEscape(value.join('; '));
      if (typeof value === 'boolean') return csvEscape(value ? 'Ya' : 'Tidak');
      return csvEscape(value);
    }).join(',')
  );

  const csvContent = '\uFEFF' + [headerLine, ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `rekap-survei-baitullah-${stamp}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportRecordsToJson(records: SurveyRecord[]): void {
  const payload = {
    app: 'Survei Baitullah — Pejuang Baitullah',
    exportedAt: new Date().toISOString(),
    total: records.length,
    records,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `backup-survei-baitullah-${stamp}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        result.push(current);
        current = '';
      } else {
        current += ch;
      }
    }
  }
  result.push(current);
  return result;
}

export function parseImportedFileContent(
  text: string,
  fileName: string
): SurveyRecord[] {
  const trimmed = text.replace(/^\uFEFF/, '').trim();
  if (!trimmed) {
    throw new Error('File kosong atau tidak berisi data.');
  }

  if (fileName.toLowerCase().endsWith('.json') || trimmed.startsWith('{') || trimmed.startsWith('[')) {
    const parsed = JSON.parse(trimmed);
    const list = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed?.records)
      ? parsed.records
      : null;
    if (!list) {
      throw new Error('Format JSON tidak dikenali. Gunakan file backup dari aplikasi ini.');
    }
    return list
      .filter((item: unknown) => item && typeof item === 'object')
      .map((item: Partial<SurveyRecord>) => ({
        id: item.id || `imp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        createdAt: item.createdAt || new Date().toISOString(),
        updatedAt: item.updatedAt || new Date().toISOString(),
        syncStatus: item.syncStatus || 'local',
        syncedAt: item.syncedAt,
        tanggalSurvei: item.tanggalSurvei || new Date().toISOString().slice(0, 10),
        noForm: item.noForm || '',
        namaPetugas: item.namaPetugas || 'Ust. Fitra M Huda, S. Sos.',
        namaLengkap: item.namaLengkap || 'Tanpa Nama',
        alamat: item.alamat || '',
        usia: item.usia || '',
        noWhatsapp: formatWhatsapp62(item.noWhatsapp || ''),
        pekerjaan: item.pekerjaan || '',
        pekerjaanLainnya: item.pekerjaanLainnya || '',
        keinginanUmroh: item.keinginanUmroh || '',
        pengalamanUmroh: item.pengalamanUmroh || '',
        inginMengajak: item.inginMengajak || '',
        targetBerangkat: item.targetBerangkat || '',
        kendalaUtama: Array.isArray(item.kendalaUtama) ? item.kendalaUtama : [],
        kendalaLainnya: item.kendalaLainnya || '',
        infoDibutuhkan: Array.isArray(item.infoDibutuhkan) ? item.infoDibutuhkan : [],
        pernahMerencanakan: item.pernahMerencanakan || '',
        alasanBelumTerwujud: item.alasanBelumTerwujud || '',
        pentingnyaMerencanakan: item.pentingnyaMerencanakan || '',
        minatPendampingan: item.minatPendampingan || '',
        minatTabungan: item.minatTabungan || '',
        bersediaInfoPaket: item.bersediaInfoPaket || '',
        persetujuanTindakLanjut: Boolean(item.persetujuanTindakLanjut),
        namaKonfirmasi: item.namaKonfirmasi || '',
        tandaTanganDataUrl: item.tandaTanganDataUrl || '',
        kodeSales: (item.kodeSales || '') as SalesCode | '',
        kodeDisarankan: item.kodeDisarankan || '',
        catatanPetugas: item.catatanPetugas || '',
      }));
  }

  // Parse CSV
  const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    throw new Error('File CSV harus memiliki baris judul dan minimal 1 data responden.');
  }

  const headers = parseCsvLine(lines[0]).map((h) => h.trim().toLowerCase());
  const labelToKey = new Map<string, keyof SurveyRecord>();
  CSV_HEADERS.forEach((h) => {
    labelToKey.set(h.label.toLowerCase(), h.key as keyof SurveyRecord);
    labelToKey.set(h.key.toLowerCase(), h.key as keyof SurveyRecord);
  });

  const imported: SurveyRecord[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const rec: SurveyRecord = {
      id: `csv-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 5)}`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      syncStatus: 'local',
      tanggalSurvei: new Date().toISOString().slice(0, 10),
      noForm: '',
      namaPetugas: 'Ust. Fitra M Huda, S. Sos.',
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
      catatanPetugas: '',
    };

    headers.forEach((h, idx) => {
      const key = labelToKey.get(h);
      const val = (cols[idx] || '').trim();
      if (!key) return;
      if (key === 'kendalaUtama' || key === 'infoDibutuhkan') {
        rec[key] = val ? val.split(';').map((s) => s.trim()).filter(Boolean) : [];
      } else if (key === 'persetujuanTindakLanjut') {
        rec[key] = val.toLowerCase() === 'ya' || val.toLowerCase() === 'true';
      } else if (key === 'noWhatsapp') {
        rec[key] = formatWhatsapp62(val);
      } else {
        (rec as unknown as Record<string, unknown>)[key] = val;
      }
    });

    if (rec.namaLengkap) {
      imported.push(rec);
    }
  }

  if (imported.length === 0) {
    throw new Error('Tidak ditemukan baris responden yang valid di dalam file CSV.');
  }
  return imported;
}

/**
 * Optional webhook push for Google Apps Script or external sheet endpoint.
 */
export async function syncRecordToWebhook(
  record: SurveyRecord,
  config: WebhookConfig
): Promise<{ ok: boolean; error?: string }> {
  const url = config.url.trim();
  if (!url) {
    return { ok: false, error: 'URL Webhook belum diatur.' };
  }

  try {
    const payload = {
      token: config.token.trim(),
      source: 'Survei Baitullah — Pejuang Baitullah',
      sentAt: new Date().toISOString(),
      record: {
        ...record,
        // Omit large raw signature image in case spreadsheet column limit is tight
        tandaTanganTersedia: Boolean(record.tandaTanganDataUrl),
        tandaTanganDataUrl: '',
      },
    };

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      return { ok: false, error: `Server merespons status ${response.status}` };
    }
    return { ok: true };
  } catch (err) {
    const msg =
      err instanceof Error
        ? err.message
        : 'Gagal terhubung ke URL Webhook (periksa jaringan atau izin CORS).';
    return { ok: false, error: msg };
  }
}
