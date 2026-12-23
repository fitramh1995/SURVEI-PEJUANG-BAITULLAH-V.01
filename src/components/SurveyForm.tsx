import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Eye,
  Lightbulb,
  ListChecks,
  MessageCircle,
  RotateCcw,
  Save,
  Send,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import {
  AGE_OPTIONS,
  BANNER_IMAGE_PATH,
  COMPANION_OPTIONS,
  CONSENT_OPTIONS,
  INFO_NEEDED_OPTIONS,
  INTEREST_OPTIONS,
  OBSTACLE_OPTIONS,
  OCCUPATION_OPTIONS,
  PLANNING_HISTORY_OPTIONS,
  SALES_CODE_META,
  SalesCode,
  SurveyRecord,
  TIME_TARGET_OPTIONS,
  UMROH_DESIRE_OPTIONS,
  UMROH_EXPERIENCE_OPTIONS,
  URGENCY_OPTIONS,
  WaTemplates,
} from '../types/survey';
import {
  buildSingleRecapText,
  buildWhatsappUrl,
  formatWhatsapp62,
  suggestSalesCode,
} from '../utils/surveyHelpers';
import { SignaturePad } from './SignaturePad';
import { RecapWaModal } from './RecapWaModal';

interface SurveyFormProps {
  draft: SurveyRecord;
  isEditing: boolean;
  waTemplates: WaTemplates;
  recapWaNumber: string;
  onUpdateRecapWaNumber: (wa: string) => void;
  onNotify: (message: string, tone?: 'success' | 'error' | 'info') => void;
  onChange: (updated: SurveyRecord) => void;
  onSave: (record: SurveyRecord) => void;
  onCancelEdit: () => void;
  onResetDraft: () => void;
  draftSavedLabel: string;
}

const STEPS = [
  { id: 0, shortLabel: 'A. Identitas', title: 'Bagian A — Identitas Responden' },
  { id: 1, shortLabel: 'B. Impian', title: 'Bagian B — Impian & Pengalaman Umroh' },
  { id: 2, shortLabel: 'C. Kendala', title: 'Bagian C — Kendala & Kebutuhan' },
  { id: 3, shortLabel: 'D. Prioritas', title: 'Bagian D — Prioritas & Dampak' },
  { id: 4, shortLabel: 'E. Kesiapan', title: 'Bagian E — Solusi & Kesiapan' },
  { id: 5, shortLabel: 'Persetujuan (Opsional)', title: 'Persetujuan Tindak Lanjut (Opsional)' },
  { id: 6, shortLabel: 'F. Petugas', title: 'Bagian F — Hasil Pemetaan Sales' },
];

