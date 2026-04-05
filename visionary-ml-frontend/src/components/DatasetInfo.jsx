import React, { useState } from "react";
import { Card, Table, Button, Spinner } from "react-bootstrap";
import axios from "axios";

export default function DatasetInfo() {
  const [dataset, setDataset] = useState(null);
  const [loading, setLoading] = useState(false);
  const [expandedCols, setExpandedCols] = useState({}); // track expanded mapping

  const fetchInfo = async () => {
    setLoading(true);
    try {
      const res = await axios.get("http://localhost:8000/info");
      setDataset(res.data);
    } catch (err) {
      console.error("Failed to fetch dataset info:", err);
      alert("Error fetching dataset info. Make sure dataset is uploaded.");
    } finally {
      setLoading(false);
    }
  };

  const toggleExpand = (col) => {
    setExpandedCols((prev) => ({ ...prev, [col]: !prev[col] }));
  };

  return (
    <Card className="my-3">
      <Card.Body>
        <Button onClick={fetchInfo} disabled={loading}>
          {loading ? <Spinner animation="border" size="sm" /> : "📊 Show Dataset Info"}
        </Button>

        {dataset && (
          <>
            <h5 className="mt-3">Dataset Info:</h5>
            <p><strong>Rows:</strong> {dataset.shape?.[0] ?? "-"}</p>
            <p><strong>Columns:</strong> {dataset.shape?.[1] ?? "-"}</p>

            <h6>Columns Summary:</h6>
            <Table striped bordered hover size="sm">
              <thead>
                <tr>
                  <th>Column</th>
                  <th>Original Type</th>
               
                  <th>Unique Count</th>
                  <th>Null Count</th>
                 
                </tr>
              </thead>
              <tbody>
  {dataset.columns?.map((col, idx) => {
    // Access nested dtypes properly
    const originalType = dataset.dtypes?.before_encoding?.[col] || "-";
    const encodedType = dataset.dtypes?.after_encoding?.[col] || "-";

    const encoded = dataset.encoded_info?.[col] || {};
    const unique = dataset.unique_counts?.[col] ?? "-";
    const nullCount = dataset.null_counts?.[col] ?? "-";
    const mapping = encoded?.mapping || null;

    let mappingEntries = [];
    if (mapping) {
      const entries = Object.entries(mapping);
      const isExpanded = expandedCols[col];
      mappingEntries = isExpanded ? entries : entries.slice(0, 5);
    }

    return (
      <tr key={idx}>
        <td>{col}</td>
        <td>{originalType}</td>
     
        <td>{unique}</td>
         <td>{nullCount}</td>
     
      </tr>
    );
  })}
</tbody>

            </Table>
          </>
        )}
      </Card.Body>
    </Card>
  );
}
