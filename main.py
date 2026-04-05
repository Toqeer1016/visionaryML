"""
AutoML FastAPI – Phase 3 (Model Comparison / Leaderboard)
-------------------------------------------------------
New in Phase 3:
  • POST /compare  → runs all suggested algorithms for the detected problem type
                      and returns a ranked leaderboard of metrics.
  • Keeps training helpers from Phase 2 and reuses them for per-algorithm evaluation.
  • No image generation in this phase (metrics only) — lightweight and fast.

Endpoints included:
  - POST /upload
  - GET  /analyze/{dataset_id}
  - POST /preprocess/{dataset_id}
  - POST /train
  - POST /compare  <-- new: trains multiple suggested algorithms and returns leaderboard

Run locally:
  uvicorn main:app --reload --port 8000

Notes:
  • The compare endpoint trains each suggested algorithm using the same train/test split
    and returns aggregated metrics so you can display a leaderboard on the frontend.
  • For unsupervised algorithms the returned "score" field is algorithm-specific:
      - KMeans: cluster_counts + inertia
      - PCA: explained_variance_ratio (sum of first 3 components)
      - DBSCAN: cluster_counts (including -1 noise cluster)
"""

from __future__ import annotations
from fastapi.responses import StreamingResponse
import io
import uuid
import time
from typing import Any, Dict, List, Optional, Tuple
import matplotlib.pyplot as plt
import matplotlib
matplotlib.use("Agg") 
import seaborn as sns
from io import BytesIO
import numpy as np
import pandas as pd
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sklearn.preprocessing import LabelEncoder
# sklearn imports used for training/eval
from sklearn.model_selection import train_test_split
from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    r2_score,
    mean_squared_error,
    mean_absolute_error,
    confusion_matrix
)
from sklearn.linear_model import LogisticRegression, LinearRegression
from sklearn.ensemble import RandomForestClassifier, RandomForestRegressor
from sklearn.svm import SVC, SVR
from sklearn.cluster import KMeans, DBSCAN
from sklearn.decomposition import PCA
from fastapi import Query
# optional xgboost
try:
    from xgboost import XGBRegressor
    _HAS_XGBOOST = True
except Exception:
    _HAS_XGBOOST = False
from sklearn.preprocessing import StandardScaler, MinMaxScaler

# -----------------------
# App setup + CORS
# -----------------------
app = FastAPI(title="VisionaryML", version="0.3.0", description="Phase 3: Model Comparison + Leaderboard")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # tighten in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# -----------------------
# In-memory dataset store
# -----------------------
DATASETS: dict[str, pd.DataFrame] = {}
MAX_FILE_SIZE_MB = 50
SUPPORTED_EXTS = {".csv", ".xlsx", ".xls"}


# -----------------------
# Simple data models
# -----------------------
class TrainRequest(BaseModel):
    dataset_id: Optional[str] = None  # optional now
    target_column: Optional[str] = None
    algorithm: Optional[str] = None
    test_size: float = 0.3
    random_state: int = 42
    unsupervised_n_clusters: int = 3



class CompareRequest(BaseModel):
    dataset_id: str
    target_column: Optional[str] = None
    test_size: float = 0.2
    random_state: int = 42
    unsupervised_n_clusters: int = 3


# -----------------------
# Basic health
# -----------------------
@app.get("/health")
def health() -> Dict[str, str]:
    return {"status": "ok"}


# -----------------------
# Helpers (file read + analysis)
# -----------------------

def _ext_of(name: str) -> str:
    name = name.lower().strip()
    for ext in SUPPORTED_EXTS:
        if name.endswith(ext):
            return ext
    return ""


