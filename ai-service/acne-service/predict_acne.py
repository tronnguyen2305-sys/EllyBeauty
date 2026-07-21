from __future__ import annotations

import argparse
import json
from pathlib import Path

import cv2
from ultralytics import YOLO


SEVERITY_NAMES = {
    0: "Không đáng kể / mức 0",
    1: "Nhẹ / mức 1",
    2: "Trung bình / mức 2",
    3: "Nặng / mức 3",
}


def get_level(count: int, config: dict) -> int:
    thresholds = config["thresholds"]

    if count <= thresholds["level_0_max"]:
        return 0

    if count <= thresholds["level_1_max"]:
        return 1

    if count <= thresholds["level_2_max"]:
        return 2

    return 3


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Phát hiện mụn bằng mô hình YOLO."
    )

    parser.add_argument(
        "--weights",
        required=True,
        help="Đường dẫn đến file best.pt",
    )

    parser.add_argument(
        "--source",
        required=True,
        help="Đường dẫn ảnh hoặc thư mục ảnh cần phân tích",
    )

    parser.add_argument(
        "--thresholds",
        required=True,
        help="Đường dẫn severity_thresholds.json",
    )

    parser.add_argument(
        "--imgsz",
        type=int,
        default=1280,
    )

    parser.add_argument(
        "--conf",
        type=float,
        default=0.25,
    )

    parser.add_argument(
        "--output",
        default="prediction.json",
    )

    parser.add_argument(
        "--save-images",
        action="store_true",
        help="Lưu ảnh chỉ có khung, không có chữ và confidence",
    )

    args = parser.parse_args()

    threshold_path = Path(args.thresholds)

    if not threshold_path.exists():
        raise FileNotFoundError(
            f"Không tìm thấy file ngưỡng: {threshold_path}"
        )

    weights_path = Path(args.weights)

    if not weights_path.exists():
        raise FileNotFoundError(
            f"Không tìm thấy mô hình: {weights_path}"
        )

    source_path = Path(args.source)

    if not source_path.exists():
        raise FileNotFoundError(
            f"Không tìm thấy ảnh hoặc thư mục ảnh: {source_path}"
        )

    severity_config = json.loads(
        threshold_path.read_text(encoding="utf-8")
    )

    model = YOLO(str(weights_path))

    # Không dùng save=True vì YOLO sẽ tự chèn chữ acne và confidence.
    results = model.predict(
        source=str(source_path),
        imgsz=args.imgsz,
        conf=args.conf,
        iou=0.5,
        max_det=500,
        save=False,
        verbose=False,
    )

    output = []

    for result in results:
        detections = []

        if result.boxes is not None:
            for box in result.boxes:
                xyxy = box.xyxy[0].cpu().tolist()
                confidence = float(box.conf[0].cpu())

                detections.append({
                    "x1": round(xyxy[0], 2),
                    "y1": round(xyxy[1], 2),
                    "x2": round(xyxy[2], 2),
                    "y2": round(xyxy[3], 2),
                    "confidence": round(confidence, 4),
                })

        lesion_count = len(detections)
        severity_level = get_level(
            lesion_count,
            severity_config,
        )

        output.append({
            "image": result.path,
            "acne_detected": lesion_count > 0,
            "lesion_count": lesion_count,
            "severity_level": severity_level,
            "severity_name": SEVERITY_NAMES[severity_level],
            "detections": detections,
            "warning": (
                "Mức độ chỉ là ước lượng theo dữ liệu Acne04-v2, "
                "không thay thế chẩn đoán của bác sĩ."
            ),
        })

        # Lưu ảnh chỉ có khung, không có tên lớp và confidence.
        if args.save_images:
            save_dir = Path("runs") / "predict_clean"
            save_dir.mkdir(
                parents=True,
                exist_ok=True,
            )

            plotted_image = result.plot(
                labels=False,
                conf=False,
                boxes=True,
                line_width=1,
            )

            source_name = Path(result.path).name
            save_path = save_dir / source_name

            saved = cv2.imwrite(
                str(save_path),
                plotted_image,
            )

            if saved:
                print(
                    "Đã lưu ảnh chỉ có khung tại:",
                    save_path.resolve(),
                )
            else:
                print(
                    "Không thể lưu ảnh tại:",
                    save_path.resolve(),
                )

    output_path = Path(args.output)

    output_path.write_text(
        json.dumps(
            output,
            ensure_ascii=False,
            indent=2,
        ),
        encoding="utf-8",
    )

    print(
        json.dumps(
            output,
            ensure_ascii=False,
            indent=2,
        )
    )

    print(
        "Đã lưu kết quả JSON tại:",
        output_path.resolve(),
    )


if __name__ == "__main__":
    main()