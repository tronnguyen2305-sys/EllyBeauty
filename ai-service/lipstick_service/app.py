from __future__ import annotations

import os
from contextlib import asynccontextmanager
from io import BytesIO
from pathlib import Path

import numpy as np
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image, ImageOps, UnidentifiedImageError

from services.face_service import FaceService
from services.image_service import ImageService
from services.lip_service import LipService


# ============================================================
# ĐƯỜNG DẪN
# ============================================================

BASE_DIR = Path(__file__).resolve().parent
MODEL_DIR = BASE_DIR / "models"

FACE_MODEL_PATH = MODEL_DIR / "face_landmarker.task"
LIP_MODEL_PATH = MODEL_DIR / "lip_segmentation.onnx"

MAX_FILE_SIZE = 10 * 1024 * 1024

ALLOWED_CONTENT_TYPES = {
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
}


# ============================================================
# CORS
# ============================================================

DEFAULT_ORIGINS = [
    "https://ellybeauty-frontend.onrender.com",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]

# Có thể thêm nhiều origin trong Render Environment:
# ALLOWED_ORIGINS=https://domain1.com,https://domain2.com
environment_origins = os.getenv("ALLOWED_ORIGINS", "")

ALLOWED_ORIGINS = list(DEFAULT_ORIGINS)

for origin in environment_origins.split(","):
    normalized_origin = origin.strip().rstrip("/")

    if (
        normalized_origin
        and normalized_origin not in ALLOWED_ORIGINS
    ):
        ALLOWED_ORIGINS.append(normalized_origin)


# ============================================================
# AI SERVICES
# ============================================================

face_service: FaceService | None = None
lip_service: LipService | None = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    global face_service
    global lip_service

    try:
        if not FACE_MODEL_PATH.is_file():
            raise RuntimeError(
                f"Không tìm thấy Face Landmarker model: "
                f"{FACE_MODEL_PATH}"
            )

        if not LIP_MODEL_PATH.is_file():
            raise RuntimeError(
                f"Không tìm thấy Lip Segmentation model: "
                f"{LIP_MODEL_PATH}"
            )

        face_service = FaceService(FACE_MODEL_PATH)
        lip_service = LipService(LIP_MODEL_PATH)

        print("AI models loaded successfully.")
        print(f"Allowed origins: {ALLOWED_ORIGINS}")

        yield

    finally:
        if face_service is not None:
            try:
                face_service.close()
            except Exception as error:
                print(
                    "Không thể đóng FaceService:",
                    repr(error),
                )

        face_service = None
        lip_service = None


# ============================================================
# FASTAPI
# ============================================================

app = FastAPI(
    title="Elly Beauty Lip AI",
    version="1.0.0",
    description="API nhận diện vùng môi để thử màu son.",
    lifespan=lifespan,
)


app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "https://ellybeauty.io.vn",
        "https://www.ellybeauty.io.vn",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ============================================================
# ROUTES
# ============================================================

@app.get("/")
def root():
    return {
        "success": True,
        "message": "Elly Beauty Lip AI is running.",
        "allowed_origins": ALLOWED_ORIGINS,
    }


@app.get("/health")
def health():
    return {
        "success": True,
        "status": "ready",
        "service": "ellybeauty-lip-ai",
        "face_model_loaded": face_service is not None,
        "lip_model_loaded": lip_service is not None,
    }