def _read_dataframe(filename: str, contents: bytes) -> pd.DataFrame:
    ext = _ext_of(filename)
    if not ext:
        raise HTTPException(status_code=400, detail="Unsupported file type. Please upload .csv or .xlsx/.xls")

    try:
        if ext == ".csv":
            try:
                return pd.read_csv(io.BytesIO(contents))
            except UnicodeDecodeError:
                return pd.read_csv(io.BytesIO(contents), encoding="latin-1")
        else:  # Excel
            return pd.read_excel(io.BytesIO(contents), engine="openpyxl")
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Failed to parse file: {e}")


 

 


 

 

# -----------------------
# Routes (upload / analyze / preprocess)
# -----------------------
 

MAX_FILE_SIZE_MB = 50
DATASETS = {}

# ------------------ Upload Endpoint ------------------
# ------------------ Upload Endpoint ------------------
@app.post("/upload")
async def upload_dataset(file: UploadFile = File(...)) -> Dict[str, Any]:
    raw = await file.read()
    size_mb = len(raw) / (1024 * 1024)
    if size_mb > MAX_FILE_SIZE_MB:
        raise HTTPException(status_code=413, detail=f"File too large: {size_mb:.2f} MB (limit {MAX_FILE_SIZE_MB} MB)")

    # Read original dataframe
    df = _read_dataframe(file.filename, raw)

    # Save original dtypes BEFORE encoding
    original_dtypes = df.dtypes.astype(str).to_dict()
    app.state.original_dtypes = original_dtypes  

    # Make a copy for encoding
    df_copy = df.copy()
    encoded_info = {}
    encoded_mappings = {}

    for col in df_copy.columns:
        if df_copy[col].dtype == "object":
            le = LabelEncoder()
            df_copy[col] = le.fit_transform(df_copy[col].astype(str))
            mapping = {str(cls): int(code) for code, cls in enumerate(le.classes_)}
            encoded_info[col] = {
                "original_type": "categorical",
                "encoded_column": col,
                "num_classes": len(le.classes_),
                "mapping": mapping
            }
            encoded_mappings[col] = mapping
        else:
            encoded_info[col] = {
                "original_type": "numeric",
                "encoded_column": None
            }

    dataset_id = str(uuid.uuid4())
    DATASETS[dataset_id] = df_copy
    app.state.df = df                      # store original df
    app.state.df_encoded = df_copy         # store encoded df
    app.state.encoded_info = encoded_info  # store encoding info
    app.state.encoded_mappings = encoded_mappings

    return {
        "dataset_id": dataset_id,
        "filename": file.filename,
        "rows": df.shape[0],
        "columns": df.shape[1],
        "columns_list": df.columns.tolist(),
        "column_types": original_dtypes,  # return original types
        "preview": df.head(5).to_dict(orient="records"),
        "encoded_info": encoded_info
    }


# ------------------ Info Endpoint ------------------
@app.get("/info")
def dataset_info():
    df_encoded = getattr(app.state, "df_encoded", None)
    encoded_info = getattr(app.state, "encoded_info", None)
    original_dtypes = getattr(app.state, "original_dtypes", None)

    if df_encoded is None or encoded_info is None or original_dtypes is None:
        raise HTTPException(status_code=404, detail="No dataset uploaded")

    info = {
        "columns": df_encoded.columns.tolist(),
        "shape": df_encoded.shape,
        "dtypes": {
            "before_encoding": original_dtypes,
            "after_encoding": df_encoded.dtypes.astype(str).to_dict()
        },
        "unique_counts": df_encoded.nunique().to_dict(),
        "null_counts": df_encoded.isnull().sum().to_dict(),
        "encoded_info": encoded_info
    }
    return info

# ------------------ Plot Endpoint ------------------
 


