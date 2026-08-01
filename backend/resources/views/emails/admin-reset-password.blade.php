<!DOCTYPE html>
<html lang="vi">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Đặt lại mật khẩu Elly Beauty</title>
</head>
<body style="margin:0; padding:24px; background:#f3f7ff; font-family:Arial,Helvetica,sans-serif; color:#1f2937;">
    <div style="max-width:620px; margin:0 auto; background:#ffffff; border-radius:18px; overflow:hidden; box-shadow:0 10px 30px rgba(37,99,235,.12);">
        <div style="padding:28px; text-align:center; background:linear-gradient(135deg,#64b5ff,#2563eb); color:#ffffff;">
            <h1 style="margin:0; font-size:26px;">Elly Beauty</h1>
            <p style="margin:8px 0 0; opacity:.92;">Yêu cầu đặt lại mật khẩu</p>
        </div>

        <div style="padding:32px; line-height:1.65;">
            <p>Xin chào <strong>{{ $user->name ?: $user->email }}</strong>,</p>

            <p>Quản trị viên Elly Beauty đã tạo yêu cầu đặt lại mật khẩu cho tài khoản:</p>

            <p style="padding:12px 16px; background:#eff6ff; border-radius:10px;">
                <strong>{{ $user->email }}</strong>
            </p>

            <p>Nhấn nút bên dưới để đặt mật khẩu mới:</p>

            <p style="text-align:center; margin:28px 0;">
                <a href="{{ $resetUrl }}"
                   style="display:inline-block; padding:14px 24px; border-radius:12px; background:#2563eb; color:#ffffff; text-decoration:none; font-weight:700;">
                    Đặt lại mật khẩu
                </a>
            </p>

            <p>Liên kết có hiệu lực đến <strong>{{ $expiresAt->timezone('Asia/Ho_Chi_Minh')->format('H:i d/m/Y') }}</strong>.</p>

            <p style="font-size:13px; color:#6b7280; word-break:break-all;">
                Nếu nút không hoạt động, hãy sao chép liên kết này vào trình duyệt:<br>
                {{ $resetUrl }}
            </p>

            <p style="margin-top:24px; color:#b91c1c;">
                Không chia sẻ liên kết này. Sau khi đổi mật khẩu thành công, tất cả phiên đăng nhập cũ sẽ bị vô hiệu hóa.
            </p>
        </div>
    </div>
</body>
</html>
