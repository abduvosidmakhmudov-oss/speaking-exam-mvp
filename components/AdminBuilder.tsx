"use client";

import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from "react";
import { Check, FileAudio, Plus, RefreshCw, Upload } from "lucide-react";
import { formatPrompt, parsePrompt } from "@/lib/questionFormat";
import { audioBucket, hasSupabaseEnv, makeCode, safeFileName, supabase } from "@/lib/supabase";
import type { Question, SpeakingPart, SpeakingTest } from "@/lib/types";

type QuestionDraft = {
  part: SpeakingPart;
  topic: string;
  questions: string;
  preparation_seconds: number;
  speaking_seconds: number;
  audio: File | null;
};

const blankQuestion: QuestionDraft = {
  part: 1,
  topic: "",
  questions: "",
  preparation_seconds: 30,
  speaking_seconds: 60,
  audio: null,
};

export function AdminBuilder() {
  const [tests, setTests] = useState<SpeakingTest[]>([]);
  const [selectedTest, setSelectedTest] = useState<SpeakingTest | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState(
    "You will hear each question once. Use the preparation time to think, then record your answer when the timer starts.",
  );
  const [draft, setDraft] = useState<QuestionDraft>(blankQuestion);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const grouped = useMemo(
    () => [1, 2, 3].map((part) => ({ part, items: questions.filter((q) => q.part === part) })),
    [questions],
  );

  useEffect(() => {
    void loadTests();
  }, []);

  async function loadTests() {
    if (!supabase) return;
    setBusy(true);
    const { data, error } = await supabase.from("tests").select("*").order("created_at", { ascending: false });
    setBusy(false);
    if (error) return setMessage(error.message);
    setTests(data || []);
    if (!selectedTest && data?.[0]) void chooseTest(data[0]);
  }

  async function chooseTest(test: SpeakingTest) {
    if (!supabase) return;
    setSelectedTest(test);
    const { data, error } = await supabase
      .from("questions")
      .select("*")
      .eq("test_id", test.id)
      .order("part")
      .order("sort_order");
    if (error) return setMessage(error.message);
    setQuestions(data || []);
  }

  async function createTest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !title.trim()) return;
    setBusy(true);
    const { data, error } = await supabase
      .from("tests")
      .insert({
        title: title.trim(),
        instructions: instructions.trim(),
        code: makeCode(),
        status: "draft",
      })
      .select()
      .single();
    setBusy(false);
    if (error) return setMessage(error.message);
    setTitle("");
    setTests((current) => [data, ...current]);
    await chooseTest(data);
    setMessage("Test created.");
  }

  async function addQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const questionLines = draft.questions
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .slice(0, 10);
    if (!supabase || !selectedTest || !draft.topic.trim() || questionLines.length === 0) return;
    setBusy(true);
    const sortOrder = questions.filter((q) => q.part === draft.part).length + 1;
    const { data: question, error } = await supabase
      .from("questions")
      .insert({
        test_id: selectedTest.id,
        part: draft.part,
        prompt: formatPrompt(draft.topic, questionLines),
        preparation_seconds: draft.preparation_seconds,
        speaking_seconds: draft.speaking_seconds,
        sort_order: sortOrder,
      })
      .select()
      .single();

    if (error || !question) {
      setBusy(false);
      return setMessage(error?.message || "Could not create question.");
    }

    let nativeAudioPath = null;
    if (draft.audio) {
      nativeAudioPath = `question-audio/${selectedTest.id}/${question.id}-${safeFileName(draft.audio.name)}`;
      const { error: uploadError } = await supabase.storage.from(audioBucket).upload(nativeAudioPath, draft.audio, {
        upsert: true,
        contentType: draft.audio.type || "audio/webm",
      });
      if (uploadError) {
        setBusy(false);
        return setMessage(uploadError.message);
      }
      await supabase.from("questions").update({ native_audio_path: nativeAudioPath }).eq("id", question.id);
    }

    setBusy(false);
    setDraft(blankQuestion);
    await chooseTest(selectedTest);
    setMessage(draft.part === 2 ? "Part 2 question added." : "Topic added.");
  }

  async function publishTest() {
    if (!supabase || !selectedTest) return;
    const { data, error } = await supabase
      .from("tests")
      .update({ status: selectedTest.status === "published" ? "draft" : "published" })
      .eq("id", selectedTest.id)
      .select()
      .single();
    if (error) return setMessage(error.message);
    setSelectedTest(data);
    setTests((current) => current.map((test) => (test.id === data.id ? data : test)));
  }

  function setAudio(event: ChangeEvent<HTMLInputElement>) {
    setDraft((current) => ({ ...current, audio: event.target.files?.[0] || null }));
  }

  if (!hasSupabaseEnv) return null;

  return (
    <div className="two-column">
      <aside className="panel">
        <div className="panel-heading">
          <h2>Create Test</h2>
          <button className="icon-button" onClick={loadTests} type="button" aria-label="Refresh tests">
            <RefreshCw size={18} />
          </button>
        </div>
        <form className="form" onSubmit={createTest}>
          <label>
            Test title
            <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="IELTS Speaking Mock 1" />
          </label>
          <label>
            Instructions
            <textarea value={instructions} onChange={(event) => setInstructions(event.target.value)} rows={5} />
          </label>
          <button className="primary-button" disabled={busy} type="submit">
            <Plus size={18} />
            Create test
          </button>
        </form>

        <div className="list">
          {tests.map((test) => (
            <button
              className={`list-item ${selectedTest?.id === test.id ? "active" : ""}`}
              key={test.id}
              onClick={() => chooseTest(test)}
              type="button"
            >
              <strong>{test.title}</strong>
              <span>{test.code} · {test.status}</span>
            </button>
          ))}
        </div>
      </aside>

      <section className="panel">
        {selectedTest ? (
          <>
            <div className="panel-heading">
              <div>
                <h2>{selectedTest.title}</h2>
                <p className="muted">Student code: <strong>{selectedTest.code}</strong></p>
              </div>
              <button className="secondary-button" onClick={publishTest} type="button">
                <Check size={18} />
                {selectedTest.status === "published" ? "Unpublish" : "Publish"}
              </button>
            </div>

            <form className="question-form" onSubmit={addQuestion}>
              <label>
                Part
                <select
                  value={draft.part}
                  onChange={(event) => setDraft((current) => ({ ...current, part: Number(event.target.value) as SpeakingPart }))}
                >
                  <option value={1}>Part 1</option>
                  <option value={2}>Part 2</option>
                  <option value={3}>Part 3</option>
                </select>
              </label>
              <label className="wide">
                Topic / cue card title
                <input
                  value={draft.topic}
                  onChange={(event) => setDraft((current) => ({ ...current, topic: event.target.value }))}
                  placeholder={draft.part === 2 ? "Describe a memorable journey" : "Hometown"}
                />
              </label>
              <label className="wide">
                Questions
                <textarea
                  value={draft.questions}
                  onChange={(event) => setDraft((current) => ({ ...current, questions: event.target.value }))}
                  placeholder={
                    draft.part === 2
                      ? "Describe the place.\nExplain why you remember it.\nSay how you felt about it."
                      : "What is your hometown like?\nWhat do you like most about it?\nHas it changed in recent years?"
                  }
                  rows={6}
                />
                <small className="field-hint">Write one question per line. Maximum 10 questions in one topic.</small>
              </label>
              <label>
                Prep seconds
                <input
                  min={0}
                  type="number"
                  value={draft.preparation_seconds}
                  onChange={(event) => setDraft((current) => ({ ...current, preparation_seconds: Number(event.target.value) }))}
                />
              </label>
              <label>
                Speaking seconds
                <input
                  min={10}
                  type="number"
                  value={draft.speaking_seconds}
                  onChange={(event) => setDraft((current) => ({ ...current, speaking_seconds: Number(event.target.value) }))}
                />
              </label>
              <label className="file-control">
                <FileAudio size={18} />
                Native audio
                <input accept="audio/*" onChange={setAudio} type="file" />
              </label>
              <button className="primary-button" disabled={busy} type="submit">
                <Upload size={18} />
                {draft.part === 2 ? "Add question" : "Add topic"}
              </button>
            </form>

            {message ? <p className="status-line">{message}</p> : null}

            <div className="part-stack">
              {grouped.map((group) => (
                <div className="part-block" key={group.part}>
                  <h3>Part {group.part}</h3>
                  {group.items.length === 0 ? <p className="muted">No questions yet.</p> : null}
                  {group.items.map((question) => (
                    <QuestionPreview question={question} key={question.id} />
                  ))}
                </div>
              ))}
            </div>
          </>
        ) : (
          <p className="muted">Create or select a test to start adding questions.</p>
        )}
      </section>
    </div>
  );
}

function QuestionPreview({ question }: { question: Question }) {
  const formatted = parsePrompt(question.prompt);

  return (
    <article className="question-row">
      <span>{question.sort_order}</span>
      <div>
        <strong>Topic: {formatted.topic}</strong>
        <ol className="mini-question-list">
          {formatted.questions.map((item, index) => (
            <li key={`${question.id}-${index}`}>{item}</li>
          ))}
        </ol>
        <p>{question.preparation_seconds}s prep · {question.speaking_seconds}s speaking</p>
      </div>
    </article>
  );
}