@app.post("/api/lips/analyze")
async def analyze_lips(
    image: UploadFile = File(...),
):
    content_type = (
        image.content_type or ""
    ).lower()

    if content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(
            status_code=415,
            detail=(
                "Chỉ chấp nhận ảnh JPG, JPEG, PNG hoặc WEBP."
            ),
        )

    image_bytes = await image.read()

    if not image_bytes:
        raise HTTPException(
            status_code=400,
            detail="File ảnh rỗng.",
        )

    if len(image_bytes) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=413,
            detail="Ảnh không được lớn hơn 10 MB.",
        )

    try:
        pil_image = Image.open(
            BytesIO(image_bytes)
        )

        # Sửa chiều xoay ảnh dựa trên EXIF.
        pil_image = ImageOps.exif_transpose(
            pil_image
        ).convert("RGB")

    except UnidentifiedImageError as error:
        raise HTTPException(
            status_code=400,
            detail="File không phải là hình ảnh hợp lệ.",
        ) from error

    except Exception as error:
        print("IMAGE OPEN ERROR:", repr(error))

        raise HTTPException(
            status_code=400,
            detail="Không thể đọc file hình ảnh.",
        ) from error

    image_width, image_height = pil_image.size

    if image_width < 320 or image_height < 320:
        raise HTTPException(
            status_code=422,
            detail=(
                "Ảnh quá nhỏ. "
                "Vui lòng sử dụng ảnh từ 320×320 trở lên."
            ),
        )

    image_rgb = np.asarray(
        pil_image,
        dtype=np.uint8,
    )

    try:
        if face_service is None:
            raise RuntimeError(
                "Face model chưa được khởi tạo."
            )

        if lip_service is None:
            raise RuntimeError(
                "Lip model chưa được khởi tạo."
            )

        # Xác định vùng miệng.
        mouth_box = face_service.detect_mouth_box(
            image_rgb
        )

        required_box_keys = {
            "x1",
            "y1",
            "x2",
            "y2",
        }

        if not required_box_keys.issubset(
            mouth_box.keys()
        ):
            raise ValueError(
                "Dữ liệu vùng miệng không hợp lệ."
            )

        x1 = max(
            0,
            min(
                int(mouth_box["x1"]),
                image_width - 1,
            ),
        )

        y1 = max(
            0,
            min(
                int(mouth_box["y1"]),
                image_height - 1,
            ),
        )

        x2 = max(
            x1 + 1,
            min(
                int(mouth_box["x2"]),
                image_width,
            ),
        )

        y2 = max(
            y1 + 1,
            min(
                int(mouth_box["y2"]),
                image_height,
            ),
        )

        normalized_mouth_box = {
            "x1": x1,
            "y1": y1,
            "x2": x2,
            "y2": y2,
        }

        mouth_crop = pil_image.crop(
            (
                x1,
                y1,
                x2,
                y2,
            )
        )

        crop_class_mask = lip_service.predict(
            mouth_crop
        )

        full_lip_mask = (
            ImageService.build_full_lip_mask(
                image_width=image_width,
                image_height=image_height,
                crop_class_mask=crop_class_mask,
                mouth_box=normalized_mouth_box,
            )
        )

        lip_pixel_count = int(
            np.count_nonzero(
                full_lip_mask
            )
        )

        if lip_pixel_count < 50:
            raise ValueError(
                "Không xác định rõ vùng môi. "
                "Vui lòng sử dụng ảnh chính diện, "
                "rõ khuôn mặt và đủ sáng."
            )

        mask_base64 = (
            ImageService.encode_png_base64(
                full_lip_mask
            )
        )

        return {
            "success": True,
            "message": "Đã xác định vùng môi.",
            "data": {
                "image_width": image_width,
                "image_height": image_height,
                "mouth_box": normalized_mouth_box,
                "lip_pixel_count": lip_pixel_count,
                "lip_mask_base64": mask_base64,
                "lip_mask_data_url": (
                    ImageService.to_data_url(
                        mask_base64
                    )
                ),
            },
        }

    except ValueError as error:
        raise HTTPException(
            status_code=422,
            detail=str(error),
        ) from error

    except HTTPException:
        raise

    except Exception as error:
        print("AI ERROR:", repr(error))

        raise HTTPException(
            status_code=500,
            detail=(
                "AI không thể xử lý ảnh. "
                "Vui lòng kiểm tra ảnh hoặc thử lại."
            ),
        ) from error