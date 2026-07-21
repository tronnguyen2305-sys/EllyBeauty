/* ---------------------------------------------------------
   AdminRoutes.jsx
   Ví dụ khai báo route — gộp đoạn <Route> này vào file
   router chính của dự án (thường là src/App.jsx hoặc
   src/routes/index.jsx), bên trong <Routes> ... </Routes>.

   Yêu cầu: react-router-dom v6+
--------------------------------------------------------- */
import { Route } from 'react-router-dom';
import AdminLayout from './AdminLayout';
import Dashboard from './pages/Dashboard';
import Accounts from './pages/Accounts';
import Orders from './pages/Orders';
import Products from './pages/Products';
import Categories from './pages/Categories';
import Brands from './pages/Brands';
import Promotions from './pages/Promotions';
import Coupons from './pages/Coupons';

/*
  Cách dùng trong App.jsx:

  import { BrowserRouter, Routes } from 'react-router-dom';
  import AdminRoutes from './admin/AdminRoutes';

  <BrowserRouter>
    <Routes>
      { ...các route phía site bán hàng... }
      {AdminRoutes()}
    </Routes>
  </BrowserRouter>

  Lưu ý: nên bọc thêm 1 route "guard" kiểm tra
  user.role_id === 1 (admin, theo bảng roles) trước khi
  cho vào /admin, ví dụ dùng <RequireAdmin> wrapper.
*/
export default function AdminRoutes() {
    return (
        <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<Dashboard />} />
            <Route path="accounts" element={<Accounts />} />
            <Route path="orders" element={<Orders />} />
            <Route path="products" element={<Products />} />
            <Route path="categories" element={<Categories />} />
            <Route path="brands" element={<Brands />} />
            <Route path="promotions" element={<Promotions />} />
            <Route path="coupons" element={<Coupons />} />
        </Route>
    );
}