# ------------------- Plot Endpoint -------------------
@app.get("/plot/{plot_type}")
def generate_plot(plot_type: str, target: str = None):
    df = getattr(app.state, "df_encoded", None)
    if df is None:
        raise HTTPException(status_code=404, detail="No dataset uploaded")

    numeric_df = df.select_dtypes(include=["number"])
    buf = BytesIO()

    # -------- Common plot: Correlation heatmap --------
    if plot_type == "correlation":
        corr = numeric_df.corr()
        size = max(8, len(corr.columns) * 0.8)
        plt.figure(figsize=(size, size))
        sns.heatmap(corr, annot=True, cmap="coolwarm", fmt=".2f")
        plt.tight_layout()

    # -------- Regression: histogram --------
    elif plot_type == "histogram" and target:
        plt.figure(figsize=(8, 6))
        sns.histplot(df[target], kde=True)
        plt.title(f"Distribution of {target}")

    # -------- Regression: scatter --------
    elif plot_type == "scatter" and target:
        numeric_cols = [c for c in numeric_df.columns if c != target]
        if not numeric_cols:
            raise HTTPException(status_code=400, detail="No numeric features to plot scatter")

        ncols = 3  # ek row me 3 plots
        nrows = int(np.ceil(len(numeric_cols) / ncols))

        fig, axes = plt.subplots(nrows=nrows, ncols=ncols, figsize=(12, 4 * nrows))
        axes = axes.flatten()  # flatten for easy indexing

        for i, col in enumerate(numeric_cols):
            sns.scatterplot(x=df[col], y=df[target], ax=axes[i])
            axes[i].set_title(f"{col} vs {target}")

        # Agar plots kam ho rows*cols se, baaki axes hata do
        for j in range(i + 1, len(axes)):
            fig.delaxes(axes[j])

        plt.tight_layout()


    # -------- Classification: pie/count --------
    elif plot_type == "pie" and target:
        plt.figure(figsize=(8, 6))
        if df[target].nunique() <= 16:
            df[target].value_counts().plot.pie(autopct="%1.1f%%")
            plt.ylabel("")
        else:
            sns.countplot(x=target, data=df)
            plt.xticks(rotation=45)
        plt.title(f"Class distribution of {target}")

    # -------- Classification: boxplot --------
    elif plot_type == "box" and target:
        numeric_cols = numeric_df.columns
        if len(numeric_cols) == 0:
            raise HTTPException(status_code=400, detail="No numeric features for boxplot")
        plt.figure(figsize=(8, 6))
        sns.boxplot(x=target, y=numeric_cols[0], data=df)
        plt.title(f"{numeric_cols[0]} vs {target}")

    # -------- Unsupervised: histogram of all numeric --------
    elif plot_type == "histogram" and not target:
        df[numeric_df.columns].hist(figsize=(10, 8))

    # -------- Unsupervised: PCA scatter --------
    elif plot_type == "scatter" and not target:
        if len(numeric_df.columns) > 1:
            pca = PCA(n_components=2)
            pca_result = pca.fit_transform(df[numeric_df.columns].dropna())
            plt.figure(figsize=(8, 6))
            plt.scatter(pca_result[:, 0], pca_result[:, 1], alpha=0.7)
            plt.xlabel("PCA1")
            plt.ylabel("PCA2")
            plt.title("PCA Scatter Plot (Unsupervised)")

    else:
        raise HTTPException(status_code=400, detail="Invalid plot type or missing target")

    # Send as PNG
    plt.savefig(buf, format="png", bbox_inches="tight")
    plt.close("all")
    buf.seek(0)
    return StreamingResponse(buf, media_type="image/png")


 
 

