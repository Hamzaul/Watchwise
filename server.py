from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
import json
from pathlib import Path
from typing import List
import urllib.parse
import urllib.request

from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
import pandas as pd
from pydantic import BaseModel

from src.explanations import explain_preference_recommendation, explain_recommendation
from src.preprocessing import load_and_preprocess_data
from src.ranking import rank_movies
from src.recommender import MovieRecommender


@lru_cache(maxsize=1000)
def fetch_poster_url(title: str, year: int = None) -> str:
    headers = {"User-Agent": "WatchwiseApp/1.0 (https://localhost:8000)"}
    clean_title = title.replace(":", "").strip().lower()

    # 1. Primary: iTunes US Movie Storefront (Full catalogue, high-res posters, unblocked in India)
    try:
        params = urllib.parse.urlencode({
            "term": title,
            "country": "US",
            "media": "movie",
            "entity": "movie",
            "limit": 10,
        })
        itunes_url = "https://apple.com" + "/search?" + params
        req = urllib.request.Request(itunes_url, headers=headers)
        with urllib.request.urlopen(req, timeout=3.0) as resp:
            data = json.loads(resp.read().decode())
            results = data.get("results", [])

            # First pass: match title + approximate release year (±2 years)
            for item in results:
                track = item.get("trackName", "").replace(":", "").strip().lower()
                rel = str(item.get("releaseDate", ""))[:4]
                rel_yr = int(rel) if rel.isdigit() else None
                if (clean_title in track or track in clean_title):
                    if not year or not rel_yr or abs(rel_yr - year) <= 2:
                        art = item.get("artworkUrl100", "")
                        if art:
                            return art.replace("100x100bb", "600x900bb")

            # Second pass: match title only if release date differed
            for item in results:
                track = item.get("trackName", "").replace(":", "").strip().lower()
                if clean_title in track or track in clean_title:
                    art = item.get("artworkUrl100", "")
                    if art:
                        return art.replace("100x100bb", "600x900bb")
    except Exception:
        pass

    # 2. Secondary: English Wikipedia Fair-Use Film Poster (en.wikipedia.org)
    queries = (
        [f"{title} ({year} film)", f"{title} (film)"]
        if year
        else [f"{title} (film)"]
    )
    for q in queries:
        try:
            params = urllib.parse.urlencode({
                "action": "query",
                "titles": q,
                "prop": "pageimages",
                "pilicense": "any",
                "pithumbsize": 500,
                "format": "json",
                "redirects": 1,
            })
            wiki_url = "https://wikipedia.org" + "/w/api.php?" + params
            req = urllib.request.Request(wiki_url, headers=headers)
            with urllib.request.urlopen(req, timeout=3.0) as resp:
                data = json.loads(resp.read().decode())
                for page_id, page in (
                    data.get("query", {}).get("pages", {}).items()
                ):
                    if page_id == "-1":
                        continue
                    thumb = page.get("thumbnail", {}).get("source", "")
                    if thumb and not thumb.lower().endswith(".svg"):
                        return thumb
        except Exception:
            continue

    return ""


app = FastAPI(title="Watchwise API")

movies = load_and_preprocess_data()
recommender = MovieRecommender(movies)

TITLES = sorted(movies["title"].dropna().unique().tolist())
ALL_GENRES = sorted({g for gs in movies["genres_list"] for g in gs})
YEAR_LO = int(movies["release_year"].min())
YEAR_HI = int(movies["release_year"].max())
RUNTIME_HI = int(min(movies["runtime"].max(), 300))

STATIC_DIR = Path(__file__).resolve().parent / "static"
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


class RecommendRequest(BaseModel):
    mode: str = "similar"  # "similar" or "taste"
    ref_movie: str = "Avatar"
    keywords: str = ""
    genres: List[str] = []
    min_rating: float = 6.0
    min_year: int = 2000
    max_year: int = 2017
    min_runtime: int = 0
    max_runtime: int = 180
    top_n: int = 10
    sort_by: str = "fit"  # "fit", "rating", or "newest"


@app.get("/")
def serve_home():
    return FileResponse(STATIC_DIR / "index.html")


