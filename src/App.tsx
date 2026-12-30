import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  RefreshCw,
  Search,
  Terminal,
} from 'lucide-react';

import appPyRaw from '../app.py?raw';
import indexHtmlRaw from '../templates/index.html?raw';
import styleCssRaw from '../static/style.css?raw';
import scriptJsRaw from '../static/script.js?raw';
import requirementsRaw from '../requirements.txt?raw';
import readmeRaw from '../README.md?raw';

type ViewTab = 'preview' | 'files' | 'setup';

interface NoteItem {
  id: number;
  text: string;
  created_at: string;
}

interface ProjectFile {
  path: string;
  label: string;
  role: string;
  content: string;
}

const PROJECT_FILES: ProjectFile[] = [
  {
    path: 'app.py',
    label: 'app.py',
    role: 'Flask backend, GET/POST /notes API, and SQLite database layer',
    content: appPyRaw,
  },
  {
    path: 'templates/index.html',
    label: 'templates/index.html',
    role: 'One-page HTML template served by Flask',
    content: indexHtmlRaw,
  },
  {
    path: 'static/style.css',
    label: 'static/style.css',
    role: 'Responsive stylesheet for the Quick Note interface',
    content: styleCssRaw,
  },
  {
    path: 'static/script.js',
    label: 'static/script.js',
    role: 'Vanilla JS fetch() integration and safe DOM rendering',
    content: scriptJsRaw,
  },
  {
    path: 'requirements.txt',
    label: 'requirements.txt',
    role: 'Pinned Python dependency list',
    content: requirementsRaw,
  },
  {
    path: 'README.md',
    label: 'README.md',
    role: 'Installation, run instructions, and API documentation',
    content: readmeRaw,
  },
];

const MAX_NOTE_LENGTH = 2000;
const STORAGE_KEY = 'quick-note-flask-preview-notes';

const DATE_FORMATTER = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

function formatTimestamp(isoString: string): string {
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return isoString;
  return DATE_FORMATTER.format(parsed);
}

function loadStoredNotes(): NoteItem[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is NoteItem =>
        item &&
        typeof item.id === 'number' &&
        typeof item.text === 'string' &&
        typeof item.created_at === 'string',
    );
  } catch {
    return [];
  }
}

function persistNotes(notes: NoteItem[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
  } catch {
    // Ignore storage quota errors in restricted iframe environments.
  }
}

