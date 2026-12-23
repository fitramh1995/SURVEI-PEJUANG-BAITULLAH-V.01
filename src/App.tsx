import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Plus,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { DUMMY_RECORDS } from './data/dummyRecords';
import {
  DEFAULT_PETUGAS,
  DEFAULT_WA_TEMPLATES,
  SalesCode,
  SurveyRecord,
  WaTemplates,
  WebhookConfig,
  createEmptyRecord,
} from './types/survey';
import { syncRecordToWebhook } from './utils/surveyHelpers';
import { SurveyForm } from './components/SurveyForm';
import { CrmDashboard } from './components/CrmDashboard';
import { PrintView } from './components/PrintView';
import { SettingsPanel } from './components/SettingsPanel';

type ActiveTab = 'input' | 'crm' | 'settings';

const STORAGE_RECORDS = 'sb_records_v1';
const STORAGE_DRAFT = 'sb_draft_v1';
const STORAGE_CONFIG = 'sb_config_v1';
const STORAGE_WA_TEMPLATES = 'sb_wa_templates_v1';

function loadWaTemplates(): WaTemplates {
  try {
    const raw = localStorage.getItem(STORAGE_WA_TEMPLATES);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        A: typeof parsed.A === 'string' && parsed.A.trim() ? parsed.A : DEFAULT_WA_TEMPLATES.A,
        B: typeof parsed.B === 'string' && parsed.B.trim() ? parsed.B : DEFAULT_WA_TEMPLATES.B,
        C: typeof parsed.C === 'string' && parsed.C.trim() ? parsed.C : DEFAULT_WA_TEMPLATES.C,
        D: typeof parsed.D === 'string' && parsed.D.trim() ? parsed.D : DEFAULT_WA_TEMPLATES.D,
        E: typeof parsed.E === 'string' && parsed.E.trim() ? parsed.E : DEFAULT_WA_TEMPLATES.E,
      };
    }
  } catch {
    // ignore storage read error
  }
  return { ...DEFAULT_WA_TEMPLATES };
}

interface ToastState {
  message: string;
  tone: 'success' | 'error' | 'info';
}

function loadConfig(): WebhookConfig {
  try {
    const raw = localStorage.getItem(STORAGE_CONFIG);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        url: typeof parsed.url === 'string' ? parsed.url : '',
        token: typeof parsed.token === 'string' ? parsed.token : '',
        autoSync: Boolean(parsed.autoSync),
        defaultPetugas:
          typeof parsed.defaultPetugas === 'string' && parsed.defaultPetugas.trim()
            ? parsed.defaultPetugas
            : DEFAULT_PETUGAS,
        recapWaNumber:
          typeof parsed.recapWaNumber === 'string' ? parsed.recapWaNumber : '',
      };
    }
  } catch {
    // ignore storage read error
  }
  return {
    url: '',
    token: '',
    autoSync: true,
    defaultPetugas: DEFAULT_PETUGAS,
    recapWaNumber: '',
  };
}

function loadRecords(): SurveyRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_RECORDS);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore storage read error
  }
  return DUMMY_RECORDS;
}

function loadDraft(defaultPetugas: string): SurveyRecord {
  try {
    const raw = localStorage.getItem(STORAGE_DRAFT);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && parsed.id) {
        return {
          ...createEmptyRecord(defaultPetugas),
          ...parsed,
        };
      }
    }
  } catch {
    // ignore storage read error
  }
  return createEmptyRecord(defaultPetugas);
}

