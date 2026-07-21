from __future__ import annotations

import base64
from io import BytesIO
from typing import Mapping

import numpy as np
from PIL import Image


class ImageService:
    @staticmethod
    def build_full_lip_mask(
        image_width: int,
        image_height: int,
        crop_class_mask: np.ndarray,
        mouth_box: Mapping[str, int],
    ) -> np.ndarray:
        """
        Đưa SOFT MASK vùng miệng trở lại đúng vị trí trên ảnh toàn mặt.

        crop_class_mask hiện là ảnh grayscale 0..255:
            0   = không tô
            1-254 = viền mềm / xác suất trung gian
            255 = vùng môi chắc chắn

        Tên tham số crop_class_mask được giữ lại để app.py cũ không cần sửa.
        """

        x1 = int(mouth_box["x1"])
        y1 = int(mouth_box["y1"])
        x2 = int(mouth_box["x2"])
        y2 = int(mouth_box["y2"])

        box_width = x2 - x1
        box_height = y2 - y1

        if box_width <= 0 or box_height <= 0:
            raise ValueError("mouth_box không hợp lệ.")

        soft_mask = np.asarray(
            crop_class_mask,
            dtype=np.uint8,
        )

        if soft_mask.shape != (
            box_height,
            box_width,
        ):
            mask_image = Image.fromarray(
                soft_mask,
                mode="L",
            ).resize(
                (box_width, box_height),
                Image.Resampling.BILINEAR,
            )

            soft_mask = np.asarray(
                mask_image,
                dtype=np.uint8,
            )

        full_mask = np.zeros(
            (image_height, image_width),
            dtype=np.uint8,
        )

        full_mask[
            y1:y2,
            x1:x2,
        ] = soft_mask

        return full_mask

    @staticmethod
    def encode_png_base64(
        image_array: np.ndarray,
    ) -> str:
        image = Image.fromarray(
            image_array.astype(np.uint8),
            mode="L",
        )

        buffer = BytesIO()
        image.save(
            buffer,
            format="PNG",
            optimize=True,
        )

        return base64.b64encode(
            buffer.getvalue()
        ).decode("utf-8")

    @staticmethod
    def to_data_url(
        png_base64: str,
    ) -> str:
        return (
            "data:image/png;base64,"
            + png_base64
        )
