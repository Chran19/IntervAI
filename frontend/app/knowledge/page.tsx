'use client';

import { useEffect, useState, type ChangeEvent } from 'react';
import { BookOpen, Database, Eye, Info, RefreshCw, Trash2, Upload } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { knowledgeApi } from '@/services/api';
import type { KnowledgeDoc, KnowledgeDocDetail } from '@/types';

export default function KnowledgeBasePage() {
  const [docs, setDocs] = useState<KnowledgeDoc[]>([]);
  const [selectedDoc, setSelectedDoc] = useState<KnowledgeDocDetail | null>(null);
  const [category, setCategory] = useState('technical');
  const [topic, setTopic] = useState('custom-guide');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  async function loadDocs() {
    const list = await knowledgeApi.list();
    setDocs(list);
  }

  useEffect(() => {
    loadDocs()
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load knowledge base'))
      .finally(() => setLoading(false));
  }, []);

  async function handleInspect(id: number) {
    try {
      const detail = await knowledgeApi.get(id);
      setSelectedDoc(detail);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load document chunks');
    }
  }

  async function handleUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setStatus('');
    setError('');
    try {
      const res = await knowledgeApi.upload(file, category, topic);
      setStatus(`Indexed "${res.file}". Total FAISS chunks: ${res.total_chunks}.`);
      await loadDocs();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  }

  async function handleRebuild() {
    setBusy(true);
    setStatus('');
    setError('');
    try {
      const res = await knowledgeApi.rebuild();
      setStatus(`FAISS index rebuilt (${res.total_chunks} chunks).`);
      await loadDocs();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Rebuild failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteDoc(doc: KnowledgeDoc) {
    setBusy(true);
    setConfirmDeleteId(null);
    setStatus('');
    setError('');
    try {
      const res = await knowledgeApi.remove(doc.id);
      if (selectedDoc?.id === doc.id) {
        setSelectedDoc(null);
      }
      setStatus(`Deleted "${doc.title}". FAISS rebuilt (${res.total_chunks} chunks remaining).`);
      await loadDocs();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    } finally {
      setBusy(false);
    }
  }

  const totalChunks = docs.reduce((sum, d) => sum + d.chunk_count, 0);

  return (
    <AppShell>
      <div className="space-y-6">
        <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-wider text-deepolive font-semibold">RAG Index</p>
            <h1 className="font-heading text-2xl font-semibold">Knowledge Base & Rubrics</h1>
            <p className="text-sm text-slate mt-1">
              Curated reference guides and scoring rubrics embedded locally into FAISS.
            </p>
          </div>
          <button
            type="button"
            onClick={handleRebuild}
            disabled={busy}
            className="btn-secondary px-4 py-2 text-sm font-medium inline-flex items-center gap-2"
          >
            <RefreshCw className={`h-4 w-4 ${busy ? 'animate-spin' : ''}`} />
            <span>Rebuild FAISS Index</span>
          </button>
        </header>

        {/* Plain-English RAG Explanation */}
        <section className="card-editorial p-5 bg-softsage/40 border-mutedlime/60 space-y-2">
          <div className="flex items-center gap-2 text-deepolive font-semibold text-xs uppercase tracking-wider">
            <Info className="h-4 w-4" />
            <span>What is this Knowledge Base? (How RAG uses it)</span>
          </div>
          <p className="text-xs text-charcoal leading-relaxed">
            Every document here is split into overlapping text chunks, converted into vector embeddings locally using{' '}
            <strong>FastEmbed</strong>, and stored in <strong>FAISS</strong>. During each interview turn:
          </p>
          <ul className="text-xs text-slate space-y-1 list-disc pl-5">
            <li>
              <strong>Interviewer Agent</strong> retrieves matching chunks for your target role and job description to ask
              technically grounded questions.
            </li>
            <li>
              <strong>Evaluator Agent</strong> retrieves rubric chunks for the question topic so your answer is graded
              against real engineering concepts rather than generic AI guesses.
            </li>
          </ul>
        </section>

        <section className="grid gap-4 sm:grid-cols-2">
          <div className="card-editorial p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate">Indexed Documents</p>
              <p className="font-heading text-2xl font-semibold mt-1">{docs.length}</p>
            </div>
            <BookOpen className="h-5 w-5 text-deepolive" />
          </div>
          <div className="card-editorial p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate">Vector Chunks in FAISS</p>
              <p className="font-heading text-2xl font-semibold mt-1">{totalChunks}</p>
            </div>
            <Database className="h-5 w-5 text-deepolive" />
          </div>
        </section>

        <section className="card-editorial p-5 space-y-4">
          <h2 className="font-heading text-base font-semibold">Add Reference Guide (.md or .txt)</h2>
          <div className="grid gap-4 sm:grid-cols-3 items-end">
            <div>
              <label className="block text-xs font-medium mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded border border-lightgrey px-3 py-2 text-sm bg-white"
              >
                <option value="technical">technical</option>
                <option value="behavioral">behavioral</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Topic Tag</label>
              <input
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="w-full rounded border border-lightgrey px-3 py-2 text-sm"
                placeholder="e.g., kubernetes, dsa"
              />
            </div>
            <label className="btn-primary px-4 py-2 text-sm font-medium cursor-pointer inline-flex items-center justify-center gap-2">
              <Upload className="h-4 w-4" />
              <span>{busy ? 'Indexing...' : 'Upload & Index'}</span>
              <input type="file" accept=".md,.txt" className="hidden" onChange={handleUpload} disabled={busy} />
            </label>
          </div>
          {status && <p className="text-xs text-deepolive bg-softsage px-3 py-2 rounded">{status}</p>}
          {error && <p className="text-xs text-red-700 bg-red-50 px-3 py-2 rounded">{error}</p>}
        </section>

        <div className="grid gap-5 md:grid-cols-3">
          <section className="md:col-span-2 card-editorial overflow-hidden h-fit">
            {loading ? (
              <p className="p-6 text-sm text-slate">Loading knowledge documents...</p>
            ) : (
              <table className="w-full text-sm text-left">
                <thead className="bg-warmwhite border-b border-lightgrey text-xs text-slate">
                  <tr>
                    <th className="px-4 py-3">Title</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Chunks</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-lightgrey">
                  {docs.map((d) => (
                    <tr key={d.id} className={selectedDoc?.id === d.id ? 'bg-softsage/40' : ''}>
                      <td className="px-4 py-3 font-medium">
                        <div className="flex items-center gap-2">
                          <span>{d.title}</span>
                          <span className="text-[10px] font-normal px-1.5 py-0.5 rounded bg-warmwhite border border-lightgrey text-slate">
                            {d.source === 'user-upload' ? 'Custom' : 'Built-in'}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate">{d.topic}</div>
                      </td>
                      <td className="px-4 py-3 text-slate">{d.category}</td>
                      <td className="px-4 py-3 font-medium text-deepolive">{d.chunk_count}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handleInspect(d.id)}
                            className="btn-secondary px-2.5 py-1 text-xs inline-flex items-center gap-1"
                          >
                            <Eye className="h-3 w-3" />
                            <span>Chunks</span>
                          </button>
                          {d.source === 'user-upload' &&
                            (confirmDeleteId === d.id ? (
                              <div className="inline-flex items-center gap-1 text-xs">
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleDeleteDoc(d)}
                                  className="px-2 py-1 rounded bg-red-600 text-white hover:bg-red-700"
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-2 py-1 rounded border border-lightgrey text-slate hover:text-charcoal"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => setConfirmDeleteId(d.id)}
                                className="px-2 py-1 rounded border border-lightgrey text-slate hover:text-red-700 inline-flex items-center gap-1 text-xs"
                                title="Delete custom uploaded guide"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            ))}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <aside className="card-editorial p-5 space-y-3 h-fit">
            <h2 className="font-heading text-sm font-semibold">Chunk Preview</h2>
            {!selectedDoc ? (
              <p className="text-xs text-slate">Click &quot;Chunks&quot; on any document to inspect what FAISS retrieves.</p>
            ) : (
              <div className="space-y-3">
                <div className="text-xs">
                  <div className="font-semibold text-charcoal">{selectedDoc.title}</div>
                  <div className="text-slate">{selectedDoc.chunks.length} chunk(s)</div>
                </div>
                <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                  {selectedDoc.chunks.map((chunk, i) => (
                    <pre
                      key={i}
                      className="text-[11px] whitespace-pre-wrap font-sans bg-warmwhite border border-lightgrey rounded p-2.5 text-slate leading-relaxed"
                    >
                      {chunk}
                    </pre>
                  ))}
                </div>
              </div>
            )}
          </aside>
        </div>
      </div>
    </AppShell>
  );
}