@app.post("/preprocess")
def preprocess_dataset() -> Dict[str, Any]:
    df_encoded = getattr(app.state, "df_encoded", None)
    df_original = getattr(app.state, "df", None)
    if df_encoded is None or df_original is None:
        raise HTTPException(status_code=404, detail="No dataset uploaded")

    summary = {}
    df_pre_scaled = df_encoded.copy()
    df_processed = df_encoded.copy()

    # 1. Handle Missing Values
    null_counts = df_encoded.isnull().sum()
    for col in df_encoded.columns:
        if null_counts[col] > 0:
            if df_encoded[col].dtype in ["int64", "float64"]:
                df_processed[col].fillna(df_encoded[col].median(), inplace=True)
                summary[col] = f"Filled {null_counts[col]} null values with median"
            else:
                mode_val = df_encoded[col].mode()[0]
                df_processed[col].fillna(mode_val, inplace=True)
                summary[col] = f"Filled {null_counts[col]} null values with mode={mode_val}"
        else:
            summary[col] = "No missing values"

    # 2. Scale Numeric Features
    numeric_cols = df_processed.select_dtypes(include=["int64", "float64"]).columns
    if len(numeric_cols) > 0:
        scaler = StandardScaler()
        df_processed[numeric_cols] = scaler.fit_transform(df_processed[numeric_cols])
        for col in numeric_cols:
            summary[col] += " | StandardScaler applied"
    else:
        summary["scaling"] = "No numeric features to scale"

    # 3. Handle Outliers (IQR rule)
    for col in numeric_cols:
        Q1 = df_processed[col].quantile(0.25)
        Q3 = df_processed[col].quantile(0.75)
        IQR = Q3 - Q1
        lower = Q1 - 1.5 * IQR
        upper = Q3 + 1.5 * IQR
        outliers = ((df_processed[col] < lower) | (df_processed[col] > upper)).sum()
        if outliers > 0:
            summary[col] += f" | {outliers} outliers capped"
            df_processed[col] = np.where(df_processed[col] < lower, lower,
                                         np.where(df_processed[col] > upper, upper, df_processed[col]))
        else:
            summary[col] += " | No outliers detected"

    # Save processed dataset in app state
    app.state.df_preprocessed = df_processed

    return {
        "raw_encoded_preview": df_pre_scaled.head(10).to_dict(orient="records"),
        "processed_preview": df_processed.head(10).to_dict(orient="records"),
        "rows": df_processed.shape[0],
        "columns": df_processed.shape[1],
        "preprocessing_summary": summary,
        "note": "Encoding → Scaling/Outlier/Missing applied. Raw encoded vs Preprocessed both provided."
    }

from xgboost import XGBClassifier, XGBRegressor# --------------------- Train Model ---------------------
# ---------- Pydantic model to read JSON body ----------
class TrainRequest(BaseModel):
    target: str = None
    algorithm: str

# ---------- Train Endpoint ----------
from fastapi import Body
from pydantic import BaseModel
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score, r2_score, mean_squared_error
from sklearn.linear_model import LogisticRegression, LinearRegression
from sklearn.ensemble import RandomForestClassifier, RandomForestRegressor
from sklearn.svm import SVC, SVR
from sklearn.cluster import KMeans, DBSCAN
from sklearn.preprocessing import LabelEncoder
import numpy as np
import pandas as pd

class TrainRequest(BaseModel):
    dataset_id: str = None  # optional now
    target_column: str = None
    algorithm: str = None
    test_size: float = 0.3
    random_state: int = 42
    unsupervised_n_clusters: int = 3

