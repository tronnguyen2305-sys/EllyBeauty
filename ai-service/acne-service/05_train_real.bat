@echo off
cd /d %~dp0
python train_acne.py ^
  --data "D:\datasets\acne_yolo\acne_detection.yaml" ^
  --model yolov8s.pt ^
  --epochs 150 ^
  --imgsz 1280 ^
  --batch 4 ^
  --name yolov8s_acne04v2
pause
