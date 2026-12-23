import React, { useState } from 'react';
import {
  Check,
  Copy,
  Link2,
  MessageCircle,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldAlert,
  User,
} from 'lucide-react';
import {
  DEFAULT_WA_TEMPLATES,
  SALES_CODE_META,
  SalesCode,
  WaTemplates,
  WebhookConfig,
} from '../types/survey';
import { formatWhatsapp62 } from '../utils/surveyHelpers';

interface SettingsPanelProps {
  config: WebhookConfig;
  waTemplates: WaTemplates;
  totalRecords: number;
  syncedCount: number;
  isSyncingAll: boolean;
  onSaveConfig: (next: WebhookConfig) => void;
  onUpdateWaTemplate: (code: SalesCode, text: string) => void;
  onResetWaTemplate: (code: SalesCode) => void;
  onSyncAll: () => void;
  onNotify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

const APPS_SCRIPT_SAMPLE = `function doPost(e) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  var payload = JSON.parse(e.postData.contents);
  var TOKEN_RAHASIA = "GANTI_DENGAN_TOKEN_ANDA";
  if (TOKEN_RAHASIA && payload.token !== TOKEN_RAHASIA) {
    return ContentService.createTextOutput("Unauthorized");
  }
  var r = payload.record;
  sheet.appendRow([
    new Date(), r.noForm, r.tanggalSurvei, r.namaPetugas,
    r.namaLengkap, r.alamat, r.usia, r.noWhatsapp, r.pekerjaan,
    r.keinginanUmroh, r.pengalamanUmroh, r.inginMengajak,
    r.targetBerangkat, (r.kendalaUtama || []).join("; "),
    (r.infoDibutuhkan || []).join("; "), r.pernahMerencanakan,
    r.alasanBelumTerwujud, r.pentingnyaMerencanakan,
    r.minatPendampingan, r.minatTabungan, r.bersediaInfoPaket,
    r.kodeSales, r.catatanPetugas
  ]);
  return ContentService.createTextOutput("OK");
}`;

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  config,
  waTemplates,
  totalRecords,
  syncedCount,
  isSyncingAll,
  onSaveConfig,
  onUpdateWaTemplate,
  onResetWaTemplate,
  onSyncAll,
  onNotify,
}) => {
  const [url, setUrl] = useState(config.url);
  const [token, setToken] = useState(config.token);
  const [autoSync, setAutoSync] = useState(config.autoSync);
  const [defaultPetugas, setDefaultPetugas] = useState(config.defaultPetugas);
  const [recapWaNumber, setRecapWaNumber] = useState(config.recapWaNumber || '');
  const [copiedScript, setCopiedScript] = useState(false);
  const [activeCode, setActiveCode] = useState<SalesCode>('A');
  const [templateDraft, setTemplateDraft] = useState<string>(
    waTemplates.A || DEFAULT_WA_TEMPLATES.A
  );

  const handleSwitchCode = (code: SalesCode) => {
    setActiveCode(code);
    setTemplateDraft(waTemplates[code] || DEFAULT_WA_TEMPLATES[code]);
  };

  const handleSaveTemplate = () => {
    const cleaned = templateDraft.trim();
    if (!cleaned) {
      onNotify('Isi template pesan tidak boleh kosong.', 'error');
      return;
    }
    onUpdateWaTemplate(activeCode, cleaned);
    onNotify(`Template WA Kode ${activeCode} berhasil disimpan.`, 'success');
  };

  const handleResetTemplate = () => {
    onResetWaTemplate(activeCode);
    setTemplateDraft(DEFAULT_WA_TEMPLATES[activeCode]);
    onNotify(`Template WA Kode ${activeCode} dikembalikan ke default.`, 'info');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveConfig({
      url: url.trim(),
      token: token.trim(),
      autoSync,
      defaultPetugas: defaultPetugas.trim() || 'Ust. Fitra M Huda, S. Sos.',
      recapWaNumber: formatWhatsapp62(recapWaNumber),
    });
    onNotify('Pengaturan perangkat & webhook berhasil disimpan.', 'success');
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT_SAMPLE);
      setCopiedScript(true);
      onNotify('Contoh kode Google Apps Script disalin.', 'success');
      setTimeout(() => setCopiedScript(false), 2000);
    } catch {
      onNotify('Gagal menyalin otomatis.', 'error');
    }
  };

  const unsynced = totalRecords - syncedCount;

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-[#DFD9C9] bg-white p-5 sm:p-6">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#87621D]">
            Konfigurasi Perangkat &amp; Sinkronisasi
          </p>
          <h1 className="font-display text-2xl font-bold text-[#1B2420] sm:text-3xl">
            Pengaturan &amp; Webhook
          </h1>
          <p className="text-sm text-[#4B5851] leading-relaxed">
            Seluruh data survei tersimpan otomatis di memori perangkat (localStorage) agar aman saat sinyal lemah di lapangan. Hubungkan ke Google Sheets via Webhook jika ingin rekap terpusat.
          </p>
        </div>

        {/* Storage Status Summary */}
        <div className="mt-5 grid grid-cols-1 gap-3 border-t border-[#EFEBE0] pt-4 sm:grid-cols-3">
          <div className="rounded-xl border border-[#DFD9C9] bg-[#FAF8F3] p-4">
            <p className="text-xs text-[#4B5851]">Total Data Lokal</p>
            <p className="mt-1 font-mono-num text-2xl font-bold text-[#1B2420]">
              {totalRecords}
            </p>
          </div>
          <div className="rounded-xl border border-[#1B5E4A]/25 bg-[#E9F2EE] p-4">
            <p className="text-xs text-[#395443]">Sudah Tersinkron</p>
            <p className="mt-1 font-mono-num text-2xl font-bold text-[#1B5E4A]">
              {syncedCount}
            </p>
          </div>
          <div className="rounded-xl border border-[#DFD9C9] bg-[#FAF8F3] p-4">
            <p className="text-xs text-[#4B5851]">Menunggu Sinkron</p>
            <p className="mt-1 font-mono-num text-2xl font-bold text-[#87621D]">
              {unsynced}
            </p>
          </div>
        </div>
      </section>

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-[#DFD9C9] bg-white p-5 sm:p-6 space-y-5"
      >
        {/* Default Officer Name */}
        <div className="space-y-3 border-b border-[#EFEBE0] pb-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#1B2420]">
            <User className="h-4 w-4 text-[#1B5E4A]" />
            Identitas Default Petugas
          </div>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[#4B5851]">
              Nama Petugas Default (otomatis terisi pada survei baru)
            </span>
            <input
              type="text"
              value={defaultPetugas}
              onChange={(e) => setDefaultPetugas(e.target.value)}
              className="min-h-[46px] w-full rounded-xl border border-[#DFD9C9] bg-[#FAF8F3] px-3.5 text-sm text-[#1B2420] focus:border-[#1B5E4A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B5E4A]/15"
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[#4B5851]">
              Nomor WA Tujuan Rekap Default (Admin / Pribadi / Tim — Opsional)
            </span>
            <input
              type="tel"
              inputMode="tel"
              placeholder="0812... (otomatis format 62)"
              value={recapWaNumber}
              onChange={(e) => setRecapWaNumber(e.target.value)}
              onBlur={(e) => setRecapWaNumber(formatWhatsapp62(e.target.value))}
              className="font-mono-num min-h-[46px] w-full rounded-xl border border-[#DFD9C9] bg-[#FAF8F3] px-3.5 text-sm text-[#1B2420] placeholder:text-[#8E9490] focus:border-[#1B5E4A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B5E4A]/15"
            />
          </label>
        </div>

        {/* Webhook Settings */}
        <div className="space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#1B2420]">
            <Link2 className="h-4 w-4 text-[#1B5E4A]" />
            Webhook Google Apps Script / Spreadsheet (Opsional)
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[#4B5851]">
              Webhook URL (Web App URL)
            </span>
            <input
              type="url"
              placeholder="https://script.google.com/macros/s/.../exec"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="font-mono-num min-h-[46px] w-full rounded-xl border border-[#DFD9C9] bg-[#FAF8F3] px-3.5 text-xs text-[#1B2420] placeholder:text-[#8E9490] focus:border-[#1B5E4A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B5E4A]/15"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[#4B5851]">
              Token Verifikasi (Opsional)
            </span>
            <input
              type="password"
              placeholder="Token rahasia opsional yang dikirim pada body JSON"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              className="font-mono-num min-h-[46px] w-full rounded-xl border border-[#DFD9C9] bg-[#FAF8F3] px-3.5 text-xs text-[#1B2420] placeholder:text-[#8E9490] focus:border-[#1B5E4A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B5E4A]/15"
            />
          </label>

          <button
            type="button"
            onClick={() => setAutoSync((prev) => !prev)}
            className={`flex min-h-[48px] w-full items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm transition-colors ${
              autoSync
                ? 'border-[#1B5E4A] bg-[#E9F2EE] text-[#1B2420]'
                : 'border-[#DFD9C9] bg-[#FAF8F3] text-[#4B5851]'
            }`}
          >
            <span
              className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                autoSync
                  ? 'border-[#1B5E4A] bg-[#1B5E4A] text-white'
                  : 'border-[#C7BFA9] bg-white'
              }`}
            >
              {autoSync && <Check className="h-3.5 w-3.5" />}
            </span>
            <span>
              Kirim otomatis ke Webhook setiap kali menyimpan survei baru (jika terhubung internet)
            </span>
          </button>

          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 pt-2">
            <button
              type="submit"
              className="inline-flex min-h-[46px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-[#1B5E4A] px-5 text-sm font-semibold text-white hover:bg-[#144738] transition-colors whitespace-nowrap"
            >
              <Save className="h-4 w-4 shrink-0" />
              Simpan Pengaturan
            </button>

            {config.url.trim() && unsynced > 0 && (
              <button
                type="button"
                disabled={isSyncingAll}
                onClick={onSyncAll}
                className="inline-flex min-h-[46px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-[#B58B3B]/50 bg-[#FBF6EA] px-4 text-sm font-semibold text-[#705014] hover:bg-[#F3E9CE] disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                <RefreshCw className={`h-4 w-4 shrink-0 ${isSyncingAll ? 'animate-spin' : ''}`} />
                Sinkronkan {unsynced} Data Lokal
              </button>
            )}
          </div>
        </div>
      </form>

      {/* Template Pesan WhatsApp (Kode A–E) Editor */}
      <section className="rounded-2xl border border-[#DFD9C9] bg-white p-5 sm:p-6 space-y-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#1B2420]">
            <MessageCircle className="h-4 w-4 shrink-0 text-[#1B5E4A]" />
            <span>Template Pesan WhatsApp (Kode A–E)</span>
          </div>
          <p className="text-xs text-[#4B5851] leading-relaxed">
            Sesuaikan kalimat follow up otomatis untuk masing-masing Kode A–E. Semua perubahan tersimpan otomatis di perangkat ini.
          </p>
        </div>

        <div className="no-scrollbar flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap">
          {(['A', 'B', 'C', 'D', 'E'] as SalesCode[]).map((code) => {
            const active = activeCode === code;
            return (
              <button
                key={code}
                type="button"
                onClick={() => handleSwitchCode(code)}
                className={`min-h-[40px] rounded-xl px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#1B5E4A] text-white'
                    : 'bg-[#F7F4EC] text-[#4B5851] hover:bg-[#EFEBE0] hover:text-[#1B2420]'
                }`}
              >
                Kode {code} · {SALES_CODE_META[code].shortTitle}
              </button>
            );
          })}
        </div>

        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-[#4B5851]">Variabel otomatis:</span>
            {(['{nama}', '{petugas}', '{mengajak}', '{target}'] as const).map(
              (placeholder) => (
                <button
                  key={placeholder}
                  type="button"
                  onClick={() =>
                    setTemplateDraft(
                      (prev) =>
                        `${prev}${prev.endsWith(' ') || prev.endsWith('\n') || !prev ? '' : ' '}${placeholder}`
                    )
                  }
                  className="font-mono-num rounded-lg border border-[#DFD9C9] bg-[#FAF8F3] px-2 py-1 text-[11px] font-medium text-[#1B5E4A] hover:bg-[#E9F2EE] transition-colors"
                >
                  {placeholder}
                </button>
              )
            )}
          </div>

          <textarea
            rows={7}
            value={templateDraft}
            onChange={(e) => setTemplateDraft(e.target.value)}
            aria-label={`Template WhatsApp Kode ${activeCode}`}
            className="w-full rounded-xl border border-[#DFD9C9] bg-[#FAF8F3] p-3.5 text-sm leading-relaxed text-[#1B2420] focus:border-[#1B5E4A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B5E4A]/15"
          />

          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <button
              type="button"
              onClick={handleSaveTemplate}
              className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-[#1B5E4A] px-5 text-xs font-semibold text-white hover:bg-[#144738] transition-colors whitespace-nowrap"
            >
              <Save className="h-4 w-4 shrink-0" />
              Simpan Template Kode {activeCode}
            </button>
            <button
              type="button"
              onClick={handleResetTemplate}
              className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-[#DFD9C9] bg-[#F7F4EC] px-4 text-xs font-medium text-[#1B2420] hover:bg-[#EFEBE0] transition-colors whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" />
              Kembalikan Default
            </button>
          </div>
        </div>
      </section>

      {/* Google Apps Script Guide */}
      <section className="rounded-2xl border border-[#DFD9C9] bg-[#FAF8F2] p-5 sm:p-6 space-y-3 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#1B2420]">
            <ShieldAlert className="h-4 w-4 shrink-0 text-[#87621D]" />
            <span>Contoh Skrip Google Apps Script (Opsional)</span>
          </div>
          <button
            type="button"
            onClick={handleCopyScript}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#DFD9C9] bg-white px-3 text-xs font-medium text-[#1B2420] hover:bg-[#EFEBE0] transition-colors whitespace-nowrap"
          >
            {copiedScript ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#1B5E4A]" />
                Tersalin
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Salin Kode
              </>
            )}
          </button>
        </div>
        <p className="text-xs text-[#4B5851] leading-relaxed">
          Tempel kode ini pada menu <strong>Extensions &rarr; Apps Script</strong> di Google Sheets, lalu klik <strong>Deploy &rarr; New Deployment &rarr; Web app</strong> (akses: Anyone) dan salin URL hasilnya ke kolom di atas.
        </p>
        <pre className="max-w-full overflow-x-auto rounded-xl border border-[#DFD9C9] bg-white p-3.5 font-mono text-[11px] leading-relaxed text-[#2C3631]">
          {APPS_SCRIPT_SAMPLE}
        </pre>
      </section>

      {/* Designer Credit */}
      <footer className="border-t border-[#DFD9C9] pt-4 pb-1 text-center">
        <p className="text-xs font-medium text-[#5C6660]">
          Aplikasi ini dirancang oleh{' '}
          <span className="font-semibold text-[#1B5E4A]">Fitra M Huda</span>
        </p>
      </footer>
    </div>
  );
};