function triggerDownload(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ViewTab>('preview');
  const [notes, setNotes] = useState<NoteItem[]>(() => loadStoredNotes());
  const [draft, setDraft] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [newestId, setNewestId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const [selectedFilePath, setSelectedFilePath] = useState<string>('app.py');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [osMode, setOsMode] = useState<'unix' | 'windows'>('unix');

  const feedbackTimerRef = useRef<number | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  const filteredNotes = useMemo(() => {
    const trimmed = searchQuery.trim().toLowerCase();
    if (!trimmed) return notes;
    return notes.filter((note) => note.text.toLowerCase().includes(trimmed));
  }, [notes, searchQuery]);

  const selectedFile = useMemo(
    () =>
      PROJECT_FILES.find((file) => file.path === selectedFilePath) ??
      PROJECT_FILES[0],
    [selectedFilePath],
  );

  const showTransientFeedback = (type: 'success' | 'error', message: string) => {
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = null;
    }
    setFeedback({ type, message });
    if (type === 'success') {
      feedbackTimerRef.current = window.setTimeout(() => {
        setFeedback(null);
      }, 3200);
    }
  };

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((current) => (current === key ? null : current));
      }, 1800);
    } catch {
      setCopiedKey(null);
    }
  };

  const handleSaveNote = (event: React.FormEvent) => {
    event.preventDefault();

    const cleaned = draft.trim();
    if (!cleaned) {
      showTransientFeedback('error', 'Note text cannot be empty.');
      textareaRef.current?.focus();
      return;
    }

    if (cleaned.length > MAX_NOTE_LENGTH) {
      showTransientFeedback(
        'error',
        `Note text must be ${MAX_NOTE_LENGTH} characters or fewer.`,
      );
      textareaRef.current?.focus();
      return;
    }

    const nextId = notes.length > 0 ? Math.max(...notes.map((n) => n.id)) + 1 : 1;
    const createdAt = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
    const createdNote: NoteItem = {
      id: nextId,
      text: cleaned,
      created_at: createdAt,
    };

    const updated = [createdNote, ...notes];
    setNotes(updated);
    persistNotes(updated);
    setDraft('');
    setNewestId(createdNote.id);
    showTransientFeedback('success', 'Note saved.');
    textareaRef.current?.focus();
  };

  const handleRefresh = () => {
    setNotes(loadStoredNotes());
    setNewestId(null);
  };

  const noteCountText = notes.length === 1 ? '1 note' : `${notes.length} notes`;
  const showingText =
    searchQuery.trim() && filteredNotes.length !== notes.length
      ? `Showing ${filteredNotes.length} of ${notes.length}`
      : noteCountText;

  const setupCommands =
    osMode === 'unix'
      ? `python3 -m venv venv\nsource venv/bin/activate\npip install -r requirements.txt\npython app.py`
      : `python -m venv venv\nvenv\\Scripts\\Activate.ps1\npip install -r requirements.txt\npython app.py`;

  const curlGetCommand = `curl http://127.0.0.1:5000/notes`;
  const curlPostCommand = `curl -X POST http://127.0.0.1:5000/notes \\\n  -H "Content-Type: application/json" \\\n  -d '{"text": "Finish Quick Note internship task."}'`;

  return (
    <div className="min-h-screen flex flex-col bg-[#f7f8fa] text-[#111827]">
      {/* Top Bar Contract: 1-line brand, single-line nav links, 1 primary action */}
      <header className="bg-white border-b border-[#e5e7eb]">
        <div className="max-w-[1120px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('preview');
            }}
            className="font-display text-[20px] font-semibold tracking-[-0.02em] text-[#111827] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#1d4ed8] focus-visible:outline-offset-4 rounded"
          >
            Quick Note
          </a>

          <nav
            aria-label="Workspace sections"
            className="flex items-center gap-6 overflow-x-auto"
          >
            {(
              [
                { id: 'preview', label: 'Preview' },
                { id: 'files', label: 'Source Files' },
                { id: 'setup', label: 'Setup & API' },
              ] as const
            ).map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative py-5 text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#1d4ed8] focus-visible:outline-offset-[-4px] ${
                    isActive
                      ? 'text-[#111827]'
                      : 'text-[#6b7280] hover:text-[#111827]'
                  }`}
                >
                  {tab.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-[2px] bg-[#1d4ed8]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => triggerDownload('app.py', appPyRaw)}
            className="hidden sm:inline-flex items-center gap-2 min-h-[38px] px-4 py-2 rounded-[8px] bg-[#1d4ed8] hover:bg-[#1e40af] text-white text-[13px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#1d4ed8] focus-visible:outline-offset-2"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Download app.py</span>
          </button>
        </div>
      </header>

      <main id="top" className="flex-1 w-full max-w-[1120px] mx-auto px-6 py-10 pb-16">
        {activeTab === 'preview' && (
          <div>
            <p className="mb-6 text-[13px] text-[#4b5563]">
              Interactive preview of the Flask &amp; SQLite interface{' '}
              <span aria-hidden="true">·</span> Saved locally in this browser preview;
              run <code className="font-mono text-[#111827]">python app.py</code> for the
              live Flask + SQLite backend.
            </p>

            <div className="grid grid-cols-1 lg:grid-cols-[minmax(320px,400px)_minmax(0,1fr)] gap-10 items-start">
              {/* Composer column */}
              <section aria-labelledby="composer-heading" className="lg:sticky lg:top-7">
                <div className="mb-6">
                  <h1
                    id="composer-heading"
                    className="font-display text-[clamp(1.75rem,2.6vw,2.2rem)] font-semibold leading-[1.18] tracking-[-0.025em] text-[#111827] mb-2.5 [text-wrap:balance]"
                  >
                    Write it down before it slips away.
                  </h1>
                  <p className="text-[14px] leading-[1.6] text-[#4b5563]">
                    The real project stores every note in a local SQLite database
                    and keeps them after server restarts.
                  </p>
                </div>

                <form
                  onSubmit={handleSaveNote}
                  noValidate
                  className="bg-white border border-[#e5e7eb] rounded-[12px] p-5"
                >
                  <div className="flex items-baseline justify-between gap-3 mb-2.5">
                    <label
                      htmlFor="preview-note-input"
                      className="text-[13px] font-semibold text-[#111827]"
                    >
                      New note
                    </label>
                    <span
                      className={`font-mono text-[12px] tabular-nums ${
                        draft.length >= MAX_NOTE_LENGTH - 150
                          ? 'text-[#b91c1c] font-medium'
                          : 'text-[#6b7280]'
                      }`}
                    >
                      {draft.length} / {MAX_NOTE_LENGTH}
                    </span>
                  </div>

                  <textarea
                    ref={textareaRef}
                    id="preview-note-input"
                    rows={6}
                    maxLength={MAX_NOTE_LENGTH}
                    value={draft}
                    onChange={(e) => {
                      setDraft(e.target.value);
                      if (feedback?.type === 'error') setFeedback(null);
                    }}
                    onKeyDown={(e) => {
                      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                        e.preventDefault();
                        e.currentTarget.form?.requestSubmit();
                      }
                    }}
                    placeholder="Capture a thought, task, meeting takeaway, or reminder..."
                    aria-invalid={feedback?.type === 'error'}
                    className={`w-full min-h-[148px] px-3.5 py-3 rounded-[8px] border bg-white text-[15px] leading-[1.6] text-[#111827] placeholder:text-[#6b7280] resize-y transition-colors focus:outline-none ${
                      feedback?.type === 'error'
                        ? 'border-[#b91c1c] ring-3 ring-[#b91c1c]/12'
                        : 'border-[#d1d5db] focus:border-[#1d4ed8] focus:ring-3 focus:ring-[#1d4ed8]/15'
                    }`}
                  />

                  {feedback && (
                    <div
                      role="status"
                      aria-live="polite"
                      className={`mt-3 px-3 py-2.5 rounded-[8px] border text-[13px] font-medium flex items-start gap-2 ${
                        feedback.type === 'success'
                          ? 'bg-[#f0fdf4] border-[#bbf7d0] text-[#15803d]'
                          : 'bg-[#fef2f2] border-[#fecaca] text-[#b91c1c]'
                      }`}
                    >
                      {feedback.type === 'success' ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                      ) : (
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                      )}
                      <span>{feedback.message}</span>
                    </div>
                  )}

                  <div className="mt-4 flex items-center justify-between gap-3">
                    <button
                      type="submit"
                      className="inline-flex items-center justify-center min-h-[40px] px-5 py-2 rounded-[8px] bg-[#1d4ed8] hover:bg-[#1e40af] active:translate-y-px text-white text-[14px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-all duration-150 focus-visible:outline-2 focus-visible:outline-[#1d4ed8] focus-visible:outline-offset-2"
                    >
                      Save Note
                    </button>
                    <span className="text-[12px] text-[#6b7280] whitespace-nowrap">
                      Ctrl + Enter to save
                    </span>
                  </div>
                </form>
              </section>

              {/* Notes list column */}
              <section aria-labelledby="notes-heading" className="min-w-0">
                <div className="flex flex-wrap items-end justify-between gap-4 mb-4">
                  <div>
                    <h2
                      id="notes-heading"
                      className="text-[18px] font-semibold tracking-[-0.015em] text-[#111827]"
                    >
                      Saved notes
                    </h2>
                    <p className="mt-0.5 text-[13px] text-[#6b7280] flex items-center gap-1.5">
                      <span className="tabular-nums">{showingText}</span>
                      <span aria-hidden="true">·</span>
                      <span>Newest first</span>
                    </p>
                  </div>

                  <div className="flex items-center gap-2.5 w-full sm:w-auto">
                    <div className="relative flex-1 sm:flex-initial">
                      <Search
                        className="w-4 h-4 text-[#6b7280] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Filter notes..."
                        aria-label="Filter saved notes"
                        className="w-full sm:w-[210px] min-h-[40px] pl-9 pr-3 py-2 rounded-[8px] border border-[#d1d5db] bg-white text-[13px] text-[#111827] placeholder:text-[#6b7280] focus:outline-none focus:border-[#1d4ed8] focus:ring-3 focus:ring-[#1d4ed8]/15"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={handleRefresh}
                      className="inline-flex items-center justify-center gap-2 min-h-[40px] px-3.5 py-2 rounded-[8px] border border-[#d1d5db] bg-white hover:bg-[#f1f3f5] text-[#111827] text-[13px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#1d4ed8] focus-visible:outline-offset-2"
                    >
                      <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Refresh</span>
                    </button>
                  </div>
                </div>

                <div className="bg-white border border-[#e5e7eb] rounded-[12px] overflow-hidden">
                  {notes.length === 0 ? (
                    <div className="px-6 py-12 text-center">
                      <p className="text-[15px] font-semibold text-[#111827] mb-1.5">
                        No notes saved yet
                      </p>
                      <p className="text-[14px] text-[#4b5563] max-w-[38ch] mx-auto">
                        Write your first note on the left and select Save Note to see it
                        appear here immediately.
                      </p>
                    </div>
                  ) : filteredNotes.length === 0 ? (
                    <div className="px-6 py-12 text-center">
                      <p className="text-[15px] font-semibold text-[#111827] mb-1.5">
                        No matching notes
                      </p>
                      <p className="text-[14px] text-[#4b5563] max-w-[38ch] mx-auto">
                        No notes matched &ldquo;{searchQuery.trim()}&rdquo;. Clear the
                        filter to view all saved notes.
                      </p>
                    </div>
                  ) : (
                    <ul className="divide-y divide-[#e5e7eb]">
                      {filteredNotes.map((note) => (
                        <li
                          key={note.id}
                          className={`px-6 py-5 hover:bg-[#fafbfc] transition-colors duration-150 ${
                            note.id === newestId ? 'note-enter' : ''
                          }`}
                        >
                          <div className="flex flex-wrap items-center gap-2 mb-2 text-[12px] text-[#6b7280]">
                            <span className="font-mono font-medium text-[#4b5563] tabular-nums">
                              Note #{note.id}
                            </span>
                            <span aria-hidden="true">·</span>
                            <time dateTime={note.created_at}>
                              {formatTimestamp(note.created_at)}
                            </time>
                          </div>
                          <p className="text-[15px] leading-[1.65] text-[#111827] whitespace-pre-wrap break-words max-w-[68ch]">
                            {note.text}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>
            </div>
          </div>
        )}

        {activeTab === 'files' && (
          <div>
            <div className="mb-8">
              <h1 className="font-display text-[clamp(1.65rem,2.4vw,2rem)] font-semibold tracking-[-0.02em] text-[#111827] mb-2">
                Flask &amp; SQLite Project Files
              </h1>
              <p className="text-[14px] text-[#4b5563] max-w-[65ch]">
                Every file required for the internship task is saved directly in the
                repository root, ready for a public GitHub repository.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-[260px_minmax(0,1fr)] gap-6 items-start">
              <aside
                aria-label="Project file list"
                className="bg-white border border-[#e5e7eb] rounded-[12px] overflow-hidden divide-y divide-[#e5e7eb]"
              >
                {PROJECT_FILES.map((file) => {
                  const active = file.path === selectedFile.path;
                  return (
                    <button
                      key={file.path}
                      type="button"
                      onClick={() => setSelectedFilePath(file.path)}
                      className={`w-full text-left px-4 py-3.5 cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-[#1d4ed8] focus-visible:outline-offset-[-2px] ${
                        active ? 'bg-[#f1f3f5]' : 'hover:bg-[#fafbfc]'
                      }`}
                    >
                      <div
                        className={`font-mono text-[13px] truncate ${
                          active ? 'font-semibold text-[#1d4ed8]' : 'font-medium text-[#111827]'
                        }`}
                      >
                        {file.label}
                      </div>
                      <div className="mt-0.5 text-[12px] text-[#6b7280] leading-[1.4]">
                        {file.role}
                      </div>
                    </button>
                  );
                })}
              </aside>

              <section className="bg-white border border-[#e5e7eb] rounded-[12px] overflow-hidden min-w-0">
                <div className="px-5 py-3.5 border-b border-[#e5e7eb] flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-mono text-[13px] font-semibold text-[#111827] truncate">
                      {selectedFile.path}
                    </div>
                    <div className="text-[12px] text-[#6b7280] truncate">
                      {selectedFile.role}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopy(selectedFile.path, selectedFile.content)}
                      className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 rounded-[8px] border border-[#d1d5db] bg-white hover:bg-[#f1f3f5] text-[12px] font-medium text-[#111827] whitespace-nowrap cursor-pointer transition-colors"
                    >
                      {copiedKey === selectedFile.path ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#15803d]" aria-hidden="true" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        triggerDownload(
                          selectedFile.path.split('/').pop() || selectedFile.path,
                          selectedFile.content,
                        )
                      }
                      className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 rounded-[8px] border border-[#d1d5db] bg-white hover:bg-[#f1f3f5] text-[12px] font-medium text-[#111827] whitespace-nowrap cursor-pointer transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Download</span>
                    </button>
                  </div>
                </div>

                <pre className="m-0 p-5 overflow-x-auto bg-[#fafbfc] font-mono text-[12.5px] leading-[1.65] text-[#111827] max-h-[620px]">
                  <code>{selectedFile.content}</code>
                </pre>
              </section>
            </div>
          </div>
        )}

        {activeTab === 'setup' && (
          <div className="max-w-[780px]">
            <div className="mb-8">
              <h1 className="font-display text-[clamp(1.65rem,2.4vw,2rem)] font-semibold tracking-[-0.02em] text-[#111827] mb-2">
                Installation, Execution &amp; API Reference
              </h1>
              <p className="text-[14px] text-[#4b5563]">
                Run the Quick Note backend locally using Python 3.10+, Flask, and the
                built-in SQLite driver. No Node.js or external database server required.
              </p>
            </div>

            <div className="space-y-8">
              <section className="bg-white border border-[#e5e7eb] rounded-[12px] p-6">
                <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
                  <div className="flex items-center gap-2">
                    <Terminal className="w-4 h-4 text-[#4b5563]" aria-hidden="true" />
                    <h2 className="text-[16px] font-semibold text-[#111827]">
                      1. Install and start Flask
                    </h2>
                  </div>

                  <div className="flex items-center gap-1 p-1 bg-[#f1f3f5] rounded-[8px]">
                    <button
                      type="button"
                      onClick={() => setOsMode('unix')}
                      className={`px-3 py-1 text-[12px] font-medium rounded-[6px] whitespace-nowrap cursor-pointer transition-colors ${
                        osMode === 'unix'
                          ? 'bg-white text-[#111827] shadow-xs'
                          : 'text-[#4b5563] hover:text-[#111827]'
                      }`}
                    >
                      macOS / Linux
                    </button>
                    <button
                      type="button"
                      onClick={() => setOsMode('windows')}
                      className={`px-3 py-1 text-[12px] font-medium rounded-[6px] whitespace-nowrap cursor-pointer transition-colors ${
                        osMode === 'windows'
                          ? 'bg-white text-[#111827] shadow-xs'
                          : 'text-[#4b5563] hover:text-[#111827]'
                      }`}
                    >
                      Windows
                    </button>
                  </div>
                </div>

                <div className="relative">
                  <pre className="m-0 p-4 pr-20 rounded-[8px] bg-[#fafbfc] border border-[#e5e7eb] font-mono text-[13px] leading-[1.7] text-[#111827] overflow-x-auto">
                    <code>{setupCommands}</code>
                  </pre>
                  <button
                    type="button"
                    onClick={() => handleCopy('setup', setupCommands)}
                    className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[6px] border border-[#d1d5db] bg-white hover:bg-[#f1f3f5] text-[12px] font-medium text-[#111827] cursor-pointer"
                  >
                    {copiedKey === 'setup' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#15803d]" aria-hidden="true" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>

                <p className="mt-3 text-[13px] text-[#4b5563]">
                  Open <code className="font-mono text-[#111827]">http://127.0.0.1:5000</code>{' '}
                  in your browser. The <code className="font-mono text-[#111827]">notes.db</code>{' '}
                  database file is created automatically on first run.
                </p>
              </section>

              <section className="bg-white border border-[#e5e7eb] rounded-[12px] p-6">
                <h2 className="text-[16px] font-semibold text-[#111827] mb-3">
                  2. REST API Endpoints
                </h2>

                <div className="divide-y divide-[#e5e7eb]">
                  <div className="py-4 first:pt-0">
                    <div className="flex items-center gap-2 mb-1.5">
                      <span className="font-mono text-[13px] font-semibold text-[#1d4ed8]">
                        GET /notes
                      </span>
                      <span aria-hidden="true" className="text-[#6b7280]">·</span>
                      <span className="text-[13px] text-[#4b5563]">
                        Returns all notes as JSON, newest first
                      </span>
                    </div>
                    <pre className="m-0 mt-2 p-3.5 rounded-[8px] bg-[#fafbfc] border border-[#e5e7eb] font-mono text-[12.5px] text-[#111827] overflow-x-auto">
                      <code>{curlGetCommand}</code>
                    </pre>
                  </div>

                  <div className="py-4 last:pb-0">
                    <div className="flex items-center gap-2 mb-1.5">
                      <span className="font-mono text-[13px] font-semibold text-[#1d4ed8]">
                        POST /notes
                      </span>
                      <span aria-hidden="true" className="text-[#6b7280]">·</span>
                      <span className="text-[13px] text-[#4b5563]">
                        Saves a note; rejects empty or whitespace-only text with HTTP 400
                      </span>
                    </div>
                    <pre className="m-0 mt-2 p-3.5 rounded-[8px] bg-[#fafbfc] border border-[#e5e7eb] font-mono text-[12.5px] text-[#111827] overflow-x-auto">
                      <code>{curlPostCommand}</code>
                    </pre>
                  </div>
                </div>
              </section>

              <section className="bg-white border border-[#e5e7eb] rounded-[12px] p-6">
                <h2 className="text-[16px] font-semibold text-[#111827] mb-3">
                  3. Verify Persistence Across Restarts
                </h2>
                <ol className="m-0 pl-5 space-y-2 text-[14px] text-[#4b5563] leading-[1.6]">
                  <li>Save one or more notes using the web UI.</li>
                  <li>Stop Flask in the terminal with <code className="font-mono text-[#111827]">Ctrl + C</code>.</li>
                  <li>Restart Flask with <code className="font-mono text-[#111827]">python app.py</code>.</li>
                  <li>Reload <code className="font-mono text-[#111827]">http://127.0.0.1:5000</code> — all saved notes remain intact from <code className="font-mono text-[#111827]">notes.db</code>.</li>
                </ol>
              </section>
            </div>
          </div>
        )}
      </main>

      <footer className="bg-white border-t border-[#e5e7eb]">
        <div className="max-w-[1120px] mx-auto px-6 py-4 flex items-center gap-2 text-[12px] text-[#6b7280]">
          <span>Quick Note</span>
          <span aria-hidden="true">·</span>
          <span>Flask &amp; SQLite repository files ready at project root</span>
        </div>
      </footer>
    </div>
  );
}
