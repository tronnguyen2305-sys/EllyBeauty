from __future__ import annotations

import argparse
import json
from collections import Counter
from pathlib import Path
from typing import Any

import cv2
import torch
from ultralytics import YOLO


# =========================================================
# 1. TÊN LOẠI TỔN THƯƠNG SONG NGỮ
# =========================================================

TYPE_NAMES: dict[str, dict[str, str]] = {
    "blackheads": {
        "vi": "Mụn đầu đen",
        "en": "Blackheads",
    },
    "whiteheads": {
        "vi": "Mụn đầu trắng",
        "en": "Whiteheads",
    },
    "papules": {
        "vi": "Sẩn đỏ",
        "en": "Papules",
    },
    "pustules": {
        "vi": "Mụn mủ",
        "en": "Pustules",
    },
    "nodules": {
        "vi": "Mụn nốt sâu",
        "en": "Nodules",
    },
    "dark spot": {
        "vi": "Vết thâm",
        "en": "Dark spots",
    },
}


# Chỉ các lớp này được tính là mụn đang hoạt động.
# "dark spot" được thống kê riêng và không cộng vào mức độ mụn.
ACTIVE_ACNE_TYPES: set[str] = {
    "blackheads",
    "whiteheads",
    "papules",
    "pustules",
    "nodules",
}


# =========================================================
# 2. MỨC ĐỘ SONG NGỮ
# =========================================================

SEVERITY_NAMES: dict[int, dict[str, str]] = {
    0: {
        "code": "MINIMAL",
        "vi": "Không đáng kể / mức 0",
        "en": "Minimal / level 0",
    },
    1: {
        "code": "MILD",
        "vi": "Nhẹ / mức 1",
        "en": "Mild / level 1",
    },
    2: {
        "code": "MODERATE",
        "vi": "Trung bình / mức 2",
        "en": "Moderate / level 2",
    },
    3: {
        "code": "SEVERE",
        "vi": "Nặng / mức 3",
        "en": "Severe / level 3",
    },
}


# =========================================================
# 3. CẢNH BÁO SONG NGỮ
# =========================================================

WARNING_MESSAGES: dict[str, dict[str, str]] = {
    "DEEP_NODULE_DETECTED": {
        "vi": "Phát hiện mụn nốt sâu. Bạn nên tham khảo bác sĩ da liễu.",
        "en": (
            "Deep acne nodules were detected. "
            "Consider consulting a dermatologist."
        ),
    },
    "MULTIPLE_PUSTULES": {
        "vi": "Phát hiện nhiều mụn mủ. Không nên tự ý nặn hoặc chọc mụn.",
        "en": (
            "Multiple pustules were detected. "
            "Avoid squeezing or picking them."
        ),
    },
    "MULTIPLE_INFLAMMATORY_LESIONS": {
        "vi": "Phát hiện nhiều tổn thương mụn viêm trên da.",
        "en": "Multiple inflammatory acne lesions were detected.",
    },
    "DARK_SPOTS_DETECTED": {
        "vi": "Phát hiện vết thâm sau mụn.",
        "en": "Post-acne dark spots were detected.",
    },
    "ONLY_DARK_SPOTS_DETECTED": {
        "vi": (
            "Không phát hiện mụn đang hoạt động, "
            "nhưng có dấu hiệu vết thâm."
        ),
        "en": (
            "No active acne was detected, "
            "but dark spots were found."
        ),
    },
}


DISCLAIMER = {
    "vi": (
        "Kết quả chỉ hỗ trợ phân tích và gợi ý mỹ phẩm. "
        "Mức độ được ước lượng từ số lượng tổn thương dựa trên "
        "ngưỡng xây dựng từ Acne04-v2, không thay thế chẩn đoán "
        "hoặc điều trị của bác sĩ da liễu."
    ),
    "en": (
        "This result is intended only to support cosmetic analysis "
        "and product recommendations. Severity is estimated from lesion "
        "counts using thresholds derived from Acne04-v2 and does not "
        "replace diagnosis or treatment by a dermatologist."
    ),
}


