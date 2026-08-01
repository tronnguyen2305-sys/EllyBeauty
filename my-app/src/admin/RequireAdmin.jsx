import { Navigate } from 'react-router-dom';

/* ---------------------------------------------------------
   RequireAdmin — bọc quanh AdminRoutes để chỉ user có
   role_id = 1 (admin, theo bảng `roles`) mới vào được /admin.

   Cách dùng trong App.jsx:

   <Route path="/admin" element={<RequireAdmin><AdminLayout /></RequireAdmin>}>
     ...
   </Route>
--------------------------------------------------------- */
export default function RequireAdmin({ children }) {
    const savedUser = localStorage.getItem('user');
    const user = savedUser ? JSON.parse(savedUser) : null;

    const isAdmin = Number(user?.role_id) === 1; // 1 = admin trong bảng roles

    if (!user) {
        return <Navigate to="/login" replace />;
    }

    if (!isAdmin) {
        return <Navigate to="/" replace />;
    }

    return children;
}
