import React, { useState, useEffect } from "react";
import axios from "axios";
import "bootstrap/dist/css/bootstrap.min.css";

export default function PlotViewer() {
  const [columns, setColumns] = useState([]);
  const [shape, setShape] = useState(null);
  const [target, setTarget] = useState("");
  const [taskType, setTaskType] = useState(null);
  const [imageUrl, setImageUrl] = useState("");
  const [encodedInfo, setEncodedInfo] = useState({}); // label encoding mapping

  useEffect(() => {
    fetchDatasetInfo();
  }, []);

  const fetchDatasetInfo = async () => {
    try {
      const res = await axios.get("http://localhost:8000/info");
      setColumns(res.data.columns);
      setShape(res.data.shape);
      setEncodedInfo(res.data.encoded_info || {}); // backend se label mapping
    } catch (err) {
      console.error("Failed to fetch dataset info", err);
    }
  };

  const detectTask = async (selectedTarget) => {
    if (!selectedTarget) {
      setTaskType("unsupervised");
      return;
    }
    try {
      const res = await axios.get("http://localhost:8000/info");
      const encoded = res.data.encoded_info[selectedTarget];
      if (encoded.original_type === "numeric") {
        setTaskType("regression");
      } else if (encoded.original_type === "categorical") {
        setTaskType("classification");
      }
    } catch (err) {
      console.error("Task detection failed", err);
    }
  };

  const getPlot = async (plotType) => {
    try {
      const url = target
        ? `http://localhost:8000/plot/${plotType}?target=${target}`
        : `http://localhost:8000/plot/${plotType}`;

      const res = await axios.get(url, { responseType: "arraybuffer" });
      const blob = new Blob([res.data], { type: "image/png" });
      const imgUrl = URL.createObjectURL(blob);
      setImageUrl(imgUrl);
    } catch (err) {
      console.error("Error fetching plot", err);
    }
  };

  return (
    <div className="container mt-4">
      <h3 className="mb-3">📊 Dataset Visualizer</h3>

      <div className="alert alert-info">
        <b>Why select Target Column?</b>
        <ul>
          <li><b>Regression:</b> Select numeric target (salary, marks) → system predicts numbers.</li>
          <li><b>Classification:</b> Select categorical target (spam/ham, pass/fail) → system predicts categories.</li>
          <li><b>Unsupervised:</b> Leave empty → system finds hidden patterns without target.</li>
        </ul>
      </div>

      <div className="mb-3">
        <label className="form-label">🎯 Select Target Column (optional):</label>
        <select
          className="form-select"
          value={target}
          onChange={(e) => {
            setTarget(e.target.value);
            detectTask(e.target.value);
          }}
        >
          <option value="">None (Unsupervised)</option>
          {columns.map((col) => (
            <option key={col} value={col}>
              {col}
            </option>
          ))}
        </select>
      </div>

      {/* Label Encoding Mapping Table */}
      {target && encodedInfo[target] && encodedInfo[target].mapping && (
  <div className="mt-4">
    <h6 className="mb-2">🔑 Encoding for <b>{target}</b>:</h6>
    <div className="d-flex flex-wrap gap-2">
      {Object.entries(encodedInfo[target].mapping).map(([cls, code]) => (
        <span key={code} className="badge bg-secondary p-2">
          {code} → {cls}
        </span>
      ))}
    </div>
  </div>
)}

      {taskType && (
        <div className="mt-4">
          <h5>
            Detected Problem:{" "}
            <span className="text-primary text-capitalize">{taskType}</span>
          </h5>
          <p>👉 Based on this, you can generate these plots:</p>

          {taskType === "regression" && (
            <div className="d-flex gap-2 flex-wrap">
              <button className="btn btn-outline-primary" onClick={() => getPlot("correlation")}>
                Correlation Heatmap
              </button>
              <button className="btn btn-outline-primary" onClick={() => getPlot("histogram")}>
                Target Histogram
              </button>
              <button className="btn btn-outline-primary" onClick={() => getPlot("scatter")}>
                Scatter vs Features
              </button>
            </div>
          )}

          {taskType === "classification" && (
            <div className="d-flex gap-2 flex-wrap">
              <button className="btn btn-outline-success" onClick={() => getPlot("correlation")}>
                Correlation Heatmap
              </button>
              <button className="btn btn-outline-success" onClick={() => getPlot("pie")}>
                Class Distribution
              </button>
              <button className="btn btn-outline-success" onClick={() => getPlot("box")}>
                Boxplot vs Features
              </button>
            </div>
          )}

          {taskType === "unsupervised" && (
            <div className="d-flex gap-2 flex-wrap">
              <button className="btn btn-outline-warning" onClick={() => getPlot("correlation")}>
                Correlation Heatmap
              </button>
              <button className="btn btn-outline-warning" onClick={() => getPlot("histogram")}>
                Numeric Histograms
              </button>
              <button className="btn btn-outline-warning" onClick={() => getPlot("scatter")}>
                PCA Scatter Plot
              </button>
            </div>
          )}
        </div>
      )}

      {imageUrl && (
        <div className="mt-4">
          <h5>🖼 Selected Plot:</h5>
          <img src={imageUrl} alt="Plot" className="img-fluid rounded shadow" />
        </div>
      )}
    </div>
  );
}
