from __future__ import annotations

import json
import os
import threading
import uuid
from collections import Counter
from pathlib import Path
from typing import Any

import cv2
import numpy as np
import torch
from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from ultralytics import YOLO

from predict_acne_types import (
    ACTIVE_ACNE_TYPES,
    DISCLAIMER,
    SEVERITY_NAMES,
    build_warning_codes,
    build_warning_messages,
    canonical_class_name,
    get_severity_level,
    get_type_names,
    load_severity_config,
)


BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env", override=True)

MODEL_PATH = Path(
    os.getenv(
        "ACNE_MODEL_PATH",
        str(BASE_DIR / "models" / "best.pt"),
    )
)

if not MODEL_PATH.is_absolute():
    MODEL_PATH = BASE_DIR / MODEL_PATH

SEVERITY_CONFIG_PATH = Path(
    os.getenv(
        "SEVERITY_CONFIG_PATH",
        BASE_DIR / "config" / "severity_thresholds.json",
    )
)

STATIC_DIR = BASE_DIR / "static"
RESULT_DIR = STATIC_DIR / "results"
RESULT_DIR.mkdir(parents=True, exist_ok=True)

PUBLIC_BASE_URL = os.getenv(
    "PUBLIC_BASE_URL",
    "http://127.0.0.1:8001",
).rstrip("/")

MAX_UPLOAD_MB = int(os.getenv("MAX_UPLOAD_MB", "10"))
MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024

ALLOWED_MIME_TYPES = {
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
}

EXPECTED_ZONES = [
    "tran",
    "mui",
    "ma_trai",
    "cam",
    "ma_phai",
]

origins_raw = os.getenv(
    "ALLOWED_ORIGINS",
    (
        "http://localhost:5173,"
        "http://127.0.0.1:5173,"
        "http://localhost:8000,"
        "http://127.0.0.1:8000"
    ),
)

ALLOWED_ORIGINS = [
    origin.strip()
    for origin in origins_raw.split(",")
    if origin.strip()
]

if not MODEL_PATH.is_file():
    raise RuntimeError(
        f"Không tìm thấy mô hình AI: {MODEL_PATH}"
    )

if not SEVERITY_CONFIG_PATH.is_file():
    raise RuntimeError(
        "Không tìm thấy severity_thresholds.json: "
        f"{SEVERITY_CONFIG_PATH}"
    )

severity_config = load_severity_config(
    SEVERITY_CONFIG_PATH
)

DEVICE: str | int = (
    0 if torch.cuda.is_available() else "cpu"
)

model = YOLO(str(MODEL_PATH))
model_lock = threading.Lock()


app = FastAPI(
    title="Elly Beauty Acne Analysis API",
    version="2.0.0",
    description=(
        "API phân tích một ảnh hoặc tổng hợp năm vùng da: "
        "trán, mũi, má trái, cằm và má phải."
    ),
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount(
    "/static",
    StaticFiles(directory=str(STATIC_DIR)),
    name="static",
)


def validate_image_file(file: UploadFile) -> None:
    content_type = (file.content_type or "").lower()

    if content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=422,
            detail=(
                "Chỉ chấp nhận ảnh JPG, JPEG, PNG hoặc WEBP."
            ),
        )


def decode_upload(file: UploadFile) -> np.ndarray:
    validate_image_file(file)

    contents = file.file.read()

    if not contents:
        raise HTTPException(
            status_code=422,
            detail=f"Ảnh {file.filename or ''} đang rỗng.",
        )

    if len(contents) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=413,
            detail=(
                f"Ảnh {file.filename or ''} vượt quá "
                f"giới hạn {MAX_UPLOAD_MB} MB."
            ),
        )

    image_array = np.frombuffer(
        contents,
        dtype=np.uint8,
    )

    image = cv2.imdecode(
        image_array,
        cv2.IMREAD_COLOR,
    )

    if image is None:
        raise HTTPException(
            status_code=422,
            detail=(
                f"Không thể đọc ảnh {file.filename or ''}."
            ),
        )

    return image


