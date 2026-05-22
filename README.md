# Speaking Exam MVP

Next.js MVP for a computer-based English speaking exam similar to IELTS / Multilevel speaking.

## Features

- Admin panel: create tests, add Part 1/2/3 questions, upload native speaker audio, set prep and speaking time.
- Student panel: enter test code, read instructions, listen to audio, prepare, record microphone answers, submit.
- Teacher panel: review submissions, listen to answers, add score and feedback.

## Setup

1. Create a Supabase project.
2. Run `supabase/schema.sql` in the Supabase SQL editor.
3. Copy `.env.example` to `.env.local` and fill in your Supabase URL and anon key.
4. Install dependencies and run the app:

```bash
npm install
npm run dev
```

The MVP intentionally uses open RLS policies and a public storage bucket for fast testing. Before production, add authentication, roles for admins/teachers, and private signed audio URLs.
