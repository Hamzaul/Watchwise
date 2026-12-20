const state = {
  mode: "similar",
  ref_movie: "Avatar",
  keywords: "",
  genres: [],
  min_rating: 6.0,
  min_year: 2000,
  max_year: 2017,
  min_runtime: 0,
  max_runtime: 180,
  top_n: 10,
  sort_by: "fit",
  lastResults: []
};

let catalogueCache = null;
let chart3DInstance = null;
let roseChartInstance = null;
let areaChartInstance = null;
let isRotating = true;

function getPosterHTML(m) {
  const safeTitle = m.title.replace(/"/g, '&quot;');
  const fallback = `
    <div class="poster-fallback">
      <span class="fallback-year">${m.year || "CINEMA"}</span>
      <span class="fallback-title">${safeTitle}</span>
    </div>`;
  if (!m.poster) return fallback;
  return `
    <img src="${m.poster}" alt="${safeTitle} poster" class="poster-img" loading="lazy"
         onerror="this.outerHTML=\`${fallback.replace(/"/g, '&quot;')}\`" />`;
}

async function init() {
  const res = await fetch("/api/metadata");
  const meta = await res.json();
  catalogueCache = meta.catalogue;

  // Populate movie autocomplete
  const datalist = document.getElementById("movieTitlesList");
  datalist.innerHTML = meta.titles.map(t => `<option value="${t.replace(/"/g, '&quot;')}">`).join("");

  // Populate genre pills
  const genreBox = document.getElementById("genreSelector");
  genreBox.innerHTML = meta.genres.map(g =>
    `<button type="button" class="genre-pill" data-genre="${g}">${g}</button>`
  ).join("");

  genreBox.querySelectorAll(".genre-pill").forEach(btn => {
    btn.onclick = () => {
      const g = btn.dataset.genre;
      btn.classList.toggle("selected");
      state.genres = state.genres.includes(g)
        ? state.genres.filter(x => x !== g)
        : [...state.genres, g];
    };
  });

  // Populate Atlas KPI stats
  document.getElementById("catTotal").textContent = meta.catalogue.total_movies.toLocaleString();
  document.getElementById("catGenres").textContent = meta.catalogue.total_genres;
  document.getElementById("catYears").textContent = meta.catalogue.year_span;
  document.getElementById("catMean").textContent = `${meta.catalogue.mean_rating}/10`;

  bindEvents();
  updateFilterBadge();
  fetchRecommendations();
}

function updateFilterBadge() {
  let count = 0;
  if (state.genres.length > 0) count += state.genres.length;
  if (state.min_rating > 0) count += 1;
  if (state.min_year > 1916 || state.max_year < 2017) count += 1;
  if (state.max_runtime < 300) count += 1;
  const badge = document.getElementById("activeFilterCount");
  if (badge) badge.textContent = count;
}

async function fetchRecommendations() {
  const res = await fetch("/api/recommend", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(state)
  });
  const data = await res.json();

  // Update Hero Heading
  const heading = document.getElementById("heroHeading");
  const eyebrow = document.getElementById("modeEyebrow");
  if (state.mode === "similar") {
    eyebrow.textContent = "SIMILAR TO A REFERENCE TITLE";
    heading.innerHTML = `Movies like <span>${state.ref_movie}</span>`;
  } else {
    eyebrow.textContent = "CUSTOM MOOD & CONSTRAINT MATCH";
    heading.innerHTML = `Tailored <span>Discoveries</span>`;
  }

  // Warnings
  const warnBox = document.getElementById("warningBanner");
  if (data.warnings && data.warnings.length) {
    warnBox.textContent = data.warnings.join(" ");
    warnBox.classList.remove("hidden");
  } else {
    warnBox.classList.add("hidden");
  }

  const grid = document.getElementById("cardGrid");
  if (data.status !== "ok") {
    state.lastResults = [];
    ["statPassed", "statShown", "statRating", "statSim"].forEach(id => document.getElementById(id).textContent = "0");
    grid.innerHTML = `<div class="atlas-card" style="grid-column:1/-1;text-align:center;">
      <h3>No matching titles found</h3>
      <p style="color:var(--muted);margin-top:0.4rem;">Try broadening your release years, lowering the rating threshold, or choosing fewer genres.</p>
    </div>`;
    return;
  }

  state.lastResults = data.results;
  document.getElementById("statPassed").textContent = data.stats.passed.toLocaleString();
  document.getElementById("statShown").textContent = data.stats.shown;
  document.getElementById("statRating").textContent = `${data.stats.avg_rating}/10`;
  document.getElementById("statSim").textContent = `${data.stats.avg_similarity}%`;

  const selectedSet = new Set(state.genres);
  grid.innerHTML = data.results.map(m => `
    <article class="movie-card" data-tilt>
      <div class="poster-frame">
        ${getPosterHTML(m)}
        <span class="rank-pill">#${String(m.rank).padStart(2, "0")} MATCH</span>
        <span class="fit-badge">${m.fit}% Fit</span>
      </div>
      <h2 class="movie-title">${m.title}</h2>
      <p class="meta">${m.year || "N/A"} • ${m.runtime || "N/A"} min • ${m.votes.toLocaleString()} votes</p>
      <div class="tags">
        ${m.genres.slice(0, 5).map(g => `<span class="tag ${selectedSet.has(g) ? "hit" : ""}">${g}</span>`).join("")}
      </div>
      <p class="synopsis">${m.overview.slice(0, 145)}${m.overview.length > 145 ? "…" : ""}</p>
      <div class="metrics-row">
        <div class="metric-bar">
          <small><span>Rating</span><span>${m.rating}/10</span></small>
          <div class="track"><div class="fill" style="width:${m.rating * 10}%"></div></div>
        </div>
        <div class="metric-bar">
          <small><span>Similarity</span><span>${m.similarity}%</span></small>
          <div class="track"><div class="fill" style="width:${Math.min(100, m.similarity * 2)}%; background:var(--teal)"></div></div>
        </div>
      </div>
      <button class="explain-toggle" type="button">
        <span>Why recommended?</span>
        <span>+</span>
      </button>
      <div class="explain-panel">
        <ul>${m.reasons.map(r => `<li>${r}</li>`).join("")}</ul>
      </div>
    </article>
  `).join("");

  attachCardPhysics();
}

