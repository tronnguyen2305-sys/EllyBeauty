import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "../../hooks/useTranslation";

function OAuthSuccess() {
    const navigate = useNavigate();
    const { tr } = useTranslation();
    const hasRun = useRef(false);

    const decodeOAuthUser = (userEncoded) => {
        if (!userEncoded) return null;

        // Bước 1: decode URL trước
        const decoded = decodeURIComponent(userEncoded);

        // Trường hợp backend gửi JSON thẳng
        try {
            return JSON.parse(decoded);
        } catch {}

        // Trường hợp backend gửi base64 / base64url
        try {
            let base64 = decoded
                .replace(/-/g, "+")
                .replace(/_/g, "/");

            // Thêm padding nếu thiếu dấu =
            base64 += "=".repeat((4 - (base64.length % 4)) % 4);

            const json = atob(base64);
            return JSON.parse(json);
        } catch (error) {
            console.error("Không decode được user OAuth:", error);
            return null;
        }
    };

    const goByRole = (user) => {
        console.log("OAUTH USER DECODED:", user);

        const roleId = Number(user?.role_id);
        const roleName = String(user?.role?.name || user?.role || "").toLowerCase();

        if (roleId === 1 || roleName === "admin") {
            navigate("/admin", { replace: true });
        } else {
            navigate("/", { replace: true });
        }
    };

    useEffect(() => {
        if (hasRun.current) return;
        hasRun.current = true;

        const params = new URLSearchParams(window.location.search);

        const token =
            params.get("token") ||
            params.get("access_token");

        const userEncoded = params.get("user");

        console.log("OAUTH TOKEN:", token);
        console.log("OAUTH USER ENCODED:", userEncoded);

        const savedToken = localStorage.getItem("token");
        const savedUserRaw = localStorage.getItem("user");

        // Nếu callback không có token nhưng đã có token cũ,
        // vẫn phải kiểm tra role để chuyển đúng trang admin.
        if (!token && savedToken && savedUserRaw) {
            try {
                const savedUser = JSON.parse(savedUserRaw);
                goByRole(savedUser);
                return;
            } catch {
                localStorage.clear();
                navigate("/login", { replace: true });
                return;
            }
        }

        if (!token) {
            alert(tr('Đăng nhập thành công nhưng không nhận được token.', 'Login succeeded, but no token was received.'));
            navigate("/login", { replace: true });
            return;
        }

        localStorage.setItem("token", token);

        const user = decodeOAuthUser(userEncoded);

        if (!user) {
            alert(tr('Đăng nhập thành công nhưng không đọc được thông tin tài khoản.', 'Login succeeded, but account information could not be read.'));
            navigate("/", { replace: true });
            return;
        }

        localStorage.setItem("user", JSON.stringify(user));

        // Báo cho Header / Cart / Profile biết user đã đổi
        window.dispatchEvent(new Event("authChanged"));

        goByRole(user);
    }, [navigate]);

    return (
        <div style={{ padding: 40, textAlign: "center" }}>
            <h2>{tr('Đang đăng nhập...', 'Signing in...')}</h2>
        </div>
    );
}

export default OAuthSuccess;