import React, { useEffect, useState } from 'react';
import {
  BookmarkPlus,
  Copy,
  ExternalLink,
  FileText,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import {
  buildRecapWhatsappUrl,
  formatWhatsapp62,
} from '../utils/surveyHelpers';

interface SavedWaContact {
  id: string;
  label: string;
  number: string;
}

const STORAGE_SAVED_CONTACTS = 'sb_saved_recap_contacts_v1';

function loadSavedContacts(): SavedWaContact[] {
  try {
    const raw = localStorage.getItem(STORAGE_SAVED_CONTACTS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (item) =>
            item &&
            typeof item.id === 'string' &&
            typeof item.label === 'string' &&
            typeof item.number === 'string'
        );
      }
    }
  } catch {
    // ignore storage read error
  }
  return [];
}

interface RecapWaModalProps {
  title: string;
  subtitle: string;
  initialText: string;
  defaultTargetWa: string;
  onSaveTargetWa: (wa: string) => void;
  onClose: () => void;
  onNotify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

export const RecapWaModal: React.FC<RecapWaModalProps> = ({
  title,
  subtitle,
  initialText,
  defaultTargetWa,
  onSaveTargetWa,
  onClose,
  onNotify,
}) => {
  const [targetWa, setTargetWa] = useState(defaultTargetWa);
  const [recapText, setRecapText] = useState(initialText);
  const [savedContacts, setSavedContacts] = useState<SavedWaContact[]>(() =>
    loadSavedContacts()
  );
  const [showAddForm, setShowAddForm] = useState(false);
  const [newLabel, setNewLabel] = useState('');

  useEffect(() => {
    setRecapText(initialText);
  }, [initialText]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_SAVED_CONTACTS,
        JSON.stringify(savedContacts)
      );
    } catch {
      // ignore storage write error
    }
  }, [savedContacts]);

  const handleTargetBlur = () => {
    const formatted = formatWhatsapp62(targetWa);
    setTargetWa(formatted);
    if (formatted !== defaultTargetWa) {
      onSaveTargetWa(formatted);
    }
  };

  const handleSelectSaved = (contact: SavedWaContact) => {
    const formatted = formatWhatsapp62(contact.number);
    setTargetWa(formatted);
    onSaveTargetWa(formatted);
    setShowAddForm(false);
  };

  const handleAddContact = () => {
    const formatted = formatWhatsapp62(targetWa);
    if (!formatted) {
      onNotify('Masukkan nomor WhatsApp terlebih dahulu sebelum menyimpan.', 'error');
      return;
    }
    const label = newLabel.trim() || `Kontak ${savedContacts.length + 1}`;
    const existingIdx = savedContacts.findIndex((c) => c.number === formatted);
    if (existingIdx >= 0) {
      setSavedContacts((prev) =>
        prev.map((c, i) => (i === existingIdx ? { ...c, label } : c))
      );
      onNotify(`Label nomor ${formatted} diperbarui menjadi "${label}".`, 'success');
    } else {
      setSavedContacts((prev) => [
        ...prev,
        { id: `wa-${Date.now()}`, label, number: formatted },
      ]);
      onNotify(`Nomor "${label}" (${formatted}) ditambahkan ke daftar tersimpan.`, 'success');
    }
    setTargetWa(formatted);
    onSaveTargetWa(formatted);
    setNewLabel('');
    setShowAddForm(false);
  };

  const handleDeleteContact = (id: string) => {
    setSavedContacts((prev) => prev.filter((c) => c.id !== id));
    onNotify('Nomor tersimpan dihapus.', 'info');
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(recapText);
      onNotify('Teks rekap survei berhasil disalin.', 'success');
    } catch {
      onNotify('Tidak dapat menyalin otomatis. Silakan blok dan salin manual.', 'error');
    }
  };

  const currentFormatted = formatWhatsapp62(targetWa);
  const waHref = buildRecapWhatsappUrl(targetWa, recapText);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="recap-wa-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[90dvh] overflow-y-auto rounded-t-3xl bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-xl sm:rounded-2xl sm:p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-1 h-1 w-10 rounded-full bg-[#DFD9C9] sm:hidden" />

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#87621D]">
              <FileText className="h-3.5 w-3.5 shrink-0" />
              Rekap Arsip &amp; Follow Up WhatsApp
            </p>
            <h3
              id="recap-wa-title"
              className="font-display mt-0.5 text-lg font-semibold text-[#1B2420] break-words"
            >
              {title}
            </h3>
            <p className="text-xs text-[#4B5851]">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#4B5851] hover:bg-[#F7F4EC]"
            aria-label="Tutup dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Destination WA Number Input + Save Button */}
        <div className="space-y-2.5">
          <label className="block space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#1B2420]">
                Nomor WA Tujuan (Admin / Pribadi / Atasan — Opsional)
              </span>
              <button
                type="button"
                onClick={() => setShowAddForm((prev) => !prev)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B5E4A] hover:underline whitespace-nowrap shrink-0"
              >
                <BookmarkPlus className="h-3.5 w-3.5" />
                {showAddForm ? 'Tutup' : 'Simpan Nomor'}
              </button>
            </div>
            <input
              type="tel"
              inputMode="tel"
              placeholder="0812... (kosongkan jika ingin pilih kontak/grup di WA)"
              value={targetWa}
              onChange={(e) => setTargetWa(e.target.value)}
              onBlur={handleTargetBlur}
              className="font-mono-num min-h-[46px] w-full rounded-xl border border-[#DFD9C9] bg-[#FAF8F3] px-3.5 text-sm text-[#1B2420] placeholder:text-[#8E9490] focus:border-[#1B5E4A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B5E4A]/15"
            />
          </label>

          {/* Inline Add Saved Contact Form */}
          {showAddForm && (
            <div className="flex flex-col gap-2 rounded-xl border border-[#1B5E4A]/25 bg-[#E9F2EE] p-3 sm:flex-row sm:items-center">
              <input
                type="text"
                placeholder="Nama/label (mis. Admin, Pribadi, Tim)"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                className="min-h-[42px] flex-1 rounded-lg border border-[#DFD9C9] bg-white px-3 text-sm text-[#1B2420] placeholder:text-[#8E9490] focus:border-[#1B5E4A] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddContact}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg bg-[#1B5E4A] px-4 text-xs font-semibold text-white hover:bg-[#144738] transition-colors whitespace-nowrap shrink-0"
              >
                <BookmarkPlus className="h-3.5 w-3.5" />
                Tambahkan
              </button>
            </div>
          )}

          {/* Saved Numbers List */}
          <div className="space-y-1.5">
            <span className="block text-[11px] font-medium text-[#4B5851]">
              Nomor Tersimpan ({savedContacts.length})
            </span>
            {savedContacts.length === 0 ? (
              <p className="text-[11px] text-[#6B736E]">
                Belum ada nomor tersimpan. Isi nomor di atas lalu klik{' '}
                <strong className="font-semibold text-[#1B5E4A]">Simpan Nomor</strong>{' '}
                agar mudah dipilih lagi dalam 1 ketukan.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {savedContacts.map((contact) => {
                  const active = currentFormatted === contact.number;
                  return (
                    <div
                      key={contact.id}
                      className={`inline-flex items-center overflow-hidden rounded-xl border transition-colors ${
                        active
                          ? 'border-[#1B5E4A] bg-[#E9F2EE]'
                          : 'border-[#DFD9C9] bg-[#FAF8F3]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectSaved(contact)}
                        className={`min-h-[38px] px-3 text-left text-xs transition-colors ${
                          active
                            ? 'font-semibold text-[#1B5E4A]'
                            : 'font-medium text-[#1B2420] hover:bg-[#EFEBE0]'
                        }`}
                      >
                        <span>{contact.label}</span>
                        <span className="font-mono-num ml-1.5 text-[11px] text-[#5C6660]">
                          {contact.number}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteContact(contact.id)}
                        aria-label={`Hapus nomor tersimpan ${contact.label}`}
                        title="Hapus"
                        className="inline-flex min-h-[38px] w-8 items-center justify-center border-l border-[#DFD9C9]/70 text-[#6B736E] hover:bg-[#FEF3F2] hover:text-[#B42318] transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Editable Recap Textarea */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs text-[#4B5851]">
            <span>Isi rekap (dapat diedit sebelum dikirim):</span>
            <button
              type="button"
              onClick={() => setRecapText(initialText)}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#1B5E4A] hover:underline whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3 w-3" />
              Ulangi
            </button>
          </div>
          <textarea
            rows={9}
            value={recapText}
            onChange={(e) => setRecapText(e.target.value)}
            aria-label="Isi teks rekap survei untuk WhatsApp"
            className="w-full rounded-xl border border-[#DFD9C9] bg-[#FAF8F3] p-3.5 text-xs sm:text-sm leading-relaxed text-[#1B2420] focus:border-[#1B5E4A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1B5E4A]/15"
          />
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl border border-[#DFD9C9] bg-[#F7F4EC] px-4 text-sm font-medium text-[#1B2420] hover:bg-[#EFEBE0] transition-colors"
          >
            <Copy className="h-4 w-4 shrink-0" />
            Salin Rekap
          </button>
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              const formatted = formatWhatsapp62(targetWa);
              if (formatted !== defaultTargetWa) {
                onSaveTargetWa(formatted);
              }
            }}
            className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#1B5E4A] px-4 text-sm font-semibold text-white hover:bg-[#144738] transition-colors"
          >
            <ExternalLink className="h-4 w-4 shrink-0" />
            Kirim ke WhatsApp
          </a>
        </div>
      </div>
    </div>
  );
};
