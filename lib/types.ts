export type SpeakingPart = 1 | 2 | 3;

export type TestStatus = "draft" | "published" | "archived";
export type SubmissionStatus = "in_progress" | "submitted" | "reviewed";

export type SpeakingTest = {
  id: string;
  title: string;
  code: string;
  instructions: string;
  status: TestStatus;
  created_at: string;
};

export type Question = {
  id: string;
  test_id: string;
  part: SpeakingPart;
  prompt: string;
  native_audio_path: string | null;
  preparation_seconds: number;
  speaking_seconds: number;
  sort_order: number;
  created_at: string;
};

export type Submission = {
  id: string;
  test_id: string;
  student_name: string;
  status: SubmissionStatus;
  score: number | null;
  feedback: string | null;
  submitted_at: string | null;
  created_at: string;
  tests?: SpeakingTest | null;
};

export type Answer = {
  id: string;
  submission_id: string;
  question_id: string;
  audio_path: string;
  duration_seconds: number | null;
  created_at: string;
  questions?: Question | null;
};

export type TestWithQuestions = SpeakingTest & {
  questions: Question[];
};

export type SubmissionWithDetails = Submission & {
  tests: SpeakingTest | null;
  answers: Answer[];
};
