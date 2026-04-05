import React, { useState } from "react";
import axios from "axios";
import { Container, Row, Col, Form, Button, Card, Table, Spinner } from "react-bootstrap";

export default function TrainAndPredict() {
  const [target, setTarget] = useState("");
  const [algorithm, setAlgorithm] = useState("");
  const [metrics, setMetrics] = useState(null);
  const [problemType, setProblemType] = useState("");
  const [loading, setLoading] = useState(false);
  const [plots, setPlots] = useState(null);

  const handleTrain = async () => {
    try {
      setLoading(true);
      setMetrics(null);
      setPlots(null);

      const res = await axios.post("http://localhost:8000/train", {
        target_column: target,
        algorithm: algorithm,
        test_size: 0.2,
        random_state: 42,
        unsupervised_n_clusters: 3
      });

      setMetrics(res.data.metrics);
      setProblemType(res.data.problem_type);
    } catch (err) {
      alert("Training error: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handlePredict = async () => {
    try {
      setLoading(true);
      const res = await axios.post("http://localhost:8000/predict");
      setPlots(res.data.plots);
    } catch (err) {
      alert("Prediction error: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Container className="mt-4">
      <Row>
        <Col md={6}>
          <Card className="p-3 shadow-sm">
            <h4>Train Model</h4>
            <Form>
              <Form.Group>
                <Form.Label>Target Column</Form.Label>
                <Form.Control
                  type="text"
                  placeholder="Enter target column"
                  value={target}
                  onChange={(e) => setTarget(e.target.value)}
                />
              </Form.Group>

              <Form.Group className="mt-2">
                <Form.Label>Algorithm</Form.Label>
                <Form.Control
                  type="text"
                  placeholder="e.g. RandomForestClassifier"
                  value={algorithm}
                  onChange={(e) => setAlgorithm(e.target.value)}
                />
              </Form.Group>

              <Button
                variant="primary"
                className="mt-3"
                onClick={handleTrain}
                disabled={loading}
              >
                {loading ? <Spinner animation="border" size="sm" /> : "Train"}
              </Button>
            </Form>
          </Card>
        </Col>

        <Col md={6}>
          {metrics && (
            <Card className="p-3 shadow-sm">
              <h4>Training Results ({problemType})</h4>
              <Table bordered striped>
                <thead>
                  <tr>
                    <th>Metric</th>
                    <th>Value</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(metrics).map(([k, v]) => (
                    <tr key={k}>
                      <td>{k}</td>
                      <td>{v.toFixed(4)}</td>
                    </tr>
                  ))}
                </tbody>
              </Table>
              <Button
                variant="success"
                onClick={handlePredict}
                disabled={loading}
              >
                {loading ? <Spinner animation="border" size="sm" /> : "View Predictions"}
              </Button>
            </Card>
          )}
        </Col>
      </Row>

      {plots && (
        <Row className="mt-4">
          <Col>
            <Card className="p-3 shadow-sm">
              <h4>Prediction Plots</h4>
              {Object.entries(plots).map(([name, img]) => (
                <div key={name} className="mb-3">
                  <h6>{name}</h6>
                  <img
                    src={`data:image/png;base64,${img}`}
                    alt={name}
                    style={{ maxWidth: "100%" }}
                  />
                </div>
              ))}
            </Card>
          </Col>
        </Row>
      )}
    </Container>
  );
}