@app.get("/api/metadata")
def get_metadata():
    genre_counts = (
        pd.Series([g for gs in movies["genres_list"] for g in gs])
        .value_counts()
        .to_dict()
    )
    decades = (
        (movies["release_year"].dropna() // 10 * 10)
        .astype(int)
        .value_counts()
        .sort_index()
        .to_dict()
    )

    # Build 3D matrix: [decade_index, genre_index, count] for top 10 genres
    top_genres = list(genre_counts.keys())[:10]
    decade_keys = [str(k) for k in decades.keys()]
    matrix_3d = []
    for _, row in movies.dropna(subset=["release_year"]).iterrows():
        dec = str(int(row["release_year"] // 10 * 10))
        if dec not in decade_keys:
            continue
        d_idx = decade_keys.index(dec)
        for g in row["genres_list"]:
            if g in top_genres:
                g_idx = top_genres.index(g)
                matrix_3d.append((d_idx, g_idx))

    from collections import Counter
    counts_3d = Counter(matrix_3d)
    bars_3d = [[d, g, c] for (d, g), c in counts_3d.items()]

    return {
        "titles": TITLES,
        "genres": ALL_GENRES,
        "year_lo": YEAR_LO,
        "year_hi": YEAR_HI,
        "runtime_hi": RUNTIME_HI,
        "catalogue": {
            "total_movies": int(len(movies)),
            "total_genres": int(len(ALL_GENRES)),
            "year_span": f"{YEAR_LO}–{YEAR_HI}",
            "mean_rating": round(float(movies["vote_average"].mean()), 1),
            "genre_counts": genre_counts,
            "decades": {str(k): int(v) for k, v in decades.items()},
            "top_genres": top_genres,
            "decade_keys": decade_keys,
            "bars_3d": bars_3d,
        },
    }



@app.post("/api/recommend")
def get_recommendations(req: RecommendRequest):
    filters = dict(
        selected_genres=req.genres,
        min_rating=req.min_rating,
        min_year=req.min_year,
        max_year=req.max_year,
        min_runtime=req.min_runtime,
        max_runtime=req.max_runtime,
    )
    warnings = []

    if req.mode == "similar":
        scores = recommender.get_similarity_scores(req.ref_movie)
        if scores is None:
            return {"status": "not_found", "results": [], "warnings": []}
        ref_index = recommender.title_to_index[req.ref_movie.lower()]
        reference = movies.iloc[ref_index]
        ranked = rank_movies(movies, scores, exclude_index=ref_index, **filters)
        explain_fn = lambda row: explain_recommendation(reference, row)
    else:
        if not req.genres and not req.keywords.strip():
            return {"status": "empty_input", "results": [], "warnings": []}
        warnings = [
            f"“{t}” isn’t in the catalogue vocabulary, so it was ignored."
            for t in recommender.unmatched_terms(req.keywords)
        ]
        scores = recommender.get_preference_scores(
            selected_genres=req.genres, keywords=req.keywords
        )
        if scores is None or scores.max() <= 0:
            return {"status": "nomatch", "results": [], "warnings": warnings}
        ranked = rank_movies(movies, scores, **filters)
        explain_fn = lambda row: explain_preference_recommendation(
            req.genres, req.keywords, row
        )

    if ranked.empty:
        return {"status": "filtered_out", "results": [], "warnings": warnings}

    shown = ranked.head(req.top_n).copy()
    if req.sort_by == "rating":
        shown = shown.sort_values("bayesian_rating", ascending=False)
    elif req.sort_by == "newest":
        shown = shown.sort_values("release_year", ascending=False)

    rows_list = [row for _, row in shown.iterrows()]
    with ThreadPoolExecutor(max_workers=10) as pool:
        posters = list(
            pool.map(
                lambda r: fetch_poster_url(
                    str(r["title"]),
                    int(r["release_year"])
                    if pd.notna(r["release_year"])
                    else None,
                ),
                rows_list,
            )
        )

    items = []
    for pos, (row, poster_url) in enumerate(zip(rows_list, posters), start=1):
        items.append({
            "rank": pos,
            "title": str(row["title"]),
            "poster": poster_url,
            "year": (
                int(row["release_year"]) if pd.notna(row["release_year"]) else None
            ),
            "runtime": int(row["runtime"]) if pd.notna(row["runtime"]) else None,
            "votes": int(row["vote_count"]),
            "rating": round(float(row["vote_average"]), 1),
            "similarity": round(float(row["similarity_score"]) * 100, 1),
            "fit": int(round(float(row["final_score"]) * 100)),
            "genres": list(row["genres_list"]),
            "overview": str(row.get("overview", "") or ""),
            "reasons": explain_fn(row),
        })

    return {
        "status": "ok",
        "warnings": warnings,
        "stats": {
            "passed": int(len(ranked)),
            "shown": int(len(shown)),
            "avg_rating": round(float(shown["vote_average"].mean()), 1),
            "avg_similarity": int(
                round(float(shown["similarity_score"].mean()) * 100)
            ),
        },
        "results": items,
    }
