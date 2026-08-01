<!DOCTYPE html>
<html lang="vi">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Mã xác thực đặt lại mật khẩu</title>
</head>
<body style="margin:0; padding:24px; background:#f3f8ff; font-family:Arial,Helvetica,sans-serif; color:#172033;">
    <div style="max-width:600px; margin:0 auto; overflow:hidden; border-radius:20px; background:#ffffff; box-shadow:0 12px 35px rgba(42,111,198,.12);">
        <div style="padding:30px 24px; text-align:center; background:linear-gradient(135deg,#8dccff,#3f8fff); color:#ffffff;">
            <div style="font-size:13px; letter-spacing:4px; text-transform:uppercase; opacity:.9;">Elly Beauty</div>
            <h1 style="margin:12px 0 0; font-size:25px;">Đặt lại mật khẩu</h1>
        </div>

        <div style="padding:32px 30px;">
            <p style="margin:0 0 14px; font-size:16px;">Xin chào <strong>{{ $user->name ?? 'bạn' }}</strong>,</p>
            <p style="margin:0 0 22px; line-height:1.65; color:#526077;">
                Elly Beauty nhận được yêu cầu đặt lại mật khẩu cho tài khoản
                <strong>{{ $user->email }}</strong>. Hãy nhập mã xác thực dưới đây trên trang quên mật khẩu.
            </p>

            <div style="margin:24px 0; padding:22px; border:1px dashed #70afff; border-radius:16px; background:#f5faff; text-align:center;">
                <div style="margin-bottom:8px; font-size:12px; color:#6d7b91; letter-spacing:2px; text-transform:uppercase;">Mã xác thực</div>
                <div style="font-size:36px; font-weight:800; letter-spacing:10px; color:#176fe5;">{{ $verificationCode }}</div>
            </div>

            <p style="margin:0; line-height:1.65; color:#526077;">
                Mã có hiệu lực trong <strong>{{ $expiresInMinutes }} phút</strong> và chỉ sử dụng được một lần.
                Không chia sẻ mã này với bất kỳ ai.
            </p>

            <p style="margin:24px 0 0; padding-top:20px; border-top:1px solid #e8eef7; font-size:13px; line-height:1.6; color:#8490a3;">
                Nếu bạn không yêu cầu đặt lại mật khẩu, hãy bỏ qua email này. Mật khẩu hiện tại của bạn sẽ không bị thay đổi.
            </p>
        </div>
    </div>
</body>
</html>
