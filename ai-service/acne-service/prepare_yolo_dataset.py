from __future__ import annotations

import argparse
import csv
import json
import math
import random
import shutil
from collections import defaultdict
from pathlib import Path

import numpy as np
from sklearn.model_selection import train_test_split


IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}


def parse_grade(file_name: str) -> int:
    name = Path(file_name).stem.lower()
    for prefix in ("levle", "level"):
        if name.startswith(prefix):
            remainder = name[len(prefix):]
            if remainder and remainder[0].isdigit():
                grade = int(remainder[0])
                if grade in {0, 1, 2, 3}:
                    return grade
    return -1


def parse_center(value) -> tuple[float, float]:
    if isinstance(value, dict):
        x = value.get("x", value.get("X"))
        y = value.get("y", value.get("Y"))
        if x is None or y is None:
            raise ValueError(f"Không đọc được coordinates dạng dict: {value}")
        return float(x), float(y)

    if isinstance(value, (list, tuple)) and len(value) >= 2:
        return float(value[0]), float(value[1])

    raise ValueError(f"Không đọc được coordinates: {value}")


def fit_severity_thresholds(rows: list[dict]) -> dict:
    """
    Tạo ngưỡng đếm mụn tham khảo từ chính tập train.

    Đây chỉ là mức độ kỹ thuật theo nhãn của dataset, không phải tiêu chuẩn
    chẩn đoán y khoa.
    """
    grouped = defaultdict(list)
    for row in rows:
        grade = row["grade"]
        if grade in {0, 1, 2, 3}:
            grouped[grade].append(row["lesion_count"])

    medians = {}
    for grade in range(4):
        values = grouped.get(grade, [])
        medians[grade] = float(np.median(values)) if values else float(grade)

    # Ép median tăng dần để tránh ngưỡng bị đảo do dữ liệu nhiễu.
    ordered = [medians[i] for i in range(4)]
    for i in range(1, 4):
        ordered[i] = max(ordered[i], ordered[i - 1] + 1)

    thresholds = [
        max(0, int(round((ordered[0] + ordered[1]) / 2))),
        int(round((ordered[1] + ordered[2]) / 2)),
        int(round((ordered[2] + ordered[3]) / 2)),
    ]

    thresholds[1] = max(thresholds[1], thresholds[0] + 1)
    thresholds[2] = max(thresholds[2], thresholds[1] + 1)

    return {
        "method": "midpoint_between_training_grade_medians",
        "grade_medians": {str(i): ordered[i] for i in range(4)},
        "thresholds": {
            "level_0_max": thresholds[0],
            "level_1_max": thresholds[1],
            "level_2_max": thresholds[2],
            "level_3_min": thresholds[2] + 1,
        },
        "warning": (
            "Ngưỡng chỉ dùng cho đồ án và phải được kiểm định. "
            "Không phải tiêu chuẩn chẩn đoán y khoa."
        ),
    }


