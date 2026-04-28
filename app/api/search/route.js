// Proxies TMDB search to keep the API key server-side
// Returns unified results across movies + TV (which covers anime & cartoons too)

const TMDB_BASE = "https://api.themoviedb.org/3";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get("q");

    if (!query || query.trim().length < 2) {
      return Response.json({ results: [] });
    }

    const apiKey = process.env.TMDB_API_KEY;
    if (!apiKey) {
      return Response.json({ results: [], error: "TMDB not configured" }, { status: 500 });
    }

    // Use multi-search to hit movies + TV in one call
    const url = `${TMDB_BASE}/search/multi?api_key=${apiKey}&query=${encodeURIComponent(
      query
    )}&include_adult=false&language=en-US&page=1`;

    const res = await fetch(url, { next: { revalidate: 3600 } });
    if (!res.ok) throw new Error("TMDB request failed");

    const data = await res.json();

    // Filter & format: only movies & TV shows, top 8 results, with year
    const results = (data.results || [])
      .filter(
        (r) =>
          (r.media_type === "movie" || r.media_type === "tv") &&
          (r.title || r.name)
      )
      .slice(0, 8)
      .map((r) => {
        const title = r.title || r.name;
        const date = r.release_date || r.first_air_date || "";
        const year = date ? date.slice(0, 4) : "";
        // Heuristic for type: anime if Japanese animation, cartoon if animation in English-speaking country
        const isAnimation = (r.genre_ids || []).includes(16);
        const isJapanese = r.original_language === "ja";
        let type = r.media_type === "movie" ? "movie" : "show";
        if (isAnimation && isJapanese) type = "anime";
        else if (isAnimation) type = "cartoon";
        return {
          title,
          year,
          type,
          poster: r.poster_path
            ? `https://image.tmdb.org/t/p/w92${r.poster_path}`
            : null,
          overview: r.overview || "",
        };
      });

    return Response.json({ results });
  } catch (error) {
    console.error("Search API error:", error);
    return Response.json({ results: [], error: "Search failed" }, { status: 500 });
  }
}
