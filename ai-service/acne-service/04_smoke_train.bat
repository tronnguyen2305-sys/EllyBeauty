@echo off
cd /d %~dp0
python train_acne.py ^
  --data "D:\datasets\acne_yolo\acne_detection.yaml" ^
  --model yolov8n.pt ^
  --epochs 5 ^
  --imgsz 640 ^
  --batch 2 ^
  --name smoke_test
pause
