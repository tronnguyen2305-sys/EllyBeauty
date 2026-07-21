from __future__ import annotations

from pathlib import Path

import numpy as np
import onnxruntime as ort
from PIL import Image, ImageFilter


class LipService:
    """
    Chạy mô hình DeepLabV3 ONNX và trả về SOFT MASK vùng môi.

    Model classes:
        0 = background / skin
        1 = upper lip
        2 = inner mouth
        3 = lower lip

    Giá trị mask trả về:
        0   = chắc chắn không phải môi
        1-254 = vùng viền / xác suất trung gian
        255 = chắc chắn là môi
    """

    IMAGE_SIZE = 256

    IMAGENET_MEAN = np.array(
        [0.485, 0.456, 0.406],
        dtype=np.float32,
    ).reshape(1, 1, 3)

    IMAGENET_STD = np.array(
        [0.229, 0.224, 0.225],
        dtype=np.float32,
    ).reshape(1, 1, 3)

    def __init__(self, model_path: str | Path) -> None:
        self.model_path = Path(model_path)

        if not self.model_path.exists():
            raise FileNotFoundError(
                f"Không tìm thấy ONNX model: {self.model_path}"
            )

        external_data_path = self.model_path.with_name(
            f"{self.model_path.name}.data"
        )

        if not external_data_path.exists():
            raise FileNotFoundError(
                "Thiếu file lip_segmentation.onnx.data. "
                "Hãy đặt file này cạnh lip_segmentation.onnx."
            )

        self.session = ort.InferenceSession(
            str(self.model_path),
            providers=["CPUExecutionProvider"],
        )

        self.input_name = self.session.get_inputs()[0].name
        self.output_name = self.session.get_outputs()[0].name

    def _preprocess(self, mouth_image: Image.Image) -> np.ndarray:
        image = mouth_image.convert("RGB").resize(
            (self.IMAGE_SIZE, self.IMAGE_SIZE),
            Image.Resampling.BILINEAR,
        )

        image_array = np.asarray(
            image,
            dtype=np.float32,
        ) / 255.0

        image_array = (
            image_array - self.IMAGENET_MEAN
        ) / self.IMAGENET_STD

        # HWC -> CHW -> NCHW
        image_array = np.transpose(
            image_array,
            (2, 0, 1),
        )

        image_array = np.expand_dims(
            image_array,
            axis=0,
        )

        return np.ascontiguousarray(
            image_array,
            dtype=np.float32,
        )

    @staticmethod
    def _softmax(logits: np.ndarray) -> np.ndarray:
        logits = logits - np.max(
            logits,
            axis=0,
            keepdims=True,
        )

        exp_logits = np.exp(logits)

        return exp_logits / np.maximum(
            np.sum(
                exp_logits,
                axis=0,
                keepdims=True,
            ),
            1e-8,
        )

    @staticmethod
    def _smoothstep(
        value: np.ndarray,
        edge0: float,
        edge1: float,
    ) -> np.ndarray:
        normalized = np.clip(
            (value - edge0) / max(edge1 - edge0, 1e-6),
            0.0,
            1.0,
        )

        return (
            normalized
            * normalized
            * (3.0 - 2.0 * normalized)
        )

    def predict(self, mouth_image: Image.Image) -> np.ndarray:
        """
        Trả về soft mask uint8 có kích thước bằng ảnh crop đầu vào.
        """

        original_width, original_height = mouth_image.size

        input_tensor = self._preprocess(mouth_image)

        output = self.session.run(
            [self.output_name],
            {
                self.input_name: input_tensor,
            },
        )[0]

        if output.ndim != 4 or output.shape[1] < 4:
            raise RuntimeError(
                f"Output ONNX không hợp lệ: {output.shape}"
            )

        # [1, 4, 256, 256] -> [4, 256, 256]
        logits = output[0]
        probabilities = self._softmax(logits)

        upper_lip_probability = probabilities[1]
        inner_mouth_probability = probabilities[2]
        lower_lip_probability = probabilities[3]

        # Gộp môi trên + môi dưới, đồng thời giảm vùng răng/khe miệng.
        lip_probability = (
            upper_lip_probability
            + lower_lip_probability
            - inner_mouth_probability * 0.55
        )

        lip_probability = np.clip(
            lip_probability,
            0.0,
            1.0,
        )

        # Loại bớt nhiễu xác suất thấp nhưng vẫn giữ đường viền mềm.
        lip_probability = self._smoothstep(
            lip_probability,
            edge0=0.10,
            edge1=0.82,
        )

        mask_256 = np.clip(
            lip_probability * 255.0,
            0,
            255,
        ).astype(np.uint8)

        mask_image = Image.fromarray(
            mask_256,
            mode="L",
        )

        # Blur nhẹ ở kích thước model để giảm viền đa giác.
        mask_image = mask_image.filter(
            ImageFilter.GaussianBlur(radius=0.9)
        )

        # Soft mask phải resize bằng BILINEAR, không dùng NEAREST.
        mask_image = mask_image.resize(
            (original_width, original_height),
            Image.Resampling.BILINEAR,
        )

        # Làm mềm nhẹ lần cuối sau khi phóng về kích thước crop.
        final_blur_radius = max(
            0.45,
            min(original_width, original_height) / 420.0,
        )

        mask_image = mask_image.filter(
            ImageFilter.GaussianBlur(
                radius=final_blur_radius
            )
        )

        return np.asarray(
            mask_image,
            dtype=np.uint8,
        )
