import React from "react";
import { Table } from "react-bootstrap";

export default function DataPreview({ dataset }) {
  if (!dataset) return null;

  return (
    <>
      <h5>Preview (first 5 rows):</h5>
      <Table striped bordered hover>
        <thead>
          <tr>
            {dataset.columns_list.map(col => <th key={col}>{col}</th>)}
          </tr>
        </thead>
        <tbody>
          {dataset.preview.map((row, idx) => (
            <tr key={idx}>
              {dataset.columns_list.map(col => <td key={col}>{row[col]}</td>)}
            </tr>
          ))}
        </tbody>
      </Table>
    </>
  );
}