def validate_predict_args(
    conf: float,
    imgsz: int,
) -> None:
    if not 0.0 <= conf <= 1.0:
        raise HTTPException(
            status_code=422,
            detail="conf phải nằm trong khoảng từ 0 đến 1.",
        )

    if imgsz <= 0 or imgsz > 2048:
        raise HTTPException(
            status_code=422,
            detail="imgsz phải nằm trong khoảng từ 1 đến 2048.",
        )


def build_analysis_report(
    result: Any,
    *,
    source_name: str,
    conf: float,
    imgsz: int,
) -> dict[str, Any]:
    detections: list[dict[str, Any]] = []
    type_counter: Counter[str] = Counter()

    if result.boxes is not None:
        for box in result.boxes:
            class_id = int(box.cls[0].cpu())
            confidence = float(box.conf[0].cpu())
            coordinates = box.xyxy[0].cpu().tolist()

            raw_class_name = str(
                result.names[class_id]
            )

            class_name = canonical_class_name(
                raw_class_name
            )

            localized_names = get_type_names(
                class_name
            )

            type_counter[class_name] += 1

            detections.append({
                "class_id": class_id,
                "type_code": class_name,
                "type_name_vi": localized_names["vi"],
                "type_name_en": localized_names["en"],
                "confidence": round(confidence, 4),
                "box": {
                    "x1": round(coordinates[0], 2),
                    "y1": round(coordinates[1], 2),
                    "x2": round(coordinates[2], 2),
                    "y2": round(coordinates[3], 2),
                },
            })

    total_detections = len(detections)

    active_acne_count = sum(
        type_counter.get(acne_type, 0)
        for acne_type in ACTIVE_ACNE_TYPES
    )

    dark_spot_count = type_counter.get(
        "dark spot",
        0,
    )

    severity_level = get_severity_level(
        active_acne_count,
        severity_config,
    )

    severity_info = SEVERITY_NAMES[
        severity_level
    ]

    type_counts: dict[str, dict[str, Any]] = {}

    for class_name, count in sorted(
        type_counter.items()
    ):
        localized_names = get_type_names(
            class_name
        )

        type_counts[class_name] = {
            "name_vi": localized_names["vi"],
            "name_en": localized_names["en"],
            "count": count,
        }

    active_type_counter: Counter[str] = Counter({
        class_name: count
        for class_name, count in type_counter.items()
        if class_name in ACTIVE_ACNE_TYPES
    })

    if active_type_counter:
        dominant_acne_type = (
            active_type_counter
            .most_common(1)[0][0]
        )

        dominant_names = get_type_names(
            dominant_acne_type
        )

        dominant_name_vi = dominant_names["vi"]
        dominant_name_en = dominant_names["en"]
    else:
        dominant_acne_type = None
        dominant_name_vi = "Không phát hiện mụn"
        dominant_name_en = "No active acne detected"

    warning_codes = build_warning_codes(
        type_counter=type_counter,
        active_acne_count=active_acne_count,
        dark_spot_count=dark_spot_count,
    )

    warning_messages = build_warning_messages(
        warning_codes
    )

    return {
        "image_name": source_name,
        "condition_code": "ACNE",
        "acne_detected": active_acne_count > 0,
        "total_detections": total_detections,
        "active_acne_count": active_acne_count,
        "dark_spot_count": dark_spot_count,
        "severity_level": severity_level,
        "severity_code": severity_info["code"],
        "severity_name_vi": severity_info["vi"],
        "severity_name_en": severity_info["en"],
        "dominant_acne_type": dominant_acne_type,
        "dominant_acne_type_name_vi": dominant_name_vi,
        "dominant_acne_type_name_en": dominant_name_en,
        "type_counts": type_counts,
        "detections": detections,
        "warning_codes": warning_codes,
        "warning_messages_vi": warning_messages["vi"],
        "warning_messages_en": warning_messages["en"],
        "disclaimer_vi": DISCLAIMER["vi"],
        "disclaimer_en": DISCLAIMER["en"],
        "model_info": {
            "image_size": imgsz,
            "confidence_threshold": conf,
            "device": str(DEVICE),
        },
    }