@app.post("/train")
def train_model(request: TrainRequest = Body(...)):
    df_preprocessed: pd.DataFrame = getattr(app.state, "df_preprocessed", None)
    df_original: pd.DataFrame = getattr(app.state, "df", None)
    df_original_dtypes: dict = getattr(app.state, "original_dtypes", None)

    if df_preprocessed is None or df_original is None or df_original_dtypes is None:
        raise HTTPException(status_code=404, detail="No preprocessed dataset or original dtypes found. Run /preprocess first.")

    target = request.target_column
    test_size = float(request.test_size)
    random_state = int(request.random_state)
    n_clusters = int(request.unsupervised_n_clusters)

    # ---------------- Supervised ----------------
    if target:
        if target not in df_original.columns:
            raise HTTPException(status_code=400, detail=f"Target column '{target}' not found.")

        orig_dtype = df_original_dtypes.get(target, "object")
        if str(orig_dtype) == "object" or df_original[target].nunique() < 10:
            problem_type = "classification"
        else:
            problem_type = "regression"

        X = df_preprocessed.drop(columns=[target], errors="ignore")
        y = df_original[target]

        if problem_type == "classification":
            if y.dtype not in ["int64", "int32", "int"]:
                le = LabelEncoder()
                y = le.fit_transform(y.astype(str))

            models = {
                "LogisticRegression": LogisticRegression(max_iter=1000),
                "RandomForestClassifier": RandomForestClassifier(random_state=random_state),
                "SVC": SVC()
            }
        else:
            models = {
                "LinearRegression": LinearRegression(),
                "RandomForestRegressor": RandomForestRegressor(random_state=random_state),
                "SVR": SVR()
            }

        # Train/Test Split
        X_train, X_test, y_train, y_test = train_test_split(
            X, y, test_size=test_size, random_state=random_state
        )

        results = {}
        comparisons = {}

        for name, model in models.items():
            model.fit(X_train, y_train)

            # Predictions
            y_train_pred = model.predict(X_train)
            y_test_pred = model.predict(X_test)

            # Metrics
            if problem_type == "classification":
                train_metrics = {
                    "accuracy": float(accuracy_score(y_train, y_train_pred)),
                    "precision": float(precision_score(y_train, y_train_pred, average="weighted", zero_division=0)),
                    "recall": float(recall_score(y_train, y_train_pred, average="weighted", zero_division=0)),
                    "f1": float(f1_score(y_train, y_train_pred, average="weighted", zero_division=0))
                }
                test_metrics = {
                    "accuracy": float(accuracy_score(y_test, y_test_pred)),
                    "precision": float(precision_score(y_test, y_test_pred, average="weighted", zero_division=0)),
                    "recall": float(recall_score(y_test, y_test_pred, average="weighted", zero_division=0)),
                    "f1": float(f1_score(y_test, y_test_pred, average="weighted", zero_division=0))
                }
            else:  # regression
                train_metrics = {
                    "r2": float(r2_score(y_train, y_train_pred)),
                    "mse": float(mean_squared_error(y_train, y_train_pred)),
                    "rmse": float(np.sqrt(mean_squared_error(y_train, y_train_pred))),
                    "mae": float(mean_absolute_error(y_train, y_train_pred))
                }
                test_metrics = {
                    "r2": float(r2_score(y_test, y_test_pred)),
                    "mse": float(mean_squared_error(y_test, y_test_pred)),
                    "rmse": float(np.sqrt(mean_squared_error(y_test, y_test_pred))),
                    "mae": float(mean_absolute_error(y_test, y_test_pred))
                }

            results[name] = {
                "train_metrics": train_metrics,
                "test_metrics": test_metrics
            }

            # Save comparisons (limit rows for frontend table)
            def get_value(arr, idx):
                try:
                    return arr.iloc[idx]  # pandas Series case
                except AttributeError:
                    return arr[idx]       # numpy array case

# Save comparisons (limit rows for frontend table)
            comparisons[name] = [
                {
                    "actual": int(get_value(y_test, i)) if problem_type == "classification" else float(get_value(y_test, i)),
                    "predicted": int(get_value(y_test_pred, i)) if problem_type == "classification" else float(get_value(y_test_pred, i))
                }
                for i in range(min(20, len(y_test)))
            ]


        return {
            "problem_type": problem_type,
            "dataset_split": {
                "train_rows": len(X_train),
                "test_rows": len(X_test),
                "test_size": test_size
            },
            "results": results,
            "comparisons": comparisons
        }

    # ---------------- Unsupervised ----------------
    else:
        suggested_algos = ["KMeans", "DBSCAN", "PCA"]

        X_numeric = df_preprocessed.select_dtypes(include=np.number).fillna(0)
        results = {}

        for algo in suggested_algos:
            if algo == "KMeans":
                model = KMeans(n_clusters=n_clusters, random_state=random_state)
                labels = model.fit_predict(X_numeric)
                results[algo] = {
                    "inertia": float(model.inertia_),
                    "clusters": int(len(set(labels))),
                    "labels_sample": labels[:20].tolist()
                }
            elif algo == "DBSCAN":
                model = DBSCAN()
                labels = model.fit_predict(X_numeric)
                results[algo] = {
                    "clusters": int(len(set(labels))),
                    "noise_points": int((labels == -1).sum()),
                    "labels_sample": labels[:20].tolist()
                }
            elif algo == "PCA":
                pca = PCA(n_components=min(3, X_numeric.shape[1]))
                transformed = pca.fit_transform(X_numeric)
                results[algo] = {
                    "explained_variance": pca.explained_variance_ratio_.tolist(),
                    "sample_transformed": transformed[:5].tolist()
                }

        return {"problem_type": "unsupervised", "results": results}



