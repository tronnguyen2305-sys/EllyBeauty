from __future__ import annotations

import argparse
import random
from pathlib import Path

import cv2


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--dataset", required=True, help="Thư mục acne_yolo")
    parser.add_argument("--split", default="train", choices=["train", "val", "test"])
    parser.add_argument("--count", type=int, default=20)
    parser.add_argument("--output", default="visual_check")
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()

    dataset = Path(args.dataset)
    image_dir = dataset / "images" / args.split
    label_dir = dataset / "labels" / args.split
    output_dir = Path(args.output)
    output_dir.mkdir(parents=True, exist_ok=True)

    images = sorted([
        path for path in image_dir.iterdir()
        if path.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"}
    ])

    random.Random(args.seed).shuffle(images)
    selected = images[: min(args.count, len(images))]

    for image_path in selected:
        image = cv2.imread(str(image_path))
        if image is None:
            continue

        height, width = image.shape[:2]
        label_path = label_dir / f"{image_path.stem}.txt"

        if label_path.exists():
            for line in label_path.read_text(encoding="utf-8").splitlines():
                parts = line.split()
                if len(parts) != 5:
                    continue
                _, xc, yc, bw, bh = map(float, parts)
                x1 = int((xc - bw / 2) * width)
                y1 = int((yc - bh / 2) * height)
                x2 = int((xc + bw / 2) * width)
                y2 = int((yc + bh / 2) * height)
                cv2.rectangle(image, (x1, y1), (x2, y2), (0, 255, 0), 1)

        cv2.imwrite(str(output_dir / image_path.name), image)

    print(f"Đã lưu {len(selected)} ảnh kiểm tra tại: {output_dir.resolve()}")


if __name__ == "__main__":
    main()
