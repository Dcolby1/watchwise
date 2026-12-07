import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

export async function POST(request) {
  try {
    const { favorites, history, watchlist } = await request.json();

    if (!favorites || !Array.isArray(favorites) || favorites.length === 0) {
      return Response.json(
        { error: "At least one favorite is required." },
        { status: 400 }
      );
    }

    const enjoyed = (history || []).filter((h) => h.rating === "enjoyed").map((h) => h.title);
    const neutral = (history || []).filter((h) => h.rating === "neutral").map((h) => h.title);
    const disliked = (history || []).filter((h) => h.rating === "disliked").map((h) => h.title);
    const notInterested = (history || []).filter((h) => h.rating === "not_interested").map((h) => h.title);
    const watchlistTitles = (watchlist || []).map((w) => w.title);
    const allKnown = [...favorites, ...enjoyed, ...neutral, ...disliked, ...notInterested, ...watchlistTitles];

    const userMsg = `My favorite shows/movies/anime/cartoons: ${favorites.join(", ")}.
${enjoyed.length ? `\nShows I watched and ENJOYED: ${enjoyed.join(", ")}. Recommend more like these.` : ""}
${neutral.length ? `\nShows I watched but felt NEUTRAL about: ${neutral.join(", ")}. These were okay but didn't excite me.` : ""}
${disliked.length ? `\nShows I watched and DID NOT enjoy: ${disliked.join(", ")}. Avoid similar tones, themes, and styles.` : ""}
${notInterested.length ? `\nShows I was NOT INTERESTED in even trying: ${notInterested.join(", ")}. The premise/genre didn't appeal to me at all — avoid recommending things with similar premises.` : ""}

CRITICAL: Do NOT recommend any of these titles: ${allKnown.join(", ")}

Give me exactly 6 new recommendations. Each must be a REAL, existing title.

Return ONLY valid JSON (no markdown, no backticks, no other text) in this exact format:
{"recommendations":[{"title":"...","type":"anime|movie|show|cartoon","year":"...","synopsis":"2-3 sentence synopsis","whyRecommended":"1-2 sentences explaining why this fits my taste profile, referencing specific things I liked or disliked","triggerWarnings":["warning1","warning2"],"whereToWatch":["Platform 1","Platform 2"]}]}`;

    const message = await client.messages.create({
      model: process.env.ANTHROPIC_MODEL || "claude-sonnet-4-6",
      max_tokens: 4000,
      system:
        "You are a media recommendation expert with encyclopedic knowledge of movies, TV shows, anime, and cartoons worldwide. Always return ONLY valid JSON with no markdown formatting, no backticks, no preamble. Every recommendation must be a real, existing title with accurate streaming/purchase platforms as of 2025. Be thoughtful about trigger warnings — include content warnings for violence, sexual content, substance abuse, death, mental health themes, body horror, etc. Pay close attention to what the user disliked and was not interested in — those signals are just as important as what they enjoyed. Titles they felt neutral about suggest the general direction was okay but execution or specific elements missed the mark.",
      messages: [{ role: "user", content: userMsg }],
    });

    const text = message.content
      .filter((b) => b.type === "text")
      .map((b) => b.text)
      .join("");

    const cleaned = text.replace(/```json|```/g, "").trim();
    const parsed = JSON.parse(cleaned);

    return Response.json(parsed);
  } catch (error) {
    console.error("Recommendation API error:", error);
    return Response.json(
      { error: "Failed to generate recommendations. Please try again." },
      { status: 500 }
    );
  }
}
