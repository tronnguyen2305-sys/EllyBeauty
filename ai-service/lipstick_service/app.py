from __future__ import annotations

from contextlib import asynccontextmanager
from io import BytesIO
from pathlib import Path

import numpy as np
from fastapi import (
    FastAPI,
    File,
    HTTPException,
    UploadFile,
)
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image, ImageOps, UnidentifiedImageError

from services.face_service import FaceService
from services.image_service import ImageService
from services.lip_service import LipService


BASE_DIR = Path(__file__).resolve().parent
MODEL_DIR = BASE_DIR / "models"

FACE_MODEL_PATH = (
    MODEL_DIR / "face_landmarker.task"
)

LIP_MODEL_PATH = (
    MODEL_DIR / "lip_segmentation.onnx"
)

MAX_FILE_SIZE = 10 * 1024 * 1024

ALLOWED_CONTENT_TYPES = {
    "image/jpeg",
    "image/png",
    "image/webp",
}


face_service: FaceService | None = None
lip_service: LipService | None = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    global face_service
    global lip_service

    face_service = FaceService(
        FACE_MODEL_PATH
    )

    lip_service = LipService(
        LIP_MODEL_PATH
    )

    print("AI models loaded successfully.")

    yield

    if face_service is not None:
        face_service.close()


app = FastAPI(
    title="Elly Beauty Lip AI",
    version="1.0.0",
    lifespan=lifespan,
)


app.add_middleware(
    CORSMiddleware,

    # React Vite mặc định chạy cổng 5173.
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],

    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root():
    return {
        "success": True,
        "message": "Elly Beauty Lip AI is running.",
    }


@app.get("/health")
def health():
    return {
        "success": True,
        "face_model_loaded": (
            face_service is not None
        ),
        "lip_model_loaded": (
            lip_service is not None
        ),
    }


@app.post("/api/lips/analyze")
async def analyze_lips(
    image: UploadFile = File(...),
):
    if image.content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(
            status_code=415,
            detail=(
                "Chỉ chấp nhận ảnh JPG, PNG hoặc WEBP."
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

        # Sửa ảnh bị xoay theo EXIF của điện thoại.
        pil_image = ImageOps.exif_transpose(
            pil_image
        ).convert("RGB")

    except UnidentifiedImageError as error:
        raise HTTPException(
            status_code=400,
            detail="File không phải là hình ảnh hợp lệ.",
        ) from error

    image_width, image_height = pil_image.size

    if image_width < 320 or image_height < 320:
        raise HTTPException(
            status_code=422,
            detail=(
                "Ảnh quá nhỏ. "
                "Vui lòng dùng ảnh từ 320×320 trở lên."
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

        mouth_box = (
            face_service.detect_mouth_box(
                image_rgb
            )
        )

        mouth_crop = pil_image.crop(
            (
                mouth_box["x1"],
                mouth_box["y1"],
                mouth_box["x2"],
                mouth_box["y2"],
            )
        )

        crop_class_mask = (
            lip_service.predict(
                mouth_crop
            )
        )

        full_lip_mask = (
            ImageService.build_full_lip_mask(
                image_width=image_width,
                image_height=image_height,
                crop_class_mask=crop_class_mask,
                mouth_box=mouth_box,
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
                "Vui lòng sử dụng ảnh chính diện và đủ sáng."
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
                "mouth_box": mouth_box,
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

    except Exception as error:
        print("AI ERROR:", repr(error))

        raise HTTPException(
            status_code=500,
            detail="AI không thể xử lý ảnh.",
        ) from error