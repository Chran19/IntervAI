'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, type ChangeEvent } from 'react';
import { FileSearch, Play, Plus, Save, Trash2, Upload } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { resumeApi } from '@/services/api';
import type { ResumeDetail, ResumeProfile, ResumeSummary } from '@/types';

function splitCsv(val: string): string[] {
  return val
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function splitLines(val: string): string[] {
  return val
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
}

export default function ResumePage() {
  const router = useRouter();
  const [resumes, setResumes] = useState<ResumeSummary[]>([]);
  const [selected, setSelected] = useState<ResumeDetail | null>(null);
  const [draft, setDraft] = useState<ResumeProfile | null>(null);
  const [showRawText, setShowRawText] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function loadList(selectId?: number) {
    const list = await resumeApi.list();
    setResumes(list);
    const targetId = selectId ?? list[0]?.id;
    if (targetId) {
      const detail = await resumeApi.get(targetId);
      setSelected(detail);
      setDraft(detail.parsed_profile);
    } else {
      setSelected(null);
      setDraft(null);
    }
  }

  useEffect(() => {
    loadList().catch((err) => setError(err instanceof Error ? err.message : 'Failed to load resumes'));
  }, []);

  async function handleFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setMessage('');
    setUploading(true);
    try {
      const res = await resumeApi.upload(file);
      setMessage(
        res.is_duplicate
          ? `Duplicate detected — reused existing stored resume (v${res.resume.version}) without re-parsing.`
          : `Resume parsed and saved as v${res.resume.version}. Review extracted fields below.`,
      );
      await loadList(res.resume.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Resume upload failed');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  async function handleSelect(id: number) {
    setError('');
    setMessage('');
    setConfirmDeleteId(null);
    const detail = await resumeApi.get(id);
    setSelected(detail);
    setDraft(detail.parsed_profile);
  }

  async function handleSaveDraft(goToInterview = false) {
    if (!selected || !draft) return;
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const updated = await resumeApi.update(selected.id, draft);
      setSelected(updated);
      setDraft(updated.parsed_profile);
      setMessage('Structured resume profile updated.');
      if (goToInterview) {
        router.push('/interview');
        return;
      }
      await loadList(updated.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save changes');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    setError('');
    setMessage('');
    try {
      await resumeApi.remove(id);
      setConfirmDeleteId(null);
      setMessage('Resume deleted. Past interview reports remain preserved.');
      await loadList();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete resume');
    }
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-wider text-deepolive font-semibold">Candidate Profile</p>
            <h1 className="font-heading text-2xl font-semibold">Resumes &amp; Structured Extraction</h1>
          </div>
          <label className="btn-primary px-4 py-2 text-sm font-medium cursor-pointer inline-flex items-center gap-2 text-center">
            <Upload className="h-4 w-4" />
            <span>{uploading ? 'Parsing PDF...' : 'Upload PDF Resume'}</span>
            <input type="file" accept=".pdf,application/pdf" className="hidden" onChange={handleFileUpload} disabled={uploading} />
          </label>
        </header>

        {message && <p className="text-xs text-deepolive bg-softsage border border-mutedlime/60 px-3 py-2 rounded">{message}</p>}
        {error && <p className="text-xs text-red-700 bg-red-50 border border-red-200 px-3 py-2 rounded">{error}</p>}

        <div className="grid gap-6 md:grid-cols-3">
          <aside className="card-editorial p-4 space-y-3 h-fit">
            <h2 className="font-heading text-sm font-semibold">Saved Versions</h2>
            {resumes.length === 0 ? (
              <p className="text-xs text-slate">No saved resumes yet. Upload a PDF to begin.</p>
            ) : (
              <ul className="space-y-2">
                {resumes.map((r) => (
                  <li
                    key={r.id}
                    className={`p-3 rounded border text-xs space-y-2 ${
                      selected?.id === r.id ? 'bg-softsage border-mutedlime' : 'border-lightgrey bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button type="button" onClick={() => handleSelect(r.id)} className="text-left flex-1 truncate">
                        <div className="font-medium text-charcoal truncate">{r.file_name}</div>
                        <div className="text-slate">v{r.version} · {new Date(r.created_at).toLocaleDateString()}</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(confirmDeleteId === r.id ? null : r.id)}
                        className="text-slate hover:text-red-700 p-1"
                        title="Delete resume"
                        aria-label="Delete resume"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    {confirmDeleteId === r.id && (
                      <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-lightgrey">
                        <span className="text-[11px] text-red-700">Delete v{r.version}?</span>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDelete(r.id)}
                            className="bg-red-700 text-white px-2 py-0.5 rounded text-[11px]"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="btn-secondary px-2 py-0.5 text-[11px]"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </aside>

          <section className="md:col-span-2 card-editorial p-6 space-y-6">
            {!selected || !draft ? (
              <p className="text-sm text-slate">Select or upload a resume to review its structured fields.</p>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-lightgrey pb-3">
                  <div>
                    <h2 className="font-heading text-base font-semibold">{selected.file_name}</h2>
                    <p className="text-xs text-slate">Version {selected.version} · Review and edit any section below</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setShowRawText((v) => !v)}
                      className="btn-secondary px-3 py-1.5 text-xs font-medium inline-flex items-center gap-1.5"
                    >
                      <FileSearch className="h-3.5 w-3.5" />
                      <span>{showRawText ? 'Hide Raw PDF Text' : 'View Extracted Text'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSaveDraft(false)}
                      disabled={saving}
                      className="btn-secondary px-3 py-1.5 text-xs font-medium inline-flex items-center gap-1.5"
                    >
                      <Save className="h-3.5 w-3.5" />
                      <span>{saving ? 'Saving...' : 'Save Corrections'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSaveDraft(true)}
                      disabled={saving}
                      className="btn-primary px-3 py-1.5 text-xs font-medium inline-flex items-center gap-1.5"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>Save &amp; Start Interview</span>
                    </button>
                  </div>
                </div>

                {showRawText && (
                  <div className="bg-warmwhite border border-lightgrey rounded p-3.5 space-y-1.5">
                    <div className="text-xs font-semibold text-charcoal">Raw Extracted PDF Text</div>
                    <pre className="text-[11px] whitespace-pre-wrap font-sans text-slate max-h-56 overflow-y-auto leading-relaxed">
                      {selected.extracted_text}
                    </pre>
                  </div>
                )}

                {/* Personal & Contact */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium mb-1">Full Name</label>
                    <input
                      value={draft.personal_info.full_name ?? ''}
                      onChange={(e) =>
                        setDraft({ ...draft, personal_info: { ...draft.personal_info, full_name: e.target.value || null } })
                      }
                      className="w-full rounded border border-lightgrey px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Location</label>
                    <input
                      value={draft.personal_info.location ?? ''}
                      onChange={(e) =>
                        setDraft({ ...draft, personal_info: { ...draft.personal_info, location: e.target.value || null } })
                      }
                      className="w-full rounded border border-lightgrey px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium mb-1">Profile Summary / Objective</label>
                    <textarea
                      rows={2}
                      value={draft.personal_info.summary ?? ''}
                      onChange={(e) =>
                        setDraft({ ...draft, personal_info: { ...draft.personal_info, summary: e.target.value || null } })
                      }
                      className="w-full rounded border border-lightgrey px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Contact Email</label>
                    <input
                      value={draft.contact_info.email ?? ''}
                      onChange={(e) =>
                        setDraft({ ...draft, contact_info: { ...draft.contact_info, email: e.target.value || null } })
                      }
                      className="w-full rounded border border-lightgrey px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Phone</label>
                    <input
                      value={draft.contact_info.phone ?? ''}
                      onChange={(e) =>
                        setDraft({ ...draft, contact_info: { ...draft.contact_info, phone: e.target.value || null } })
                      }
                      className="w-full rounded border border-lightgrey px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">GitHub</label>
                    <input
                      value={draft.contact_info.github ?? ''}
                      onChange={(e) =>
                        setDraft({ ...draft, contact_info: { ...draft.contact_info, github: e.target.value || null } })
                      }
                      className="w-full rounded border border-lightgrey px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">LinkedIn</label>
                    <input
                      value={draft.contact_info.linkedin ?? ''}
                      onChange={(e) =>
                        setDraft({ ...draft, contact_info: { ...draft.contact_info, linkedin: e.target.value || null } })
                      }
                      className="w-full rounded border border-lightgrey px-3 py-1.5 text-sm"
                    />
                  </div>
                </div>

                {/* Comma-separated skill & award lists */}
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium mb-1">Programming Languages (comma-separated)</label>
                    <input
                      value={draft.programming_languages.join(', ')}
                      onChange={(e) => setDraft({ ...draft, programming_languages: splitCsv(e.target.value) })}
                      className="w-full rounded border border-lightgrey px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Frameworks &amp; Technologies (comma-separated)</label>
                    <input
                      value={draft.frameworks_technologies.join(', ')}
                      onChange={(e) => setDraft({ ...draft, frameworks_technologies: splitCsv(e.target.value) })}
                      className="w-full rounded border border-lightgrey px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Technical Skills (comma-separated)</label>
                    <input
                      value={draft.technical_skills.join(', ')}
                      onChange={(e) => setDraft({ ...draft, technical_skills: splitCsv(e.target.value) })}
                      className="w-full rounded border border-lightgrey px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Certifications (comma-separated)</label>
                    <input
                      value={draft.certifications.join(', ')}
                      onChange={(e) => setDraft({ ...draft, certifications: splitCsv(e.target.value) })}
                      className="w-full rounded border border-lightgrey px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Achievements &amp; Awards (one per line)</label>
                    <textarea
                      rows={3}
                      value={draft.achievements.join('\n')}
                      onChange={(e) => setDraft({ ...draft, achievements: splitLines(e.target.value) })}
                      className="w-full rounded border border-lightgrey px-3 py-1.5 text-sm"
                    />
                  </div>
                </div>

                {/* Editable Projects */}
                <div className="space-y-3 pt-3 border-t border-lightgrey">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-deepolive">Projects</h3>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          projects: [...draft.projects, { name: 'New Project', technologies: [], description: null, highlights: [] }],
                        })
                      }
                      className="btn-secondary px-2.5 py-1 text-xs inline-flex items-center gap-1"
                    >
                      <Plus className="h-3 w-3" /> Add Project
                    </button>
                  </div>
                  {draft.projects.map((proj, idx) => (
                    <div key={idx} className="border border-lightgrey rounded p-3 space-y-2 bg-warmwhite/50">
                      <div className="flex gap-2">
                        <input
                          value={proj.name}
                          onChange={(e) => {
                            const next = [...draft.projects];
                            next[idx] = { ...proj, name: e.target.value };
                            setDraft({ ...draft, projects: next });
                          }}
                          placeholder="Project name"
                          className="flex-1 rounded border border-lightgrey bg-white px-2.5 py-1 text-xs font-medium"
                        />
                        <button
                          type="button"
                          onClick={() => setDraft({ ...draft, projects: draft.projects.filter((_, i) => i !== idx) })}
                          className="text-slate hover:text-red-700 p-1"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <input
                        value={proj.technologies.join(', ')}
                        onChange={(e) => {
                          const next = [...draft.projects];
                          next[idx] = { ...proj, technologies: splitCsv(e.target.value) };
                          setDraft({ ...draft, projects: next });
                        }}
                        placeholder="Technologies (comma-separated)"
                        className="w-full rounded border border-lightgrey bg-white px-2.5 py-1 text-xs"
                      />
                      <input
                        value={proj.description ?? ''}
                        onChange={(e) => {
                          const next = [...draft.projects];
                          next[idx] = { ...proj, description: e.target.value || null };
                          setDraft({ ...draft, projects: next });
                        }}
                        placeholder="Short description"
                        className="w-full rounded border border-lightgrey bg-white px-2.5 py-1 text-xs"
                      />
                      <textarea
                        rows={2}
                        value={proj.highlights.join('\n')}
                        onChange={(e) => {
                          const next = [...draft.projects];
                          next[idx] = { ...proj, highlights: splitLines(e.target.value) };
                          setDraft({ ...draft, projects: next });
                        }}
                        placeholder="Project highlights (one bullet per line)"
                        className="w-full rounded border border-lightgrey bg-white px-2.5 py-1 text-xs"
                      />
                    </div>
                  ))}
                </div>

                {/* Editable Education & Schooling */}
                <div className="grid gap-4 sm:grid-cols-2 pt-3 border-t border-lightgrey">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-deepolive">Education</h3>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            education: [
                              ...draft.education,
                              { degree: null, institution: null, field_of_study: null, start_year: null, end_year: null, grade: null },
                            ],
                          })
                        }
                        className="btn-secondary px-2 py-0.5 text-xs inline-flex items-center gap-1"
                      >
                        <Plus className="h-3 w-3" /> Add
                      </button>
                    </div>
                    {draft.education.map((ed, idx) => (
                      <div key={idx} className="border border-lightgrey rounded p-2.5 space-y-1.5 bg-warmwhite/50 text-xs">
                        <div className="flex gap-1.5">
                          <input
                            value={ed.degree ?? ''}
                            onChange={(e) => {
                              const next = [...draft.education];
                              next[idx] = { ...ed, degree: e.target.value || null };
                              setDraft({ ...draft, education: next });
                            }}
                            placeholder="Degree"
                            className="flex-1 rounded border border-lightgrey bg-white px-2 py-1"
                          />
                          <button
                            type="button"
                            onClick={() => setDraft({ ...draft, education: draft.education.filter((_, i) => i !== idx) })}
                            className="text-slate hover:text-red-700 p-1"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                        <input
                          value={ed.institution ?? ''}
                          onChange={(e) => {
                            const next = [...draft.education];
                            next[idx] = { ...ed, institution: e.target.value || null };
                            setDraft({ ...draft, education: next });
                          }}
                          placeholder="Institution"
                          className="w-full rounded border border-lightgrey bg-white px-2 py-1"
                        />
                      </div>
                    ))}
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-deepolive">Schooling (10th / 12th)</h3>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            school_education: [
                              ...draft.school_education,
                              { level: '12th', school_name: null, board: null, year: null, score: null },
                            ],
                          })
                        }
                        className="btn-secondary px-2 py-0.5 text-xs inline-flex items-center gap-1"
                      >
                        <Plus className="h-3 w-3" /> Add
                      </button>
                    </div>
                    {draft.school_education.map((sc, idx) => (
                      <div key={idx} className="border border-lightgrey rounded p-2.5 space-y-1.5 bg-warmwhite/50 text-xs">
                        <div className="flex gap-1.5">
                          <input
                            value={sc.level ?? ''}
                            onChange={(e) => {
                              const next = [...draft.school_education];
                              next[idx] = { ...sc, level: e.target.value || null };
                              setDraft({ ...draft, school_education: next });
                            }}
                            placeholder="10th / 12th"
                            className="w-20 rounded border border-lightgrey bg-white px-2 py-1"
                          />
                          <input
                            value={sc.school_name ?? ''}
                            onChange={(e) => {
                              const next = [...draft.school_education];
                              next[idx] = { ...sc, school_name: e.target.value || null };
                              setDraft({ ...draft, school_education: next });
                            }}
                            placeholder="School name"
                            className="flex-1 rounded border border-lightgrey bg-white px-2 py-1"
                          />
                          <button
                            type="button"
                            onClick={() => setDraft({ ...draft, school_education: draft.school_education.filter((_, i) => i !== idx) })}
                            className="text-slate hover:text-red-700 p-1"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                        <input
                          value={sc.score ?? ''}
                          onChange={(e) => {
                            const next = [...draft.school_education];
                            next[idx] = { ...sc, score: e.target.value || null };
                            setDraft({ ...draft, school_education: next });
                          }}
                          placeholder="Percentage / Score"
                          className="w-full rounded border border-lightgrey bg-white px-2 py-1"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Editable Experience & Internships */}
                <div className="grid gap-4 sm:grid-cols-2 pt-3 border-t border-lightgrey">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-deepolive">Experience</h3>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            professional_experience: [
                              ...draft.professional_experience,
                              { role: 'Software Engineer', company: null, duration: null, highlights: [] },
                            ],
                          })
                        }
                        className="btn-secondary px-2 py-0.5 text-xs inline-flex items-center gap-1"
                      >
                        <Plus className="h-3 w-3" /> Add
                      </button>
                    </div>
                    {draft.professional_experience.map((ex, idx) => (
                      <div key={idx} className="border border-lightgrey rounded p-2.5 space-y-1.5 bg-warmwhite/50 text-xs">
                        <div className="flex gap-1.5">
                          <input
                            value={ex.role}
                            onChange={(e) => {
                              const next = [...draft.professional_experience];
                              next[idx] = { ...ex, role: e.target.value };
                              setDraft({ ...draft, professional_experience: next });
                            }}
                            placeholder="Role"
                            className="flex-1 rounded border border-lightgrey bg-white px-2 py-1"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setDraft({ ...draft, professional_experience: draft.professional_experience.filter((_, i) => i !== idx) })
                            }
                            className="text-slate hover:text-red-700 p-1"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                        <input
                          value={ex.company ?? ''}
                          onChange={(e) => {
                            const next = [...draft.professional_experience];
                            next[idx] = { ...ex, company: e.target.value || null };
                            setDraft({ ...draft, professional_experience: next });
                          }}
                          placeholder="Company"
                          className="w-full rounded border border-lightgrey bg-white px-2 py-1"
                        />
                        <textarea
                          rows={2}
                          value={ex.highlights.join('\n')}
                          onChange={(e) => {
                            const next = [...draft.professional_experience];
                            next[idx] = { ...ex, highlights: splitLines(e.target.value) };
                            setDraft({ ...draft, professional_experience: next });
                          }}
                          placeholder="Highlights (one per line)"
                          className="w-full rounded border border-lightgrey bg-white px-2 py-1"
                        />
                      </div>
                    ))}
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-deepolive">Internships</h3>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            internships: [
                              ...draft.internships,
                              { role: 'Intern', organization: null, duration: null, highlights: [] },
                            ],
                          })
                        }
                        className="btn-secondary px-2 py-0.5 text-xs inline-flex items-center gap-1"
                      >
                        <Plus className="h-3 w-3" /> Add
                      </button>
                    </div>
                    {draft.internships.map((intern, idx) => (
                      <div key={idx} className="border border-lightgrey rounded p-2.5 space-y-1.5 bg-warmwhite/50 text-xs">
                        <div className="flex gap-1.5">
                          <input
                            value={intern.role}
                            onChange={(e) => {
                              const next = [...draft.internships];
                              next[idx] = { ...intern, role: e.target.value };
                              setDraft({ ...draft, internships: next });
                            }}
                            placeholder="Intern role"
                            className="flex-1 rounded border border-lightgrey bg-white px-2 py-1"
                          />
                          <button
                            type="button"
                            onClick={() => setDraft({ ...draft, internships: draft.internships.filter((_, i) => i !== idx) })}
                            className="text-slate hover:text-red-700 p-1"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                        <input
                          value={intern.organization ?? ''}
                          onChange={(e) => {
                            const next = [...draft.internships];
                            next[idx] = { ...intern, organization: e.target.value || null };
                            setDraft({ ...draft, internships: next });
                          }}
                          placeholder="Organization"
                          className="w-full rounded border border-lightgrey bg-white px-2 py-1"
                        />
                        <textarea
                          rows={2}
                          value={intern.highlights.join('\n')}
                          onChange={(e) => {
                            const next = [...draft.internships];
                            next[idx] = { ...intern, highlights: splitLines(e.target.value) };
                            setDraft({ ...draft, internships: next });
                          }}
                          placeholder="Highlights (one per line)"
                          className="w-full rounded border border-lightgrey bg-white px-2 py-1"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </section>
        </div>
      </div>
    </AppShell>
  );
}