# =========================================================
# 4. HÀM TIỆN ÍCH
# =========================================================

def normalize_class_name(name: str) -> str:
    """
    Chuẩn hóa tên lớp từ mô hình.

    Ví dụ:
        Dark_Spot -> dark spot
        Papules   -> papules
    """
    return " ".join(
        name.strip().lower().replace("_", " ").split()
    )


def canonical_class_name(name: str) -> str:
    """
    Đưa các tên số ít/số nhiều về một mã lớp thống nhất.
    """
    aliases = {
        "blackhead": "blackheads",
        "blackheads": "blackheads",
        "whitehead": "whiteheads",
        "whiteheads": "whiteheads",
        "papule": "papules",
        "papules": "papules",
        "pustule": "pustules",
        "pustules": "pustules",
        "nodule": "nodules",
        "nodules": "nodules",
        "dark spot": "dark spot",
        "dark spots": "dark spot",
    }

    normalized = normalize_class_name(name)
    return aliases.get(normalized, normalized)


def get_type_names(class_name: str) -> dict[str, str]:
    """
    Lấy tên tiếng Việt và tiếng Anh của một mã lớp.
    """
    return TYPE_NAMES.get(
        class_name,
        {
            "vi": class_name,
            "en": class_name,
        },
    )


def load_severity_config(path: Path) -> dict[str, Any]:
    """
    Đọc và kiểm tra file severity_thresholds.json.
    """
    try:
        config = json.loads(
            path.read_text(encoding="utf-8")
        )
    except json.JSONDecodeError as error:
        raise ValueError(
            f"File mức độ không phải JSON hợp lệ: {error}"
        ) from error

    if "thresholds" not in config:
        raise ValueError(
            "File severity_thresholds.json thiếu trường 'thresholds'."
        )

    thresholds = config["thresholds"]

    required_keys = {
        "level_0_max",
        "level_1_max",
        "level_2_max",
    }

    missing_keys = required_keys - set(thresholds.keys())

    if missing_keys:
        raise ValueError(
            "File mức độ thiếu các trường: "
            + ", ".join(sorted(missing_keys))
        )

    values = [
        thresholds["level_0_max"],
        thresholds["level_1_max"],
        thresholds["level_2_max"],
    ]

    if not all(isinstance(value, (int, float)) for value in values):
        raise ValueError("Các ngưỡng mức độ phải là số.")

    if not (values[0] < values[1] < values[2]):
        raise ValueError(
            "Các ngưỡng mức độ phải tăng dần: "
            "level_0_max < level_1_max < level_2_max."
        )

    return config


def get_severity_level(
    active_acne_count: int,
    config: dict[str, Any],
) -> int:
    """
    Ước lượng mức độ từ số lượng mụn đang hoạt động.

    Vết thâm không được cộng vào active_acne_count.
    """
    thresholds = config["thresholds"]

    if active_acne_count <= thresholds["level_0_max"]:
        return 0

    if active_acne_count <= thresholds["level_1_max"]:
        return 1

    if active_acne_count <= thresholds["level_2_max"]:
        return 2

    return 3


def build_warning_codes(
    type_counter: Counter[str],
    active_acne_count: int,
    dark_spot_count: int,
) -> list[str]:
    """
    Sinh mã cảnh báo ổn định để React tự dịch bằng i18n.
    """
    warning_codes: list[str] = []

    nodule_count = type_counter.get("nodules", 0)
    pustule_count = type_counter.get("pustules", 0)
    papule_count = type_counter.get("papules", 0)

    if nodule_count > 0:
        warning_codes.append("DEEP_NODULE_DETECTED")

    if pustule_count >= 5:
        warning_codes.append("MULTIPLE_PUSTULES")

    if papule_count + pustule_count >= 10:
        warning_codes.append("MULTIPLE_INFLAMMATORY_LESIONS")

    if dark_spot_count > 0:
        warning_codes.append("DARK_SPOTS_DETECTED")

    if active_acne_count == 0 and dark_spot_count > 0:
        warning_codes.append("ONLY_DARK_SPOTS_DETECTED")

    return warning_codes