def save_annotated_image(
    request: Request,
    result: Any,
) -> str | None:
    result_name = f"{uuid.uuid4().hex}.jpg"
    result_path = RESULT_DIR / result_name

    plotted_image = result.plot(
        boxes=True,
        labels=False,
        conf=False,
        line_width=1,
    )

    saved = cv2.imwrite(
        str(result_path),
        plotted_image,
    )

    if not saved:
        return None

    public_base = (
        PUBLIC_BASE_URL
        or str(request.base_url).rstrip("/")
    )

    return (
        f"{public_base}/static/results/{result_name}"
    )


def aggregate_reports(
    zone_reports: list[dict[str, Any]],
    *,
    conf: float,
    imgsz: int,
) -> dict[str, Any]:
    combined_counter: Counter[str] = Counter()
    total_detections = 0
    total_active_acne = 0
    total_dark_spots = 0

    for report in zone_reports:
        total_detections += int(
            report.get("total_detections", 0)
        )

        total_active_acne += int(
            report.get("active_acne_count", 0)
        )

        total_dark_spots += int(
            report.get("dark_spot_count", 0)
        )

        for class_name, item in (
            report.get("type_counts", {}) or {}
        ).items():
            combined_counter[class_name] += int(
                item.get("count", 0)
            )

    severity_level = get_severity_level(
        total_active_acne,
        severity_config,
    )

    severity_info = SEVERITY_NAMES[
        severity_level
    ]

    type_counts: dict[str, dict[str, Any]] = {}

    for class_name, count in sorted(
        combined_counter.items()
    ):
        names = get_type_names(class_name)

        type_counts[class_name] = {
            "name_vi": names["vi"],
            "name_en": names["en"],
            "count": count,
        }

    active_type_counter: Counter[str] = Counter({
        class_name: count
        for class_name, count in combined_counter.items()
        if class_name in ACTIVE_ACNE_TYPES
    })

    if active_type_counter:
        dominant_type = (
            active_type_counter
            .most_common(1)[0][0]
        )

        dominant_names = get_type_names(
            dominant_type
        )

        dominant_name_vi = dominant_names["vi"]
        dominant_name_en = dominant_names["en"]
    else:
        dominant_type = None
        dominant_name_vi = "Không phát hiện mụn"
        dominant_name_en = "No active acne detected"

    warning_codes = build_warning_codes(
        type_counter=combined_counter,
        active_acne_count=total_active_acne,
        dark_spot_count=total_dark_spots,
    )

    warning_messages = build_warning_messages(
        warning_codes
    )

    return {
        "condition_code": "ACNE",
        "analysis_scope": "FIVE_FACE_ZONES",
        "analyzed_zone_count": len(zone_reports),
        "zone_codes": [
            report["zone_code"]
            for report in zone_reports
        ],
        "acne_detected": total_active_acne > 0,
        "total_detections": total_detections,
        "active_acne_count": total_active_acne,
        "dark_spot_count": total_dark_spots,
        "severity_level": severity_level,
        "severity_code": severity_info["code"],
        "severity_name_vi": severity_info["vi"],
        "severity_name_en": severity_info["en"],
        "dominant_acne_type": dominant_type,
        "dominant_acne_type_name_vi": dominant_name_vi,
        "dominant_acne_type_name_en": dominant_name_en,
        "type_counts": type_counts,
        "warning_codes": warning_codes,
        "warning_messages_vi": warning_messages["vi"],
        "warning_messages_en": warning_messages["en"],
        "annotated_image_urls": [
            {
                "zone_code": report["zone_code"],
                "url": report.get(
                    "annotated_image_url"
                ),
            }
            for report in zone_reports
        ],
        "disclaimer_vi": (
            "Kết quả tổng thể được cộng từ năm vùng da riêng biệt. "
            + DISCLAIMER["vi"]
        ),
        "disclaimer_en": (
            "The overall result combines five separate facial zones. "
            + DISCLAIMER["en"]
        ),
        "model_info": {
            "image_size": imgsz,
            "confidence_threshold": conf,
            "device": str(DEVICE),
        },
    }


@app.get("/")
def root() -> dict[str, str]:
    return {
        "message": "Elly Beauty Acne Analysis API",
        "docs": "/docs",
        "health": "/health",
    }


