const COMMUNITY_SLUG = "high-school-math";
const STORAGE_KEY = "hsm_admin_state_v1";

const defaultState = {
  requests: [
    {
      id: "req-1",
      author: "Aarav Sharma",
      type: "Paper Review",
      summary: "Modular congruences in Pell-like sequences — requesting feedback before Zenodo upload.",
      status: "Pending"
    },
    {
      id: "req-2",
      author: "Maya Lin",
      type: "Add Fellowship/Journal",
      summary: "Add MathILy / MathILy-Er (Ages 14–18, financial aid available).",
      status: "Pending"
    }
  ],
  curation: {}, // { [zenodoId]: { codeVerified: bool, curatorPick: bool, track: string } }
  customEntries: {
    freeFellowships: [],
    paidFellowships: [],
    publishingVenues: []
  }
};

let state = loadState();
let zenodoRecords = [];

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? { ...defaultState, ...JSON.parse(raw) } : structuredClone(defaultState);
  } catch {
    return structuredClone(defaultState);
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

// Tab switching
document.querySelectorAll("[data-admin-tab]").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("[data-admin-tab]").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(btn.dataset.adminTab).classList.add("active");
  });
});

// Requests logic
document.getElementById("new-request-form").addEventListener("submit", (e) => {
  e.preventDefault();
  state.requests.unshift({
    id: `req-${Date.now()}`,
    author: document.getElementById("req-author").value.trim(),
    type: document.getElementById("req-type").value,
    summary: document.getElementById("req-summary").value.trim(),
    status: "Pending"
  });
  saveState();
  e.target.reset();
  renderRequests();
});

document.getElementById("req-status-filter").addEventListener("change", renderRequests);

function setRequestStatus(id, status) {
  const target = state.requests.find((r) => r.id === id);
  if (target) {
    target.status = status;
    saveState();
    renderRequests();
  }
}

function renderRequests() {
  const filter = document.getElementById("req-status-filter").value;
  const list = state.requests.filter((r) => filter === "all" || r.status === filter);
  document.getElementById("requests-list").innerHTML = list
    .map(
      (r) => `
      <article class="card">
        <div class="badges">
          <span class="badge">${r.type}</span>
          <span class="badge">${r.status}</span>
        </div>
        <h3>${r.author}</h3>
        <p>${r.summary}</p>
        <div class="controls">
          <button type="button" onclick="setRequestStatus('${r.id}', 'Approved')">Approve</button>
          <button type="button" onclick="setRequestStatus('${r.id}', 'Declined')">Decline</button>
          <button type="button" onclick="setRequestStatus('${r.id}', 'Pending')">Mark Pending</button>
        </div>
      </article>`
    )
    .join("");
}

// Zenodo curation logic
async function loadCurationRecords() {
  const statusEl = document.getElementById("curation-status");
  try {
    const res = await fetch(`https://zenodo.org/api/records?communities=${COMMUNITY_SLUG}&size=50`);
    const data = await res.json();
    zenodoRecords = data.hits?.hits || [];
    statusEl.textContent = `Loaded ${zenodoRecords.length} community paper(s).`;
    renderCuration();
  } catch {
    statusEl.textContent = "Failed to fetch Zenodo community papers.";
  }
}

function updateCuration(id, field, value) {
  state.curation[id] = {
    codeVerified: false,
    curatorPick: false,
    track: "General",
    ...(state.curation[id] || {}),
    [field]: value
  };
  saveState();
}

function renderCuration() {
  document.getElementById("curation-list").innerHTML = zenodoRecords
    .map((rec) => {
      const c = state.curation[rec.id] || { codeVerified: false, curatorPick: false, track: "General" };
      return `
        <article class="card">
          <h3>${rec.metadata?.title || "Untitled"}</h3>
          <p><small>Zenodo ID: ${rec.id}</small></p>
          <div class="controls">
            <label>
              <input type="checkbox" ${c.codeVerified ? "checked" : ""}
                onchange="updateCuration('${rec.id}', 'codeVerified', this.checked)" />
              Code Verified
            </label>
            <label>
              <input type="checkbox" ${c.curatorPick ? "checked" : ""}
                onchange="updateCuration('${rec.id}', 'curatorPick', this.checked)" />
              Curator Pick
            </label>
            <input type="text" value="${c.track}" placeholder="Reading track"
              onchange="updateCuration('${rec.id}', 'track', this.value)" />
          </div>
        </article>`;
    })
    .join("");
}

// Directory entry builder
document.getElementById("add-entry-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const category = document.getElementById("entry-category").value;
  const entry = {
    name: document.getElementById("entry-name").value.trim(),
    minAge: parseInt(document.getElementById("entry-min-age").value, 10),
    maxAge: parseInt(document.getElementById("entry-max-age").value, 10),
    ageLabel: document.getElementById("entry-age-label").value.trim(),
    url: document.getElementById("entry-url").value.trim(),
    cost: document.getElementById("entry-meta").value.trim(),
    type: document.getElementById("entry-meta").value.trim(),
    region: "International",
    format: "See listing",
    financialAid: true,
    soloUnder18: true,
    notes: document.getElementById("entry-notes").value.trim()
  };
  state.customEntries[category].push(entry);
  saveState();
  e.target.reset();
  renderCustomEntriesPreview();
});

function renderCustomEntriesPreview() {
  const all = [
    ...state.customEntries.freeFellowships.map((x) => ({ ...x, cat: "Free Fellowship" })),
    ...state.customEntries.paidFellowships.map((x) => ({ ...x, cat: "Paid Fellowship" })),
    ...state.customEntries.publishingVenues.map((x) => ({ ...x, cat: "Publishing Venue" }))
  ];
  document.getElementById("admin-entries-preview").innerHTML = all
    .map(
      (item) => `
      <article class="card">
        <div class="badges"><span class="badge">${item.cat}</span><span class="badge">${item.ageLabel}</span></div>
        <h3>${item.name}</h3>
        <p>${item.notes}</p>
      </article>`
    )
    .join("");
}

// Backup / Restore
document.getElementById("export-state-btn").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "hsm-admin-state.json";
  a.click();
  URL.revokeObjectURL(url);
});

document.getElementById("import-state-file").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  state = JSON.parse(await file.text());
  saveState();
  renderRequests();
  renderCuration();
  renderCustomEntriesPreview();
});

document.getElementById("reset-state-btn").addEventListener("click", () => {
  state = structuredClone(defaultState);
  saveState();
  renderRequests();
  renderCuration();
  renderCustomEntriesPreview();
});

renderRequests();
renderCustomEntriesPreview();
loadCurationRecords();
