(() => {
  const API = "https://api.github.com";
  const PER_PAGE = 20;

  const form = document.getElementById("search-form");
  const qInput = document.getElementById("q-input");
  const langInput = document.getElementById("lang-input");
  const labelInput = document.getElementById("label-input");
  const sortInput = document.getElementById("sort-input");
  const searchBtn = document.getElementById("search-btn");
  const resultsBody = document.getElementById("results-body");
  const resultsMeta = document.getElementById("results-meta");
  const pagination = document.getElementById("pagination");
  const prevBtn = document.getElementById("prev-btn");
  const nextBtn = document.getElementById("next-btn");
  const pageInfo = document.getElementById("page-info");

  let page = 1;
  let total = 0;
  let reqId = 0;

  function esc(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function fmtDate(iso) {
    if (!iso) return "unknown";
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "unknown";
    return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
  }

  function repoFromIssue(issue) {
    const url = issue.repository_url || "";
    const m = url.match(/repos\/(.+)$/);
    return m ? m[1] : "";
  }

  function labelCss(hex) {
    const h = (hex || "").replace(/[^0-9a-fA-F]/g, "");
    if (h.length !== 6) {
      return 'style="background:#2a3444;color:#e5e7eb;border-color:#4b5563"';
    }
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    const text = lum > 0.65 ? "#111827" : "#f9fafb";
    const border = lum > 0.85 ? "rgba(0,0,0,0.15)" : "rgba(255,255,255,0.12)";
    return `style="background:#${h};color:${text};border-color:${border}"`;
  }

  function buildQuery() {
    let q = "is:issue is:open";

    const label = labelInput.value.trim();
    if (label) {
      q += label.includes(" ") ? ` label:"${label.replace(/"/g, "")}"` : ` label:${label}`;
    }

    const lang = langInput.value.trim();
    if (lang) {
      q += lang.includes(" ") ? ` language:"${lang.replace(/"/g, "")}"` : ` language:${lang}`;
    }

    const kw = qInput.value.trim();
    if (kw) q += " " + kw;

    return q;
  }

  function sortParams() {
    switch (sortInput.value) {
      case "created-desc": return { sort: "created", order: "desc" };
      case "comments-asc": return { sort: "comments", order: "asc" };
      case "reactions-desc": return { sort: "reactions", order: "desc" };
      default: return { sort: "updated", order: "desc" };
    }
  }

  async function searchIssues(query, p) {
    const { sort, order } = sortParams();
    const url = new URL(API + "/search/issues");
    url.searchParams.set("q", query);
    url.searchParams.set("sort", sort);
    url.searchParams.set("order", order);
    url.searchParams.set("per_page", PER_PAGE);
    url.searchParams.set("page", p);

    const res = await fetch(url, {
      headers: {
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
      },
    });

    if (res.ok) return res.json();

    let msg = "";
    try {
      const data = await res.json();
      msg = data && data.message ? data.message : "";
    } catch (e) {}

    if (res.status === 403) {
      const remaining = res.headers.get("x-ratelimit-remaining");
      const reset = res.headers.get("x-ratelimit-reset");
      if (remaining === "0" && reset) {
        const t = new Date(Number(reset) * 1000).toLocaleTimeString();
        throw new Error("GitHub rate limit hit. Try again after " + t + ".");
      }
    }

    if (res.status === 422) {
      throw new Error(msg || "GitHub didn't like that query. Try simpler filters.");
    }

    throw new Error(msg || "Request failed (" + res.status + ")");
  }

  function showLoading() {
    resultsBody.innerHTML = '<div class="state-box"><p>Searching...</p></div>';
    pagination.hidden = true;
  }

  function showError(msg) {
    resultsBody.innerHTML = '<div class="state-box error"><strong>Couldn\'t load issues</strong><p>' + esc(msg) + '</p></div>';
    pagination.hidden = true;
  }

  function render(data, p) {
    const items = Array.isArray(data.items) ? data.items : [];
    total = typeof data.total_count === "number" ? data.total_count : 0;

    const cap = Math.min(total, 1000);
    const pages = Math.max(1, Math.ceil(cap / PER_PAGE));

    if (!items.length) {
      resultsMeta.textContent = "0 results";
      resultsBody.innerHTML = '<div class="state-box"><p>No issues found. Try changing the label, language, or keywords.</p></div>';
      pagination.hidden = true;
      return;
    }

    const from = (p - 1) * PER_PAGE + 1;
    const to = from + items.length - 1;
    const countText = total > 1000 ? "1000+ results" : total.toLocaleString() + " results";
    resultsMeta.textContent = countText + " · showing " + from + "-" + to;

    let html = '<ul class="issue-list">';

    for (const issue of items) {
      const repo = repoFromIssue(issue);
      const repoUrl = repo ? "https://github.com/" + repo : "";
      const num = issue.number ? "#" + issue.number : "";
      const title = issue.title || "(no title)";
      const issueUrl = issue.html_url || "#";
      const user = issue.user && issue.user.login ? issue.user.login : "unknown";
      const created = fmtDate(issue.created_at);
      const updated = fmtDate(issue.updated_at);
      const comments = typeof issue.comments === "number" ? issue.comments : 0;

      const labels = Array.isArray(issue.labels) ? issue.labels.slice(0, 8) : [];
      let labelsHtml = "";
      if (labels.length) {
        labelsHtml = '<div class="labels">';
        for (const l of labels) {
          const name = typeof l === "string" ? l : (l && l.name ? l.name : "");
          const color = typeof l === "object" && l ? l.color : "";
          labelsHtml += '<span class="label" ' + labelCss(color) + ' title="' + esc(name) + '">' + esc(name) + '</span>';
        }
        labelsHtml += '</div>';
      }

      html += '<li class="issue-card">';
      html +=   '<div class="issue-top">';
      html +=     '<div style="min-width:0">';
      html +=       '<div class="issue-repo">';
      if (repoUrl) {
        html += '<a href="' + esc(repoUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(repo) + '</a> ';
      } else {
        html += esc(repo) + ' ';
      }
      html += esc(num) + '</div>';
      html +=       '<h3 class="issue-title"><a href="' + esc(issueUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(title) + '</a></h3>';
      html +=     '</div>';
      html +=     '<div class="issue-comments" title="' + comments + ' comments">';
      html +=       '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>';
      html +=       comments;
      html +=     '</div>';
      html +=   '</div>';
      html +=   labelsHtml;
      html +=   '<div class="issue-meta">';
      html +=     '<span>by ' + esc(user) + '</span>';
      html +=     '<span>opened ' + esc(created) + '</span>';
      html +=     '<span>updated ' + esc(updated) + '</span>';
      html +=   '</div>';
      html += '</li>';
    }

    html += '</ul>';
    resultsBody.innerHTML = html;

    pageInfo.textContent = "Page " + p + " of " + pages;
    prevBtn.disabled = p <= 1;
    nextBtn.disabled = p >= pages;
    pagination.hidden = pages <= 1;
  }

  async function runSearch(nextPage) {
    const query = buildQuery();
    const id = ++reqId;
    page = nextPage;

    searchBtn.disabled = true;
    resultsMeta.textContent = "Searching...";
    showLoading();

    try {
      const data = await searchIssues(query, nextPage);
      if (id !== reqId) return;
      render(data, nextPage);
    } catch (err) {
      if (id !== reqId) return;
      resultsMeta.textContent = "Error";
      showError(err.message || "Something went wrong.");
    } finally {
      if (id === reqId) searchBtn.disabled = false;
    }
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    runSearch(1);
  });

  prevBtn.addEventListener("click", () => {
    if (page > 1) runSearch(page - 1);
  });

  nextBtn.addEventListener("click", () => {
    const maxPage = Math.max(1, Math.ceil(Math.min(total, 1000) / PER_PAGE));
    if (page < maxPage) runSearch(page + 1);
  });

  document.addEventListener("click", (e) => {
    const preset = e.target.closest(".preset");
    if (!preset) return;
    qInput.value = preset.dataset.q || "";
    langInput.value = preset.dataset.lang || "";
    labelInput.value = preset.dataset.label || "good first issue";
    runSearch(1);
  });
})();
