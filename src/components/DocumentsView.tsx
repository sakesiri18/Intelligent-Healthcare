import React, { useRef, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, serverTimestamp } from 'firebase/firestore';
import { FileText, FolderOpen, Sparkles, Trash2, Upload } from 'lucide-react';
import { db, handleFirestoreError, logActivity, OperationType } from '../lib/firebase';
import {
  DOCUMENT_CATEGORIES,
  type AdminDocument,
  type DocumentCategory,
  type UserProfile,
} from '../types';

interface DocumentsViewProps {
  profile: UserProfile;
  documents: AdminDocument[];
  onRefresh: () => Promise<void>;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function DocumentsView({ profile, documents, onRefresh }: DocumentsViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [activeCategory, setActiveCategory] = useState<'All' | DocumentCategory>('All');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [category, setCategory] = useState<DocumentCategory>('Registration Forms');
  const [patientName, setPatientName] = useState('');
  const [summary, setSummary] = useState('');
  const [contentPreview, setContentPreview] = useState('');
  const [classifying, setClassifying] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFile(file);
    setErrorMsg(null);
    setNotice(null);

    if (
      file.type.startsWith('text/') ||
      /\.(txt|csv|md|json)$/i.test(file.name)
    ) {
      try {
        const text = await file.text();
        setContentPreview(text.slice(0, 3500));
      } catch {
        setContentPreview('');
      }
    } else {
      setContentPreview('');
    }
  };

