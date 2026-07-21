# Elly Beauty – Huấn luyện AI phát hiện mụn bằng Acne04-v2

## Quan trọng

Bộ `elly_skin_ai_starter` cũ không được dùng trực tiếp để huấn luyện
Acne04-v2 vì:

- code cũ dự đoán 8 vấn đề da theo vùng;
- Acne04-v2 chỉ có nhãn cho tổn thương mụn;
- nhãn Acne04-v2 là tâm và bán kính từng tổn thương;
- bài toán đúng là object detection, không phải classification 8 nhãn.

Bộ thư mục này đã chuyển quy trình sang YOLO object detection.

## Cấu trúc dữ liệu đầu vào đang dùng

```text
D:\datasets\acne04v2-main\
├── Acne04-v2_annotations.json
└── Classification\
    └── JPEGImages\
        ├── levle0_...
        ├── levle1_...
        ├── levle2_...
        └── levle3_...
```

Không đổi tên `levle` vì đây là tên file gốc.

## Bước 1 – giải nén bộ code này

Ví dụ:

```text
D:\elly_acne_ai_yolo
```

Mở thư mục bằng VS Code.

## Bước 2 – tạo môi trường Python

Mở Terminal trong VS Code:

```powershell
cd D:\elly_acne_ai_yolo
py -3.12 -m venv .venv
.venv\Scripts\activate
python -m pip install --upgrade pip
pip install -r requirements.txt
```

Nếu máy không có Python 3.12 nhưng có `python`, dùng:

```powershell
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
```

## Bước 3 – kiểm tra dataset

Nhấp đúp:

```text
01_verify_dataset.bat
```

Kết quả cần có:

```text
Số ảnh khai báo trong JSON : 1204
Số tổn thương trong JSON   : 32443
Số ảnh còn thiếu           : 0
```

Chỉ tiếp tục khi ảnh thiếu bằng 0.

## Bước 4 – chuyển sang YOLO

Nhấp đúp:

```text
02_prepare_yolo.bat
```

Kết quả:

```text
D:\datasets\acne_yolo\
├── images\
│   ├── train\
│   ├── val\
│   └── test\
├── labels\
│   ├── train\
│   ├── val\
│   └── test\
├── acne_detection.yaml
├── split_manifest.csv
└── severity_thresholds.json
```

YOLO dùng bounding box. Nhãn gốc là hình tròn nên script chuyển thành
hình vuông có tâm trùng với tổn thương và cạnh mặc định bằng `2 × radius`.

## Bước 5 – xem nhãn có đúng không

Nhấp đúp:

```text
03_visual_check.bat
```

Mở:

```text
D:\datasets\acne_visual_check
```

Kiểm tra khoảng 20 ảnh:

- ô xanh phải nằm quanh tổn thương mụn;
- không được lệch hàng loạt;
- không được quá to hoặc quá nhỏ bất thường.

Nếu ô quá nhỏ, chạy lại prepare với:

```powershell
python prepare_yolo_dataset.py `
  --images "D:\datasets\acne04v2-main\Classification\JPEGImages" `
  --json "D:\datasets\acne04v2-main\Acne04-v2_annotations.json" `
  --output "D:\datasets\acne_yolo" `
  --box-scale 2.5
```

## Bước 6 – chạy thử pipeline

Nhấp đúp:

```text
04_smoke_train.bat
```

Đây chỉ là 5 epoch, ảnh 640 px. Mục tiêu là xác nhận:

- code chạy;
- YAML đúng;
- ảnh và label đúng;
- không có lỗi CUDA/RAM;
- tạo được `best.pt`.

Không dùng kết quả smoke test để đưa vào website.

## Bước 7 – huấn luyện thật

Nhấp đúp:

```text
05_train_real.bat
```

Cấu hình mặc định:

```text
model  = yolov8s.pt
epochs = 150
imgsz  = 1280
batch  = 4
```

Tổn thương mụn nhỏ nên ảnh 1280 thường phù hợp hơn 640, nhưng cần nhiều
VRAM. Nếu báo hết bộ nhớ:

1. giảm `batch` từ 4 xuống 2 hoặc 1;
2. nếu vẫn lỗi, giảm `imgsz` từ 1280 xuống 960;
3. chỉ giảm xuống 640 khi máy quá yếu.

Máy chỉ có CPU vẫn chạy được nhưng có thể rất lâu. Có thể dùng Google
Colab GPU để huấn luyện.

File tốt nhất được lưu tại:

```text
runs\acne\yolov8s_acne04v2\weights\best.pt
```

## Bước 8 – đánh giá trên test

```powershell
python evaluate_acne.py `
  --weights "runs\acne\yolov8s_acne04v2\weights\best.pt" `
  --data "D:\datasets\acne_yolo\acne_detection.yaml" `
  --split test `
  --imgsz 1280 `
  --output acne_metrics.json
```

Cần báo cáo:

- Precision;
- Recall;
- mAP50;
- mAP50-95.

Không chỉ dùng accuracy.

## Bước 9 – thử một ảnh mới

```powershell
python predict_acne.py `
  --weights "runs\acne\yolov8s_acne04v2\weights\best.pt" `
  --source "D:\anh-thu\face.jpg" `
  --thresholds "D:\datasets\acne_yolo\severity_thresholds.json" `
  --imgsz 1280 `
  --conf 0.25 `
  --save-images
```

Kết quả JSON gồm:

- có phát hiện mụn hay không;
- số tổn thương;
- tọa độ từng tổn thương;
- độ tin cậy;
- mức độ 0–3 ước lượng theo dataset.

## Bước 10 – chạy API Python

```powershell
$env:ACNE_MODEL_PATH="runs\acne\yolov8s_acne04v2\weights\best.pt"
$env:ACNE_THRESHOLD_PATH="D:\datasets\acne_yolo\severity_thresholds.json"

uvicorn api_acne:app --host 127.0.0.1 --port 8001 --reload
```

Kiểm tra:

```text
http://127.0.0.1:8001/health
```

API phân tích:

```text
POST http://127.0.0.1:8001/analyze-acne
form-data:
    image = ảnh khuôn mặt
```

## Chưa làm ngay

Chưa nối React/Laravel trước khi:

1. dataset kiểm tra đạt;
2. hình nhãn kiểm tra đúng;
3. smoke test chạy xong;
4. huấn luyện thật tạo `best.pt`;
5. đánh giá test có kết quả chấp nhận được;
6. thử ảnh ngoài dataset.

## Phạm vi kết luận

Với Acne04-v2, hệ thống chỉ nên công bố:

- phát hiện tổn thương mụn;
- đếm số tổn thương;
- hiển thị vị trí;
- ước lượng mức độ tình trạng mụn.

Không công bố mô hình phát hiện thâm, lỗ chân lông hoặc kích ứng.
