from __future__ import annotations

import argparse
from pathlib import Path

import torch
from ultralytics import YOLO


def main() -> None:
    parser = argparse.ArgumentParser(description="Huấn luyện YOLO phát hiện mụn.")
    parser.add_argument("--data", required=True, help="acne_detection.yaml")
    parser.add_argument("--model", default="yolov8s.pt")
    parser.add_argument("--epochs", type=int, default=150)
    parser.add_argument("--imgsz", type=int, default=1280)
    parser.add_argument("--batch", type=int, default=4)
    parser.add_argument("--patience", type=int, default=40)
    parser.add_argument("--workers", type=int, default=0)
    parser.add_argument("--project", default="runs/acne")
    parser.add_argument("--name", default="yolov8s_acne04v2")
    parser.add_argument(
        "--device",
        default=None,
        help="Ví dụ: 0 cho GPU đầu tiên hoặc cpu. Bỏ trống để tự chọn.",
    )
    args = parser.parse_args()

    if not Path(args.data).exists():
        raise FileNotFoundError(f"Không tìm thấy YAML: {args.data}")

    if args.device is None:
        device = 0 if torch.cuda.is_available() else "cpu"
    else:
        device = args.device

    print("Thiết bị huấn luyện:", device)
    print(
        "Lưu ý: 1280 px giúp nhìn tổn thương nhỏ tốt hơn nhưng rất nặng. "
        "Nếu thiếu bộ nhớ, giảm xuống 960 hoặc 640."
    )

    model = YOLO(args.model)
    model.train(
        data=args.data,
        epochs=args.epochs,
        imgsz=args.imgsz,
        batch=args.batch,
        patience=args.patience,
        workers=args.workers,
        project=args.project,
        name=args.name,
        device=device,
        pretrained=True,
        cache=False,
        plots=True,
        seed=42,
        deterministic=True,
    )


if __name__ == "__main__":
    main()