import io, base64
import matplotlib.pyplot as plt
from fastapi import HTTPException

@app.post("/predict")
def predict_results():
    # Check if model & data exist
    model = getattr(app.state, "last_model", None)
    X_test = getattr(app.state, "X_test", None)
    y_test = getattr(app.state, "y_test", None)
    problem_type = getattr(app.state, "last_problem_type", None)

    if model is None or X_test is None or y_test is None:
        raise HTTPException(status_code=404, detail="No trained model found. Train first.")

    # Get predictions
    y_pred = model.predict(X_test)

    plots = {}

    # ---------------- Classification ----------------
    if problem_type == "classification":
        from sklearn.metrics import confusion_matrix, ConfusionMatrixDisplay, classification_report

        cm = confusion_matrix(y_test, y_pred)
        disp = ConfusionMatrixDisplay(confusion_matrix=cm)
        fig, ax = plt.subplots()
        disp.plot(ax=ax)
        buf = io.BytesIO()
        plt.savefig(buf, format="png")
        buf.seek(0)
        plots["confusion_matrix"] = base64.b64encode(buf.read()).decode("utf-8")
        plt.close(fig)

        report = classification_report(y_test, y_pred, output_dict=True)

        return {
            "problem_type": problem_type,
            "predictions": y_pred.tolist(),
            "classification_report": report,
            "plots": plots
        }

    # ---------------- Regression ----------------
    elif problem_type == "regression":
        fig, ax = plt.subplots()
        ax.scatter(y_test, y_pred, alpha=0.7)
        ax.set_xlabel("True Values")
        ax.set_ylabel("Predicted Values")
        ax.set_title("True vs Predicted")
        buf = io.BytesIO()
        plt.savefig(buf, format="png")
        buf.seek(0)
        plots["true_vs_predicted"] = base64.b64encode(buf.read()).decode("utf-8")
        plt.close(fig)

        errors = y_test - y_pred
        fig, ax = plt.subplots()
        ax.hist(errors, bins=20, alpha=0.7)
        ax.set_title("Error Distribution")
        ax.set_xlabel("Error")
        ax.set_ylabel("Count")
        buf = io.BytesIO()
        plt.savefig(buf, format="png")
        buf.seek(0)
        plots["error_distribution"] = base64.b64encode(buf.read()).decode("utf-8")
        plt.close(fig)

        return {
            "problem_type": problem_type,
            "predictions": y_pred.tolist(),
            "plots": plots
        }

    # ---------------- Unsupervised ----------------
    elif problem_type == "unsupervised":
        fig, ax = plt.subplots()
        ax.scatter(X_test.iloc[:, 0], X_test.iloc[:, 1], c=y_pred, cmap="viridis", alpha=0.7)
        ax.set_title("Cluster Visualization (first 2 features)")
        buf = io.BytesIO()
        plt.savefig(buf, format="png")
        buf.seek(0)
        plots["clusters"] = base64.b64encode(buf.read()).decode("utf-8")
        plt.close(fig)

        return {
            "problem_type": problem_type,
            "cluster_assignments": y_pred.tolist(),
            "plots": plots
        }

    else:
        raise HTTPException(status_code=400, detail="Invalid problem type.")
