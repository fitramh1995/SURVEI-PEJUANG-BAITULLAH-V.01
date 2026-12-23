import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  CloudOff,
  CloudUpload,
  Copy,
  Download,
  ExternalLink,
  MessageCircle,
  Pencil,
  Printer,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Send,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  DEFAULT_WA_TEMPLATES,
  SALES_CODE_META,
  SalesCode,
  SurveyRecord,
  WaTemplates,
  WebhookConfig,
} from '../types/survey';
import {
  buildBatchRecapText,
  buildSingleRecapText,
  buildWhatsappMessage,
  buildWhatsappUrl,
  displayOccupation,
  exportRecordsToCsv,
  exportRecordsToJson,
  formatDateID,
  parseImportedFileContent,
} from '../utils/surveyHelpers';
import { RecapWaModal } from './RecapWaModal';

interface CrmDashboardProps {
  records: SurveyRecord[];
  webhookConfig: WebhookConfig;
  waTemplates: WaTemplates;
  isSyncingAll: boolean;
  onEdit: (record: SurveyRecord) => void;
  onDelete: (id: string) => void;
  onPrint: (record: SurveyRecord) => void;
  onClearDummy: () => void;
  onImportRecords: (imported: SurveyRecord[]) => void;
  onSyncOne: (record: SurveyRecord) => void;
  onSyncAll: () => void;
  onUpdateWaTemplate: (code: SalesCode, text: string) => void;
  onResetWaTemplate: (code: SalesCode) => void;
  onUpdateRecapWaNumber: (wa: string) => void;
  onNewSurvey: () => void;
  onNotify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

export const CrmDashboard: React.FC<CrmDashboardProps> = ({
  records,
  webhookConfig,
  waTemplates,
  isSyncingAll,
  onEdit,
  onDelete,
  onPrint,
  onClearDummy,
  onImportRecords,
  onSyncOne,
  onSyncAll,
  onUpdateWaTemplate,
  onResetWaTemplate,
  onUpdateRecapWaNumber,
  onNewSurvey,
  onNotify,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [codeFilter, setCodeFilter] = useState<SalesCode | 'ALL' | 'UNMAPPED'>('ALL');
  const [areaFilter, setAreaFilter] = useState<string>('ALL');
  const [waPreviewRecord, setWaPreviewRecord] = useState<SurveyRecord | null>(null);
  const [waModalMode, setWaModalMode] = useState<'message' | 'template'>('message');
  const [waDraftMessage, setWaDraftMessage] = useState<string>('');
  const [waDraftTemplate, setWaDraftTemplate] = useState<string>('');
  const [recapModalState, setRecapModalState] = useState<{
    title: string;
    subtitle: string;
    text: string;
  } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const openBatchRecapModal = () => {
    const parts: string[] = [];
    if (codeFilter === 'UNMAPPED') parts.push('Belum di-kode');
    else if (codeFilter !== 'ALL') parts.push(`Kode ${codeFilter}`);
    if (areaFilter !== 'ALL') parts.push(areaFilter);
    if (searchQuery.trim()) parts.push(`Cari "${searchQuery.trim()}"`);
    const filterNote = parts.join(' · ') || 'Semua Data';

    setRecapModalState({
      title: `Rekap ${filteredRecords.length} Responden`,
      subtitle: `Filter aktif: ${filterNote}`,
      text: buildBatchRecapText(filteredRecords, filterNote),
    });
  };

  const openSingleRecapModal = (record: SurveyRecord) => {
    setRecapModalState({
      title: `Rekap — ${record.namaLengkap}`,
      subtitle: `Ringkasan lengkap hasil survei & link follow up`,
      text: buildSingleRecapText(record),
    });
  };

  const openWaModal = (record: SurveyRecord) => {
    const code = (record.kodeSales || 'D') as SalesCode;
    setWaPreviewRecord(record);
    setWaModalMode('message');
    setWaDraftMessage(buildWhatsappMessage(record, waTemplates));
    setWaDraftTemplate(waTemplates[code] || DEFAULT_WA_TEMPLATES[code]);
  };

  const handleSaveModalTemplate = () => {
    if (!waPreviewRecord) return;
    const code = (waPreviewRecord.kodeSales || 'D') as SalesCode;
    const cleaned = waDraftTemplate.trim();
    if (!cleaned) {
      onNotify('Isi template pesan tidak boleh kosong.', 'error');
      return;
    }
    onUpdateWaTemplate(code, cleaned);
    const updatedTemplates: WaTemplates = { ...waTemplates, [code]: cleaned };
    setWaDraftMessage(buildWhatsappMessage(waPreviewRecord, updatedTemplates));
    setWaModalMode('message');
    onNotify(`Template WA Kode ${code} berhasil disimpan.`, 'success');
  };

  const handleResetModalTemplate = () => {
    if (!waPreviewRecord) return;
    const code = (waPreviewRecord.kodeSales || 'D') as SalesCode;
    onResetWaTemplate(code);
    const def = DEFAULT_WA_TEMPLATES[code];
    setWaDraftTemplate(def);
    setWaDraftMessage(
      buildWhatsappMessage(waPreviewRecord, { ...waTemplates, [code]: def })
    );
    onNotify(`Template WA Kode ${code} dikembalikan ke default.`, 'info');
  };

  const dummyCount = useMemo(
    () => records.filter((r) => r.isDummy).length,
    [records]
  );

  const localUnsyncedCount = useMemo(
    () => records.filter((r) => r.syncStatus !== 'synced').length,
    [records]
  );

  const kpi = useMemo(() => {
    const total = records.length;
    const counts: Record<SalesCode, number> = { A: 0, B: 0, C: 0, D: 0, E: 0 };
    let bersedia = 0;

    records.forEach((r) => {
      if (r.kodeSales && r.kodeSales in counts) {
        counts[r.kodeSales as SalesCode]++;
      }
      if (r.bersediaInfoPaket === 'Ya, bersedia') {
        bersedia++;
      }
    });

    const pctBersedia = total > 0 ? Math.round((bersedia / total) * 100) : 0;
    return { total, counts, bersedia, pctBersedia };
  }, [records]);

  const areas = useMemo(() => {
    const set = new Set<string>();
    records.forEach((r) => {
      const cleaned = r.alamat.trim();
      if (cleaned) set.add(cleaned);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  }, [records]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((r) => {
      if (codeFilter === 'UNMAPPED' && r.kodeSales) return false;
      if (codeFilter !== 'ALL' && codeFilter !== 'UNMAPPED' && r.kodeSales !== codeFilter) {
        return false;
      }
      if (areaFilter !== 'ALL' && r.alamat.trim() !== areaFilter) return false;
      if (q) {
        const hay = `${r.namaLengkap} ${r.noWhatsapp} ${r.alamat} ${r.noForm} ${r.catatanPetugas}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [records, codeFilter, areaFilter, searchQuery]);

  const handleImportChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const imported = parseImportedFileContent(text, file.name);
      onImportRecords(imported);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal membaca file import.';
      onNotify(msg, 'error');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleCopyWa = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify('Template pesan WhatsApp berhasil disalin.', 'success');
    } catch {
      onNotify('Tidak dapat menyalin otomatis. Silakan blok dan salin manual.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Action Toolbar */}
      <section className="rounded-2xl border border-[#DFD9C9] bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="space-y-1">
            <p className="text-xs font-medium text-[#87621D]">
              Pejuang Baitullah
            </p>
            <h1 className="font-display text-2xl font-bold text-[#1B2420] sm:text-3xl">
              Rekap &amp; CRM Survei
            </h1>
            <p className="text-sm text-[#4B5851]">
              Pantau hasil pemetaan responden, tindak lanjuti lewat WhatsApp, dan kelola ekspor data lapangan.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center shrink-0">
            <button
              type="button"
              onClick={openBatchRecapModal}
              className="col-span-2 sm:col-span-1 inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#1B5E4A] px-3.5 text-xs font-semibold text-white hover:bg-[#144738] transition-colors whitespace-nowrap shrink-0"
            >
              <Send className="h-4 w-4 shrink-0" />
              Kirim Rekap WA
            </button>

            <button
              type="button"
              onClick={() => {
                if (records.length === 0) {
                  onNotify('Belum ada data untuk diekspor.', 'info');
                  return;
                }
                exportRecordsToCsv(records);
                onNotify('File CSV berhasil diunduh (siap dibuka di Excel/Sheets).', 'success');
              }}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#1B5E4A]/30 bg-[#E9F2EE] px-3 text-xs font-semibold text-[#1B5E4A] hover:bg-[#DCEBE4] transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="h-4 w-4 shrink-0" />
              Export CSV
            </button>

            <button
              type="button"
              onClick={() => {
                if (records.length === 0) {
                  onNotify('Belum ada data untuk di-backup.', 'info');
                  return;
                }
                exportRecordsToJson(records);
                onNotify('File backup JSON berhasil diunduh.', 'success');
              }}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#DFD9C9] bg-[#F7F4EC] px-3 text-xs font-medium text-[#1B2420] hover:bg-[#EFEBE0] transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="h-4 w-4 shrink-0" />
              Backup JSON
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.json,text/csv,application/json"
              onChange={handleImportChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="col-span-2 sm:col-span-1 inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#DFD9C9] bg-white px-3 text-xs font-medium text-[#1B2420] hover:bg-[#F7F4EC] transition-colors whitespace-nowrap shrink-0"
            >
              <Upload className="h-4 w-4 shrink-0" />
              Import CSV/JSON
            </button>

            {webhookConfig.url.trim() && localUnsyncedCount > 0 && (
              <button
                type="button"
                disabled={isSyncingAll}
                onClick={onSyncAll}
                className="col-span-2 sm:col-span-1 inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#B58B3B]/50 bg-[#FBF6EA] px-3 text-xs font-semibold text-[#705014] hover:bg-[#F3E9CE] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
              >
                <RefreshCw className={`h-3.5 w-3.5 shrink-0 ${isSyncingAll ? 'animate-spin' : ''}`} />
                Sinkronkan ({localUnsyncedCount})
              </button>
            )}
          </div>
        </div>

        {/* Dummy Data Quick Clear Notice */}
        {dummyCount > 0 && (
          <div className="mt-4 flex flex-col gap-2.5 rounded-xl border border-[#B58B3B]/35 bg-[#FBF6EA] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-[#6B5016] leading-relaxed">
              Saat ini terdapat <strong className="tabular-nums">{dummyCount} data contoh (dummy)</strong> untuk memperlihatkan tampilan awal aplikasi.
            </p>
            <button
              type="button"
              onClick={onClearDummy}
              className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-[#B58B3B]/50 bg-white px-3 text-xs font-semibold text-[#705014] hover:bg-[#F3E9CE] transition-colors whitespace-nowrap shrink-0"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Hapus Semua Data Contoh
            </button>
          </div>
        )}
      </section>

      {/* KPI Summary Strip */}
      <section className="grid grid-cols-2 gap-2.5 sm:gap-3 sm:grid-cols-4 lg:grid-cols-7">
        <KpiCard label="Total Responden" value={String(kpi.total)} emphasize />
        <KpiCard label="Kode A" sub="Siap" value={String(kpi.counts.A)} accent="#1B5E4A" />
        <KpiCard label="Kode B" sub="Rencana" value={String(kpi.counts.B)} accent="#B58B3B" />
        <KpiCard label="Kode C" sub="Tabungan" value={String(kpi.counts.C)} accent="#4F6D5A" />
        <KpiCard label="Kode D" sub="Edukasi" value={String(kpi.counts.D)} accent="#7A7263" />
        <KpiCard label="Kode E" sub="Doa" value={String(kpi.counts.E)} accent="#8A857C" />
        <div className="col-span-2 sm:col-span-2 lg:col-span-1">
          <KpiCard
            label="Bersedia Dihubungi"
            sub={`${kpi.bersedia} dari ${kpi.total}`}
            value={`${kpi.pctBersedia}%`}
            emphasize
          />
        </div>
      </section>

      {/* Filter & Search Bar */}
      <section className="rounded-2xl border border-[#DFD9C9] bg-white p-4 sm:p-5 space-y-3.5">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <label className="relative block md:col-span-7">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B736E]" />
            <input
              type="search"
              placeholder="Cari nama, nomor WhatsApp, alamat, atau catatan..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="min-h-[46px] w-full rounded-xl border border-[#DFD9C9] bg-[#FAF8F3] pl-10 pr-3.5 text-sm text-[#1B2420] placeholder:text-[#8E9490] focus:border-[#1B5E4A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B5E4A]/15"
            />
          </label>

          <select
            aria-label="Filter berdasarkan Dusun atau Alamat"
            value={areaFilter}
            onChange={(e) => setAreaFilter(e.target.value)}
            className="min-h-[46px] w-full rounded-xl border border-[#DFD9C9] bg-[#FAF8F3] px-3.5 text-sm text-[#1B2420] focus:border-[#1B5E4A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B5E4A]/15 md:col-span-5"
          >
            <option value="ALL">Semua Alamat / Dusun ({areas.length})</option>
            {areas.map((area) => (
              <option key={area} value={area}>
                {area}
              </option>
            ))}
          </select>
        </div>

        <div className="no-scrollbar flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible">
          {(
            [
              { id: 'ALL', label: `Semua (${kpi.total})` },
              { id: 'A', label: `A · ${kpi.counts.A}` },
              { id: 'B', label: `B · ${kpi.counts.B}` },
              { id: 'C', label: `C · ${kpi.counts.C}` },
              { id: 'D', label: `D · ${kpi.counts.D}` },
              { id: 'E', label: `E · ${kpi.counts.E}` },
              { id: 'UNMAPPED', label: 'Belum Di-kode' },
            ] as const
          ).map((tab) => {
            const active = codeFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCodeFilter(tab.id)}
                className={`min-h-[38px] rounded-xl px-3 text-xs font-semibold tabular-nums transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#1B5E4A] text-white'
                    : 'bg-[#F7F4EC] text-[#4B5851] hover:bg-[#EFEBE0] hover:text-[#1B2420]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Respondent List */}
      {filteredRecords.length === 0 ? (
        <section className="rounded-2xl border border-[#DFD9C9] bg-white px-6 py-12 text-center space-y-3">
          <p className="font-display text-lg font-semibold text-[#1B2420]">
            {records.length === 0
              ? 'Belum ada data survei tersimpan'
              : 'Tidak ada data yang cocok dengan filter'}
          </p>
          <p className="mx-auto max-w-md text-sm text-[#4B5851]">
            {records.length === 0
              ? 'Mulai isi formulir survei baru di lapangan. Semua data tersimpan otomatis di perangkat ini.'
              : 'Coba ubah kata kunci pencarian atau pilih filter Kode A–E lainnya.'}
          </p>
          {records.length === 0 ? (
            <button
              type="button"
              onClick={onNewSurvey}
              className="mt-2 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#1B5E4A] px-5 text-sm font-semibold text-white hover:bg-[#144738] transition-colors"
            >
              Isi Survei Pertama
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setCodeFilter('ALL');
                setAreaFilter('ALL');
              }}
              className="mt-2 inline-flex min-h-[42px] items-center justify-center rounded-xl border border-[#DFD9C9] bg-[#F7F4EC] px-4 text-xs font-semibold text-[#1B2420] hover:bg-[#EFEBE0] transition-colors"
            >
              Reset Filter
            </button>
          )}
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
          {filteredRecords.map((record) => {
            const codeMeta = record.kodeSales
              ? SALES_CODE_META[record.kodeSales as SalesCode]
              : null;
            return (
              <article
                key={record.id}
                className="flex flex-col justify-between rounded-2xl border border-[#DFD9C9] bg-white p-5 transition-colors hover:border-[#C7BFA9]"
              >
                <div className="space-y-3">
                  {/* Top unboxed kicker metadata */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#4B5851]">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {codeMeta ? (
                        <span
                          className={`font-semibold ${codeMeta.textClass}`}
                        >
                          Kode {record.kodeSales} · {codeMeta.shortTitle}
                        </span>
                      ) : (
                        <span className="font-medium text-[#7A7263]">
                          Belum di-kode
                        </span>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num">{formatDateID(record.tanggalSurvei)}</span>
                      {record.noForm && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono-num">{record.noForm}</span>
                        </>
                      )}
                      {record.isDummy && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#87621D]">Contoh</span>
                        </>
                      )}
                    </div>

                    {/* Sync status indicator */}
                    <button
                      type="button"
                      onClick={() => {
                        if (webhookConfig.url.trim()) onSyncOne(record);
                      }}
                      className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                        record.syncStatus === 'synced'
                          ? 'text-[#1B5E4A]'
                          : record.syncStatus === 'error'
                          ? 'text-[#B42318]'
                          : 'text-[#6B736E]'
                      }`}
                      title={
                        record.syncStatus === 'synced'
                          ? 'Tersinkron ke webhook'
                          : record.syncStatus === 'error'
                          ? record.lastSyncError || 'Gagal sinkron'
                          : 'Tersimpan di perangkat lokal'
                      }
                    >
                      {record.syncStatus === 'synced' ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Tersinkron
                        </>
                      ) : record.syncStatus === 'error' ? (
                        <>
                          <CloudOff className="h-3.5 w-3.5" />
                          Gagal Sinkron
                        </>
                      ) : (
                        <>
                          <CloudUpload className="h-3.5 w-3.5" />
                          Lokal
                        </>
                      )}
                    </button>
                  </div>

                  {/* Name & Address */}
                  <div className="space-y-1">
                    <h3 className="font-display text-lg font-semibold text-[#1B2420] leading-snug">
                      {record.namaLengkap}
                    </h3>
                    <p className="text-sm text-[#4B5851]">
                      {record.alamat || 'Alamat belum diisi'}
                    </p>
                  </div>

                  {/* Compact Key Info Row */}
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 border-y border-[#F2EEE3] py-3 text-xs">
                    <div>
                      <span className="text-[#6B736E]">WhatsApp: </span>
                      <span className="font-mono-num font-medium text-[#1B2420]">
                        {record.noWhatsapp || '-'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#6B736E]">Target: </span>
                      <span className="font-medium text-[#1B2420]">
                        {record.targetBerangkat || '-'}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#6B736E]">Usia / Profesi: </span>
                      <span className="font-medium text-[#1B2420]">
                        {record.usia || '-'} · {displayOccupation(record)}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#6B736E]">Info Paket: </span>
                      <span
                        className={`font-medium ${
                          record.bersediaInfoPaket === 'Ya, bersedia'
                            ? 'text-[#1B5E4A]'
                            : 'text-[#5C5446]'
                        }`}
                      >
                        {record.bersediaInfoPaket === 'Ya, bersedia'
                          ? 'Bersedia'
                          : record.bersediaInfoPaket === 'Nanti saja / belum bersedia'
                          ? 'Belum bersedia'
                          : '-'}
                      </span>
                    </div>
                  </div>

                  {record.catatanPetugas && (
                    <p className="line-clamp-2 text-xs leading-relaxed text-[#4B5851]">
                      <span className="font-medium text-[#1B2420]">Catatan: </span>
                      {record.catatanPetugas}
                    </p>
                  )}
                </div>

                {/* Action Row */}
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openWaModal(record)}
                    className="inline-flex min-h-[42px] min-w-[112px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#1B5E4A] px-3 text-xs font-semibold text-white hover:bg-[#144738] transition-colors whitespace-nowrap"
                  >
                    <MessageCircle className="h-4 w-4 shrink-0" />
                    Chat WA
                  </button>

                  <button
                    type="button"
                    onClick={() => onEdit(record)}
                    className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#DFD9C9] bg-[#FAF8F3] px-2.5 sm:px-3 text-xs font-medium text-[#1B2420] hover:bg-[#EFEBE0] transition-colors whitespace-nowrap"
                  >
                    <Pencil className="h-3.5 w-3.5 shrink-0" />
                    <span>Edit</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openSingleRecapModal(record)}
                    className="inline-flex min-h-[42px] w-[42px] items-center justify-center rounded-xl border border-[#DFD9C9] bg-white text-[#1B5E4A] hover:bg-[#E9F2EE] transition-colors shrink-0"
                    aria-label={`Kirim rekap hasil survei ${record.namaLengkap} ke WA`}
                    title="Kirim Rekap ke WA"
                  >
                    <Send className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onPrint(record)}
                    className="inline-flex min-h-[42px] w-[42px] items-center justify-center rounded-xl border border-[#DFD9C9] bg-white text-[#4B5851] hover:bg-[#F7F4EC] hover:text-[#1B2420] transition-colors shrink-0"
                    aria-label={`Cetak atau simpan PDF formulir ${record.namaLengkap}`}
                    title="Cetak / Simpan PDF"
                  >
                    <Printer className="h-4 w-4" />
                  </button>

                  {confirmDeleteId === record.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          onDelete(record.id);
                          setConfirmDeleteId(null);
                        }}
                        className="inline-flex min-h-[42px] items-center justify-center rounded-xl bg-[#B42318] px-3 text-xs font-semibold text-white hover:bg-[#912018] transition-colors whitespace-nowrap"
                      >
                        Yakin Hapus
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-[#DFD9C9] bg-white px-2.5 text-xs text-[#4B5851]"
                      >
                        Batal
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(record.id)}
                      className="inline-flex min-h-[42px] w-[42px] items-center justify-center rounded-xl border border-[#DFD9C9] bg-white text-[#6B736E] hover:border-[#B42318]/40 hover:bg-[#FEF3F2] hover:text-[#B42318] transition-colors shrink-0"
                      aria-label={`Hapus data ${record.namaLengkap}`}
                      title="Hapus"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* WhatsApp Template Preview Modal */}
      {waPreviewRecord && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="wa-modal-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
          onClick={() => setWaPreviewRecord(null)}
        >
          <div
            className="w-full max-w-lg max-h-[88dvh] overflow-y-auto rounded-t-3xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-xl sm:rounded-2xl sm:p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-1 h-1 w-10 rounded-full bg-[#DFD9C9] sm:hidden" />
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-medium text-[#87621D]">
                  Template Pesan · Kode {waPreviewRecord.kodeSales || 'D'} (
                  {SALES_CODE_META[(waPreviewRecord.kodeSales || 'D') as SalesCode].shortTitle})
                </p>
                <h3
                  id="wa-modal-title"
                  className="font-display text-lg font-semibold text-[#1B2420] break-words"
                >
                  Kirim WhatsApp ke {waPreviewRecord.namaLengkap}
                </h3>
                <p className="font-mono-num text-xs text-[#4B5851] break-all">
                  {waPreviewRecord.noWhatsapp || 'Nomor WA belum diisi — pilih kontak manual di WA'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWaPreviewRecord(null)}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#4B5851] hover:bg-[#F7F4EC]"
                aria-label="Tutup dialog"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex items-center gap-1 rounded-xl bg-[#F2EEE3] p-1">
              <button
                type="button"
                onClick={() => setWaModalMode('message')}
                className={`min-h-[38px] flex-1 rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                  waModalMode === 'message'
                    ? 'bg-white text-[#1B5E4A] shadow-sm'
                    : 'text-[#4B5851] hover:text-[#1B2420]'
                }`}
              >
                Edit Pesan Ini
              </button>
              <button
                type="button"
                onClick={() => {
                  const code = (waPreviewRecord.kodeSales || 'D') as SalesCode;
                  setWaDraftTemplate(waTemplates[code] || DEFAULT_WA_TEMPLATES[code]);
                  setWaModalMode('template');
                }}
                className={`min-h-[38px] flex-1 rounded-lg px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                  waModalMode === 'template'
                    ? 'bg-white text-[#1B5E4A] shadow-sm'
                    : 'text-[#4B5851] hover:text-[#1B2420]'
                }`}
              >
                Edit Template Kode {waPreviewRecord.kodeSales || 'D'}
              </button>
            </div>

            {waModalMode === 'message' ? (
              <>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#4B5851]">
                    <span>Pesan dapat langsung diubah sebelum dikirim:</span>
                    <button
                      type="button"
                      onClick={() =>
                        setWaDraftMessage(
                          buildWhatsappMessage(waPreviewRecord, waTemplates)
                        )
                      }
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#1B5E4A] hover:underline whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Ulangi
                    </button>
                  </div>
                  <textarea
                    rows={8}
                    value={waDraftMessage}
                    onChange={(e) => setWaDraftMessage(e.target.value)}
                    aria-label="Edit isi pesan WhatsApp"
                    className="w-full rounded-xl border border-[#DFD9C9] bg-[#FAF8F3] p-3.5 text-sm leading-relaxed text-[#1B2420] focus:border-[#1B5E4A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B5E4A]/15"
                  />
                </div>

                <div className="flex flex-col gap-2.5 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => handleCopyWa(waDraftMessage)}
                    className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl border border-[#DFD9C9] bg-[#F7F4EC] px-4 text-sm font-medium text-[#1B2420] hover:bg-[#EFEBE0] transition-colors"
                  >
                    <Copy className="h-4 w-4 shrink-0" />
                    Salin Teks
                  </button>
                  <a
                    href={buildWhatsappUrl(
                      waPreviewRecord,
                      waTemplates,
                      waDraftMessage
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#1B5E4A] px-4 text-sm font-semibold text-white hover:bg-[#144738] transition-colors"
                  >
                    <ExternalLink className="h-4 w-4 shrink-0" />
                    Buka WhatsApp
                  </a>
                </div>
              </>
            ) : (
              <>
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="text-[#4B5851]">Sisipkan variabel:</span>
                    {(['{nama}', '{petugas}', '{mengajak}', '{target}'] as const).map(
                      (token) => (
                        <button
                          key={token}
                          type="button"
                          onClick={() =>
                            setWaDraftTemplate((prev) => `${prev}${prev.endsWith(' ') || prev.endsWith('\n') || !prev ? '' : ' '}${token}`)
                          }
                          className="font-mono-num rounded-lg border border-[#DFD9C9] bg-[#FAF8F3] px-2 py-1 text-[11px] font-medium text-[#1B5E4A] hover:bg-[#E9F2EE] transition-colors"
                        >
                          {token}
                        </button>
                      )
                    )}
                  </div>
                  <textarea
                    rows={8}
                    value={waDraftTemplate}
                    onChange={(e) => setWaDraftTemplate(e.target.value)}
                    aria-label="Edit template pesan WhatsApp"
                    className="w-full rounded-xl border border-[#DFD9C9] bg-[#FAF8F3] p-3.5 text-sm leading-relaxed text-[#1B2420] focus:border-[#1B5E4A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B5E4A]/15"
                  />
                  <p className="text-[11px] text-[#6B736E]">
                    Perubahan template akan berlaku otomatis untuk semua responden dengan Kode{' '}
                    {waPreviewRecord.kodeSales || 'D'}.
                  </p>
                </div>

                <div className="flex flex-col gap-2.5 sm:flex-row">
                  <button
                    type="button"
                    onClick={handleResetModalTemplate}
                    className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl border border-[#DFD9C9] bg-[#F7F4EC] px-4 text-sm font-medium text-[#1B2420] hover:bg-[#EFEBE0] transition-colors"
                  >
                    <RotateCcw className="h-4 w-4 shrink-0" />
                    Reset Default
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveModalTemplate}
                    className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#1B5E4A] px-4 text-sm font-semibold text-white hover:bg-[#144738] transition-colors"
                  >
                    <Save className="h-4 w-4 shrink-0" />
                    Simpan Template
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* WhatsApp Recap Archive & Follow-Up Modal */}
      {recapModalState && (
        <RecapWaModal
          title={recapModalState.title}
          subtitle={recapModalState.subtitle}
          initialText={recapModalState.text}
          defaultTargetWa={webhookConfig.recapWaNumber || ''}
          onSaveTargetWa={onUpdateRecapWaNumber}
          onClose={() => setRecapModalState(null)}
          onNotify={onNotify}
        />
      )}
    </div>
  );
};

interface KpiCardProps {
  label: string;
  sub?: string;
  value: string;
  accent?: string;
  emphasize?: boolean;
}

const KpiCard: React.FC<KpiCardProps> = ({
  label,
  sub,
  value,
  accent,
  emphasize,
}) => (
  <div
    className={`rounded-2xl border p-3.5 sm:p-4 ${
      emphasize
        ? 'border-[#1B5E4A]/25 bg-[#E9F2EE]'
        : 'border-[#DFD9C9] bg-white'
    }`}
  >
    <p className="truncate text-xs font-medium text-[#4B5851]">{label}</p>
    <p
      className="mt-1 font-mono-num text-2xl font-bold tracking-tight text-[#1B2420]"
      style={accent ? { color: accent } : undefined}
    >
      {value}
    </p>
    {sub && <p className="mt-0.5 truncate text-[11px] text-[#6B736E]">{sub}</p>}
  </div>
);