  const handleAutoClassify = async () => {
    if (!selectedFile) return;
    setClassifying(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/documents/classify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: selectedFile.name,
          mimeType: selectedFile.type || 'application/octet-stream',
          contentPreview,
        }),
      });
      const data = (await res.json()) as {
        category?: DocumentCategory;
        summary?: string;
        error?: string;
      };
      if (!res.ok || !data.category) {
        setErrorMsg(data.error || 'Auto-classification could not complete.');
        return;
      }
      if (DOCUMENT_CATEGORIES.includes(data.category)) {
        setCategory(data.category);
      }
      if (data.summary) {
        setSummary(data.summary);
      }
      setNotice(`Suggested category: ${data.category}`);
    } catch {
      setErrorMsg('Network error while classifying document.');
    } finally {
      setClassifying(false);
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setErrorMsg('Please choose a document file to upload.');
      return;
    }

    setUploading(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      await addDoc(collection(db, 'documents'), {
        fileName: selectedFile.name.slice(0, 200),
        mimeType: (selectedFile.type || 'application/octet-stream').slice(0, 120),
        fileSize: Math.min(50_000_000, selectedFile.size),
        category,
        ...(summary.trim() ? { summary: summary.trim().slice(0, 500) } : {}),
        ...(contentPreview.trim() ? { contentPreview: contentPreview.trim().slice(0, 4000) } : {}),
        ...(patientName.trim() ? { patientName: patientName.trim().slice(0, 120) } : {}),
        uploadedByName: profile.displayName.slice(0, 120),
        ownerUid: profile.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await logActivity({
        action: 'Uploaded Administrative Document',
        entityType: 'document',
        entityRef: category,
        details: `Filed ${selectedFile.name} under ${category}.`,
        actorUid: profile.uid,
        actorName: profile.displayName,
        actorRole: profile.role,
      });

      setSelectedFile(null);
      setSummary('');
      setContentPreview('');
      setPatientName('');
      if (fileInputRef.current) fileInputRef.current.value = '';
      setNotice(`Document filed cleanly under ${category}.`);
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'documents');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (d: AdminDocument) => {
    try {
      await deleteDoc(doc(db, 'documents', d.id));
      await logActivity({
        action: 'Removed Document Record',
        entityType: 'document',
        entityRef: d.category,
        details: `Removed ${d.fileName}.`,
        actorUid: profile.uid,
        actorName: profile.displayName,
        actorRole: profile.role,
      });
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `documents/${d.id}`);
    }
  };

  const visibleDocs = documents.filter(
    (d) => activeCategory === 'All' || d.category === activeCategory
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Upload Form */}
      <form
        onSubmit={handleUpload}
        className="lg:col-span-4 bg-white border border-[#E2E8F0] rounded-xl p-6 space-y-4"
      >
        <div>
          <h2 className="font-display text-base font-semibold text-[#0F172A]">
            Upload Administrative Document
          </h2>
          <p className="text-xs text-[#64748B] mt-0.5">
            Metadata and optional text notes are filed securely into organized categories.
          </p>
        </div>

        <div>
          <input
            ref={fileInputRef}
            type="file"
            onChange={(e) => void handleFilePick(e)}
            className="hidden"
            id="doc-file-input"
          />
          <label
            htmlFor="doc-file-input"
            className="flex flex-col items-center justify-center border border-dashed border-[#93C5FD] bg-[#EFF6FF]/40 hover:bg-[#EFF6FF] rounded-lg p-5 cursor-pointer transition-colors text-center"
          >
            <Upload className="w-5 h-5 text-[#1D4ED8] mb-2" />
            <span className="text-sm font-medium text-[#0F172A] truncate max-w-full">
              {selectedFile ? selectedFile.name : 'Choose a file to catalog'}
            </span>
            <span className="text-xs text-[#64748B] mt-1 tabular-nums">
              {selectedFile
                ? `${formatBytes(selectedFile.size)} · ${selectedFile.type || 'document'}`
                : 'PDF, TXT, CSV, DOCX, PNG, JPG'}
            </span>
          </label>
        </div>

        {selectedFile && (
          <button
            type="button"
            onClick={() => void handleAutoClassify()}
            disabled={classifying}
            className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#1D4ED8] bg-[#EFF6FF] hover:bg-[#DBEAFE] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {classifying ? 'Analyzing Document...' : 'Suggest Category with AI'}
          </button>
        )}

        <div>
          <label className="block text-xs font-medium text-[#475569] mb-1">Category</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as DocumentCategory)}
            className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg bg-white"
          >
            {DOCUMENT_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#475569] mb-1">
            Associated Patient (optional)
          </label>
          <input
            type="text"
            maxLength={120}
            value={patientName}
            onChange={(e) => setPatientName(e.target.value)}
            placeholder="e.g., Elena Rostova"
            className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[#475569] mb-1">
            Filing Summary (optional)
          </label>
          <textarea
            rows={2}
            maxLength={500}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Brief note describing this administrative document..."
            className="w-full px-3 py-2 text-sm border border-[#E2E8F0] rounded-lg resize-none"
          />
        </div>

        {errorMsg && <p className="text-xs text-[#B91C1C]">{errorMsg}</p>}
        {notice && <p className="text-xs text-[#047857]">{notice}</p>}

        <button
          type="submit"
          disabled={uploading || !selectedFile}
          className="w-full px-4 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-50 rounded-lg cursor-pointer"
        >
          {uploading ? 'Saving Document...' : 'Save to Document Library'}
        </button>
      </form>

      {/* Document Library */}
      <div className="lg:col-span-8 space-y-4">
        <div className="flex flex-wrap gap-1.5 bg-white border border-[#E2E8F0] rounded-lg p-1.5">
          {(['All', ...DOCUMENT_CATEGORIES] as const).map((cat) => {
            const count =
              cat === 'All'
                ? documents.length
                : documents.filter((d) => d.category === cat).length;
            return (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  activeCategory === cat
                    ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                {cat} <span className="tabular-nums opacity-75">({count})</span>
              </button>
            );
          })}
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
          {visibleDocs.length > 0 ? (
            <div className="divide-y divide-[#E2E8F0]">
              {visibleDocs.map((d) => (
                <div
                  key={d.id}
                  className="p-5 flex items-start justify-between gap-4 hover:bg-[#F8FAFC] transition-colors"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center shrink-0 mt-0.5">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#0F172A] truncate">
                        {d.fileName}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] mt-0.5 tabular-nums">
                        <span className="text-[#1D4ED8] font-medium">{d.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{d.mimeType}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatBytes(d.fileSize)}</span>
                        {d.patientName && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{d.patientName}</span>
                          </>
                        )}
                      </div>
                      {d.summary && (
                        <p className="text-xs text-[#475569] mt-2 leading-relaxed">{d.summary}</p>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={() => handleDelete(d)}
                    aria-label={`Delete ${d.fileName}`}
                    className="p-2 text-[#94A3B8] hover:text-[#B91C1C] transition-colors shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-12 text-center">
              <FolderOpen className="w-8 h-8 text-[#94A3B8] mx-auto mb-3" />
              <h3 className="font-display text-base font-semibold text-[#0F172A] mb-1">
                No documents in this category
              </h3>
              <p className="text-sm text-[#64748B]">
                Upload a file on the left to categorize and store administrative records.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
