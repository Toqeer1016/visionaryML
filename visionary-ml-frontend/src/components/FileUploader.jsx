import React, { useState } from "react";
import { Button, Form, Alert, Table } from "react-bootstrap";
import axios from "axios";

export default function FileUploader({ setDatasetId, setTargetColumn }) {
  const [file, setFile] = useState(null);
  const [message, setMessage] = useState("");
  const [previewData, setPreviewData] = useState([]);
  const [columns, setColumns] = useState([]);
  const [targetColName, setTargetColName] = useState(null); // store last column

  const handleUpload = async () => {
    if (!file) return alert("Select a file first");

    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await axios.post("http://localhost:8000/upload", formData);

      setMessage("✅ Dataset uploaded successfully!");

      const preview = res.data.preview || [];
      setPreviewData(preview);

      const cols = preview.length > 0 ? Object.keys(preview[0]) : [];
      setColumns(cols);

      // Update parent state
      if (setDatasetId) setDatasetId(res.data.dataset_id);

      // ✅ Set last column as target column
      if (cols.length > 0) {
        const lastCol = cols[cols.length - 1];
        setTargetColName(lastCol);
        if (setTargetColumn) setTargetColumn(lastCol);
      }

    } catch (err) {
      console.error(err);
      setMessage("❌ Failed to upload dataset");
    }
  };

  return (
    <div>
      <h4>Upload Dataset</h4>
      <Form.Group>
        <Form.Control
          type="file"
          onChange={(e) => setFile(e.target.files[0])}
        />
      </Form.Group>
      <Button className="mt-2" onClick={handleUpload}>Upload</Button>
      {message && <Alert className="mt-2">{message}</Alert>}

      {/* Preview table */}
      {previewData.length > 0 && (
        <div className="mt-3">
          <h5>Preview (First 5 rows):</h5>
          <Table striped bordered hover size="sm">
            <thead>
              <tr>
                {columns.map((col, idx) => <th key={idx}>{col}</th>)}
              </tr>
            </thead>
            <tbody>
              {previewData.map((row, idx) => (
                <tr key={idx}>
                  {columns.map((col) => <td key={col}>{row[col]}</td>)}
                </tr>
              ))}
            </tbody>
          </Table>
          {targetColName && (
            <p><strong>Target column automatically set to:</strong> {targetColName}</p>
          )}
        </div>
      )}
    </div>
  );
}
