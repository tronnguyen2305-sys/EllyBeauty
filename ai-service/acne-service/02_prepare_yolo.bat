@echo off
cd /d %~dp0
python prepare_yolo_dataset.py ^
  --images "D:\datasets\acne04v2-main\Classification\JPEGImages" ^
  --json "D:\datasets\acne04v2-main\Acne04-v2_annotations.json" ^
  --output "D:\datasets\acne_yolo"
pause
