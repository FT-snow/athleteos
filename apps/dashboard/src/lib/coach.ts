export async function askCoach(prompt: string, context: string): Promise<string> {
  const resp = await fetch("/api/analyze-form", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ role: "coach", context, prompt }),
  });
  if (!resp.ok) throw new Error("Request failed");

  const data = await resp.json();
  const cues: string[] = Array.isArray(data.cues) ? data.cues.filter(Boolean) : [];
  const reply = [data.advice, cues.map((c) => `- ${c}`).join("\n")].filter(Boolean).join("\n\n");
  if (!reply) throw new Error("Empty reply");
  return reply;
}