def build_warning_messages(
    warning_codes: list[str],
) -> dict[str, list[str]]:
    """
    Trả câu cảnh báo song ngữ.
    React vẫn nên ưu tiên warning_codes kết hợp i18n.
    """
    return {
        "vi": [
            WARNING_MESSAGES[code]["vi"]
            for code in warning_codes
            if code in WARNING_MESSAGES
        ],
        "en": [
            WARNING_MESSAGES[code]["en"]
            for code in warning_codes
            if code in WARNING_MESSAGES
        ],
    }


def validate_probability(
    value: float,
    argument_name: str,
) -> None:
    if not 0.0 <= value <= 1.0:
        raise ValueError(
            f"{argument_name} phải nằm trong khoảng từ 0 đến 1."
        )


# =========================================================
# 5. CHƯƠNG TRÌNH CHÍNH
# =========================================================

def main() -> None:
    parser = argparse.ArgumentParser(
        description=(
            "Phát hiện loại mụn, đếm tổn thương, "
            "ước lượng mức độ và xuất kết quả song ngữ."
        )
    )

    parser.add_argument(
        "--weights",
        required=True,
        help=(
            "Đường dẫn đến best.pt của mô hình "
            "nhận diện loại mụn."
        ),
    )

    parser.add_argument(
        "--source",
        required=True,
        help=(
            "Đường dẫn ảnh, thư mục ảnh hoặc nguồn "
            "được Ultralytics hỗ trợ."
        ),
    )

    parser.add_argument(
        "--thresholds",
        required=True,
        help="Đường dẫn đến severity_thresholds.json.",
    )

    parser.add_argument(
        "--imgsz",
        type=int,
        default=960,
        help="Kích thước ảnh đầu vào. Mặc định: 960.",
    )

    parser.add_argument(
        "--conf",
        type=float,
        default=0.25,
        help="Ngưỡng confidence. Mặc định: 0.25.",
    )

    parser.add_argument(
        "--iou",
        type=float,
        default=0.5,
        help="Ngưỡng IoU cho NMS. Mặc định: 0.5.",
    )

    parser.add_argument(
        "--max-det",
        type=int,
        default=500,
        help=(
            "Số lượng phát hiện tối đa trên mỗi ảnh. "
            "Mặc định: 500."
        ),
    )

    parser.add_argument(
        "--device",
        default=None,
        help=(
            "Thiết bị chạy mô hình: 0 cho GPU đầu tiên "
            "hoặc cpu. Bỏ trống để tự chọn."
        ),
    )

    parser.add_argument(
        "--output",
        default="acne_type_result.json",
        help="Đường dẫn file JSON đầu ra.",
    )

    parser.add_argument(
        "--save-image",
        action="store_true",
        help=(
            "Lưu ảnh chỉ có khung, không hiện tên lớp "
            "và confidence."
        ),
    )

    parser.add_argument(
        "--save-dir",
        default="runs/acne_type_analysis",
        help="Thư mục lưu ảnh đã khoanh vị trí.",
    )

    parser.add_argument(
        "--line-width",
        type=int,
        default=1,
        help="Độ dày khung trên ảnh đầu ra.",
    )

    args = parser.parse_args()

    weights_path = Path(args.weights)
    source_path = Path(args.source)
    threshold_path = Path(args.thresholds)
    output_path = Path(args.output)
    save_dir = Path(args.save_dir)

    if not weights_path.is_file():
        raise FileNotFoundError(
            f"Không tìm thấy mô hình: {weights_path}"
        )

    if not source_path.exists():
        raise FileNotFoundError(
            f"Không tìm thấy nguồn ảnh: {source_path}"
        )

    if not threshold_path.is_file():
        raise FileNotFoundError(
            f"Không tìm thấy file mức độ: {threshold_path}"
        )

    if args.imgsz <= 0:
        raise ValueError("--imgsz phải lớn hơn 0.")

    if args.max_det <= 0:
        raise ValueError("--max-det phải lớn hơn 0.")

    if args.line_width <= 0:
        raise ValueError("--line-width phải lớn hơn 0.")

    validate_probability(args.conf, "--conf")
    validate_probability(args.iou, "--iou")

    severity_config = load_severity_config(
        threshold_path
    )

    if args.device is None:
        device: str | int = (
            0 if torch.cuda.is_available() else "cpu"
        )
    else:
        device = args.device

    print("Thiết bị phân tích:", device)

    model = YOLO(str(weights_path))

    results = model.predict(
        source=str(source_path),
        imgsz=args.imgsz,
        conf=args.conf,
        iou=args.iou,
        max_det=args.max_det,
        device=device,
        save=False,
        verbose=False,
    )

    reports: list[dict[str, Any]] = []

    for result in results:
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

        # Tổng số mọi đối tượng, gồm mụn và vết thâm.
        total_detections = len(detections)

        # Chỉ đếm mụn đang hoạt động.
        active_acne_count = sum(
            type_counter.get(acne_type, 0)
            for acne_type in ACTIVE_ACNE_TYPES
        )

        # Vết thâm được tách riêng.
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

        # Chỉ chọn loại mụn đang hoạt động làm loại chính.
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

        report: dict[str, Any] = {
            "image": str(result.path),

            # Mã và trạng thái ổn định cho frontend.
            "condition_code": "ACNE",
            "acne_detected": active_acne_count > 0,

            # Số lượng.
            "total_detections": total_detections,
            "active_acne_count": active_acne_count,
            "dark_spot_count": dark_spot_count,

            # Mức độ.
            "severity_level": severity_level,
            "severity_code": severity_info["code"],
            "severity_name_vi": severity_info["vi"],
            "severity_name_en": severity_info["en"],

            # Loại mụn chính.
            "dominant_acne_type": dominant_acne_type,
            "dominant_acne_type_name_vi": dominant_name_vi,
            "dominant_acne_type_name_en": dominant_name_en,

            # Thống kê và vị trí chi tiết.
            "type_counts": type_counts,
            "detections": detections,

            # Cảnh báo.
            "warning_codes": warning_codes,
            "warning_messages_vi": warning_messages["vi"],
            "warning_messages_en": warning_messages["en"],

            # Thông báo giới hạn hệ thống.
            "disclaimer_vi": DISCLAIMER["vi"],
            "disclaimer_en": DISCLAIMER["en"],

            # Thông tin chạy mô hình.
            "model_info": {
                "weights": str(weights_path.resolve()),
                "image_size": args.imgsz,
                "confidence_threshold": args.conf,
                "iou_threshold": args.iou,
                "device": str(device),
            },
        }

        reports.append(report)

        if args.save_image:
            save_dir.mkdir(
                parents=True,
                exist_ok=True,
            )

            # Chỉ vẽ khung, không có chữ và confidence.
            plotted_image = result.plot(
                boxes=True,
                labels=False,
                conf=False,
                line_width=args.line_width,
            )

            image_name = Path(result.path).name
            save_path = save_dir / image_name

            saved = cv2.imwrite(
                str(save_path),
                plotted_image,
            )

            if saved:
                print(
                    "Ảnh khoanh vị trí đã lưu tại:",
                    save_path.resolve(),
                )
            else:
                print(
                    "Không thể lưu ảnh tại:",
                    save_path.resolve(),
                )

    output_path.parent.mkdir(
        parents=True,
        exist_ok=True,
    )

    output_path.write_text(
        json.dumps(
            reports,
            ensure_ascii=False,
            indent=2,
        ),
        encoding="utf-8",
    )

    print(
        json.dumps(
            reports,
            ensure_ascii=False,
            indent=2,
        )
    )

    print(
        "Báo cáo đã lưu tại:",
        output_path.resolve(),
    )


if __name__ == "__main__":
    main()
