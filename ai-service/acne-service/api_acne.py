from __future__ import annotations

import json
import os
from pathlib import Path

import cv2
import numpy as np
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from ultralytics import YOLO


MODEL_PATH = os.getenv(
    "ACNE_MODEL_PATH",
    "runs/acne/yolov8s_acne04v2/weights/best.pt",
)
THRESHOLD_PATH = os.getenv(
    "ACNE_THRESHOLD_PATH",
    "acne_yolo/severity_thresholds.json",
)
CONFIDENCE = float(os.getenv("ACNE_CONFIDENCE", "0.25"))
IMAGE_SIZE = int(os.getenv("ACNE_IMAGE_SIZE", "1280"))

SEVERITY_NAMES = {
    0: "Không đáng kể / mức 0",
    1: "Nhẹ / mức 1",
    2: "Trung bình / mức 2",
    3: "Nặng / mức 3",
}

app = FastAPI(title="Elly Beauty Acne Analysis API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

model: YOLO | None = None
threshold_config: dict | None = None


def get_level(count: int) -> int:
    thresholds = threshold_config["thresholds"]
    if count <= thresholds["level_0_max"]:
        return 0
    if count <= thresholds["level_1_max"]:
        return 1
    if count <= thresholds["level_2_max"]:
        return 2
    return 3


@app.on_event("startup")
def startup() -> None:
    global model, threshold_config

    if not Path(MODEL_PATH).exists():
        raise RuntimeError(
            f"Không tìm thấy mô hình: {MODEL_PATH}. "
            "Hãy huấn luyện để tạo best.pt trước."
        )
    if not Path(THRESHOLD_PATH).exists():
        raise RuntimeError(
            f"Không tìm thấy ngưỡng mức độ: {THRESHOLD_PATH}."
        )

    model = YOLO(MODEL_PATH)
    threshold_config = json.loads(
        Path(THRESHOLD_PATH).read_text(encoding="utf-8")
    )


@app.get("/health")
def health() -> dict:
    return {
        "status": "ok",
        "model": MODEL_PATH,
        "confidence": CONFIDENCE,
        "image_size": IMAGE_SIZE,
    }


@app.post("/analyze-acne")
async def analyze_acne(image: UploadFile = File(...)) -> dict:
    raw = await image.read()

    if len(raw) > 10 * 1024 * 1024:
        raise HTTPException(413, "Ảnh vượt quá 10 MB.")

    array = np.frombuffer(raw, np.uint8)
    image_bgr = cv2.imdecode(array, cv2.IMREAD_COLOR)

    if image_bgr is None:
        raise HTTPException(422, "Không đọc được tệp ảnh.")

    height, width = image_bgr.shape[:2]
    if min(height, width) < 480:
        raise HTTPException(
            422,
            "Ảnh quá nhỏ. Cần ảnh có chiều ngắn tối thiểu 480 px.",
        )

    gray = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2GRAY)
    blur_score = float(cv2.Laplacian(gray, cv2.CV_64F).var())
    brightness = float(gray.mean())

    if blur_score < 45:
        raise HTTPException(422, "Ảnh bị mờ. Vui lòng chụp lại.")
    if brightness < 35:
        raise HTTPException(422, "Ảnh quá tối.")
    if brightness > 225:
        raise HTTPException(422, "Ảnh quá sáng.")

    results = model.predict(
        source=image_bgr,
        imgsz=IMAGE_SIZE,
        conf=CONFIDENCE,
        iou=0.5,
        max_det=500,
        verbose=False,
    )

    result = results[0]
    detections = []

    if result.boxes is not None:
        for box in result.boxes:
            xyxy = box.xyxy[0].cpu().tolist()
            confidence = float(box.conf[0].cpu())
            detections.append({
                "box": {
                    "x1": round(xyxy[0], 2),
                    "y1": round(xyxy[1], 2),
                    "x2": round(xyxy[2], 2),
                    "y2": round(xyxy[3], 2),
                },
                "confidence": round(confidence, 4),
            })

    lesion_count = len(detections)
    severity_level = get_level(lesion_count)

    return {
        "success": True,
        "condition": "acne",
        "acne_detected": lesion_count > 0,
        "lesion_count": lesion_count,
        "severity_level": severity_level,
        "severity_name": SEVERITY_NAMES[severity_level],
        "detections": detections,
        "quality": {
            "width": width,
            "height": height,
            "blur_score": round(blur_score, 2),
            "brightness": round(brightness, 2),
        },
        "disclaimer": (
            "Kết quả chỉ hỗ trợ phân tích mỹ phẩm và không thay thế "
            "chẩn đoán hoặc điều trị của bác sĩ da liễu."
        ),
    }