function attachCardPhysics() {
  document.querySelectorAll("[data-tilt]").forEach(card => {
    card.addEventListener("mousemove", e => {
      const rect = card.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      card.style.transform = `rotateY(${x * 9}deg) rotateX(${-y * 9}deg) translateY(-4px)`;
    });
    card.addEventListener("mouseleave", () => {
      card.style.transform = "rotateY(0deg) rotateX(0deg) translateY(0)";
    });
  });

  document.querySelectorAll(".explain-toggle").forEach(btn => {
    btn.onclick = () => {
      const card = btn.closest(".movie-card");
      card.classList.toggle("expanded");
      btn.querySelector("span:last-child").textContent = card.classList.contains("expanded") ? "−" : "+";
    };
  });
}

function renderAtlasCharts(cat) {
  if (typeof echarts === "undefined" || !cat.bars_3d) return;

  // 1. 3D Bar Landscape (Genre x Decade)
  const dom3d = document.getElementById("chart3DLandscape");
  if (chart3DInstance) chart3DInstance.dispose();
  chart3DInstance = echarts.init(dom3d);

  const maxBar = Math.max(...cat.bars_3d.map(b => b[2]), 1);
  chart3DInstance.setOption({
    tooltip: {
      formatter: params => {
        const [dIdx, gIdx, count] = params.value;
        return `<strong>${cat.top_genres[gIdx]}</strong><br/>${cat.decade_keys[dIdx]}s: <b>${count} movies</b>`;
      }
    },
    visualMap: {
      max: maxBar,
      show: false,
      inRange: {
        color: ["#E8D8C8", "#2A6F68", "#D94E34"]
      }
    },
    xAxis3D: {
      type: "category",
      name: "Decade",
      data: cat.decade_keys.map(d => d + "s"),
      axisLabel: { color: "#64625C", fontSize: 11 }
    },
    yAxis3D: {
      type: "category",
      name: "Genre",
      data: cat.top_genres,
      axisLabel: { color: "#18181B", fontSize: 11 }
    },
    zAxis3D: {
      type: "value",
      name: "Films",
      axisLabel: { color: "#64625C", fontSize: 11 }
    },
    grid3D: {
      boxWidth: 110,
      boxDepth: 110,
      boxHeight: 65,
      viewControl: {
        autoRotate: isRotating,
        autoRotateSpeed: 8,
        distance: 210,
        alpha: 24,
        beta: 35
      },
      light: {
        main: { intensity: 1.25, shadow: true },
        ambient: { intensity: 0.45 }
      }
    },
    series: [{
      type: "bar3D",
      data: cat.bars_3d,
      shading: "lambert",
      bevelSize: 0.15,
      bevelSmoothness: 2,
      emphasis: {
        itemStyle: { color: "#18181B" }
      }
    }]
  });

  // Orbit toggle button
  const orbitBtn = document.getElementById("toggleAutoRotate");
  if (orbitBtn) {
    orbitBtn.onclick = () => {
      isRotating = !isRotating;
      orbitBtn.textContent = isRotating ? "Pause 3D Orbit" : "Resume 3D Orbit";
      chart3DInstance.setOption({
        grid3D: { viewControl: { autoRotate: isRotating } }
      });
    };
  }

  // 2. Animated Nightingale Rose Chart (Top 12 Genres)
  const domRose = document.getElementById("chartGenreRose");
  if (roseChartInstance) roseChartInstance.dispose();
  roseChartInstance = echarts.init(domRose);

  const roseData = Object.entries(cat.genre_counts)
    .slice(0, 12)
    .map(([name, value]) => ({ name, value }));

  roseChartInstance.setOption({
    tooltip: { trigger: "item", formatter: "{b}: <b>{c}</b> ({d}%)" },
    color: ["#D94E34", "#2A6F68", "#18181B", "#E07A5F", "#3D405B", "#81B29A", "#F2CC8F", "#B56576"],
    series: [{
      type: "pie",
      radius: ["22%", "76%"],
      center: ["50%", "52%"],
      roseType: "area",
      itemStyle: { borderRadius: 6, borderColor: "#FFFFFF", borderWidth: 2 },
      label: { color: "#18181B", fontSize: 11, fontWeight: 600 },
      data: roseData,
      animationType: "scale",
      animationEasing: "elasticOut"
    }]
  });

  // 3. Smooth Animated Area Chart (Release Velocity by Decade)
  const domArea = document.getElementById("chartDecadeArea");
  if (areaChartInstance) areaChartInstance.dispose();
    areaChartInstance = echarts.init(domArea);
areaChartInstance.setOption({
tooltip: { trigger: "axis" },
grid: { left: 45, right: 20, top: 25, bottom: 35 },
xAxis: {
type: "category",
boundaryGap: false,
data: Object.keys(cat.decades).map(d => d + "s"),
axisLine: { lineStyle: { color: "#E5E0D5" } },
axisLabel: { color: "#64625C" }
},
yAxis: {
type: "value",
splitLine: { lineStyle: { color: "#EFECE4" } },
axisLabel: { color: "#64625C" }
},
series: [{
name: "Movies",
type: "line",
smooth: 0.45,
symbol: "circle",
symbolSize: 8,
itemStyle: { color: "#2A6F68" },
lineStyle: { width: 3, color: "#2A6F68" },
areaStyle: {
color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
{ offset: 0, color: "rgba(42, 111, 104, 0.35)" },
{ offset: 1, color: "rgba(42, 111, 104, 0.02)" }
])
},
data: Object.values(cat.decades),
animationDuration: 1200
}]
});
}
function bindEvents() {
// Top view tabs
document.querySelectorAll(".nav-tab").forEach(tab => {
tab.onclick = () => {
document.querySelectorAll(".nav-tab").forEach(t => t.classList.remove("active"));
document.querySelectorAll(".view").forEach(v => v.classList.remove("active"));
tab.classList.add("active");
document.getElementById(tab.dataset.view).classList.add("active");
if (tab.dataset.view === "view-atlas" && catalogueCache) {
setTimeout(() => renderAtlasCharts(catalogueCache), 60);
}
};
});
// Sort buttons
document.querySelectorAll(".sort-btn").forEach(btn => {
btn.onclick = () => {
document.querySelectorAll(".sort-btn").forEach(b => b.classList.remove("active"));
btn.classList.add("active");
state.sort_by = btn.dataset.sort;
fetchRecommendations();
};
});
// Preset mood chips
document.querySelectorAll(".chip").forEach(chip => {
chip.onclick = () => {
state.mode = "taste";
state.keywords = chip.dataset.kw;
state.genres = chip.dataset.genres.split(",");
document.getElementById("keywordsInput").value = state.keywords;
syncModeUI();
updateFilterBadge();
fetchRecommendations();
};
});
// Drawer open/close
const drawer = document.getElementById("drawer");
const backdrop = document.getElementById("backdrop");
const setDrawer = open => {
drawer.classList.toggle("open", open);
backdrop.classList.toggle("open", open);
};
document.getElementById("openDrawer").onclick = () => setDrawer(true);
document.getElementById("closeDrawer").onclick = () => setDrawer(false);
backdrop.onclick = () => setDrawer(false);
// Mode switcher inside drawer
document.querySelectorAll(".mode-opt").forEach(opt => {
opt.onclick = () => {
state.mode = opt.dataset.mode;
syncModeUI();
};
});

// Live range labels
document.getElementById("minRating").oninput = e => document.getElementById("ratingVal").textContent = e.target.value;
document.getElementById("maxRuntime").oninput = e => document.getElementById("runtimeVal").textContent = e.target.value;
document.getElementById("topN").oninput = e => document.getElementById("topNVal").textContent = e.target.value;
// Apply Filters
document.getElementById("applyBtn").onclick = () => {
state.ref_movie = document.getElementById("refMovieInput").value || "Avatar";
state.keywords = document.getElementById("keywordsInput").value;
state.min_rating = parseFloat(document.getElementById("minRating").value);
state.min_year = parseInt(document.getElementById("minYear").value, 10);
state.max_year = parseInt(document.getElementById("maxYear").value, 10);
state.max_runtime = parseInt(document.getElementById("maxRuntime").value, 10);
state.top_n = parseInt(document.getElementById("topN").value, 10);
updateFilterBadge();
setDrawer(false);
fetchRecommendations();
};
// Reset Filters
document.getElementById("resetBtn").onclick = () => {
state.mode = "similar";
state.ref_movie = "Avatar";
state.keywords = "";
state.genres = [];
state.min_rating = 6.0;
state.min_year = 2000;
state.max_year = 2017;
state.max_runtime = 180;
state.top_n = 10;
document.getElementById("refMovieInput").value = "Avatar";
document.getElementById("keywordsInput").value = "";
document.getElementById("minRating").value = 6.0;
document.getElementById("ratingVal").textContent = "6.0";
document.getElementById("minYear").value = 2000;
document.getElementById("maxYear").value = 2017;
document.getElementById("maxRuntime").value = 180;
document.getElementById("runtimeVal").textContent = "180";
document.getElementById("topN").value = 10;
document.getElementById("topNVal").textContent = "10";
document.querySelectorAll(".genre-pill").forEach(p => p.classList.remove("selected"));
syncModeUI();
updateFilterBadge();
setDrawer(false);
fetchRecommendations();
};
// CSV Export
document.getElementById("exportCsvBtn").onclick = () => {
if (!state.lastResults.length) return;
const header = "Rank,Title,Year,Runtime,Rating,Similarity%,Fit%\n";
const rows = state.lastResults.map(m =>
`${m.rank},"${m.title.replace(/"/g, '""')}",${m.year},${m.runtime},${m.rating},${m.similarity},${m.fit}`
).join("\n");
const blob = new Blob([header + rows], { type: "text/csv" });
const a = document.createElement("a");
a.href = URL.createObjectURL(blob);
a.download = "watchwise_recommendations.csv";
a.click();
};
// Responsive chart resize
window.addEventListener("resize", () => {
chart3DInstance?.resize();
roseChartInstance?.resize();
areaChartInstance?.resize();
});
}
function syncModeUI() {
document.querySelectorAll(".mode-opt").forEach(o => o.classList.toggle("active", o.dataset.mode === state.mode));
document.getElementById("similarInputGroup").classList.toggle("hidden", state.mode !== "similar");
document.getElementById("tasteInputGroup").classList.toggle("hidden", state.mode !== "taste");
}
init();