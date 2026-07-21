@echo off
cd /d %~dp0
python visual_check.py ^
  --dataset "D:\datasets\acne_yolo" ^
  --split train ^
  --count 20 ^
  --output "D:\datasets\acne_visual_check"
pause