@app.get("/health")
def health() -> dict[str, Any]:
    return {
        "success": True,
        "status": "ready",
        "version": "2.0.0",
        "device": str(DEVICE),
        "cuda_available": torch.cuda.is_available(),
        "model_path": str(MODEL_PATH),
        "severity_config_path": str(
            SEVERITY_CONFIG_PATH
        ),
    }


@app.post("/analyze")
def analyze_acne(
    request: Request,
    file: UploadFile = File(...),
    conf: float = Form(0.25),
    imgsz: int = Form(960),
    save_image: bool = Form(True),
) -> dict[str, Any]:
    validate_predict_args(conf, imgsz)

    image = decode_upload(file)

    with model_lock:
        results = model.predict(
            source=image,
            imgsz=imgsz,
            conf=conf,
            iou=0.5,
            max_det=500,
            device=DEVICE,
            save=False,
            verbose=False,
        )

    if not results:
        raise HTTPException(
            status_code=500,
            detail="Mô hình không trả về kết quả.",
        )

    result = results[0]

    report = build_analysis_report(
        result,
        source_name=file.filename or "uploaded-image",
        conf=conf,
        imgsz=imgsz,
    )

    report["image_width"] = int(image.shape[1])
    report["image_height"] = int(image.shape[0])

    report["annotated_image_url"] = (
        save_annotated_image(request, result)
        if save_image
        else None
    )

    return {
        "success": True,
        "message": "Phân tích ảnh thành công.",
        "data": report,
    }


@app.post("/analyze-multiple")
def analyze_multiple_acne_images(
    request: Request,
    files: list[UploadFile] = File(...),
    zones: str = Form(...),
    conf: float = Form(0.25),
    imgsz: int = Form(960),
    save_image: bool = Form(True),
) -> dict[str, Any]:
    validate_predict_args(conf, imgsz)

    try:
        zone_codes = json.loads(zones)
    except json.JSONDecodeError as error:
        raise HTTPException(
            status_code=422,
            detail="Trường zones phải là một mảng JSON hợp lệ.",
        ) from error

    if not isinstance(zone_codes, list):
        raise HTTPException(
            status_code=422,
            detail="Trường zones phải là một mảng.",
        )

    if len(files) != 5 or len(zone_codes) != 5:
        raise HTTPException(
            status_code=422,
            detail=(
                "Phân tích tổng thể yêu cầu đúng 5 ảnh "
                "và 5 mã vùng."
            ),
        )

    if zone_codes != EXPECTED_ZONES:
        raise HTTPException(
            status_code=422,
            detail=(
                "Thứ tự vùng phải là: "
                "tran, mui, ma_trai, cam, ma_phai."
            ),
        )

    decoded_images = [
        decode_upload(file)
        for file in files
    ]

    with model_lock:
        results = model.predict(
            source=decoded_images,
            imgsz=imgsz,
            conf=conf,
            iou=0.5,
            max_det=500,
            device=DEVICE,
            save=False,
            verbose=False,
        )

    if len(results) != 5:
        raise HTTPException(
            status_code=500,
            detail=(
                "Mô hình không trả đủ kết quả cho năm ảnh."
            ),
        )

    zone_reports: list[dict[str, Any]] = []

    for index, result in enumerate(results):
        image = decoded_images[index]
        file = files[index]
        zone_code = zone_codes[index]

        report = build_analysis_report(
            result,
            source_name=(
                file.filename
                or f"{zone_code}.jpg"
            ),
            conf=conf,
            imgsz=imgsz,
        )

        report["zone_code"] = zone_code
        report["image_width"] = int(image.shape[1])
        report["image_height"] = int(image.shape[0])

        report["annotated_image_url"] = (
            save_annotated_image(
                request,
                result,
            )
            if save_image
            else None
        )

        zone_reports.append(report)

    overall = aggregate_reports(
        zone_reports,
        conf=conf,
        imgsz=imgsz,
    )

    return {
        "success": True,
        "message": (
            "Phân tích tổng thể năm vùng da thành công."
        ),
        "data": {
            "overall": overall,
            "zones": zone_reports,
        },
    }
