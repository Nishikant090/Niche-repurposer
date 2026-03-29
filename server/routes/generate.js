const express = require('express');
const router = express.Router();

const OLLAMA_URL = 'http://localhost:11434/api/generate';
const MODEL = 'llama3';

router.post('/', async (req, res) => {
  const { transcript } = req.body;

  // --- Input validation ---
  if (!transcript || typeof transcript !== 'string') {
    return res.status(400).json({
      error: 'Missing or invalid "transcript" field. Must be a non-empty string.',
    });
  }

  if (transcript.trim().length < 50) {
    return res.status(400).json({
      error: 'Transcript is too short. Please provide at least 50 characters.',
    });
  }

  // --- Build prompt (full prompt added in Stage 3 — placeholder for now) ---
  const prompt = `
You are a content repurposing AI. Given the transcript below, generate:
- 10 tweets (max 280 chars each)
- 5 LinkedIn posts
- 3 newsletter snippets

Return ONLY a valid JSON object in this exact format:
{
  "tweets": ["...", "..."],
  "linkedin_posts": ["...", "..."],
  "newsletter_snippets": ["...", "..."]
}

Transcript:
${transcript}
`;

  try {
    // --- Call Ollama API ---
    const ollamaResponse = await fetch(OLLAMA_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: MODEL,
        prompt: prompt,
        stream: false,           // get full response at once
        format: 'json',          // tell Ollama to enforce JSON output
        options: {
          temperature: 0.7,      // balanced creativity
          num_predict: 2048,     // enough tokens for all content
        },
      }),
    });

    if (!ollamaResponse.ok) {
      const errText = await ollamaResponse.text();
      console.error('Ollama error:', errText);
      return res.status(502).json({
        error: 'Ollama API failed. Is Ollama running? Try: ollama run llama3',
        details: errText,
      });
    }

    const ollamaData = await ollamaResponse.json();
    const rawText = ollamaData.response;

    // --- Parse JSON safely ---
    let parsed;
    try {
      // Strip any accidental markdown code fences
      const cleaned = rawText
        .replace(/```json/gi, '')
        .replace(/```/g, '')
        .trim();

      parsed = JSON.parse(cleaned);
    } catch (parseError) {
      console.error('JSON parse error:', parseError.message);
      console.error('Raw model output:', rawText);
      return res.status(500).json({
        error: 'Model returned invalid JSON. Try again or use a larger model.',
        raw: rawText,
      });
    }

    // --- Validate structure ---
    const hasValidStructure =
      Array.isArray(parsed.tweets) &&
      Array.isArray(parsed.linkedin_posts) &&
      Array.isArray(parsed.newsletter_snippets);

    if (!hasValidStructure) {
      return res.status(500).json({
        error: 'Model returned JSON but with unexpected structure.',
        received: parsed,
      });
    }

    // --- Return clean response ---
    return res.status(200).json({
      success: true,
      data: {
        tweets: parsed.tweets.slice(0, 10),
        linkedin_posts: parsed.linkedin_posts.slice(0, 5),
        newsletter_snippets: parsed.newsletter_snippets.slice(0, 3),
      },
      meta: {
        model: MODEL,
        transcript_length: transcript.length,
        generated_at: new Date().toISOString(),
      },
    });

  } catch (networkError) {
    console.error('Network error reaching Ollama:', networkError.message);
    return res.status(503).json({
      error: 'Cannot reach Ollama. Make sure it is running on localhost:11434.',
      hint: 'Run: ollama serve   (in a separate terminal)',
    });
  }
});

module.exports = router;