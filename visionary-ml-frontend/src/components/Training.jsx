import React, { useState, useEffect } from "react";
import axios from "axios";
import { Card, Spinner, Table, Button, Alert } from "react-bootstrap";

const Train = () => {
  const [columns, setColumns] = useState([]);
  const [selectedColumn, setSelectedColumn] = useState("");
  const [trainingResults, setTrainingResults] = useState(null);
  const [loading, setLoading] = useState(false);

  // Fetch columns from dataset info
  const fetchColumns = async () => {
    try {
      const res = await axios.get("http://localhost:8000/info");
      setColumns(res.data.columns || []);
    } catch (err) {
      console.error("Error fetching dataset info:", err);
    }
  };

  useEffect(() => {
    fetchColumns();
  }, []);

  // Run training on backend
  const handleTrain = async () => {
    try {
      setLoading(true);
      setTrainingResults(null);

      const res = await axios.post("http://localhost:8000/train", {
        target_column: selectedColumn || undefined,
        test_size: 0.2, // default
        random_state: 42
      });

      setTrainingResults(res.data);
    } catch (err) {
      console.error("Error during training:", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="mt-4 shadow-sm">
      <Card.Body>
        <h4 className="mb-3">🧪 Model Training</h4>

        {/* Target Column Selection */}
        <div className="mb-3">
          <label className="form-label">
            Select Target Column (leave blank for unsupervised)
          </label>
          <select
            className="form-select"
            value={selectedColumn}
            onChange={(e) => setSelectedColumn(e.target.value)}
          >
            <option value="">-- None (Unsupervised) --</option>
            {columns.map((col) => (
              <option key={col} value={col}>{col}</option>
            ))}
          </select>
          <Button
            className="mt-2"
            onClick={handleTrain}
            disabled={loading || columns.length === 0}
          >
            {loading ? "Training..." : "Start Training"}
          </Button>
        </div>

        {/* Training Results */}
        {trainingResults && (
          <div className="mt-4">
            {/* Problem info */}
            <Alert variant="info">
              <strong>Problem Type:</strong> {trainingResults.problem_type} <br />
              <strong>Train Size:</strong> {trainingResults.dataset_split.train_rows} samples <br />
              <strong>Test Size:</strong> {trainingResults.dataset_split.test_rows} samples <br />
              <strong>Test Ratio:</strong> {trainingResults.dataset_split.test_size}
            </Alert>

            {/* Metrics per algorithm */}
            <h5>📊 Metrics (per algorithm):</h5>
            {Object.entries(trainingResults.results).map(([algo, result]) => (
              <div key={algo} className="mb-4">
                <h6>{algo}</h6>
                <Table striped bordered hover size="sm">
                  <thead className="table-dark">
                    <tr>
                      <th>Metric</th>
                      <th>Train</th>
                      <th>Test</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.keys(result.train_metrics).map((metric) => (
                      <tr key={metric}>
                        <td>{metric}</td>
                        <td>{result.train_metrics[metric].toFixed(4)}</td>
                        <td>{result.test_metrics[metric].toFixed(4)}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            ))}

            {/* Actual vs Predicted */}
            <h5>🔍 Actual vs Predicted (sample):</h5>
            {Object.entries(trainingResults.comparisons).map(([algo, rows]) => (
              <div key={algo} className="mb-4">
                <h6>{algo}</h6>
                <Table striped bordered hover size="sm">
                  <thead>
                    <tr>
                      <th>Actual</th>
                      <th>Predicted</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row, i) => (
                      <tr key={i}>
                        <td>{row.actual}</td>
                        <td>{row.predicted}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            ))}
          </div>
        )}

        {loading && <Spinner animation="border" />}
      </Card.Body>
    </Card>
  );
};

export default Train;
