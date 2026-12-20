<div align="center">

# Watchwise

### Explainable cinema discovery — turning metadata into recommendations worth watching.

An interactive content-based movie recommendation and 3D dataset telemetry web app built with Python, TF-IDF, Cosine Similarity, and FastAPI.

[![Live Demo](https://img.shields.io/badge/Live_Demo-Render-46E3B7?style=for-the-badge&logo=render&logoColor=white)](https://watchwise.onrender.com)
[![GitHub Repo](https://img.shields.io/badge/GitHub-WatchWise-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/Hamzaul/WatchWise)

![Python](https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)
![Scikit-learn](https://img.shields.io/badge/scikit--learn-F7931E?style=for-the-badge&logo=scikit-learn&logoColor=white)
![NumPy](https://img.shields.io/badge/NumPy-013243?style=for-the-badge&logo=numpy&logoColor=white)
![Pandas](https://img.shields.io/badge/Pandas-150458?style=for-the-badge&logo=pandas&logoColor=white)
![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![ECharts](https://img.shields.io/badge/ECharts-AA344D?style=for-the-badge&logo=apacheecharts&logoColor=white)
![Render](https://img.shields.io/badge/Render-46E3B7?style=for-the-badge&logo=render&logoColor=white)


<br>

<!-- Optional: Add a screenshot named Dashboard.png in your root folder to display it here -->
<!-- <img src="Dashboard.png" alt="Watchwise Cinema Discovery Dashboard" width="850"> -->

</div>

---

## The Idea

Most movie recommendation engines act like black boxes—they hand you a list of titles without ever telling you *why* they were picked.

What if a discovery engine combined **content relevance**, **audience reliability**, and **transparent reasoning** in an interface that actually feels like a cinema journal?

**Watchwise** takes either a reference movie or a custom set of mood keywords and genres, runs them through a TF-IDF and cosine similarity pipeline over ~4,800 films, re-ranks matches using an 80/20 Bayesian quality blend, and explains every recommendation right on the card.

## Live Application

**[Open the live app](https://onrender.com)**: search for a reference film like *Avatar*, switch to *Match My Taste* mode, open the slide-over discovery drawer to tune constraints, or explore the 3D *Catalogue Atlas*.

> **Note:** The app is hosted on Render's free tier, so the first load may take ~30–40 seconds while the server wakes up and builds the TF-IDF matrix.

---

## Features

| Feature | Description |
| --- | --- |
| Dual Discovery Modes | Find films similar to a reference title or search by custom mood keywords & genres |
| TF-IDF Content Engine | Vectorizes up to 30,000 n-gram features across genres, keywords, and synopses |
| 80/20 Bayesian Re-Rank | Blends 80% content similarity with 20% Bayesian quality (`m = 100` votes) |
| Explainable Cards | Expandable *"Why recommended?"* panels detailing shared genres and plot themes |
| 3D Interactive Cards | Perspective-tilting cards with live theatrical posters and one-click CSV export |
| 3D Catalogue Atlas | Rotatable 3D Genre × Decade landscape and animated radial charts via ECharts-GL |
| Responsive UI | Tactile editorial layout that adapts smoothly across desktop and mobile screens |
| Live Deployment | Accessible online through Render |

## Tech Stack

| Layer | Technology | Responsibility |
| --- | --- | --- |
| Language | Python | Core application and NLP logic |
| ML & NLP | Scikit-learn | TF-IDF vectorization & cosine similarity |
| Backend | FastAPI, Uvicorn | Serves REST endpoints and static frontend |
| Data Processing | NumPy, Pandas | Dataset cleaning, JSON parsing & filtering |
| Frontend | HTML5, CSS3, JavaScript | Editorial UI, 3D card physics & slide-over drawer |
| 3D Visualizations | Apache ECharts & ECharts-GL | 3D bar landscape, Nightingale rose & area charts |
| Poster Enrichment | iTunes & Wikimedia APIs | Parallel theatrical poster fetching with fallback |
| Deployment | Render | Hosts the persistent web service |

---

## How the Recommendation Works

```mermaid
flowchart TD
    A[User Input] --> B{Discovery Mode}
    B -- Similar to a Movie --> C[Reference Film TF-IDF Vector]
    B -- Match My Taste --> D[Custom Keywords + Genres Vector]
    C --> E[Cosine Similarity Across ~4,800 Films]
    D --> E
    E --> F[Hard Constraint Filters: Genres, Rating, Year, Runtime]
    F --> G[80% Normalized Similarity + 20% Bayesian Rating]
    G --> H[Top-N Ranked Matches]
    H --> I[Parallel Poster Fetch + Match Explanations]
```

### The Scoring Rule

After applying strict user constraints (genre `AND` matching, minimum rating, release year range, and maximum runtime), every qualifying film is scored using:

| Component | Weight | Purpose |
| --- | --- | --- |
| **Normalized Cosine Similarity** | **80%** | Measures thematic and narrative closeness to your query |
| **Bayesian Average Rating** | **20%** | Anchors ratings toward the global mean (`m = 100` votes) to prevent low-vote outliers |

**Why 80/20?** Pure cosine similarity can surface obscure films with only a handful of ratings, while sorting purely by rating ignores your query. Blending 80% relevance with 20% Bayesian quality keeps results both on-theme and watchable.

---

## Discovery Controls

The slide-over **Discovery Settings** drawer has four sections:

| Section | Controls |
| --- | --- |
| **Discovery Mode** | *Similar to a Movie* (autocomplete title search) or *Match My Taste* (custom keywords) |
| **Genre Constraints** | Multi-select genre pills using strict `AND` filtering |
| **Quality & Era Bounds** | Minimum Audience Rating (`0–10`), From Year, To Year |
| **Pacing & Output** | Maximum Runtime (`60–300` min), Results Count (`3–20`), Sort Order (*Best Fit*, *Highest Rated*, *Newest*) |

---

## Project Structure

```text
Watchwise/
├── data/
│   └── raw/
│       └── tmdb_5000_movies.csv
├── evaluation/
│   ├── __init__.py
│   ├── results.json
│   └── run_evaluation.py
├── notebooks/
│   └── Movie_recommendation_System 2547242.ipynb
├── src/
│   ├── __init__.py
│   ├── explanations.py
│   ├── preprocessing.py
│   ├── ranking.py
│   ├── recommender.py
│   └── test.py
├── static/
│   ├── index.html
│   ├── style.css
│   ├── app.js
│   └── logo.png
├── .gitignore
├── requirements.txt
└── server.py
```

### Core Backend Modules

| Module | Purpose |
| --- | --- |
| `src/preprocessing.py` | Parses JSON metadata columns and constructs combined text documents |
| `src/recommender.py` | Fits the TF-IDF matrix and computes cosine similarity scores |
| `src/ranking.py` | Filters candidates by user constraints and calculates 80/20 Bayesian fit |
| `src/explanations.py` | Extracts shared genres and top intersecting TF-IDF terms for each match |

---

## Run It Locally

**1. Clone the repository**

```bash
git clone https://github.com
cd Watchwise
```

**2. Create and activate a virtual environment**

```bash
# Windows
py -3.11 -m venv .venv
.venv\Scripts\activate

# macOS / Linux
python3 -m venv .venv
source .venv/bin/activate
```

**3. Install dependencies**

```bash
pip install -r requirements.txt
```

**4. Start the app**

```bash
uvicorn server:app --reload
```

**5. Open** [http://127.0.0](http://127.0.0)

---

## Deployment

Deployed on **Render**.

| Configuration | Value |
| --- | --- |
| Hosting Platform | Render |
| Runtime | Python 3 |
| Build Command | `pip install -r requirements.txt` |
| Start Command | `uvicorn server:app --host 0.0.0.0 --port $PORT` |
| Entry Point | `server.py` |

The dataset at `data/raw/tmdb_5000_movies.csv` must be present in the repository so the TF-IDF matrix can initialize on startup.

---

## Good to Know

- Overall Fit is a relative ranking score tailored to your active filters, not an absolute critic rating.
- Poster artwork is fetched dynamically at request time and cached in memory (`@lru_cache`) with automatic editorial fallback cards.
- Genre filtering uses strict `AND` logic—selecting multiple genres requires a film to belong to all selected genres.
- Catalogue coverage spans the TMDB 5000 dataset (releases up to 2017).

## Roadmap

- [ ] Click-to-expand movie detail modal with full synopsis and trailer links
- [ ] Interactive 3D flip cards on *The Algorithm* tab with live query math
- [ ] Hybrid collaborative filtering signals alongside content-based TF-IDF
- [ ] Saved watchlists using browser `localStorage`
- [ ] Offline evaluation dashboard view (Precision@K, diversity, and coverage metrics)

---

## A Note from the Developer

This project started with a simple question: **why do recommendation systems rarely explain why they chose what they chose?**

Building Watchwise meant moving beyond a static notebook—designing an explainable ranking pipeline in Python, wrapping it in a fast FastAPI backend, crafting a tactile 3D editorial interface from scratch, and deploying the complete system live on Render.

There's still plenty to refine, and that's part of the process.

---

<div align="center">

**Built with curiosity, Python, and a little bit of machine learning.**

**[Hamzaul Rahman](https://github.com/Hamzaul)**
<br>
<sub>B.Tech, Artificial Intelligence & Data Science</sub>

