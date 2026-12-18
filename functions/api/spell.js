// Cloudflare Pages Function: Greek spelling check of Whisper output with an LLM on Workers AI.
// POST { words: string[], names?: string, model?: string } → { words: string[], model }
// The model must return exactly the same number of tokens, so word timings stay aligned.
const MODELS = ["@cf/meta/llama-3.3-70b-instruct-fp8-fast", "@cf/mistralai/mistral-small-3.1-24b-instruct"];

const SYSTEM = `Είσαι επιμελητής ορθογραφίας για ελληνικούς υπότιτλους που βγήκαν από αναγνώριση ομιλίας.
Παίρνεις έναν πίνακα JSON με λέξεις (με τα σημεία στίξης κολλημένα πάνω τους).
Επιστρέφεις ΜΟΝΟ έναν πίνακα JSON με ΑΚΡΙΒΩΣ τον ίδιο αριθμό στοιχείων, με την ίδια σειρά.
Διορθώνεις ΜΟΝΟ ορθογραφία: λάθος φωνήεντα (ι/η/υ/ει/οι, ο/ω, ε/αι), τόνους, τελικό ς, διπλά σύμφωνα,
και ονόματα τόπων ή προσώπων γραμμένα λάθος (π.χ. Μικόνου → Μυκόνου, Αθίνα → Αθήνα).
Αν μια λέξη έχει ακουστεί λάθος και είναι φανερό ποια είναι η σωστή από τα συμφραζόμενα, γράψε τη σωστή.
ΠΟΤΕ μην προσθέτεις, αφαιρείς, ενώνεις, χωρίζεις ή αλλάζεις σειρά λέξεων. Μην αλλάζεις ύφος ή νόημα.
Κράτα τη στίξη και τα κεφαλαία όπως είναι. Λατινικές λέξεις τις αφήνεις όπως είναι, εκτός αν είναι φανερά λάθος.
Αν μια λέξη μοιάζει με κάποιο από τα ονόματα που σου δίνονται, γράψ' την ακριβώς όπως στη λίστα (π.χ. Εσπρέσο → Espresso).
Αν μια λέξη είναι σωστή, την επιστρέφεις ίδια.`;

function parseArray(out) {
  if (Array.isArray(out)) return out;
  const s = typeof out === "string" ? out : JSON.stringify(out);
  const a = s.indexOf("["), b = s.lastIndexOf("]");
  if (a < 0 || b < a) return null;
  try { const v = JSON.parse(s.slice(a, b + 1)); return Array.isArray(v) ? v : null; } catch { return null; }
}

export async function onRequestPost({ request, env }) {
  const origin = request.headers.get("Origin") || "";
  // Only the Studio's own pages may call this: a browser always sends Origin with a POST, so a missing one is not a Studio page.
  if (!/^https:\/\/([a-z0-9-]+\.)?espresso-covers\.pages\.dev$/.test(origin) && !/^http:\/\/localhost(:\d+)?$/.test(origin))
    return Response.json({ error: "forbidden" }, { status: 403 });
  let body;
  try { body = await request.json(); } catch { return Response.json({ error: "bad json" }, { status: 400 }); }
  const words = body && body.words;
  if (!Array.isArray(words) || !words.length || words.length > 400 || !words.every(w => typeof w === "string" && w.length < 80))
    return Response.json({ error: "bad words" }, { status: 400 });
  const names = typeof body.names === "string" ? body.names.slice(0, 600) : "";
  const models = MODELS.includes(body.model) ? [body.model] : MODELS;
  const user = (names ? `Ονόματα και λέξεις που ακούγονται στο βίντεο (γράφονται έτσι): ${names}\n\n` : "") + JSON.stringify(words);
  let lastErr = "";
  for (const model of models) {
    try {
      const r = await env.AI.run(model, {
        messages: [{ role: "system", content: SYSTEM }, { role: "user", content: user }],
        temperature: 0, max_tokens: Math.min(8000, 400 + words.length * 24),
      });
      let out = r && (r.response ?? r);
      if (r && Array.isArray(r.output))          // Responses-style models (gpt-oss): take the final output_text
        out = r.output.flatMap(o => o.content || []).filter(c => c.type === "output_text").map(c => c.text).join("\n") || out;
      if (r && r.choices && r.choices[0]) out = r.choices[0].message?.content ?? out;
      const arr = parseArray(out);
      if (arr && arr.length === words.length && arr.every(x => typeof x === "string")) return Response.json({ words: arr, model });
      lastErr = `${model}: wrong length (${arr ? arr.length : "no array"})`;
    } catch (e) { lastErr = `${model}: ${(e && e.message) || e}`; }
  }
  return Response.json({ error: lastErr }, { status: 502 });
}
