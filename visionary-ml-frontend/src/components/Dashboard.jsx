import React, { useState } from "react";
import { Container, Row, Col, Nav } from "react-bootstrap";
import FileUploader from "./FileUploader";  // renamed UploadDataset
import Train from "./Training";
import DatasetInfo from "./DatasetInfo";
import DatasetCharts from "./DatasetCharts";
import Preprocess from "./Preprocess"; 
import Predictions from "./predictions";

export default function Dashboard() {
  const [activeModule, setActiveModule] = useState("upload");
  const [datasetId, setDatasetId] = useState(null);
  const [targetColumn, setTargetColumn] = useState(null);

  const renderModule = () => {
    switch (activeModule) {
      case "upload":
        return (
          <FileUploader
            setDatasetId={setDatasetId}
            setTargetColumn={setTargetColumn}
          />
        );

      case "info":
        return <DatasetInfo datasetId={datasetId} />;

      case "visualization":
        return <DatasetCharts datasetId={datasetId} />;

      case "preprocess":
        return <Preprocess datasetId={datasetId} />;
 
      case "training":
        return <Train datasetId={datasetId} />;
      case "predictions":
        return <Predictions />

      default:
        return (
          <FileUploader
            setDatasetId={setDatasetId}
            setTargetColumn={setTargetColumn}
          />
        );
    }
  };

  return (
    <Container fluid>
      <Row>
        {/* Sidebar */}
        <Col md={2} className="bg-light vh-100 p-3">
          <h4>VisionaryML</h4>
          <h5>Dashboard</h5>
          <Nav className="flex-column">
            <Nav.Link onClick={() => setActiveModule("upload")}>
              📂 Upload Dataset
            </Nav.Link>
            <Nav.Link onClick={() => setActiveModule("info")}>
              ℹ️ Dataset Info
            </Nav.Link>
            <Nav.Link onClick={() => setActiveModule("visualization")}>
              📊 Visualizations
            </Nav.Link>
            <Nav.Link onClick={() => setActiveModule("preprocess")}>
              🔧 Preprocessing
            </Nav.Link>
            <Nav.Link onClick={() => setActiveModule("training")}>
              🧪 Training
            </Nav.Link>
            <Nav.Link onClick={() => setActiveModule("predictions")}>
              🤖 Predictions
            </Nav.Link>
          </Nav>
        </Col>

        {/* Content Area */}
        <Col md={10} className="p-4">
          {renderModule()}
        </Col>
      </Row>
    </Container>
  );
}
