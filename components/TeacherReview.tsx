"use client";

import { FormEvent, useEffect, useState } from "react";
import { RefreshCw, Save } from "lucide-react";
import { parsePrompt } from "@/lib/questionFormat";
import { hasSupabaseEnv, publicAudioUrl, supabase } from "@/lib/supabase";
import type { SubmissionWithDetails } from "@/lib/types";

export function TeacherReview() {
  const [submissions, setSubmissions] = useState<SubmissionWithDetails[]>([]);
  const [selected, setSelected] = useState<SubmissionWithDetails | null>(null);
  const [score, setScore] = useState("");
  const [feedback, setFeedback] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void loadSubmissions();
  }, []);

  async function loadSubmissions() {
    if (!supabase) return;
    setBusy(true);
    const { data, error } = await supabase
      .from("submissions")
      .select("*, tests(*), answers(*, questions(*))")
      .order("created_at", { ascending: false });
    setBusy(false);
    if (error) return setMessage(error.message);
    const rows = (data || []) as SubmissionWithDetails[];
    setSubmissions(rows);
    if (!selected && rows[0]) chooseSubmission(rows[0]);
  }

  function chooseSubmission(submission: SubmissionWithDetails) {
    setSelected(submission);
    setScore(submission.score?.toString() || "");
    setFeedback(submission.feedback || "");
    setMessage("");
  }

  async function saveReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !selected) return;
    const parsedScore = score.trim() ? Number(score) : null;
    setBusy(true);
    const { data, error } = await supabase
      .from("submissions")
      .update({
        score: parsedScore,
        feedback: feedback.trim() || null,
        status: "reviewed",
      })
      .eq("id", selected.id)
      .select("*, tests(*), answers(*, questions(*))")
      .single();
    setBusy(false);
    if (error) return setMessage(error.message);
    const updated = data as SubmissionWithDetails;
    setSelected(updated);
    setSubmissions((current) => current.map((item) => (item.id === updated.id ? updated : item)));
    setMessage("Review saved.");
  }

  if (!hasSupabaseEnv) return null;

  return (
    <div className="two-column">
      <aside className="panel">
        <div className="panel-heading">
          <h2>Submitted Tests</h2>
          <button className="icon-button" onClick={loadSubmissions} type="button" aria-label="Refresh submissions">
            <RefreshCw size={18} />
          </button>
        </div>
        <div className="list">
          {submissions.length === 0 ? <p className="muted">No submissions yet.</p> : null}
          {submissions.map((submission) => (
            <button
              className={`list-item ${selected?.id === submission.id ? "active" : ""}`}
              key={submission.id}
              onClick={() => chooseSubmission(submission)}
              type="button"
            >
              <strong>{submission.student_name}</strong>
              <span>{submission.tests?.title || "Untitled test"} · {submission.status}</span>
            </button>
          ))}
        </div>
      </aside>

      <section className="panel">
        {selected ? (
          <>
            <div className="panel-heading">
              <div>
                <h2>{selected.student_name}</h2>
                <p className="muted">{selected.tests?.title} · {selected.tests?.code}</p>
              </div>
              <span className={`pill ${selected.status}`}>{selected.status}</span>
            </div>

            <div className="answer-stack">
              {[...selected.answers]
                .sort((a, b) => {
                  const aq = a.questions;
                  const bq = b.questions;
                  if (!aq || !bq) return 0;
                  if (aq.part !== bq.part) return aq.part - bq.part;
                  return aq.sort_order - bq.sort_order;
                })
                .map((answer) => {
                  const formatted = parsePrompt(answer.questions?.prompt || "Question");

                  return (
                    <article className="answer-card" key={answer.id}>
                      <div>
                        <p className="eyebrow">Part {answer.questions?.part}</p>
                        <h3>{formatted.topic}</h3>
                        <ol className="mini-question-list">
                          {formatted.questions.map((item, index) => (
                            <li key={`${answer.id}-${index}`}>{item}</li>
                          ))}
                        </ol>
                      </div>
                      <audio controls src={publicAudioUrl(answer.audio_path)} />
                    </article>
                  );
                })}
            </div>

            <form className="review-form" onSubmit={saveReview}>
              <label>
                Score
                <input min={0} max={9} step={0.5} type="number" value={score} onChange={(event) => setScore(event.target.value)} />
              </label>
              <label className="wide">
                Feedback
                <textarea value={feedback} onChange={(event) => setFeedback(event.target.value)} rows={5} />
              </label>
              <button className="primary-button" disabled={busy} type="submit">
                <Save size={18} />
                Save review
              </button>
            </form>
            {message ? <p className="status-line">{message}</p> : null}
          </>
        ) : (
          <p className="muted">Select a submission to review.</p>
        )}
      </section>
    </div>
  );
}
