import type {
  AuthResponse,
  BookmarkedQuestion,
  CopilotCommandResponse,
  FitAnalysis,
  InterviewHistoryItem,
  InterviewQuestion,
  InterviewReport,
  InterviewSession,
  KnowledgeDoc,
  KnowledgeDocDetail,
  LiveJob,
  ModelAnswer,
  PrepBrief,
  ResumeDetail,
  ResumeProfile,
  ResumeSummary,
  SimulateFitResult,
  StructuredRoadmapPhase,
  User,
} from '@/types';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000/api/v1';
const TOKEN_KEY = 'intervai_token';

export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers = new Headers(init.headers);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  if (!res.ok) {
    if (res.status === 401 && token && !path.startsWith('/auth/login') && !path.startsWith('/auth/register')) {
      setToken(null);
      if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
        window.location.href = '/login?expired=1';
      }
    }
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (typeof data?.detail === 'string') {
        message = data.detail;
      } else if (Array.isArray(data?.detail) && data.detail.length > 0) {
        message = data.detail.map((d: { msg?: string }) => d?.msg ?? JSON.stringify(d)).join(', ');
      }
    } catch {
      // ignore non-json error bodies
    }
    throw new Error(message);
  }
  if (res.status === 204) {
    return undefined as T;
  }
  return res.json() as Promise<T>;
}

export const authApi = {
  register: (payload: { name: string; email: string; password: string }) =>
    request<AuthResponse>('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload: { email: string; password: string }) =>
    request<AuthResponse>('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  me: () => request<User>('/auth/me'),
  updateMe: (payload: { name: string }) =>
    request<User>('/auth/me', { method: 'PUT', body: JSON.stringify(payload) }),
  changePassword: (payload: { current_password: string; new_password: string }) =>
    request<{ message: string }>('/auth/password', { method: 'PUT', body: JSON.stringify(payload) }),
  deleteAccount: () => request<void>('/auth/me', { method: 'DELETE' }),
};

export const resumeApi = {
  upload: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return request<{ resume: ResumeDetail; is_duplicate: boolean }>('/resume/upload', {
      method: 'POST',
      body: form,
    });
  },
  list: () => request<ResumeSummary[]>('/resume/list'),
  get: (id: number) => request<ResumeDetail>(`/resume/${id}`),
  update: (id: number, parsed_profile: ResumeProfile) =>
    request<ResumeDetail>(`/resume/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ parsed_profile }),
    }),
  remove: (id: number) => request<void>(`/resume/${id}`, { method: 'DELETE' }),
};

export const interviewApi = {
  analyzeFit: (payload: { resume_id: number; job_role: string; job_description?: string }) =>
    request<FitAnalysis>('/interview/analyze-fit', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  simulateFit: (payload: {
    resume_id: number;
    job_role: string;
    job_description?: string;
    added_skills: string[];
    removed_skills: string[];
  }) =>
    request<SimulateFitResult>('/interview/simulate-fit', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  start: (payload: {
    resume_id: number;
    job_role: string;
    job_description?: string;
    interview_type: string;
    difficulty: string;
    duration_minutes: number;
    target_questions?: number;
    focus_topic?: string;
  }) =>
    request<{ session: InterviewSession; current_question: InterviewQuestion }>('/interview/start', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  history: () => request<InterviewHistoryItem[]>('/interview/history'),
  getSession: (id: number) =>
    request<{
      session: InterviewSession;
      turns: Array<{ question: InterviewQuestion; answer: { id: number; answer_text: string } | null }>;
      current_question: InterviewQuestion | null;
    }>(`/interview/${id}`),
  submitAnswer: (id: number, question_id: number, answer_text: string) =>
    request<{
      status: string;
      progress: string;
      next_question: InterviewQuestion | null;
      ready_to_finish: boolean;
    }>(`/interview/${id}/answer`, {
      method: 'POST',
      body: JSON.stringify({ question_id, answer_text }),
    }),
  finish: (id: number) => request<InterviewReport>(`/interview/${id}/finish`, { method: 'POST' }),
  abandon: (id: number) => request<InterviewSession>(`/interview/${id}/abandon`, { method: 'POST' }),
  bookmarkQuestion: (sessionId: number, questionId: number) =>
    request<InterviewQuestion>(`/interview/${sessionId}/questions/${questionId}/bookmark`, { method: 'POST' }),
  bookmarks: () => request<BookmarkedQuestion[]>('/interview/bookmarks'),
  transcribe: (audioBlob: Blob) => {
    const form = new FormData();
    form.append('file', audioBlob, 'answer.webm');
    return request<{ text: string }>('/interview/transcribe', {
      method: 'POST',
      body: form,
    });
  },
  report: (id: number) => request<InterviewReport>(`/interview/${id}/report`),
  structuredRoadmap: (id: number) =>
    request<{ session_id: number; phases: StructuredRoadmapPhase[] }>(`/roadmap/${id}/structured`),
  modelAnswer: (sessionId: number, questionId: number) =>
    request<ModelAnswer>(`/interview/${sessionId}/questions/${questionId}/model-answer`, { method: 'POST' }),
  coachChat: (
    sessionId: number,
    payload: { persona: 'coach' | 'hiring_manager'; message: string; history: Array<{ speaker: 'user' | 'assistant'; message: string }> },
  ) =>
    request<{ persona: string; reply: string }>(`/interview/${sessionId}/coach-chat`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

export const jobsApi = {
  live: (role: string, location = 'india', limit = 10) => {
    const q = new URLSearchParams({ role, location, limit: String(limit) });
    return request<LiveJob[]>(`/jobs/live?${q.toString()}`);
  },
};

export const knowledgeApi = {
  list: () => request<KnowledgeDoc[]>('/knowledge/list'),
  get: (id: number) => request<KnowledgeDocDetail>(`/knowledge/${id}`),
  upload: (file: File, category: string, topic: string) => {
    const form = new FormData();
    form.append('file', file);
    form.append('category', category);
    form.append('topic', topic);
    return request<{ status: string; file: string; total_chunks: number }>('/knowledge/upload', {
      method: 'POST',
      body: form,
    });
  },
  rebuild: () => request<{ status: string; total_chunks: number }>('/knowledge/rebuild', { method: 'POST' }),
  remove: (id: number) =>
    request<{ status: string; id: number; total_chunks: number }>(`/knowledge/${id}`, { method: 'DELETE' }),
};

export const copilotApi = {
  command: (payload: {
    command: string;
    resume_id?: number | null;
    job_description?: string;
    history?: Array<{ speaker: 'user' | 'assistant'; message: string }>;
  }) =>
    request<CopilotCommandResponse>('/copilot/command', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  briefs: () => request<PrepBrief[]>('/copilot/briefs'),
  deleteBrief: (id: number) => request<void>(`/copilot/briefs/${id}`, { method: 'DELETE' }),
};