export const SurveyForm: React.FC<SurveyFormProps> = ({
  draft,
  isEditing,
  waTemplates,
  recapWaNumber,
  onUpdateRecapWaNumber,
  onNotify,
  onChange,
  onSave,
  onCancelEdit,
  onResetDraft,
  draftSavedLabel,
}) => {
  const [step, setStep] = useState<number>(0);
  const [showAll, setShowAll] = useState<boolean>(false);
  const [introOpen, setIntroOpen] = useState<boolean>(!isEditing);
  const [imgFailed, setImgFailed] = useState<boolean>(false);
  const [validationError, setValidationError] = useState<string>('');
  const [showRecapModal, setShowRecapModal] = useState<boolean>(false);
  const [isManualOverride, setIsManualOverride] = useState<boolean>(() =>
    Boolean(isEditing && draft.kodeSales)
  );

  // Sync manual override state when switching records (new draft / edit / reset)
  useEffect(() => {
    setIsManualOverride(Boolean(isEditing && draft.kodeSales));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft.id, isEditing]);

  const hasMappingAnswers = (record: SurveyRecord): boolean =>
    Boolean(
      record.keinginanUmroh ||
        record.pengalamanUmroh ||
        record.inginMengajak ||
        record.targetBerangkat ||
        record.kendalaUtama.length > 0 ||
        record.infoDibutuhkan.length > 0 ||
        record.pernahMerencanakan ||
        record.alasanBelumTerwujud.trim() ||
        record.pentingnyaMerencanakan ||
        record.minatPendampingan ||
        record.minatTabungan ||
        record.bersediaInfoPaket
    );

  const MAPPING_KEYS = new Set<keyof SurveyRecord>([
    'keinginanUmroh',
    'pengalamanUmroh',
    'inginMengajak',
    'targetBerangkat',
    'kendalaUtama',
    'kendalaLainnya',
    'infoDibutuhkan',
    'pernahMerencanakan',
    'alasanBelumTerwujud',
    'pentingnyaMerencanakan',
    'minatPendampingan',
    'minatTabungan',
    'bersediaInfoPaket',
  ]);

  const updateField = <K extends keyof SurveyRecord>(
    key: K,
    value: SurveyRecord[K]
  ) => {
    if (key === 'namaLengkap' && validationError) {
      setValidationError('');
    }
    const next: SurveyRecord = {
      ...draft,
      [key]: value,
      updatedAt: new Date().toISOString(),
    };

    if (MAPPING_KEYS.has(key)) {
      const answered = hasMappingAnswers(next);
      const suggested = suggestSalesCode(next);
      next.kodeDisarankan = answered ? suggested.code : '';
      if (!isManualOverride) {
        next.kodeSales = answered ? suggested.code : '';
      }
    }

    onChange(next);
  };

  const handleSelectManualCode = (code: SalesCode) => {
    const nextCode: SalesCode | '' = draft.kodeSales === code ? '' : code;
    setIsManualOverride(true);
    onChange({
      ...draft,
      kodeSales: nextCode,
      updatedAt: new Date().toISOString(),
    });
  };

  const toggleLimitedCheckbox = (
    key: 'kendalaUtama' | 'infoDibutuhkan',
    item: string,
    max = 2
  ) => {
    const current = draft[key];
    if (current.includes(item)) {
      updateField(
        key,
        current.filter((v) => v !== item)
      );
      return;
    }
    if (current.length >= max) {
      return;
    }
    updateField(key, [...current, item]);
  };

  const answeredMapping = useMemo(() => hasMappingAnswers(draft), [draft]);
  const liveSuggestion = useMemo(() => suggestSalesCode(draft), [draft]);

  useEffect(() => {
    if (!isManualOverride && answeredMapping && !draft.kodeSales) {
      onChange({
        ...draft,
        kodeSales: liveSuggestion.code,
        kodeDisarankan: liveSuggestion.code,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answeredMapping, isManualOverride, draft.kodeSales, liveSuggestion.code]);

  const handleApplySuggestion = () => {
    const res = suggestSalesCode(draft);
    setIsManualOverride(false);
    onChange({
      ...draft,
      kodeSales: res.code,
      kodeDisarankan: res.code,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.namaLengkap.trim()) {
      setValidationError('Nama lengkap responden wajib diisi terlebih dahulu.');
      setStep(0);
      if (!showAll) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return;
    }
    const answered = hasMappingAnswers(draft);
    const suggested = suggestSalesCode(draft);
    const normalized: SurveyRecord = {
      ...draft,
      namaLengkap: draft.namaLengkap.trim(),
      alamat: draft.alamat.trim(),
      noWhatsapp: formatWhatsapp62(draft.noWhatsapp),
      namaKonfirmasi:
        draft.namaKonfirmasi.trim() ||
        (draft.persetujuanTindakLanjut ? draft.namaLengkap.trim() : ''),
      kodeDisarankan: answered ? suggested.code : draft.kodeDisarankan,
      kodeSales: draft.kodeSales || (answered ? suggested.code : ''),
      updatedAt: new Date().toISOString(),
    };
    onSave(normalized);
    setStep(0);
    setIsManualOverride(false);
    setValidationError('');
  };

  const visibleStep = (idx: number) => showAll || step === idx;

  const progressPercent = Math.round(((step + 1) / STEPS.length) * 100);

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Form Title Banner & Collapsible Intro */}
      <section className="overflow-hidden rounded-2xl border border-[#DFD9C9] bg-white">
        <div className="p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1.5">
              <p className="text-xs font-medium tracking-wide text-[#87621D]">
                Pejuang Baitullah
              </p>
              <h1 className="font-display text-2xl font-bold tracking-tight text-[#1B2420] sm:text-3xl text-balance">
                Formulir Survei Baitullah
              </h1>
              <p className="text-sm text-[#4B5851] leading-relaxed">
                Pemetaan Impian, Minat, dan Kesiapan Umroh Masyarakat
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowAll((prev) => !prev)}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  showAll
                    ? 'border-[#1B5E4A] bg-[#1B5E4A] text-white'
                    : 'border-[#DFD9C9] bg-[#F7F4EC] text-[#1B2420] hover:bg-[#EFEBE0]'
                }`}
              >
                {showAll ? (
                  <>
                    <ListChecks className="h-4 w-4" />
                    Mode Bertahap
                  </>
                ) : (
                  <>
                    <Eye className="h-4 w-4" />
                    Lihat Semua
                  </>
                )}
              </button>

              {isEditing ? (
                <button
                  type="button"
                  onClick={onCancelEdit}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#DFD9C9] bg-white px-3.5 text-xs font-medium text-[#4B5851] hover:bg-[#F7F4EC] transition-colors whitespace-nowrap shrink-0"
                >
                  Batal Edit
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onResetDraft();
                    setStep(0);
                    setIsManualOverride(false);
                    setValidationError('');
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#DFD9C9] bg-white px-3 text-xs font-medium text-[#4B5851] hover:bg-[#F7F4EC] transition-colors whitespace-nowrap shrink-0"
                  title="Kosongkan formulir"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </button>
              )}
            </div>
          </div>

          {isEditing && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#B58B3B]/40 bg-[#FBF6EA] px-3.5 py-2.5 text-xs font-medium text-[#705014]">
              <UserCheck className="h-4 w-4 shrink-0" />
              Sedang mengedit data: <span className="font-semibold">{draft.namaLengkap || 'Responden'}</span>
            </div>
          )}

          {/* Header Metadata: Tanggal, No Form, Petugas */}
          <div className="mt-5 grid grid-cols-1 gap-3 border-t border-[#EFEBE0] pt-4 sm:grid-cols-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#4B5851]">Tanggal Survei</span>
              <input
                type="date"
                value={draft.tanggalSurvei}
                onChange={(e) => updateField('tanggalSurvei', e.target.value)}
                className="font-mono-num min-h-[44px] w-full rounded-xl border border-[#DFD9C9] bg-[#FAF8F3] px-3 text-sm text-[#1B2420] focus:border-[#1B5E4A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B5E4A]/15"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#4B5851]">No. Form (Opsional)</span>
              <input
                type="text"
                placeholder="mis. SB-012"
                value={draft.noForm}
                onChange={(e) => updateField('noForm', e.target.value)}
                className="font-mono-num min-h-[44px] w-full rounded-xl border border-[#DFD9C9] bg-[#FAF8F3] px-3 text-sm text-[#1B2420] placeholder:text-[#8E9490] focus:border-[#1B5E4A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B5E4A]/15"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#4B5851]">Nama Petugas</span>
              <input
                type="text"
                value={draft.namaPetugas}
                onChange={(e) => updateField('namaPetugas', e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#DFD9C9] bg-[#FAF8F3] px-3 text-sm text-[#1B2420] focus:border-[#1B5E4A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B5E4A]/15"
              />
            </label>
          </div>
        </div>

        {/* Collapsible Intro & Privacy Assurance */}
        <div className="border-t border-[#EFEBE0] bg-[#FAF8F2]">
          <button
            type="button"
            onClick={() => setIntroOpen((prev) => !prev)}
            className="flex min-h-[44px] w-full items-center justify-between px-5 py-2.5 text-left text-xs font-medium text-[#4B5851] hover:bg-[#F3EFE4] transition-colors sm:px-6"
          >
            <span className="inline-flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#1B5E4A]" />
              Pengantar Singkat &amp; Pernyataan Privasi Responden
            </span>
            {introOpen ? (
              <ChevronUp className="h-4 w-4 shrink-0" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0" />
            )}
          </button>

          {introOpen && (
            <div className="grid grid-cols-1 gap-4 px-5 pb-5 sm:px-6 md:grid-cols-12 md:items-center">
              <div className="space-y-2 text-sm text-[#3F4B45] leading-relaxed md:col-span-8">
                <p>
                  Assalamu&apos;alaikum warahmatullahi wabarakatuh. Pendataan ini bertujuan
                  mendengarkan impian, kebutuhan, dan kesiapan Bapak/Ibu terkait ibadah umroh
                  agar kami dapat menghadirkan edukasi dan pendampingan yang lebih tepat.
                </p>
                <p className="text-xs text-[#4B5851]">
                  <strong className="font-semibold text-[#1B5E4A]">Jaminan Privasi:</strong>{' '}
                  Pengisian survei ini <strong>bukan kewajiban untuk mendaftar</strong>. Seluruh
                  data dijaga kerahasiaannya dan hanya digunakan untuk keperluan informasi resmi
                  Pejuang Baitullah.
                </p>
              </div>

              <div className="md:col-span-4">
                <div className="relative overflow-hidden rounded-xl border border-[#DFD9C9] aspect-[16/9] bg-[#E9F2EE]">
                  {!imgFailed ? (
                    <img
                      src={BANNER_IMAGE_PATH}
                      alt="Pelataran masjid bernuansa marmer krem dan zamrud di waktu fajar"
                      referrerPolicy="no-referrer"
                      onError={() => setImgFailed(true)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#1B5E4A] to-[#4F6D5A] p-4 text-center text-white">
                      <span className="font-display text-sm font-semibold">Baitullah</span>
                      <span className="text-[11px] text-white/80">Pejuang Baitullah</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Wizard Step Navigation (hidden when Lihat Semua is active) */}
      {!showAll && (
        <div className="rounded-2xl border border-[#DFD9C9] bg-white p-3.5 sm:p-4">
          <div className="mb-2.5 flex items-center justify-between gap-2 text-xs text-[#4B5851]">
            <span className="font-medium text-[#1B2420] whitespace-nowrap shrink-0">
              Langkah <span className="tabular-nums">{step + 1}</span>/{STEPS.length}
            </span>
            <span className="tabular-nums truncate">{progressPercent}% · {draftSavedLabel}</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EFEBE0]">
            <div
              className="h-full rounded-full bg-[#1B5E4A] transition-transform duration-200 origin-left"
              style={{ transform: `scaleX(${progressPercent / 100})` }}
            />
          </div>
          <div className="no-scrollbar mt-3 flex gap-1.5 overflow-x-auto pb-0.5 snap-x">
            {STEPS.map((s) => {
              const active = step === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setStep(s.id)}
                  className={`min-h-[38px] rounded-xl px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#1B5E4A] text-white'
                      : 'bg-[#F7F4EC] text-[#4B5851] hover:bg-[#EFEBE0] hover:text-[#1B2420]'
                  }`}
                >
                  {s.shortLabel}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {validationError && (
        <div
          role="alert"
          className="rounded-xl border border-[#B42318]/30 bg-[#FEF3F2] px-4 py-3 text-sm font-medium text-[#912018]"
        >
          {validationError}
        </div>
      )}

      {/* BAGIAN A — IDENTITAS RESPONDEN */}
      {visibleStep(0) && (
        <section className="rounded-2xl border border-[#DFD9C9] bg-white p-5 sm:p-6 space-y-5">
          <div className="border-b border-[#EFEBE0] pb-3">
            <p className="text-xs font-medium text-[#87621D]">Bagian A</p>
            <h2 className="font-display text-xl font-semibold text-[#1B2420]">
              Identitas Responden
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block space-y-1.5 sm:col-span-2">
              <span className="text-sm font-medium text-[#1B2420]">
                Nama Lengkap <span className="text-[#B42318]">*</span>
              </span>
              <input
                type="text"
                required
                placeholder="Contoh: H. Ahmad Sudirman"
                value={draft.namaLengkap}
                onChange={(e) => updateField('namaLengkap', e.target.value)}
                className="min-h-[48px] w-full rounded-xl border border-[#DFD9C9] bg-[#FAF8F3] px-3.5 text-base text-[#1B2420] placeholder:text-[#8E9490] focus:border-[#1B5E4A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B5E4A]/15"
              />
            </label>

            <label className="block space-y-1.5 sm:col-span-2">
              <span className="text-sm font-medium text-[#1B2420]">
                Alamat / Dusun / Desa
              </span>
              <input
                type="text"
                placeholder="Contoh: Dusun Krajan RT 02 / RW 01, Desa Sukamaju"
                value={draft.alamat}
                onChange={(e) => updateField('alamat', e.target.value)}
                className="min-h-[48px] w-full rounded-xl border border-[#DFD9C9] bg-[#FAF8F3] px-3.5 text-sm text-[#1B2420] placeholder:text-[#8E9490] focus:border-[#1B5E4A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B5E4A]/15"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-sm font-medium text-[#1B2420]">
                No. WhatsApp (Opsional)
              </span>
              <input
                type="tel"
                inputMode="tel"
                placeholder="0812... (otomatis format 62)"
                value={draft.noWhatsapp}
                onChange={(e) => updateField('noWhatsapp', e.target.value)}
                onBlur={(e) => updateField('noWhatsapp', formatWhatsapp62(e.target.value))}
                className="font-mono-num min-h-[48px] w-full rounded-xl border border-[#DFD9C9] bg-[#FAF8F3] px-3.5 text-sm text-[#1B2420] placeholder:text-[#8E9490] focus:border-[#1B5E4A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B5E4A]/15"
              />
              {draft.noWhatsapp && (
                <span className="block text-xs text-[#4F6D5A]">
                  Format WA tersimpan:{' '}
                  <span className="font-mono-num font-medium">
                    {formatWhatsapp62(draft.noWhatsapp) || '-'}
                  </span>
                </span>
              )}
            </label>

            <label className="block space-y-1.5">
              <span className="block text-sm font-medium text-[#1B2420]">Usia</span>
              <select
                value={draft.usia}
                onChange={(e) => updateField('usia', e.target.value)}
                className="font-mono-num min-h-[48px] w-full rounded-xl border border-[#DFD9C9] bg-[#FAF8F3] px-3.5 text-sm text-[#1B2420] focus:border-[#1B5E4A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B5E4A]/15"
              >
                <option value="">Pilih usia (1–100 th)</option>
                {draft.usia && !AGE_OPTIONS.includes(draft.usia) && (
                  <option value={draft.usia}>{draft.usia}</option>
                )}
                {AGE_OPTIONS.map((age) => (
                  <option key={age} value={age}>
                    {age}
                  </option>
                ))}
              </select>
            </label>

            <div className="space-y-2 sm:col-span-2">
              <span className="block text-sm font-medium text-[#1B2420]">Pekerjaan</span>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {OCCUPATION_OPTIONS.map((job) => {
                  const selected = draft.pekerjaan === job;
                  return (
                    <button
                      key={job}
                      type="button"
                      onClick={() => updateField('pekerjaan', selected ? '' : job)}
                      className={`min-h-[44px] rounded-xl border px-3 text-sm font-medium transition-colors ${
                        selected
                          ? 'border-[#1B5E4A] bg-[#E9F2EE] text-[#1B5E4A]'
                          : 'border-[#DFD9C9] bg-[#FAF8F3] text-[#1B2420] hover:bg-[#EFEBE0]'
                      }`}
                    >
                      {job}
                    </button>
                  );
                })}
              </div>
              {draft.pekerjaan === 'Lainnya' && (
                <input
                  type="text"
                  placeholder="Tuliskan pekerjaan responden..."
                  value={draft.pekerjaanLainnya}
                  onChange={(e) => updateField('pekerjaanLainnya', e.target.value)}
                  className="mt-2 min-h-[46px] w-full rounded-xl border border-[#DFD9C9] bg-white px-3.5 text-sm text-[#1B2420] focus:border-[#1B5E4A] focus:outline-none focus:ring-2 focus:ring-[#1B5E4A]/15"
                />
              )}
            </div>
          </div>
        </section>
      )}

      {/* BAGIAN B — IMPIAN & PENGALAMAN UMROH */}
      {visibleStep(1) && (
        <section className="rounded-2xl border border-[#DFD9C9] bg-white p-5 sm:p-6 space-y-5">
          <div className="border-b border-[#EFEBE0] pb-3">
            <p className="text-xs font-medium text-[#87621D]">Bagian B · Situation</p>
            <h2 className="font-display text-xl font-semibold text-[#1B2420]">
              Impian &amp; Pengalaman Umroh
            </h2>
          </div>

          <RadioBlock
            label="Bagaimana keinginan Bapak/Ibu untuk menunaikan ibadah umroh?"
            options={UMROH_DESIRE_OPTIONS}
            value={draft.keinginanUmroh}
            onSelect={(v) => updateField('keinginanUmroh', v)}
          />

          <RadioBlock
            label="Pengalaman ibadah umroh sebelumnya"
            options={UMROH_EXPERIENCE_OPTIONS}
            value={draft.pengalamanUmroh}
            onSelect={(v) => updateField('pengalamanUmroh', v)}
          />

          <RadioBlock
            label="Jika Allah mudahkan, ingin berangkat bersama siapa?"
            options={COMPANION_OPTIONS}
            value={draft.inginMengajak}
            onSelect={(v) => updateField('inginMengajak', v)}
            columns={2}
          />

          <RadioBlock
            label="Target waktu keberangkatan yang diharapkan"
            options={TIME_TARGET_OPTIONS}
            value={draft.targetBerangkat}
            onSelect={(v) => updateField('targetBerangkat', v)}
            columns={2}
          />
        </section>
      )}

      {/* BAGIAN C — KENDALA & KEBUTUHAN */}
      {visibleStep(2) && (
        <section className="rounded-2xl border border-[#DFD9C9] bg-white p-5 sm:p-6 space-y-5">
          <div className="border-b border-[#EFEBE0] pb-3">
            <p className="text-xs font-medium text-[#87621D]">Bagian C · Problem</p>
            <h2 className="font-display text-xl font-semibold text-[#1B2420]">
              Kendala &amp; Kebutuhan
            </h2>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-sm font-medium text-[#1B2420]">
                Apa kendala utama saat ini?
              </span>
              <span className="text-xs text-[#4B5851] tabular-nums shrink-0">
                Maks. 2 ({draft.kendalaUtama.length}/2)
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {OBSTACLE_OPTIONS.map((item) => {
                const checked = draft.kendalaUtama.includes(item);
                const disabled = !checked && draft.kendalaUtama.length >= 2;
                return (
                  <button
                    key={item}
                    type="button"
                    disabled={disabled}
                    onClick={() => toggleLimitedCheckbox('kendalaUtama', item, 2)}
                    className={`flex min-h-[48px] items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors ${
                      checked
                        ? 'border-[#1B5E4A] bg-[#E9F2EE] font-medium text-[#1B5E4A]'
                        : disabled
                        ? 'border-[#EAE5D8] bg-[#FAF8F3] text-[#9BA09D] cursor-not-allowed'
                        : 'border-[#DFD9C9] bg-[#FAF8F3] text-[#1B2420] hover:bg-[#EFEBE0]'
                    }`}
                  >
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                        checked
                          ? 'border-[#1B5E4A] bg-[#1B5E4A] text-white'
                          : 'border-[#C7BFA9] bg-white'
                      }`}
                    >
                      {checked && <Check className="h-3.5 w-3.5" />}
                    </span>
                    <span>{item}</span>
                  </button>
                );
              })}
            </div>
            {draft.kendalaUtama.includes('Lainnya') && (
              <input
                type="text"
                placeholder="Tuliskan kendala lainnya..."
                value={draft.kendalaLainnya}
                onChange={(e) => updateField('kendalaLainnya', e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-[#DFD9C9] bg-white px-3.5 text-sm text-[#1B2420] focus:border-[#1B5E4A] focus:outline-none focus:ring-2 focus:ring-[#1B5E4A]/15"
              />
            )}
          </div>

          <div className="space-y-2.5 pt-2">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-sm font-medium text-[#1B2420]">
                Informasi apa yang paling dibutuhkan Bapak/Ibu?
              </span>
              <span className="text-xs text-[#4B5851] tabular-nums shrink-0">
                Maks. 2 ({draft.infoDibutuhkan.length}/2)
              </span>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {INFO_NEEDED_OPTIONS.map((item) => {
                const checked = draft.infoDibutuhkan.includes(item);
                const disabled = !checked && draft.infoDibutuhkan.length >= 2;
                return (
                  <button
                    key={item}
                    type="button"
                    disabled={disabled}
                    onClick={() => toggleLimitedCheckbox('infoDibutuhkan', item, 2)}
                    className={`flex min-h-[48px] items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors ${
                      checked
                        ? 'border-[#1B5E4A] bg-[#E9F2EE] font-medium text-[#1B5E4A]'
                        : disabled
                        ? 'border-[#EAE5D8] bg-[#FAF8F3] text-[#9BA09D] cursor-not-allowed'
                        : 'border-[#DFD9C9] bg-[#FAF8F3] text-[#1B2420] hover:bg-[#EFEBE0]'
                    }`}
                  >
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                        checked
                          ? 'border-[#1B5E4A] bg-[#1B5E4A] text-white'
                          : 'border-[#C7BFA9] bg-white'
                      }`}
                    >
                      {checked && <Check className="h-3.5 w-3.5" />}
                    </span>
                    <span>{item}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* BAGIAN D — PRIORITAS & DAMPAK */}
      {visibleStep(3) && (
        <section className="rounded-2xl border border-[#DFD9C9] bg-white p-5 sm:p-6 space-y-5">
          <div className="border-b border-[#EFEBE0] pb-3">
            <p className="text-xs font-medium text-[#87621D]">Bagian D · Implication</p>
            <h2 className="font-display text-xl font-semibold text-[#1B2420]">
              Prioritas &amp; Dampak
            </h2>
          </div>

          <RadioBlock
            label="Apakah sebelumnya pernah merencanakan atau menabung khusus umroh?"
            options={PLANNING_HISTORY_OPTIONS}
            value={draft.pernahMerencanakan}
            onSelect={(v) => updateField('pernahMerencanakan', v)}
          />

          <label className="block space-y-1.5">
            <span className="text-sm font-medium text-[#1B2420]">
              Alasan rencana tersebut belum terwujud hingga saat ini
            </span>
            <textarea
              rows={3}
              placeholder="Ceritakan singkat (mis. terpakai kebutuhan pendidikan anak, menunggu pasangan, atau belum yakin memilih travel)..."
              value={draft.alasanBelumTerwujud}
              onChange={(e) => updateField('alasanBelumTerwujud', e.target.value)}
              className="w-full rounded-xl border border-[#DFD9C9] bg-[#FAF8F3] px-3.5 py-3 text-sm text-[#1B2420] placeholder:text-[#8E9490] focus:border-[#1B5E4A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B5E4A]/15"
            />
          </label>

          <RadioBlock
            label="Menurut Bapak/Ibu, seberapa penting mulai merencanakan umroh dari sekarang?"
            options={URGENCY_OPTIONS}
            value={draft.pentingnyaMerencanakan}
            onSelect={(v) => updateField('pentingnyaMerencanakan', v)}
          />
        </section>
      )}

      {/* BAGIAN E — SOLUSI & KESIAPAN */}
      {visibleStep(4) && (
        <section className="rounded-2xl border border-[#DFD9C9] bg-white p-5 sm:p-6 space-y-5">
          <div className="border-b border-[#EFEBE0] pb-3">
            <p className="text-xs font-medium text-[#87621D]">Bagian E · Need-Payoff</p>
            <h2 className="font-display text-xl font-semibold text-[#1B2420]">
              Solusi &amp; Kesiapan
            </h2>
          </div>

          <RadioBlock
            label="Minat mendapatkan pendampingan perencanaan umroh (gratis & tanpa paksaan)"
            options={INTEREST_OPTIONS}
            value={draft.minatPendampingan}
            onSelect={(v) => updateField('minatPendampingan', v)}
          />

          <RadioBlock
            label="Minat mengenal program tabungan umroh resmi perusahaan"
            options={INTEREST_OPTIONS}
            value={draft.minatTabungan}
            onSelect={(v) => updateField('minatTabungan', v)}
          />

          <RadioBlock
            label="Apakah bersedia menerima informasi resmi paket & jadwal keberangkatan melalui WhatsApp?"
            options={CONSENT_OPTIONS}
            value={draft.bersediaInfoPaket}
            onSelect={(v) => updateField('bersediaInfoPaket', v)}
            columns={2}
          />
        </section>
      )}

      {/* PERSETUJUAN TINDAK LANJUT (OPSIONAL) */}
      {visibleStep(5) && (
        <section className="rounded-2xl border border-[#DFD9C9] bg-white p-5 sm:p-6 space-y-5">
          <div className="flex flex-col gap-2 border-b border-[#EFEBE0] pb-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1">
              <p className="text-xs font-medium text-[#87621D]">
                Konfirmasi Responden · Opsional
              </p>
              <h2 className="font-display text-xl font-semibold text-[#1B2420]">
                Persetujuan Tindak Lanjut (Opsional)
              </h2>
              <p className="text-xs text-[#4B5851]">
                Bagian ini boleh dikosongkan atau dilewati jika responden belum mengisi persetujuan maupun tanda tangan.
              </p>
            </div>
            {!showAll && (
              <button
                type="button"
                onClick={() => {
                  setStep(6);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl border border-[#DFD9C9] bg-[#F7F4EC] px-3 text-xs font-medium text-[#4B5851] hover:bg-[#EFEBE0] hover:text-[#1B2420] transition-colors whitespace-nowrap shrink-0"
              >
                Lewati ke Bagian F
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              const next = !draft.persetujuanTindakLanjut;
              onChange({
                ...draft,
                persetujuanTindakLanjut: next,
                namaKonfirmasi:
                  next && !draft.namaKonfirmasi ? draft.namaLengkap : draft.namaKonfirmasi,
                updatedAt: new Date().toISOString(),
              });
            }}
            className={`flex min-h-[56px] w-full items-start gap-3 rounded-xl border p-4 text-left text-sm transition-colors ${
              draft.persetujuanTindakLanjut
                ? 'border-[#1B5E4A] bg-[#E9F2EE] text-[#1B2420]'
                : 'border-[#DFD9C9] bg-[#FAF8F3] text-[#1B2420] hover:bg-[#EFEBE0]'
            }`}
          >
            <span
              className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                draft.persetujuanTindakLanjut
                  ? 'border-[#1B5E4A] bg-[#1B5E4A] text-white'
                  : 'border-[#C7BFA9] bg-white'
              }`}
            >
              {draft.persetujuanTindakLanjut && <Check className="h-3.5 w-3.5" />}
            </span>
            <span className="leading-relaxed">
              Saya menyetujui data yang saya sampaikan digunakan secara terbatas untuk
              silaturahmi, edukasi, dan informasi resmi dari{' '}
              <strong>Pejuang Baitullah</strong>. Saya memahami
              bahwa survei ini bersifat sukarela dan bukan kewajiban mendaftar.
            </span>
          </button>

          <label className="block space-y-1.5">
            <span className="text-sm font-medium text-[#1B2420]">
              Nama Konfirmasi Responden (Opsional)
            </span>
            <input
              type="text"
              placeholder={draft.namaLengkap || 'Nama jelas responden'}
              value={draft.namaKonfirmasi}
              onChange={(e) => updateField('namaKonfirmasi', e.target.value)}
              className="min-h-[48px] w-full rounded-xl border border-[#DFD9C9] bg-[#FAF8F3] px-3.5 text-sm text-[#1B2420] placeholder:text-[#8E9490] focus:border-[#1B5E4A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B5E4A]/15"
            />
          </label>

          <SignaturePad
            value={draft.tandaTanganDataUrl}
            onChange={(url) => updateField('tandaTanganDataUrl', url)}
          />
        </section>
      )}

      {/* BAGIAN F — HASIL PEMETAAN SALES (KHUSUS PETUGAS) */}
      {visibleStep(6) && (
        <section className="rounded-2xl border border-[#B58B3B]/45 bg-[#FDFBF5] p-5 sm:p-6 space-y-5">
          <div className="flex flex-col gap-3 border-b border-[#E9DFC6] pb-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[#87621D]">
                Bagian F · Khusus Petugas — Diisi Setelah Sesi Selesai
              </p>
              <h2 className="font-display text-xl font-semibold text-[#1B2420]">
                Hasil Pemetaan Sales (Kode A–E)
              </h2>
              <p className="text-xs text-[#5C5446]">
                Terisi otomatis dari jawaban Bagian B–E yang sudah diisi. Petugas tetap dapat
                mengubahnya secara manual kapan saja.
              </p>
            </div>

            <button
              type="button"
              onClick={handleApplySuggestion}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#B58B3B] bg-[#FBF6EA] px-4 text-xs font-semibold text-[#705014] hover:bg-[#F3E9CE] transition-colors whitespace-nowrap shrink-0"
            >
              <Lightbulb className="h-4 w-4" />
              {isManualOverride ? 'Kembalikan ke Otomatis' : 'Hitung Ulang Otomatis'}
            </button>
          </div>

          {!answeredMapping && !draft.kodeSales ? (
            <div className="rounded-xl border border-[#E9DFC6] bg-white px-4 py-3 text-xs leading-relaxed text-[#6B6251]">
              Isi jawaban pada Bagian B–E terlebih dahulu agar Kode A–E dan saran follow up terisi secara otomatis.
            </div>
          ) : isManualOverride ? (
            <div className="rounded-xl border border-[#B58B3B]/35 bg-white px-4 py-3.5 text-xs leading-relaxed text-[#4B5851] space-y-2.5">
              <div>
                <strong className="font-semibold text-[#1B2420]">
                  Pilihan manual petugas:{' '}
                  {draft.kodeSales
                    ? `Kode ${draft.kodeSales} (${SALES_CODE_META[draft.kodeSales].shortTitle})`
                    : 'Dikosongkan'}
                  .
                </strong>{' '}
                Hasil otomatis dari isian saat ini adalah{' '}
                <strong className="font-semibold text-[#705014]">
                  Kode {liveSuggestion.code} ({SALES_CODE_META[liveSuggestion.code].shortTitle})
                </strong>
                .
              </div>
              {draft.kodeSales && (
                <div className="flex flex-col gap-2 border-t border-[#EFEBE0] pt-2.5 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-[#1B2420]">
                    <strong className="font-semibold text-[#87621D]">Follow Up:</strong>{' '}
                    {SALES_CODE_META[draft.kodeSales].followUpHint}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setShowRecapModal(true)}
                      className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-[#1B5E4A]/30 bg-[#E9F2EE] px-3 text-xs font-semibold text-[#1B5E4A] hover:bg-[#DCEBE4] transition-colors whitespace-nowrap shrink-0"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Rekap WA
                    </button>
                    <a
                      href={buildWhatsappUrl(draft, waTemplates)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg bg-[#1B5E4A] px-3 text-xs font-semibold text-white hover:bg-[#144738] transition-colors whitespace-nowrap shrink-0"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      Chat WA Follow Up
                    </a>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-[#1B5E4A]/25 bg-[#E9F2EE] px-4 py-3.5 text-xs leading-relaxed text-[#1B2420] space-y-2.5">
              <div>
                <strong className="font-semibold text-[#1B5E4A]">
                  Terisi otomatis — Kode {liveSuggestion.code} (
                  {SALES_CODE_META[liveSuggestion.code].shortTitle}):
                </strong>{' '}
                {liveSuggestion.reason}
              </div>
              <div className="flex flex-col gap-2 border-t border-[#1B5E4A]/15 pt-2.5 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-[#1B2420]">
                  <strong className="font-semibold text-[#1B5E4A]">Follow Up:</strong>{' '}
                  {SALES_CODE_META[liveSuggestion.code].followUpHint}
                </p>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowRecapModal(true)}
                    className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-[#1B5E4A]/35 bg-white px-3 text-xs font-semibold text-[#1B5E4A] hover:bg-[#F4FAF7] transition-colors whitespace-nowrap shrink-0"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Rekap WA
                  </button>
                  <a
                    href={buildWhatsappUrl(
                      {
                        ...draft,
                        kodeSales: draft.kodeSales || liveSuggestion.code,
                      },
                      waTemplates
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg bg-[#1B5E4A] px-3 text-xs font-semibold text-white hover:bg-[#144738] transition-colors whitespace-nowrap shrink-0"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    Chat WA Follow Up
                  </a>
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-2.5">
            {(['A', 'B', 'C', 'D', 'E'] as SalesCode[]).map((code) => {
              const meta = SALES_CODE_META[code];
              const selected = draft.kodeSales === code;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => handleSelectManualCode(code)}
                  className={`flex min-h-[60px] w-full items-start gap-3.5 rounded-xl border p-3.5 text-left transition-colors ${
                    selected
                      ? `${meta.accentClass} ring-1 ring-inset ring-current/20`
                      : 'border-[#DFD9C9] bg-white hover:bg-[#F7F4EC]'
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-mono-num text-sm font-bold ${
                      selected
                        ? 'bg-[#1B5E4A] text-white'
                        : 'bg-[#F2EEE3] text-[#1B2420]'
                    }`}
                    style={selected ? { backgroundColor: meta.dotColor } : undefined}
                  >
                    {code}
                  </span>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="text-sm font-semibold text-[#1B2420]">
                      {meta.shortTitle}
                    </div>
                    <div className="text-xs text-[#4B5851] leading-relaxed">
                      {meta.description}
                    </div>
                    <div className={`text-xs leading-relaxed pt-0.5 ${selected ? 'text-[#1B2420]' : 'text-[#6B736E]'}`}>
                      <span className="font-medium">Follow up:</span> {meta.followUpHint}
                    </div>
                  </div>
                  {selected && (
                    <Check className="mt-1.5 h-4 w-4 shrink-0 text-[#1B5E4A]" />
                  )}
                </button>
              );
            })}
          </div>

          <label className="block space-y-1.5">
            <span className="text-sm font-medium text-[#1B2420]">
              Catatan Hasil Obrolan / Momen Emosional / Titipan Doa
            </span>
            <textarea
              rows={4}
              placeholder="Catat hal penting dari percakapan, alasan menyentuh, waktu terbaik menghubungi, atau titipan doa responden..."
              value={draft.catatanPetugas}
              onChange={(e) => updateField('catatanPetugas', e.target.value)}
              className="w-full rounded-xl border border-[#DFD9C9] bg-white px-3.5 py-3 text-sm text-[#1B2420] placeholder:text-[#8E9490] focus:border-[#1B5E4A] focus:outline-none focus:ring-2 focus:ring-[#1B5E4A]/15"
            />
          </label>
        </section>
      )}

      {/* Navigation & Primary Submit Bar */}
      <div className="flex flex-col gap-2.5 rounded-2xl border border-[#DFD9C9] bg-white p-3.5 sm:p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          {!showAll && step > 0 && (
            <button
              type="button"
              onClick={() => {
                setStep((s) => Math.max(0, s - 1));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex min-h-[46px] flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-xl border border-[#DFD9C9] bg-[#F7F4EC] px-4 text-sm font-medium text-[#1B2420] hover:bg-[#EFEBE0] transition-colors whitespace-nowrap"
            >
              <ChevronLeft className="h-4 w-4 shrink-0" />
              Sebelumnya
            </button>
          )}
          <span className="hidden text-xs text-[#4B5851] sm:inline">
            {draftSavedLabel}
          </span>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
          {!showAll && step < STEPS.length - 1 ? (
            <>
              <button
                type="submit"
                className="inline-flex min-h-[46px] flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-xl border border-[#1B5E4A]/30 bg-[#E9F2EE] px-4 text-sm font-semibold text-[#1B5E4A] hover:bg-[#DCEBE4] transition-colors whitespace-nowrap"
              >
                <Save className="h-4 w-4 shrink-0" />
                Simpan
              </button>
              <button
                type="button"
                onClick={() => {
                  if (step === 0 && !draft.namaLengkap.trim()) {
                    setValidationError('Mohon isi Nama Lengkap responden sebelum lanjut.');
                    return;
                  }
                  setValidationError('');
                  setStep((s) => Math.min(STEPS.length - 1, s + 1));
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex min-h-[46px] flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-xl bg-[#1B5E4A] px-4 sm:px-5 text-sm font-semibold text-white hover:bg-[#144738] transition-colors whitespace-nowrap"
              >
                Berikutnya
                <ChevronRight className="h-4 w-4 shrink-0" />
              </button>
            </>
          ) : (
            <button
              type="submit"
              className="inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-[#1B5E4A] px-6 text-sm font-semibold text-white hover:bg-[#144738] transition-colors whitespace-nowrap"
            >
              <Save className="h-4 w-4 shrink-0" />
              {isEditing ? 'Simpan Perubahan' : 'Simpan Data Survei'}
            </button>
          )}
        </div>
      </div>

      {showRecapModal && (
        <RecapWaModal
          title={`Rekap — ${draft.namaLengkap.trim() || 'Responden Baru'}`}
          subtitle="Ringkasan hasil survei siap dikirim & disimpan ke WhatsApp"
          initialText={buildSingleRecapText({
            ...draft,
            kodeSales:
              draft.kodeSales || (answeredMapping ? liveSuggestion.code : ''),
          })}
          defaultTargetWa={recapWaNumber}
          onSaveTargetWa={onUpdateRecapWaNumber}
          onClose={() => setShowRecapModal(false)}
          onNotify={onNotify}
        />
      )}
    </form>
  );
};

interface RadioBlockProps<T extends string> {
  label: string;
  options: readonly T[];
  value: T | '';
  onSelect: (val: T | '') => void;
  columns?: 1 | 2;
}

function RadioBlock<T extends string>({
  label,
  options,
  value,
  onSelect,
  columns = 1,
}: RadioBlockProps<T>) {
  return (
    <div className="space-y-2.5">
      <span className="block text-sm font-medium text-[#1B2420] leading-snug">
        {label}
      </span>
      <div
        className={`grid grid-cols-1 gap-2 ${
          columns === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-3'
        }`}
      >
        {options.map((opt) => {
          const selected = value === opt;
          return (
            <button
              key={opt}
              type="button"
              onClick={() => onSelect(selected ? '' : opt)}
              className={`flex min-h-[48px] items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors ${
                selected
                  ? 'border-[#1B5E4A] bg-[#E9F2EE] font-medium text-[#1B5E4A]'
                  : 'border-[#DFD9C9] bg-[#FAF8F3] text-[#1B2420] hover:bg-[#EFEBE0]'
              }`}
            >
              <span>{opt}</span>
              <span
                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                  selected
                    ? 'border-[#1B5E4A] bg-[#1B5E4A]'
                    : 'border-[#C7BFA9] bg-white'
                }`}
              >
                {selected && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
