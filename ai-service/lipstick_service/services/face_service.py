from __future__ import annotations

from pathlib import Path
from typing import TypedDict

import mediapipe as mp
import numpy as np


class MouthBox(TypedDict):
    x1: int
    y1: int
    x2: int
    y2: int


class FaceService:
    """
    Phát hiện khuôn mặt và xác định vùng miệng bằng
    MediaPipe Face Landmarker.
    """

    # Các landmark nằm quanh môi ngoài và môi trong.
    LIP_LANDMARK_IDS = [
        61, 146, 91, 181, 84, 17,
        314, 405, 321, 375, 291,
        308, 324, 318, 402, 317,
        14, 87, 178, 88, 95,
        185, 40, 39, 37, 0,
        267, 269, 270, 409,
        415, 310, 311, 312, 13,
        82, 81, 80, 191, 78,
    ]

    def __init__(self, model_path: str | Path) -> None:
        self.model_path = Path(model_path)

        if not self.model_path.exists():
            raise FileNotFoundError(
                f"Không tìm thấy Face Landmarker: {self.model_path}"
            )

        base_options = mp.tasks.BaseOptions(
            model_asset_path=str(self.model_path)
        )

        options = mp.tasks.vision.FaceLandmarkerOptions(
            base_options=base_options,
            running_mode=mp.tasks.vision.RunningMode.IMAGE,

            # Cho phép phát hiện tối đa 2 để có thể từ chối
            # ảnh chứa nhiều khuôn mặt.
            num_faces=2,

            min_face_detection_confidence=0.5,
            min_face_presence_confidence=0.5,
            min_tracking_confidence=0.5,
        )

        self.landmarker = (
            mp.tasks.vision.FaceLandmarker.create_from_options(
                options
            )
        )

    def detect_mouth_box(
        self,
        image_rgb: np.ndarray,
    ) -> MouthBox:
        """
        image_rgb:
            NumPy array uint8 có shape (height, width, 3).

        Trả về tọa độ crop miệng trên ảnh gốc.
        """

        if (
            image_rgb.ndim != 3
            or image_rgb.shape[2] != 3
        ):
            raise ValueError(
                "Ảnh đầu vào phải là ảnh RGB ba kênh."
            )

        image_rgb = np.ascontiguousarray(
            image_rgb,
            dtype=np.uint8,
        )

        height, width = image_rgb.shape[:2]

        mp_image = mp.Image(
            image_format=mp.ImageFormat.SRGB,
            data=image_rgb,
        )

        result = self.landmarker.detect(mp_image)

        face_count = len(result.face_landmarks)

        if face_count == 0:
            raise ValueError(
                "Không phát hiện được khuôn mặt. "
                "Vui lòng dùng ảnh rõ nét, đủ sáng và chính diện."
            )

        if face_count > 1:
            raise ValueError(
                "Ảnh có nhiều khuôn mặt. "
                "Vui lòng chỉ sử dụng ảnh của một người."
            )

        landmarks = result.face_landmarks[0]

        x_values = [
            landmarks[index].x * width
            for index in self.LIP_LANDMARK_IDS
        ]

        y_values = [
            landmarks[index].y * height
            for index in self.LIP_LANDMARK_IDS
        ]

        mouth_x_min = int(min(x_values))
        mouth_x_max = int(max(x_values))
        mouth_y_min = int(min(y_values))
        mouth_y_max = int(max(y_values))

        mouth_width = mouth_x_max - mouth_x_min
        mouth_height = mouth_y_max - mouth_y_min

        if mouth_width <= 5 or mouth_height <= 5:
            raise ValueError(
                "Vùng môi quá nhỏ hoặc không rõ."
            )

        # Phải tương đối giống padding lúc chuẩn bị LaPa.
        padding_x = max(
            8,
            int(mouth_width * 0.45),
        )

        padding_y = max(
            8,
            int(mouth_height * 0.60),
        )

        x1 = max(0, mouth_x_min - padding_x)
        y1 = max(0, mouth_y_min - padding_y)
        x2 = min(width, mouth_x_max + padding_x)
        y2 = min(height, mouth_y_max + padding_y)

        if x2 <= x1 or y2 <= y1:
            raise ValueError(
                "Không thể tạo vùng crop miệng hợp lệ."
            )

        return {
            "x1": x1,
            "y1": y1,
            "x2": x2,
            "y2": y2,
        }

    def close(self) -> None:
        self.landmarker.close()