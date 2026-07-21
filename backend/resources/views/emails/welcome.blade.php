<!DOCTYPE html>
<html lang="vi">
<head>
    <meta charset="UTF-8">
    <title>Chào mừng</title>
</head>
<body style="font-family: Arial, sans-serif; background:#f8fafc; padding:20px;">
    <div style="max-width:600px; margin:auto; background:white; border-radius:12px; overflow:hidden; box-shadow:0 4px 20px rgba(0,0,0,0.08);">
        <div style="background:#1d4ed8; color:white; padding:30px; text-align:center;">
            <h1>🎉 Chào mừng {{ $user->name ?? $user->full_name }}!</h1>
        </div>

        <div style="padding:30px;">
            <p>Xin chào <strong>{{ $user->name ?? $user->full_name }}</strong>,</p>

            <p>Cảm ơn bạn đã đăng ký tài khoản tại <strong>Elly Beauty</strong>.</p>

            <ul>
                <li><strong>Email:</strong> {{ $user->email }}</li>
            </ul>

            <p>Bạn có thể đăng nhập và trải nghiệm ngay.</p>
        </div>
    </div>
</body>
</html>