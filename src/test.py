from src.preprocessing import load_and_preprocess_data
from src.recommender import MovieRecommender
from src.ranking import rank_movies

def test_preference_recommendations_respect_constraints():
    movies = load_and_preprocess_data()
    rec = MovieRecommender(movies)
    scores = rec.get_preference_scores(["Action", "Science Fiction"], "space, alien")
    ranked = rank_movies(
        movies, scores,
        selected_genres=["Action", "Science Fiction"],
        min_rating=6.0, min_year=2000, max_year=2020, max_runtime=180
    )
    assert not ranked.empty
    assert (ranked["vote_average"] >= 6.0).all()
    assert (ranked["runtime"] <= 180).all()
    assert ranked["genres_list"].apply(
        lambda g: "Action" in g and "Science Fiction" in g
    ).all()

def test_similar_mode_excludes_reference_movie():
    movies = load_and_preprocess_data()
    rec = MovieRecommender(movies)
    ref_idx = rec.title_to_index["avatar"]
    scores = rec.get_similarity_scores("Avatar")
    ranked = rank_movies(movies, scores, exclude_index=ref_idx)
    assert "Avatar" not in ranked["title"].values