export default function App() {
  const [config, setConfig] = useState<WebhookConfig>(() => loadConfig());
  const [waTemplates, setWaTemplates] = useState<WaTemplates>(() => loadWaTemplates());
  const [records, setRecords] = useState<SurveyRecord[]>(() => loadRecords());
  const [draft, setDraft] = useState<SurveyRecord>(() =>
    loadDraft(loadConfig().defaultPetugas)
  );
  const [activeTab, setActiveTab] = useState<ActiveTab>('input');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [printRecord, setPrintRecord] = useState<SurveyRecord | null>(null);
  const [isSyncingAll, setIsSyncingAll] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [draftSavedLabel, setDraftSavedLabel] = useState('Draf tersimpan otomatis');

  const notify = (
    message: string,
    tone: 'success' | 'error' | 'info' = 'success'
  ) => {
    setToast({ message, tone });
  };

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Persist records automatically to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_RECORDS, JSON.stringify(records));
    } catch {
      notify('Penyimpanan perangkat hampir penuh. Pertimbangkan export backup JSON.', 'error');
    }
  }, [records]);

  // Persist config automatically
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CONFIG, JSON.stringify(config));
    } catch {
      // ignore
    }
  }, [config]);

  // Persist editable WA templates automatically
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_WA_TEMPLATES, JSON.stringify(waTemplates));
    } catch {
      // ignore
    }
  }, [waTemplates]);

  const handleUpdateWaTemplate = (code: SalesCode, text: string) => {
    setWaTemplates((prev) => ({
      ...prev,
      [code]: text,
    }));
  };

  const handleResetWaTemplate = (code: SalesCode) => {
    setWaTemplates((prev) => ({
      ...prev,
      [code]: DEFAULT_WA_TEMPLATES[code],
    }));
  };

  const handleUpdateRecapWaNumber = (wa: string) => {
    setConfig((prev) => ({
      ...prev,
      recapWaNumber: wa,
    }));
  };

  // Persist draft automatically (only when not editing existing record)
  useEffect(() => {
    if (editingId) return;
    try {
      localStorage.setItem(STORAGE_DRAFT, JSON.stringify(draft));
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      setDraftSavedLabel(`Draf lokal ${hh}:${mm}`);
    } catch {
      // ignore
    }
  }, [draft, editingId]);

  const syncedCount = useMemo(
    () => records.filter((r) => r.syncStatus === 'synced').length,
    [records]
  );

  const attemptSyncOne = async (record: SurveyRecord) => {
    if (!config.url.trim()) return;
    const res = await syncRecordToWebhook(record, config);
    setRecords((prev) =>
      prev.map((item) =>
        item.id === record.id
          ? {
              ...item,
              syncStatus: res.ok ? 'synced' : 'error',
              syncedAt: res.ok ? new Date().toISOString() : item.syncedAt,
              lastSyncError: res.ok ? undefined : res.error,
            }
          : item
      )
    );
    if (res.ok) {
      notify(`Data "${record.namaLengkap}" tersinkron ke Webhook.`, 'success');
    } else {
      notify(
        `Tersimpan lokal, namun gagal sinkron: ${res.error || 'cek jaringan'}.`,
        'info'
      );
    }
  };

  const handleSaveSurvey = async (record: SurveyRecord) => {
    const cleanRecord: SurveyRecord = {
      ...record,
      isDummy: false,
      syncStatus: 'local',
      updatedAt: new Date().toISOString(),
    };

    if (editingId) {
      setRecords((prev) =>
        prev.map((item) => (item.id === editingId ? cleanRecord : item))
      );
      setEditingId(null);
      notify(`Perubahan data "${cleanRecord.namaLengkap}" disimpan.`, 'success');
    } else {
      setRecords((prev) => [cleanRecord, ...prev]);
      notify(`Survei "${cleanRecord.namaLengkap}" tersimpan di perangkat.`, 'success');
    }

    const freshDraft = createEmptyRecord(config.defaultPetugas);
    setDraft(freshDraft);
    try {
      localStorage.removeItem(STORAGE_DRAFT);
    } catch {
      // ignore
    }

    setActiveTab('crm');
    window.scrollTo({ top: 0, behavior: 'smooth' });

    if (config.url.trim() && config.autoSync) {
      await attemptSyncOne(cleanRecord);
    }
  };

  const handleEditRecord = (record: SurveyRecord) => {
    setEditingId(record.id);
    setDraft({ ...record });
    setActiveTab('input');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setDraft(loadDraft(config.defaultPetugas));
    setActiveTab('crm');
  };

  const handleNewSurvey = () => {
    setEditingId(null);
    setDraft(createEmptyRecord(config.defaultPetugas));
    setActiveTab('input');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteRecord = (id: string) => {
    const target = records.find((r) => r.id === id);
    setRecords((prev) => prev.filter((item) => item.id !== id));
    if (editingId === id) {
      setEditingId(null);
      setDraft(createEmptyRecord(config.defaultPetugas));
    }
    if (target) {
      notify(`Data "${target.namaLengkap}" telah dihapus.`, 'info');
    }
  };

  const handleClearDummy = () => {
    const dummyCount = records.filter((r) => r.isDummy).length;
    setRecords((prev) => prev.filter((item) => !item.isDummy));
    notify(`${dummyCount} data contoh berhasil dihapus.`, 'success');
  };

  const handleImportRecords = (imported: SurveyRecord[]) => {
    setRecords((prev) => {
      const existingIds = new Set(prev.map((r) => r.id));
      const newOnes = imported.filter((r) => !existingIds.has(r.id));
      const updatedExisting = imported.filter((r) => existingIds.has(r.id));
      const merged = prev.map(
        (item) => updatedExisting.find((u) => u.id === item.id) || item
      );
      return [...newOnes, ...merged];
    });
    notify(`${imported.length} data berhasil diimpor ke perangkat.`, 'success');
  };

  const handleSyncAll = async () => {
    if (!config.url.trim()) {
      notify('Atur URL Webhook di menu Pengaturan terlebih dahulu.', 'info');
      setActiveTab('settings');
      return;
    }
    const pending = records.filter((r) => r.syncStatus !== 'synced');
    if (pending.length === 0) {
      notify('Seluruh data sudah tersinkron.', 'success');
      return;
    }

    setIsSyncingAll(true);
    let okCount = 0;
    const updatedMap = new Map<string, Partial<SurveyRecord>>();

    for (const rec of pending) {
      const res = await syncRecordToWebhook(rec, config);
      if (res.ok) {
        okCount++;
        updatedMap.set(rec.id, {
          syncStatus: 'synced',
          syncedAt: new Date().toISOString(),
          lastSyncError: undefined,
        });
      } else {
        updatedMap.set(rec.id, {
          syncStatus: 'error',
          lastSyncError: res.error,
        });
      }
    }

    setRecords((prev) =>
      prev.map((item) =>
        updatedMap.has(item.id) ? { ...item, ...updatedMap.get(item.id) } : item
      )
    );
    setIsSyncingAll(false);
    if (okCount === pending.length) {
      notify(`Semua ${okCount} data berhasil disinkronkan.`, 'success');
    } else {
      notify(
        `${okCount} dari ${pending.length} data berhasil disinkronkan. Periksa koneksi atau URL Webhook.`,
        'info'
      );
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#F7F4EC] text-[#1B2420] flex flex-col overflow-x-clip">
      {/* Compact Sticky Top Navigation (3-zone contract, <= 52px on mobile) */}
      <header className="no-print sticky top-0 z-30 border-b border-[#DFD9C9] bg-[#FBF9F4]/95 backdrop-blur-md pt-safe">
        <div className="mx-auto flex h-12 sm:h-14 max-w-6xl items-center justify-between gap-3 sm:gap-8 px-3.5 sm:px-6 px-safe">
          {/* Zone 1: Single-line brand wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('input')}
            className="font-display text-base sm:text-lg font-bold tracking-tight text-[#1B5E4A] whitespace-nowrap truncate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B5E4A]/40 rounded"
          >
            Survei Baitullah
          </button>

          {/* Zone 2: Clean single-line text nav links (desktop) */}
          <nav
            aria-label="Navigasi utama"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            <button
              type="button"
              onClick={() => setActiveTab('input')}
              className={`relative py-1 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'input'
                  ? 'text-[#1B5E4A] font-semibold'
                  : 'text-[#4B5851] hover:text-[#1B2420]'
              }`}
            >
              Input Survei
              {activeTab === 'input' && (
                <span className="absolute inset-x-0 -bottom-[17px] h-0.5 bg-[#1B5E4A]" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('crm')}
              className={`relative py-1 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'crm'
                  ? 'text-[#1B5E4A] font-semibold'
                  : 'text-[#4B5851] hover:text-[#1B2420]'
              }`}
            >
              Rekap &amp; CRM
              {activeTab === 'crm' && (
                <span className="absolute inset-x-0 -bottom-[17px] h-0.5 bg-[#1B5E4A]" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className={`relative py-1 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'settings'
                  ? 'text-[#1B5E4A] font-semibold'
                  : 'text-[#4B5851] hover:text-[#1B2420]'
              }`}
            >
              Pengaturan
              {activeTab === 'settings' && (
                <span className="absolute inset-x-0 -bottom-[17px] h-0.5 bg-[#1B5E4A]" />
              )}
            </button>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleNewSurvey}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-[#1B5E4A] px-2.5 sm:px-3.5 text-xs font-semibold text-white hover:bg-[#144738] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" />
              <span>Survei Baru</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="no-print mx-auto w-full max-w-5xl flex-1 px-3 sm:px-6 px-safe pt-4 pb-[calc(5.25rem+env(safe-area-inset-bottom))] md:pt-7 md:pb-12">
        {activeTab === 'input' && (
          <SurveyForm
            draft={draft}
            isEditing={Boolean(editingId)}
            waTemplates={waTemplates}
            recapWaNumber={config.recapWaNumber || ''}
            onUpdateRecapWaNumber={handleUpdateRecapWaNumber}
            onNotify={notify}
            onChange={setDraft}
            onSave={handleSaveSurvey}
            onCancelEdit={handleCancelEdit}
            onResetDraft={() => {
              const empty = createEmptyRecord(config.defaultPetugas);
              setDraft(empty);
              try {
                localStorage.removeItem(STORAGE_DRAFT);
              } catch {
                // ignore
              }
              notify('Formulir telah dikosongkan.', 'info');
            }}
            draftSavedLabel={draftSavedLabel}
          />
        )}

        {activeTab === 'crm' && (
          <CrmDashboard
            records={records}
            webhookConfig={config}
            waTemplates={waTemplates}
            isSyncingAll={isSyncingAll}
            onEdit={handleEditRecord}
            onDelete={handleDeleteRecord}
            onPrint={setPrintRecord}
            onClearDummy={handleClearDummy}
            onImportRecords={handleImportRecords}
            onSyncOne={attemptSyncOne}
            onSyncAll={handleSyncAll}
            onUpdateWaTemplate={handleUpdateWaTemplate}
            onResetWaTemplate={handleResetWaTemplate}
            onUpdateRecapWaNumber={handleUpdateRecapWaNumber}
            onNewSurvey={handleNewSurvey}
            onNotify={notify}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsPanel
            config={config}
            waTemplates={waTemplates}
            totalRecords={records.length}
            syncedCount={syncedCount}
            isSyncingAll={isSyncingAll}
            onSaveConfig={(next) => {
              setConfig(next);
              if (!editingId && !draft.namaLengkap) {
                setDraft((prev) => ({
                  ...prev,
                  namaPetugas: next.defaultPetugas,
                }));
              }
            }}
            onUpdateWaTemplate={handleUpdateWaTemplate}
            onResetWaTemplate={handleResetWaTemplate}
            onSyncAll={handleSyncAll}
            onNotify={notify}
          />
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="no-print hidden md:block border-t border-[#E6E0D2] py-5">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-6 text-xs text-[#6B736E]">
          <span>Pejuang Baitullah</span>
          <span>Data tersimpan otomatis di perangkat · Aman saat offline</span>
        </div>
      </footer>

      {/* Mobile Fixed Bottom Tab Bar (56px height + safe-area inset) */}
      <nav
        aria-label="Navigasi bawah"
        className="no-print fixed bottom-0 left-0 right-0 z-30 border-t border-[#DFD9C9] bg-[#FBF9F4]/95 backdrop-blur-md md:hidden pb-safe px-safe"
      >
        <div className="grid h-14 grid-cols-3 items-center">
          <button
            type="button"
            onClick={() => setActiveTab('input')}
            className={`flex h-full flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
              activeTab === 'input' ? 'text-[#1B5E4A]' : 'text-[#5C6660]'
            }`}
          >
            <ClipboardList className="h-5 w-5 shrink-0" />
            <span>Input Survei</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('crm')}
            className={`flex h-full flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
              activeTab === 'crm' ? 'text-[#1B5E4A]' : 'text-[#5C6660]'
            }`}
          >
            <Users className="h-5 w-5 shrink-0" />
            <span>Rekap ({records.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`flex h-full flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
              activeTab === 'settings' ? 'text-[#1B5E4A]' : 'text-[#5C6660]'
            }`}
          >
            <Settings className="h-5 w-5 shrink-0" />
            <span>Pengaturan</span>
          </button>
        </div>
      </nav>

      {/* Print / PDF Preview Overlay */}
      {printRecord && (
        <PrintView record={printRecord} onClose={() => setPrintRecord(null)} />
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed bottom-[calc(4.25rem+env(safe-area-inset-bottom))] left-3 right-3 z-50 mx-auto flex max-w-md items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-medium shadow-lg md:bottom-6 md:left-auto md:right-6"
          style={{
            backgroundColor:
              toast.tone === 'error'
                ? '#FEF3F2'
                : toast.tone === 'info'
                ? '#FBF6EA'
                : '#1B5E4A',
            borderColor:
              toast.tone === 'error'
                ? '#F04438'
                : toast.tone === 'info'
                ? '#B58B3B'
                : '#144738',
            color:
              toast.tone === 'error'
                ? '#912018'
                : toast.tone === 'info'
                ? '#705014'
                : '#FFFFFF',
          }}
        >
          <span className="inline-flex items-center gap-2">
            {toast.tone === 'success' && <CheckCircle2 className="h-4 w-4 shrink-0" />}
            {toast.message}
          </span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="shrink-0 opacity-80 hover:opacity-100"
            aria-label="Tutup notifikasi"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
