const API_BASE = "http://localhost:8000";

async function safeFetch(url, opts = {}) {
  const res = await fetch(API_BASE + url, opts);
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`Invalid JSON from ${url}: ${text}`);
  }
}

export async function uploadFile(file) {
  const fd = new FormData();
  fd.append("file", file);
  return safeFetch("/upload", { method: "POST", body: fd });
}

export async function datasetInfo(datasetId) {
  return safeFetch(`/dataset/${datasetId}/info`);
}

export async function analyzeDataset(datasetId, targetColumn = null) {
  const q = targetColumn ? `?target_column=${encodeURIComponent(targetColumn)}` : "";
  return safeFetch(`/analyze/${datasetId}${q}`);
}

export async function preprocess(datasetId, targetColumn = null) {
  const body = targetColumn ? null : null;
  // endpoint accepts path param and optional query args; we'll call POST /preprocess/{dataset_id}?target_column=...
  const url = targetColumn
    ? `/preprocess/${datasetId}?target_column=${encodeURIComponent(targetColumn)}`
    : `/preprocess/${datasetId}`;
  return safeFetch(url, { method: "POST" });
}

export async function train(reqBody) {
  return safeFetch("/train", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(reqBody),
  });
}

export async function compare(reqBody) {
  return safeFetch("/compare", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(reqBody),
  });
}