def split_records(records: list[dict], seed: int):
    grades = [record["grade"] for record in records]

    stratify = grades if all(grade >= 0 for grade in grades) else None
    train_records, temp_records = train_test_split(
        records,
        test_size=0.20,
        random_state=seed,
        stratify=stratify,
    )

    temp_grades = [record["grade"] for record in temp_records]
    temp_stratify = temp_grades if all(grade >= 0 for grade in temp_grades) else None
    val_records, test_records = train_test_split(
        temp_records,
        test_size=0.50,
        random_state=seed,
        stratify=temp_stratify,
    )

    return {
        "train": train_records,
        "val": val_records,
        "test": test_records,
    }


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Chuyển Acne04-v2 JSON sang định dạng YOLO detection."
    )
    parser.add_argument("--images", required=True, help="Thư mục JPEGImages")
    parser.add_argument("--json", required=True, help="Acne04-v2_annotations.json")
    parser.add_argument("--output", required=True, help="Thư mục YOLO đầu ra")
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument(
        "--box-scale",
        type=float,
        default=2.0,
        help=(
            "YOLO cần bounding box. Với nhãn hình tròn, chiều rộng/cao "
            "mặc định bằng 2 × radius."
        ),
    )
    args = parser.parse_args()

    image_dir = Path(args.images)
    json_path = Path(args.json)
    output_dir = Path(args.output)

    with json_path.open("r", encoding="utf-8") as file:
        data = json.load(file)

    actual_images = [
        path for path in image_dir.rglob("*")
        if path.is_file() and path.suffix.lower() in IMAGE_EXTENSIONS
    ]
    actual_by_name = {path.name.lower(): path for path in actual_images}

    images_by_id = {item["id"]: item for item in data["images"]}
    annotations_by_image = defaultdict(list)
    for annotation in data["annotations"]:
        annotations_by_image[annotation["image_id"]].append(annotation)

    records = []
    missing = []

    for image_info in data["images"]:
        file_name = Path(image_info["file_name"]).name
        source_path = actual_by_name.get(file_name.lower())
        if source_path is None:
            missing.append(file_name)
            continue

        records.append({
            "id": image_info["id"],
            "file_name": file_name,
            "source_path": source_path,
            "width": int(image_info["width"]),
            "height": int(image_info["height"]),
            "grade": parse_grade(file_name),
            "lesion_count": len(annotations_by_image.get(image_info["id"], [])),
        })

    if missing:
        raise FileNotFoundError(
            f"Thiếu {len(missing)} ảnh. Ví dụ: {missing[:10]}"
        )

    splits = split_records(records, args.seed)

    if output_dir.exists():
        shutil.rmtree(output_dir)

    for split in splits:
        (output_dir / "images" / split).mkdir(parents=True, exist_ok=True)
        (output_dir / "labels" / split).mkdir(parents=True, exist_ok=True)

    manifest_rows = []

    for split_name, split_records_list in splits.items():
        for record in split_records_list:
            target_image = output_dir / "images" / split_name / record["file_name"]
            shutil.copy2(record["source_path"], target_image)

            label_path = (
                output_dir
                / "labels"
                / split_name
                / f"{Path(record['file_name']).stem}.txt"
            )

            yolo_lines = []
            width = record["width"]
            height = record["height"]

            for annotation in annotations_by_image.get(record["id"], []):
                center_x, center_y = parse_center(annotation["coordinates"])
                radius = float(annotation["radius"])

                box_width = max(2.0, args.box_scale * radius)
                box_height = max(2.0, args.box_scale * radius)

                x_center = min(max(center_x / width, 0.0), 1.0)
                y_center = min(max(center_y / height, 0.0), 1.0)
                normalized_w = min(max(box_width / width, 1.0 / width), 1.0)
                normalized_h = min(max(box_height / height, 1.0 / height), 1.0)

                # class_id=0: acne lesion
                yolo_lines.append(
                    f"0 {x_center:.8f} {y_center:.8f} "
                    f"{normalized_w:.8f} {normalized_h:.8f}"
                )

            label_path.write_text(
                "\n".join(yolo_lines) + ("\n" if yolo_lines else ""),
                encoding="utf-8",
            )

            manifest_rows.append({
                "file_name": record["file_name"],
                "split": split_name,
                "grade": record["grade"],
                "lesion_count": record["lesion_count"],
                "width": width,
                "height": height,
            })

    yaml_text = f"""path: {output_dir.resolve().as_posix()}
train: images/train
val: images/val
test: images/test

names:
  0: acne
"""
    (output_dir / "acne_detection.yaml").write_text(yaml_text, encoding="utf-8")

    with (output_dir / "split_manifest.csv").open(
        "w", newline="", encoding="utf-8-sig"
    ) as csv_file:
        writer = csv.DictWriter(csv_file, fieldnames=manifest_rows[0].keys())
        writer.writeheader()
        writer.writerows(manifest_rows)

    train_rows = [row for row in manifest_rows if row["split"] == "train"]
    severity = fit_severity_thresholds(train_rows)
    (output_dir / "severity_thresholds.json").write_text(
        json.dumps(severity, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    print("=" * 66)
    print("ĐÃ TẠO DATASET YOLO")
    print("=" * 66)
    for split_name in ("train", "val", "test"):
        amount = sum(row["split"] == split_name for row in manifest_rows)
        print(f"{split_name:>5}: {amount} ảnh")

    print("YAML:", output_dir / "acne_detection.yaml")
    print("Manifest:", output_dir / "split_manifest.csv")
    print("Ngưỡng mức độ:", output_dir / "severity_thresholds.json")


if __name__ == "__main__":
    main()
