@echo off
cd /d %~dp0
python verify_acne04.py ^
  --images "D:\datasets\acne04v2-main\Classification\JPEGImages" ^
  --json "D:\datasets\acne04v2-main\Acne04-v2_annotations.json"
pause
