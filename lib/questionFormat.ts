export type StructuredPrompt = {
  topic: string;
  questions: string[];
};

export function formatPrompt(topic: string, questions: string[]) {
  return JSON.stringify({
    topic: topic.trim(),
    questions: questions.map((question) => question.trim()).filter(Boolean),
  });
}

export function parsePrompt(prompt: string): StructuredPrompt {
  try {
    const parsed = JSON.parse(prompt) as Partial<StructuredPrompt>;
    if (Array.isArray(parsed.questions)) {
      return {
        topic: parsed.topic?.trim() || "Speaking topic",
        questions: parsed.questions.map((question) => question.trim()).filter(Boolean),
      };
    }
  } catch {
    // Older tests used plain text prompts, so keep a readable fallback.
  }

  const lines = prompt
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length > 1) {
    return {
      topic: lines[0].replace(/^mavzu:\s*/i, "").replace(/^topic:\s*/i, ""),
      questions: lines.slice(1),
    };
  }

  return {
    topic: "Speaking topic",
    questions: [prompt],
  };
}
