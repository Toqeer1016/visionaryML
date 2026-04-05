import React, { useEffect, useState } from "react";
import axios from "axios";
import { Card, Spinner, Table, Tabs, Tab, Button } from "react-bootstrap";

const PreprocessingInfo = () => {
  const [summary, setSummary] = useState(null);
  const [rawPreview, setRawPreview] = useState([]);
  const [processedPreview, setProcessedPreview] = useState([]);
  const [loading, setLoading] = useState(false);

  // UI state
  const [showAllSummary, setShowAllSummary] = useState(false);
  const [showAllRaw, setShowAllRaw] = useState(false);
  const [showAllProcessed, setShowAllProcessed] = useState(false);

  const fetchPreprocessing = async () => {
    try {
      setLoading(true);
      const res = await axios.post("http://localhost:8000/preprocess");

      setSummary(res.data.preprocessing_summary || {});
      setRawPreview(res.data.raw_encoded_preview || []);
      setProcessedPreview(res.data.processed_preview || []);
    } catch (error) {
      console.error("Error fetching preprocessing info:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPreprocessing();
  }, []);

  // Convert summary object into array for slicing
  const summaryEntries = summary ? Object.entries(summary) : [];
  const summaryToShow = showAllSummary
    ? summaryEntries
    : summaryEntries.slice(0, 10);

  const rawToShow = showAllRaw ? rawPreview : rawPreview.slice(0, 5);
  const processedToShow = showAllProcessed
    ? processedPreview
    : processedPreview.slice(0, 5);

  return (
    <Card className="mt-4 shadow-sm">
      <Card.Body>
        <h4 className="mb-3">🔧 Preprocessing Summary + Processed Dataset preview</h4>

        {loading && <Spinner animation="border" />}

        {!loading && summaryEntries.length > 0 && (
          <>
            <Table striped bordered hover responsive>
              <thead className="table-dark">
                <tr>
                  <th>Column</th>
                  <th>Applied Techniques</th>
                </tr>
              </thead>
              <tbody>
                {summaryToShow.map(([col, steps]) => (
                  <tr key={col}>
                    <td>{col}</td>
                    <td>{steps}</td>
                  </tr>
                ))}
              </tbody>
            </Table>

            {summaryEntries.length > 10 && (
              <div className="text-center mb-3">
                <Button
                  variant="link"
                  onClick={() => setShowAllSummary(!showAllSummary)}
                >
                  {showAllSummary
                    ? "Show Less Columns"
                    : `Show More (+${summaryEntries.length - 10})`}
                </Button>
              </div>
            )}
          </>
        )}

        {!loading && (rawPreview.length > 0 || processedPreview.length > 0) && (
          <>
            <h5 className="mt-4">📊 Dataset Previews</h5>
            <Tabs defaultActiveKey="processed" className="mb-3">
              {/* Raw Encoded Dataset */}
              <Tab eventKey="raw" title="Raw Encoded Preview">
                {rawToShow.length > 0 ? (
                  <>
                    <Table striped bordered hover responsive size="sm">
                      <thead className="table-light">
                        <tr>
                          {Object.keys(rawPreview[0]).map((col) => (
                            <th key={col}>{col}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {rawToShow.map((row, idx) => (
                          <tr key={idx}>
                            {Object.values(row).map((val, i) => (
                              <td key={i}>{val}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </Table>

                    {rawPreview.length > 5 && (
                      <div className="text-center mb-3">
                        <Button
                          variant="link"
                          onClick={() => setShowAllRaw(!showAllRaw)}
                        >
                          {showAllRaw
                            ? "Show Less Rows"
                            : `Show More (+${rawPreview.length - 5})`}
                        </Button>
                      </div>
                    )}
                  </>
                ) : (
                  <p>No raw encoded preview available.</p>
                )}
              </Tab>

              {/* Processed Dataset */}
              <Tab eventKey="processed" title="Processed Dataset Preview">
                {processedToShow.length > 0 ? (
                  <>
                    <Table striped bordered hover responsive size="sm">
                      <thead className="table-light">
                        <tr>
                          {Object.keys(processedPreview[0]).map((col) => (
                            <th key={col}>{col}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {processedToShow.map((row, idx) => (
                          <tr key={idx}>
                            {Object.values(row).map((val, i) => (
                              <td key={i}>{val}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </Table>

                    {processedPreview.length > 5 && (
                      <div className="text-center mb-3">
                        <Button
                          variant="link"
                          onClick={() => setShowAllProcessed(!showAllProcessed)}
                        >
                          {showAllProcessed
                            ? "Show Less Rows"
                            : `Show More (+${processedPreview.length - 5})`}
                        </Button>
                      </div>
                    )}
                  </>
                ) : (
                  <p>No processed dataset preview available.</p>
                )}
              </Tab>
            </Tabs>
          </>
        )}
      </Card.Body>
    </Card>
  );
};

export default PreprocessingInfo;
