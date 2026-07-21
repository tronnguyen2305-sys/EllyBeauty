from __future__ import annotations

import argparse
import json
from collections import Counter, defaultdict
from pathlib import Path


IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}


def parse_grade(file_name: str) -> int | None:
    name = Path(file_name).stem.lower()
    for prefix in ("levle", "level"):
        if name.startswith(prefix):
            remainder = name[len(prefix):]
            if remainder and remainder[0].isdigit():
                grade = int(remainder[0])
                if grade in {0, 1, 2, 3}:
                    return grade
    return None


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Kiểm tra ảnh ACNE04 và nhãn Acne04-v2."
    )
    parser.add_argument("--images", required=True, help="Thư mục JPEGImages")
    parser.add_argument("--json", required=True, help="Acne04-v2_annotations.json")
    args = parser.parse_args()

    image_dir = Path(args.images)
    json_path = Path(args.json)

    if not image_dir.exists():
        raise FileNotFoundError(f"Không tìm thấy thư mục ảnh: {image_dir}")
    if not json_path.exists():
        raise FileNotFoundError(f"Không tìm thấy file JSON: {json_path}")

    with json_path.open("r", encoding="utf-8") as file:
        data = json.load(file)

    image_records = data.get("images", [])
    annotation_records = data.get("annotations", [])

    actual_images = [
        path for path in image_dir.rglob("*")
        if path.is_file() and path.suffix.lower() in IMAGE_EXTENSIONS
    ]
    actual_by_name = {path.name.lower(): path for path in actual_images}

    json_names = [Path(item["file_name"]).name.lower() for item in image_records]
    missing = sorted(name for name in json_names if name not in actual_by_name)

    annotations_by_image = defaultdict(int)
    for ann in annotation_records:
        annotations_by_image[ann["image_id"]] += 1

    grade_counts = Counter()
    lesion_counts_by_grade = defaultdict(list)

    for item in image_records:
        grade = parse_grade(item["file_name"])
        if grade is not None:
            grade_counts[grade] += 1
            lesion_counts_by_grade[grade].append(
                annotations_by_image.get(item["id"], 0)
            )

    print("=" * 66)
    print("KIỂM TRA ACNE04-V2")
    print("=" * 66)
    print(f"Tổng ảnh thực tế trong JPEGImages : {len(actual_images)}")
    print(f"Số ảnh khai báo trong JSON       : {len(image_records)}")
    print(f"Số tổn thương trong JSON         : {len(annotation_records)}")
    print(f"Số ảnh khớp JSON                 : {len(image_records) - len(missing)}")
    print(f"Số ảnh còn thiếu                 : {len(missing)}")
    print(f"Phân bố mức độ từ tên ảnh        : {dict(sorted(grade_counts.items()))}")

    for grade in sorted(lesion_counts_by_grade):
        counts = lesion_counts_by_grade[grade]
        if counts:
            print(
                f"  Level {grade}: min={min(counts)}, "
                f"max={max(counts)}, trung bình={sum(counts)/len(counts):.2f}"
            )

    if missing:
        print("\n20 ảnh thiếu đầu tiên:")
        for name in missing[:20]:
            print(" -", name)
        raise SystemExit(
            "\nCHƯA ĐỦ: Hãy kiểm tra lại đường dẫn ảnh hoặc giải nén dataset."
        )

    if len(image_records) != 1204:
        print(
            "\nCẢNH BÁO: Repo chính thức mô tả bản v2 gồm 1.204 ảnh. "
            f"File của bạn đang có {len(image_records)} ảnh."
        )

    if len(annotation_records) != 32443:
        print(
            "CẢNH BÁO: Repo chính thức mô tả 32.443 tổn thương. "
            f"File của bạn đang có {len(annotation_records)}."
        )

    print("\nĐẠT: Tất cả ảnh được khai báo trong JSON đều tồn tại.")


if __name__ == "__main__":
    main()
