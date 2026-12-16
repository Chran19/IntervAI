export interface User {
  id: number;
  name: string;
  email: string;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface ResumeProfile {
  personal_info: {
    full_name: string | null;
    location: string | null;
    summary: string | null;
  };
  contact_info: {
    email: string | null;
    phone: string | null;
    linkedin: string | null;
    github: string | null;
    portfolio: string | null;
  };
  education: Array<{
    degree: string | null;
    institution: string | null;
    field_of_study: string | null;
    start_year: string | null;
    end_year: string | null;
    grade: string | null;
  }>;
  school_education: Array<{
    level: string | null;
    school_name: string | null;
    board: string | null;
    year: string | null;
    score: string | null;
  }>;
  technical_skills: string[];
  programming_languages: string[];
  frameworks_technologies: string[];
  projects: Array<{
    name: string;
    technologies: string[];
    description: string | null;
    highlights: string[];
  }>;
  professional_experience: Array<{
    role: string;
    company: string | null;
    duration: string | null;
    highlights: string[];
  }>;
  internships: Array<{
    role: string;
    organization: string | null;
    duration: string | null;
    highlights: string[];
  }>;
  certifications: string[];
  achievements: string[];
}

export interface ResumeSummary {
  id: number;
  file_name: string;
  file_hash: string;
  version: number;
  created_at: string;
  parsed_profile: ResumeProfile;
}

export interface ResumeDetail extends ResumeSummary {
  extracted_text: string;
}

export interface InterviewSession {
  id: number;
  resume_id: number | null;
  job_role: string;
  job_description: string | null;
  interview_type: 'Technical' | 'HR' | 'Behavioral' | 'Project-based';
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  focus_topic?: string | null;
  duration_minutes: number;
  target_questions: number;
  current_question_number: number;
  status: 'created' | 'in_progress' | 'completed' | 'abandoned';
  started_at: string;
  completed_at: string | null;
}

export interface InterviewQuestion {
  id: number;
  question_text: string;
  category: string;
  difficulty: string;
  sequence_number: number;
  is_followup: boolean;
  is_bookmarked?: boolean;
  created_at: string;
}

export interface FitAnalysis {
  job_role: string;
  match_percentage: number;
  matched_skills: string[];
  missing_skills: string[];
  recommended_focus: string[];
}

export interface KnowledgeDoc {
  id: number;
  title: string;
  category: string;
  topic: string;
  source: string;
  chunk_count: number;
}

export interface KnowledgeDocDetail extends KnowledgeDoc {
  chunks: string[];
}

export interface BookmarkedQuestion {
  question_id: number;
  session_id: number;
  job_role: string;
  interview_type: string;
  category: string;
  difficulty: string;
  question_text: string;
  answer_text: string | null;
  feedback: string | null;
  created_at: string;
}

export interface SimulateFitResult {
  score_before: number;
  score_after: number;
  delta: number;
  matched_skills: string[];
  missing_skills: string[];
}

export interface LiveJob {
  title: string;
  company: string;
  location: string;
  url: string;
  source: string;
  description_snippet: string;
}

export interface StructuredRoadmapPhase {
  phase: number;
  title: string;
  duration: string;
  topics: Array<{
    name: string;
    category: string;
    estimated_hours: number;
    prerequisites: string[];
    resources: Array<{ title: string; url: string }>;
  }>;
}

export interface ModelAnswer {
  question_id: number;
  ideal_answer: string;
  key_points: string[];
}

export interface InterviewAnswer {
  id: number;
  question_id: number;
  answer_text: string;
  submitted_at: string;
}

export interface AnswerEvaluation {
  technical_accuracy: number;
  completeness: number;
  clarity: number;
  depth: number;
  relevance: number;
  missing_points: string[];
  strengths: string[];
  feedback: string;
  rag_sources?: string[];
  recommended_next_action: string;
}

export interface RoadmapItem {
  weak_topic: string;
  priority: 'High' | 'Medium' | 'Low';
  action_plan: string;
  recommended_resources: string[];
}

export interface InterviewReport {
  id: number;
  session_id: number;
  resume_id?: number | null;
  job_role?: string;
  interview_type?: string;
  focus_topic?: string | null;
  overall_score: number;
  competency_data: Record<string, number>;
  strengths: string[];
  weaknesses: string[];
  missing_concepts: string[];
  recommendations: RoadmapItem[];
  generated_at: string;
  turns: Array<{
    question: InterviewQuestion;
    answer: InterviewAnswer | null;
    evaluation: AnswerEvaluation | null;
  }>;
}

export interface InterviewHistoryItem {
  id: number;
  job_role: string;
  interview_type: string;
  difficulty: string;
  status: string;
  overall_score: number | null;
  started_at: string;
  completed_at: string | null;
}

export interface PrepBrief {
  id: number;
  brief_type: string;
  title: string;
  job_role: string;
  resume_id?: number | null;
  summary: string;
  content_markdown: string;
  brief_data: Record<string, any>;
  created_at: string;
}

export interface CopilotActionCard {
  tool: string;
  title: string;
  detail: string;
  href?: string | null;
  meta: Record<string, any>;
}

export interface CopilotCommandResponse {
  reply: string;
  actions_executed: string[];
  action_cards: CopilotActionCard[];
  briefs_created: PrepBrief[];
  launched_session_id?: number | null;
  rag_sources: string[];
}
