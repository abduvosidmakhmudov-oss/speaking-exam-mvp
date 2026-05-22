"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { Headphones, LoaderCircle, Mic, Send, Timer } from "lucide-react";
import { parsePrompt } from "@/lib/questionFormat";
import { audioBucket, hasSupabaseEnv, publicAudioUrl, supabase } from "@/lib/supabase";
import type { Question, TestWithQuestions } from "@/lib/types";

type Phase = "lookup" | "instructions" | "audio" | "prep" | "recording" | "saving" | "submitted";

export function StudentExam() {
  const [code, setCode] = useState("");
  const [studentName, setStudentName] = useState("");
  const [test, setTest] = useState<TestWithQuestions | null>(null);
  const [submissionId, setSubmissionId] = useState("");
  const [questionIndex, setQuestionIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>("lookup");
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [prepNotes, setPrepNotes] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const recordingStartedAtRef = useRef<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const warnedRef = useRef(false);

  const question = test?.questions[questionIndex] || null;
  const formattedQuestion = question ? parsePrompt(question.prompt) : null;

  useEffect(() => {
    if (phase !== "prep" && phase !== "recording") return;
    if (secondsLeft <= 0) {
      if (phase === "prep") void startRecording();
      if (phase === "recording") void stopRecording();
      return;
    }
    if (phase === "prep" && !warnedRef.current && secondsLeft <= Math.min(5, Math.max(1, Math.floor((question?.preparation_seconds || 5) / 2)))) {
      warnedRef.current = true;
      playSignal("warning");
      speakCue("Get ready to answer.");
    }
    const timer = window.setTimeout(() => setSecondsLeft((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [phase, secondsLeft]);

  useEffect(() => {
    if (phase !== "audio" || !question) return;
    setMessage("");
    if (!question.native_audio_path) {
      const timer = window.setTimeout(startPrep, 800);
      return () => window.clearTimeout(timer);
    }
    const timer = window.setTimeout(() => {
      audioRef.current?.play().catch(() => {
        setMessage("Audio autoplay was blocked. Press Play to hear the question.");
      });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [phase, question?.id]);

  async function findTest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !code.trim() || !studentName.trim()) return;
    setBusy(true);
    const { data, error } = await supabase
      .from("tests")
      .select("*, questions(*)")
      .eq("code", code.trim().toUpperCase())
      .eq("status", "published")
      .single();
    setBusy(false);
    if (error || !data) return setMessage("Published test not found for this code.");

    const sortedQuestions = [...(data.questions || [])].sort((a: Question, b: Question) => {
      if (a.part !== b.part) return a.part - b.part;
      return a.sort_order - b.sort_order;
    });
    if (sortedQuestions.length === 0) return setMessage("This test has no questions yet.");
    setTest({ ...data, questions: sortedQuestions });
    setPhase("instructions");
  }

  async function createSubmission() {
    if (!supabase || !test) return;
    setBusy(true);
    const { data, error } = await supabase
      .from("submissions")
      .insert({
        test_id: test.id,
        student_name: studentName.trim(),
        status: "in_progress",
      })
      .select()
      .single();
    setBusy(false);
    if (error || !data) return setMessage(error?.message || "Could not start exam.");
    setSubmissionId(data.id);
    setQuestionIndex(0);
    setPrepNotes("");
    setPhase("audio");
  }

  function startPrep() {
    if (!question) return;
    warnedRef.current = false;
    playSignal("start");
    setSecondsLeft(question.preparation_seconds);
    setPhase("prep");
  }

  async function startRecording() {
    if (!question) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        void saveAnswer(new Blob(chunksRef.current, { type: "audio/webm" }));
      };
      recorderRef.current = recorder;
      recordingStartedAtRef.current = Date.now();
      playSignal("record");
      recorder.start();
      setSecondsLeft(question.speaking_seconds);
      setPhase("recording");
    } catch {
      setMessage("Microphone permission is required to record your answer.");
    }
  }

  async function stopRecording() {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
  }

  async function saveAnswer(blob: Blob) {
    if (!supabase || !submissionId || !question) return;
    setPhase("saving");
    setBusy(true);
    const path = `answer-audio/${submissionId}/${question.id}.webm`;
    const { error: uploadError } = await supabase.storage.from(audioBucket).upload(path, blob, {
      upsert: true,
      contentType: "audio/webm",
    });
    if (uploadError) {
      setBusy(false);
      return setMessage(uploadError.message);
    }

    const { error } = await supabase.from("answers").upsert({
      submission_id: submissionId,
      question_id: question.id,
      audio_path: path,
      duration_seconds: recordingStartedAtRef.current
        ? Math.min(question.speaking_seconds, Math.max(1, Math.round((Date.now() - recordingStartedAtRef.current) / 1000)))
        : null,
    });
    setBusy(false);
    if (error) return setMessage(error.message);
    recordingStartedAtRef.current = null;
    await advanceAfterAnswer();
  }

  async function advanceAfterAnswer() {
    if (!test) return;
    if (questionIndex < test.questions.length - 1) {
      window.setTimeout(() => {
        setQuestionIndex((index) => index + 1);
        setPrepNotes("");
        setPhase("audio");
      }, 900);
      return;
    }
    if (!supabase) return;
    await supabase
      .from("submissions")
      .update({ status: "submitted", submitted_at: new Date().toISOString() })
      .eq("id", submissionId);
    setPhase("submitted");
  }

  function playSignal(kind: "start" | "warning" | "record") {
    const AudioContextClass =
      window.AudioContext ||
      (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const context = new AudioContextClass();
    const pattern = kind === "warning" ? [0, 180, 360] : kind === "record" ? [0, 140] : [0];
    pattern.forEach((delay) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = kind === "warning" ? 880 : kind === "record" ? 620 : 740;
      gain.gain.setValueAtTime(0.0001, context.currentTime + delay / 1000);
      gain.gain.exponentialRampToValueAtTime(0.18, context.currentTime + delay / 1000 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + delay / 1000 + 0.14);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(context.currentTime + delay / 1000);
      oscillator.stop(context.currentTime + delay / 1000 + 0.16);
    });
    window.setTimeout(() => void context.close(), 900);
  }

  function speakCue(text: string) {
    if (!("speechSynthesis" in window)) return;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.95;
    utterance.volume = 0.9;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  }

  if (!hasSupabaseEnv) return null;

  if (phase === "lookup") {
    return (
      <section className="single-panel neon-panel">
        <form className="form entry-form" onSubmit={findTest}>
          <label>
            Full name
            <input value={studentName} onChange={(event) => setStudentName(event.target.value)} placeholder="Student name" />
          </label>
          <label>
            Test code
            <input value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} placeholder="ABC123" />
          </label>
          <button className="primary-button" disabled={busy} type="submit">
            <Send size={18} />
            Enter exam
          </button>
        </form>
        {message ? <p className="status-line">{message}</p> : null}
      </section>
    );
  }

  if (phase === "instructions" && test) {
    return (
      <section className="single-panel neon-panel">
        <p className="eyebrow">{test.code}</p>
        <h2>{test.title}</h2>
        <p className="instructions">{test.instructions}</p>
        <div className="metric-row">
          <span>{test.questions.length} questions</span>
          <span>Parts 1, 2, and 3</span>
          <span>Audio + recording</span>
        </div>
        <button className="primary-button" onClick={createSubmission} disabled={busy} type="button">
          <Headphones size={18} />
          Start exam
        </button>
      </section>
    );
  }

  if (phase === "submitted") {
    return (
      <section className="single-panel complete neon-panel">
        <h2>Submission complete</h2>
        <p>Your answers have been saved for teacher review.</p>
      </section>
    );
  }

  return (
    <section className="exam-panel neon-panel">
      {question && formattedQuestion ? (
        <>
          <div className="exam-header">
            <span>Question {questionIndex + 1} of {test?.questions.length}</span>
            <strong>Part {question.part}</strong>
          </div>
          <QuestionText topic={formattedQuestion.topic} questions={formattedQuestion.questions} />

          {phase === "audio" ? (
            <div className="stage-card audio-stage">
              <Headphones size={28} />
              <p>Native speaker question is playing.</p>
              {question.native_audio_path ? (
                <>
                  <audio ref={audioRef} src={publicAudioUrl(question.native_audio_path)} onEnded={startPrep} />
                  <div className="waveform" aria-label="Audio is playing">
                    {Array.from({ length: 28 }).map((_, index) => (
                      <span key={index} style={{ animationDelay: `${index * 0.045}s` }} />
                    ))}
                  </div>
                </>
              ) : (
                <p className="muted">No audio uploaded. Preparation will start now.</p>
              )}
              {message.includes("autoplay") ? (
                <button
                  className="primary-button"
                  onClick={() => {
                    void audioRef.current?.play();
                    setMessage("");
                  }}
                  type="button"
                >
                  Play question audio
                </button>
              ) : null}
            </div>
          ) : null}

          {phase === "prep" ? (
            <div className={`prep-layout ${question.part === 2 ? "with-notes" : ""}`}>
              <div className="timer-stage">
                <Timer size={34} />
                <span>{secondsLeft}</span>
                <p>Preparation time</p>
              </div>
              {question.part === 2 ? (
                <label className="prep-notes">
                  Preparation notes
                  <textarea
                    value={prepNotes}
                    onChange={(event) => setPrepNotes(event.target.value)}
                    placeholder="Write short notes for your Part 2 answer..."
                    rows={9}
                  />
                </label>
              ) : null}
            </div>
          ) : null}

          {phase === "recording" ? (
            <div className="recording-layout">
              <div className="recording-question">
                <p className="eyebrow">Answer now</p>
                <QuestionText topic={formattedQuestion.topic} questions={formattedQuestion.questions} compact />
              </div>
              <div className="timer-stage recording compact">
                <span className="recording-dot" aria-hidden />
                <Mic size={34} />
                <span>{secondsLeft}</span>
                <p>Recording</p>
              </div>
            </div>
          ) : null}

          {phase === "saving" ? (
            <div className="stage-card">
              <LoaderCircle className="spin" size={28} />
              <p>Saving answer and moving to the next question.</p>
            </div>
          ) : null}

          {message ? <p className="status-line">{message}</p> : null}
        </>
      ) : null}
    </section>
  );
}

function QuestionText({
  topic,
  questions,
  compact = false,
}: {
  topic: string;
  questions: string[];
  compact?: boolean;
}) {
  return (
    <div className={compact ? "question-text compact-question-text" : "question-text"}>
      <p className="topic-label">Topic</p>
      <h2>{topic}</h2>
      <ol>
        {questions.map((item, index) => (
          <li key={`${topic}-${index}`}>{item}</li>
        ))}
      </ol>
    </div>
  );
}
