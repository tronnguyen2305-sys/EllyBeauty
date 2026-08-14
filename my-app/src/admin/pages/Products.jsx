import { useEffect, useMemo, useState } from 'react';
import Icon from '../icons';
import { adminFetch } from '../api';
import Modal from '../components/Modal';
import StatusSelect from '../components/StatusSelect';
import { useToast } from '../components/useToast';

const DEFAULT_STATS = [
    { id: 'revenue', label: 'Tổng doanh thu', value: '0đ', badge: 'Tổng cộng', badgeType: 'neutral', icon: 'wallet' },
    { id: 'orders', label: 'Tổng đơn hàng', value: '0', badge: 'Tổng cộng', badgeType: 'neutral', icon: 'bag' },
    { id: 'products', label: 'Tổng sản phẩm', value: '0', badge: 'Tổng cộng', badgeType: 'neutral', icon: 'clipboard' },
    { id: 'customers', label: 'Khách hàng mới', value: '0', badge: 'Tổng cộng', badgeType: 'neutral', icon: 'users' },
];

const STATUS_OPTIONS = [
    { value: 'active', label: 'Đang bán' },
    { value: 'out_of_stock', label: 'Hết hàng' },
];

const STATUS_COLOR_MAP = { active: 'green', out_of_stock: 'yellow' };
const MAX_IMAGE_COUNT = 9;
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const emptyAddForm = {
    tenSP: '',
    tenSP_en: '',
    danhMuc: '',
    thuongHieu: '',
    moTa: '',
    moTaNgan: '',
    thanhPhan: '',
    huongDan: '',
    giaBan: '',
    soLuong: '',
    trangThai: 'active',
    images: [],
    bienThe: '',
};

const emptyEditForm = {
    productId: '',
    name: '',
    name_en: '',
    image: null,
    category: '',
    brand: '',
    description: '',
    short_description: '',
    ingredients: '',
    usage: '',
    price: '',
    quantity: '',
    status: 'active',
};

function StatCard({ stat }) {
    return (
        <div className="ap-stat-card">
            <div className="ap-stat-top">
                <div className="ap-stat-icon" style={{ background: '#e3ecff', color: '#3b5bdb' }}>
                    <Icon name={stat.icon} size={20} />
                </div>
                <span className={`ap-stat-badge ${stat.badgeType}`}>{stat.badge}</span>
            </div>
            <div className="ap-stat-label">{stat.label}</div>
            <div className="ap-stat-value">{stat.value}</div>
        </div>
    );
}

function ProductThumb({ product }) {
    if (product?.image) return <img src={product.image} alt={product.name} className="ap-thumb" />;
    return (
        <div className="ap-thumb ap-thumb--placeholder">
            <Icon name="box" size={18} />
        </div>
    );
}

function parseMoney(value) {
    if (typeof value === 'number') return value;
    return Number(String(value || '').replace(/[^\d]/g, '')) || 0;
}

function normalizeProduct(product) {
    const priceValue = product.price_value ?? parseMoney(product.price);
    const quantity = product.quantity ?? product.stock ?? 0;

    return {
        ...product,
        price_value: priceValue,
        quantity,
        stock: quantity,
        status: product.status || 'active',
    };
}

// Boundary/View theo sơ đồ: Products
export default function Products() {
    const [products, setProducts] = useState([]);
    const [categories, setCategories] = useState([]);
    const [brands, setBrands] = useState([]);
    const [stats, setStats] = useState(DEFAULT_STATS);
    const [total, setTotal] = useState(0);
    const [search, setSearch] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [viewProduct, setViewProduct] = useState(null);
    const [editProduct, setEditProduct] = useState(null);
    const [editForm, setEditForm] = useState(emptyEditForm);
    const [deleteProduct, setDeleteProduct] = useState(null);
    const [addProduct, setAddProduct] = useState(false);
    const [addForm, setAddForm] = useState(emptyAddForm);
    const [imageError, setImageError] = useState('');
    const [showVariantForm, setShowVariantForm] = useState(false);
    const [busyId, setBusyId] = useState(null);
    const { showToast, ToastContainer } = useToast();

    const applyListData = (data) => {
        const list = (data.products || data.data || []).map(normalizeProduct);
        setProducts(list);
        setStats(data.stats || DEFAULT_STATS);
        setTotal(data.total ?? list.length);
        return list;
    };

    const loadProductPage = async () => {
        setLoading(true);
        setError('');
        try {
            const data = await adminFetch('/admin/products');
            applyListData(data);
            setCategories(data.categories || []);
            setBrands(data.brands || []);
            return true;
        } catch (err) {
            setError(err.message || 'Không thể tải dữ liệu trang sản phẩm.');
            return false;
        } finally {
            setLoading(false);
        }
    };


    const getCategories = async () => {
        const data = await adminFetch('/admin/products/categories');
        setCategories(data.categories || []);
        return data.categories || [];
    };

    const getBrands = async () => {
        const data = await adminFetch('/admin/products/brands');
        setBrands(data.brands || []);
        return data.brands || [];
    };


    const getProductList = async () => {
        setLoading(true);
        setError('');
        try {
            const data = await adminFetch('/admin/products/list');
            applyListData(data);
            return true;
        } catch (err) {
            setError(err.message || 'Không thể tải danh sách sản phẩm.');
            return false;
        } finally {
            setLoading(false);
        }
    };


    const getProductDetail = async (productId, mode = 'view') => {
        setBusyId(productId);
        try {
            const data = await adminFetch(`/admin/products/${productId}`);
            const product = normalizeProduct(data.product || data);

            if (mode === 'edit') {
                setEditProduct(product);
                setEditForm({
                    productId: product.raw_id || productId,
                    name: product.name || '',
                    name_en: product.name_en || '',
                    image: null,
                    category: product.category_id || '',
                    brand: product.brand_id || '',
                    description: product.description || '',
                    short_description: product.short_description || '',
                    ingredients: product.ingredients || '',
                    usage: product.usage || '',
                    price: product.price_value ?? parseMoney(product.price),
                    quantity: product.quantity ?? product.stock ?? 0,
                    status: product.status || 'active',
                });
            } else {
                setViewProduct(product);
            }

            return product;
        } catch (err) {
            showToast(err.message || 'Không thể tải chi tiết sản phẩm.', 'error');
            return null;
        } finally {
            setBusyId(null);
        }
    };


    const searchProduct = async (keyword) => {
        const text = String(keyword || '').trim();

        if (!text) {
            showToast('Vui lòng nhập từ khóa để tìm kiếm', 'error');
            return false;
        }

        setLoading(true);
        setError('');
        try {
            const data = await adminFetch(`/admin/products/search?keyword=${encodeURIComponent(text)}`);
            applyListData(data);
            if ((data.products || data.data || []).length === 0) {
                showToast('Không tìm thấy sản phẩm phù hợp', 'info');
            }
            return true;
        } catch (err) {
            showToast(err.message || 'Tìm kiếm sản phẩm thất bại.', 'error');
            return false;
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadProductPage();
    }, []);

    const filtered = useMemo(() => products.filter((p) => {
        const keyword = search.toLowerCase();
        return (
            (p.name || '').toLowerCase().includes(keyword) ||

            (p.sku || '').toLowerCase().includes(keyword) ||
            (p.category || '').toLowerCase().includes(keyword) ||
            (p.brand || '').toLowerCase().includes(keyword)
        );
    }), [products, search]);

    const validateImages = (images) => {
        const imageList = Array.from(images || []);

        if (imageList.length === 0) {
            const msg = 'Vui lòng chọn ít nhất 1 ảnh sản phẩm.';
            setImageError(msg);
            showToast(msg, 'error');
            setShowVariantForm(false);
            return false;
        }

        if (imageList.length > MAX_IMAGE_COUNT) {
            const msg = 'Ảnh không hợp lệ: chỉ được tải tối đa 9 ảnh.';
            setImageError(msg);
            showToast(msg, 'error');
            setShowVariantForm(false);
            return false;
        }

        const invalidType = imageList.find((file) => !IMAGE_TYPES.includes(file.type));
        if (invalidType) {
            const msg = 'Ảnh không hợp lệ: chỉ chấp nhận ảnh JPG, PNG hoặc WEBP.';
            setImageError(msg);
            showToast(msg, 'error');
            setShowVariantForm(false);
            return false;
        }

        const invalidSize = imageList.find((file) => file.size > MAX_IMAGE_SIZE);
        if (invalidSize) {
            const msg = 'Ảnh không hợp lệ: mỗi ảnh phải nhỏ hơn hoặc bằng 5MB.';
            setImageError(msg);
            showToast(msg, 'error');
            setShowVariantForm(false);
            return false;
        }

        setImageError('');
        setShowVariantForm(true);
        return true;
    };


    const submitProduct = async (
        tenSP,
        tenSP_en,
        danhMuc,
        thuongHieu,
        moTa,
        giaBan,
        soLuong,
        trangThai,
        images,
        bienThe,
        detail = {}
    ) => {
        const hasRequiredEmpty = [tenSP, danhMuc, thuongHieu, giaBan, soLuong, trangThai]
            .some((value) => value === null || value === undefined || String(value).trim() === '');

        if (hasRequiredEmpty) {
            showToast('Vui lòng điền đầy đủ thông tin bắt buộc', 'error');
            return false;
        }

        if (!validateImages(images)) return false;

        setBusyId('new-product');
        try {
            const formData = new FormData();
            formData.append('tenSP', tenSP);
            formData.append('tenSP_en', tenSP_en?.trim() || '');
            formData.append('danhMuc', danhMuc);
            formData.append('thuongHieu', thuongHieu);
            formData.append('moTa', moTa || '');
            formData.append('moTaNgan', detail.short_description || '');
            formData.append('thanhPhan', detail.ingredients || '');
            formData.append('huongDan', detail.usage || '');
            formData.append('giaBan', giaBan);
            formData.append('soLuong', soLuong);
            formData.append('trangThai', trangThai);
            formData.append('bienThe', bienThe || '');
            Array.from(images || []).forEach((image) => formData.append('images[]', image));

            await adminFetch('/admin/products', {
                method: 'POST',
                body: formData,
            });

            await loadProductPage();
            setAddProduct(false);
            setAddForm(emptyAddForm);
            setShowVariantForm(false);
            showToast('Thêm sản phẩm thành công', 'success');
            return true;
        } catch (err) {
            showToast(err.message || 'Thêm sản phẩm thất bại.', 'error');
            return false;
        } finally {
            setBusyId(null);
        }
    };


    const submitUpdateProduct = async (productId, name, name_en, image, category, brand, description, price, quantity, status, options = {}) => {
        const hasRequiredEmpty = [productId, name, category, brand, price, quantity, status]
            .some((value) => value === null || value === undefined || String(value).trim() === '');

        if (hasRequiredEmpty) {
            if (!options.silent) showToast('Vui lòng điền đầy đủ thông tin bắt buộc', 'error');
            return false;
        }

        setBusyId(productId);
        try {
            const formData = new FormData();
            formData.append('name', name);
            formData.append('name_en', name_en?.trim() || '');
            formData.append('category', category);
            formData.append('brand', brand);
            formData.append('description', description || '');

            if (options.detail) {
                formData.append(
                    'short_description',
                    options.detail.short_description || ''
                );
                formData.append(
                    'ingredients',
                    options.detail.ingredients || ''
                );
                formData.append(
                    'usage',
                    options.detail.usage || ''
                );
            }

            formData.append('price', price);
            formData.append('quantity', quantity);
            formData.append('status', status);
            if (image instanceof File) formData.append('image', image);

            const data = await adminFetch(`/admin/products/${productId}`, {
                method: 'POST',
                body: formData,
            });

            const updated = normalizeProduct(data.product || {});
            setProducts((list) => list.map((p) => (p.raw_id === Number(productId) || p.raw_id === productId ? { ...p, ...updated } : p)));
            if (!options.silent) {
                showToast('Cập nhật sản phẩm thành công', 'success');
                setEditProduct(null);
                setEditForm(emptyEditForm);
            }
            return true;
        } catch (err) {
            if (!options.silent) showToast(err.message || 'Cập nhật sản phẩm thất bại.', 'error');
            await getProductList();
            return false;
        } finally {
            setBusyId(null);
        }
    };

    const requestDeleteProduct = async (productId) => {
        setBusyId(productId);
        try {
            const data = await adminFetch(`/admin/products/${productId}/delete-request`);
            setDeleteProduct(normalizeProduct(data.product || {}));
            return true;
        } catch (err) {
            showToast(err.message || 'Không thể mở hộp thoại xác nhận xóa.', 'error');
            return false;
        } finally {
            setBusyId(null);
        }
    };


    const confirmDeleteProduct = async (productId) => {
        if (!productId) return false;

        setBusyId(productId);
        try {
            const data = await adminFetch(`/admin/products/${productId}`, { method: 'DELETE' });

            if (data.soft_deleted && data.product) {
                const updated = normalizeProduct(data.product);
                setProducts((list) => list.map((p) => (p.raw_id === updated.raw_id ? { ...p, ...updated } : p)));
            } else {
                setProducts((list) => list.filter((p) => p.raw_id !== productId));
                setTotal((t) => Math.max(0, t - 1));
            }

            showToast(data.message || 'Xóa sản phẩm thành công', 'success');
            setDeleteProduct(null);
            return true;
        } catch (err) {
            showToast(err.message || 'Xóa sản phẩm thất bại.', 'error');
            return false;
        } finally {
            setBusyId(null);
        }
    };

    const handleImageChange = (event) => {
        const selectedFiles = Array.from(event.target.files || []);

        const allowedMimeTypes = [
            'image/jpeg',
            'image/png',
            'image/webp',
        ];

        const allowedExtensions = [
            'jpg',
            'jpeg',
            'png',
            'webp',
        ];

        const validFiles = [];
        const invalidFiles = [];

        selectedFiles.forEach((file) => {
            const extension = file.name
                .split('.')
                .pop()
                ?.toLowerCase();

            const validMimeType = allowedMimeTypes.includes(
                file.type.toLowerCase()
            );

            const validExtension = allowedExtensions.includes(extension);

            const validSize = file.size <= 5 * 1024 * 1024;

            if ((validMimeType || validExtension) && validSize) {
                validFiles.push(file);
            } else {
                invalidFiles.push(file);
            }
        });

        if (invalidFiles.length > 0) {
            setImageError(
                'Ảnh không hợp lệ: chỉ chấp nhận ảnh JPG, JPEG, PNG hoặc WEBP, tối đa 5MB.'
            );
            event.target.value = '';
            setAddForm((form) => ({ ...form, images: [] }));
            setShowVariantForm(false);
            return;
        }

        if (validFiles.length > 9) {
            setImageError('Chỉ được chọn tối đa 9 ảnh.');
            event.target.value = '';
            setAddForm((form) => ({ ...form, images: [] }));
            setShowVariantForm(false);
            return;
        }

        setImageError('');

        setAddForm((form) => ({
            ...form,
            images: validFiles,
        }));

        setShowVariantForm(validFiles.length > 0);
    };

    const openAddProduct = async () => {
        setAddProduct(true);
        if (categories.length === 0) await getCategories().catch(() => []);
        if (brands.length === 0) await getBrands().catch(() => []);
    };

    const openEdit = async (productId) => {
        if (categories.length === 0) await getCategories().catch(() => []);
        if (brands.length === 0) await getBrands().catch(() => []);
        await getProductDetail(productId, 'edit');
    };

    const handleStatusChange = async (product, newStatus) => {
        if (newStatus === product.status) return;

        const prev = product.status;
        setProducts((list) => list.map((p) => (p.raw_id === product.raw_id ? { ...p, status: newStatus } : p)));

        const ok = await submitUpdateProduct(
            product.raw_id,
            product.name,
            product.name_en,
            null,
            product.category_id,
            product.brand_id,
            product.description || '',
            product.price_value ?? parseMoney(product.price),
            product.quantity ?? product.stock ?? 0,
            newStatus,
            { silent: true }
        );

        if (ok) {
            showToast(`Đã cập nhật trạng thái "${product.name}".`, 'success');
        } else {
            setProducts((list) => list.map((p) => (p.raw_id === product.raw_id ? { ...p, status: prev } : p)));
        }
    };

    const submitEdit = () => submitUpdateProduct(
        editForm.productId,
        editForm.name,
        editForm.name_en,
        editForm.image,
        editForm.category,
        editForm.brand,
        editForm.description,
        editForm.price,
        editForm.quantity,
        editForm.status,
        {
            detail: {
                short_description: editForm.short_description,
                ingredients: editForm.ingredients,
                usage: editForm.usage,
            },
        }
    );

    return (
        <>
            <ToastContainer />


            <div className="ap-toolbar">
                <div className="ap-search">
                    <Icon name="search" size={16} />
                    <input
                        type="text"
                        placeholder="Tìm kiếm sản phẩm..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') searchProduct(search);
                        }}
                    />
                </div>
                <button className="ap-filter-btn" type="button" onClick={() => searchProduct(search)}>
                    <Icon name="search" size={16} /> Tìm kiếm
                </button>
                <button className="ap-filter-btn" type="button" onClick={getProductList}>
                    <Icon name="refresh" size={16} /> Làm mới
                </button>
                <button className="ap-add-btn" type="button" onClick={openAddProduct}>
                    <Icon name="plus" size={16} /> Thêm sản phẩm mới
                </button>
            </div>

            <div className="ap-table-card">
                <div className="ap-table-wrap">
                    <table className="ap-table">
                        <thead>
                            <tr>
                                <th>ID</th>
                                <th>Ảnh</th>
                                <th>Tên sản phẩm</th>

                                <th>Thương hiệu</th>
                                <th>Giá</th>
                                <th>Tồn kho</th>
                                <th>Trạng thái</th>
                                <th>Thao tác</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading && <tr><td colSpan={8} style={{ textAlign: 'center', color: '#8b93ad', padding: '28px 0' }}>Đang tải dữ liệu...</td></tr>}
                            {!loading && error && <tr><td colSpan={8} style={{ textAlign: 'center', color: '#ef4444', padding: '28px 0' }}>{error}</td></tr>}
                            {!loading && !error && filtered.map((p) => (
                                <tr key={p.raw_id || p.id}>
                                    <td className="ap-id">{p.id}</td>
                                    <td><ProductThumb product={p} /></td>
                                    <td>
                                        <div className="ap-primary-cell">{p.name}</div>
                                        <div className="ap-secondary-cell">SKU: {p.sku} · {p.category}</div>
                                    </td>
                                    <td>{p.brand}</td>
                                    <td className="ap-price">{p.price}</td>
                                    <td>
                                        <span style={{ fontWeight: 700, color: (p.stock ?? 0) > 0 ? '#3a4157' : '#e0433d' }}>
                                            {Number(p.stock ?? 0).toLocaleString('vi-VN')}
                                        </span>
                                    </td>
                                    <td>
                                        <StatusSelect
                                            value={p.status}
                                            options={STATUS_OPTIONS}
                                            colorMap={STATUS_COLOR_MAP}
                                            disabled={busyId === p.raw_id}
                                            onChange={(val) => handleStatusChange(p, val)}
                                        />
                                    </td>
                                    <td>
                                        <div className="ap-actions">
                                            <button className="ap-action ap-action--view" onClick={() => getProductDetail(p.raw_id, 'view')} aria-label="Xem"><Icon name="eye" size={17} /></button>
                                            <button className="ap-action ap-action--edit" onClick={() => openEdit(p.raw_id)} aria-label="Sửa"><Icon name="edit" size={17} /></button>
                                            <button className="ap-action ap-action--delete" onClick={() => requestDeleteProduct(p.raw_id)} aria-label="Xoá"><Icon name="trash" size={17} /></button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                            {!loading && !error && filtered.length === 0 && (
                                <tr><td colSpan={8} style={{ textAlign: 'center', color: '#8b93ad', padding: '28px 0' }}>Không tìm thấy sản phẩm phù hợp.</td></tr>
                            )}
                        </tbody>
                    </table>
                </div>

                <div className="ap-pagination">
                    <span className="ap-pagination-info">Hiển thị {filtered.length} / {total} sản phẩm</span>
                    <div className="ap-pagination-controls">
                        <button className="ap-page-nav" aria-label="Trang trước"><Icon name="chevronLeft" size={16} /></button>
                        <button className="ap-page-btn active">1</button>
                        <button className="ap-page-nav" aria-label="Trang sau"><Icon name="chevronRight" size={16} /></button>
                    </div>
                </div>
            </div>

            {addProduct && (
                <Modal
                    title="Thêm sản phẩm"
                    onClose={() => setAddProduct(false)}
                    footer={(
                        <>
                            <button className="ap-btn ap-btn--ghost" onClick={() => setAddProduct(false)}>Huỷ</button>
                            <button
                                className="ap-btn ap-btn--primary"
                                disabled={busyId === 'new-product'}
                                onClick={() => submitProduct(
                                    addForm.tenSP,
                                    addForm.tenSP_en,
                                    addForm.danhMuc,
                                    addForm.thuongHieu,
                                    addForm.moTa,
                                    addForm.giaBan,
                                    addForm.soLuong,
                                    addForm.trangThai,
                                    addForm.images,
                                    addForm.bienThe,
                                    {
                                        short_description: addForm.moTaNgan,
                                        ingredients: addForm.thanhPhan,
                                        usage: addForm.huongDan,
                                    }
                                )}
                            >
                                Lưu
                            </button>
                        </>
                    )}
                >
                    <div className="ap-form-grid">
                        <div className="ap-form-row">
                            <label>Tên sản phẩm *</label>
                            <input
                                value={addForm.tenSP}
                                onChange={(e) => setAddForm((form) => ({ ...form, tenSP: e.target.value }))}
                                placeholder="Nhập tên sản phẩm"
                            />
                        </div>
                        <div className="ap-form-row">
                            <label>Tên sản phẩm (Tiếng Anh) *</label>
                            <input
                                value={addForm.tenSP_en}
                                onChange={(e) => setAddForm((form) => ({ ...form, tenSP_en: e.target.value }))}
                                placeholder="Nhập tên sản phẩm (Tiếng Anh)"
                            />
                        </div>
                        <div className="ap-form-row">
                            <label>Giá bán *</label>
                            <input
                                type="number"
                                min="0"
                                value={addForm.giaBan}
                                onChange={(e) => setAddForm((form) => ({ ...form, giaBan: e.target.value }))}
                                placeholder="Ví dụ: 350000"
                            />
                        </div>
                        <div className="ap-form-row">
                            <label>Danh mục *</label>
                            <select
                                value={addForm.danhMuc}
                                onChange={(e) => setAddForm((form) => ({ ...form, danhMuc: e.target.value }))}
                            >
                                <option value="">Chọn danh mục</option>
                                {categories.map((category) => (
                                    <option key={category.id} value={category.id}>{category.name}</option>
                                ))}
                            </select>
                        </div>
                        <div className="ap-form-row">
                            <label>Thương hiệu *</label>
                            <select
                                value={addForm.thuongHieu}
                                onChange={(e) => setAddForm((form) => ({ ...form, thuongHieu: e.target.value }))}
                            >
                                <option value="">Chọn thương hiệu</option>
                                {brands.map((brand) => (
                                    <option key={brand.id} value={brand.id}>{brand.name}</option>
                                ))}
                            </select>
                        </div>
                        <div className="ap-form-row">
                            <label>Số lượng *</label>
                            <input
                                type="number"
                                min="0"
                                value={addForm.soLuong}
                                onChange={(e) => setAddForm((form) => ({ ...form, soLuong: e.target.value }))}
                                placeholder="Nhập số lượng tồn kho"
                            />
                        </div>
                        <div className="ap-form-row">
                            <label>Trạng thái *</label>
                            <select
                                value={addForm.trangThai}
                                onChange={(e) => setAddForm((form) => ({ ...form, trangThai: e.target.value }))}
                            >
                                <option value="active">Đang bán</option>
                                <option value="out_of_stock">Hết hàng</option>
                            </select>
                        </div>
                    </div>

                    <div className="ap-form-row">
                        <label>Mô tả đầy đủ</label>
                        <textarea
                            rows="5"
                            value={addForm.moTa}
                            onChange={(e) => setAddForm((form) => ({ ...form, moTa: e.target.value }))}
                            placeholder="Nhập công dụng và mô tả chi tiết của sản phẩm"
                        />
                    </div>

                    <div className="ap-form-row">
                        <label>Mô tả ngắn</label>
                        <textarea
                            rows="3"
                            value={addForm.moTaNgan}
                            onChange={(e) => setAddForm((form) => ({ ...form, moTaNgan: e.target.value }))}
                            placeholder="Nội dung ngắn hiển thị cạnh giá sản phẩm"
                        />
                    </div>

                    <div className="ap-form-grid">
                        <div className="ap-form-row">
                            <label>Thành phần</label>
                            <textarea
                                rows="6"
                                value={addForm.thanhPhan}
                                onChange={(e) => setAddForm((form) => ({ ...form, thanhPhan: e.target.value }))}
                                placeholder="Mỗi thành phần hoặc nhóm thành phần có thể nhập trên một dòng"
                            />
                        </div>
                        <div className="ap-form-row">
                            <label>Hướng dẫn sử dụng</label>
                            <textarea
                                rows="6"
                                value={addForm.huongDan}
                                onChange={(e) => setAddForm((form) => ({ ...form, huongDan: e.target.value }))}
                                placeholder="Nhập từng bước sử dụng sản phẩm"
                            />
                        </div>
                    </div>

                    <div className="ap-form-row">
                        <label>Hình ảnh sản phẩm (tối đa 9 ảnh JPG/PNG/WEBP, mỗi ảnh ≤ 5MB)</label>
                        <input
                            type="file"
                            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                            multiple
                            onChange={handleImageChange}
                        />
                        {imageError && <div className="ap-form-error">{imageError}</div>}
                        {addForm.images.length > 0 && (
                            <div className="ap-file-list">
                                {addForm.images.map((image) => (
                                    <span key={`${image.name}-${image.size}`} className="ap-file-pill">{image.name}</span>
                                ))}
                            </div>
                        )}
                    </div>

                    {showVariantForm && (
                        <div className="ap-variant-box">
                            <div className="ap-modal-section-title">Biến thể / phân loại (nếu có)</div>
                            <div className="ap-form-row">
                                <label>Biến thể / phân loại</label>
                                <textarea
                                    rows="3"
                                    value={addForm.bienThe}
                                    onChange={(e) => setAddForm((form) => ({ ...form, bienThe: e.target.value }))}
                                    placeholder="Ví dụ: Màu 01 - Hồng đất; Màu 02 - Đỏ cam"
                                />
                            </div>
                        </div>
                    )}
                </Modal>
            )}

            {viewProduct && (
                <Modal title="Chi tiết sản phẩm" onClose={() => setViewProduct(null)}>
                    <div className="ap-modal-media">
                        <ProductThumb product={viewProduct} />
                        <div>
                            <div className="ap-modal-media-name">{viewProduct.name}</div>
                            <div className="ap-modal-media-sub">SKU: {viewProduct.sku}</div>
                        </div>
                    </div>
                    <div className="ap-detail-grid">
                        <div className="ap-detail-item">
                            <div className="label">Tên</div>
                            <div className="value">{viewProduct.name}</div>
                        </div>
                        <div className="ap-detail-item">
                            <div className="label">Tên (Tiếng Anh)</div>
                            <div className="value">{viewProduct.name_en || '—'}</div>
                        </div>
                        <div className="ap-detail-item">
                            <div className="label">Ảnh</div>
                            <div className="value">{viewProduct.image ? 'Có ảnh' : 'Chưa có ảnh'}</div>
                        </div>
                        <div className="ap-detail-item">
                            <div className="label">Danh mục</div>
                            <div className="value">{viewProduct.category}</div>
                        </div>
                        <div className="ap-detail-item">
                            <div className="label">Thương hiệu</div>
                            <div className="value">{viewProduct.brand}</div>
                        </div>
                        <div className="ap-detail-item">
                            <div className="label">Giá bán</div>
                            <div className="value">{viewProduct.price}</div>
                        </div>
                        <div className="ap-detail-item">
                            <div className="label">Số lượng</div>
                            <div className="value">{Number(viewProduct.stock ?? 0).toLocaleString('vi-VN')}</div>
                        </div>
                        <div className="ap-detail-item">
                            <div className="label">Trạng thái</div>
                            <div className="value">{viewProduct.status === 'active' ? 'Đang bán' : 'Hết hàng / Không hoạt động'}</div>
                        </div>
                    </div>
                    <div className="ap-form-row">
                        <label>Mô tả</label>
                        <div className="ap-modal-text-box">{viewProduct.description || '—'}</div>
                        <div className="ap-modal-section-title">Mô tả ngắn</div>
                        <div className="ap-modal-text-box">{viewProduct.short_description || '—'}</div>
                        <div className="ap-modal-section-title">Thành phần</div>
                        <div className="ap-modal-text-box">{viewProduct.ingredients || '—'}</div>
                        <div className="ap-modal-section-title">Hướng dẫn sử dụng</div>
                        <div className="ap-modal-text-box">{viewProduct.usage || '—'}</div>
                    </div>
                </Modal>
            )}

            {editProduct && (
                <Modal
                    title="Cập nhật sản phẩm"
                    onClose={() => setEditProduct(null)}
                    footer={(
                        <>
                            <button className="ap-btn ap-btn--ghost" onClick={() => setEditProduct(null)}>Huỷ</button>
                            <button className="ap-btn ap-btn--primary" disabled={busyId === editForm.productId} onClick={submitEdit}>Lưu thay đổi</button>
                        </>
                    )}
                >
                    <div className="ap-form-grid">
                        <div className="ap-form-row">
                            <label>Tên sản phẩm *</label>
                            <input value={editForm.name} onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))} />
                        </div>
                        <div className="ap-form-row">
                            <label>Tên sản phẩm (Tiếng Anh) *</label>
                            <input value={editForm.name_en} onChange={(e) => setEditForm((f) => ({ ...f, name_en: e.target.value }))} />
                        </div>
                        <div className="ap-form-row">
                            <label>Ảnh mới</label>
                            <input
                                type="file"
                                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                                onChange={(e) => setEditForm((f) => ({ ...f, image: e.target.files?.[0] || null }))}
                            />
                        </div>
                        <div className="ap-form-row">
                            <label>Danh mục *</label>
                            <select value={editForm.category} onChange={(e) => setEditForm((f) => ({ ...f, category: e.target.value }))}>
                                <option value="">Chọn danh mục</option>
                                {categories.map((category) => (
                                    <option key={category.id} value={category.id}>{category.name}</option>
                                ))}
                            </select>
                        </div>
                        <div className="ap-form-row">
                            <label>Thương hiệu *</label>
                            <select value={editForm.brand} onChange={(e) => setEditForm((f) => ({ ...f, brand: e.target.value }))}>
                                <option value="">Chọn thương hiệu</option>
                                {brands.map((brand) => (
                                    <option key={brand.id} value={brand.id}>{brand.name}</option>
                                ))}
                            </select>
                        </div>
                        <div className="ap-form-row">
                            <label>Giá bán *</label>
                            <input type="number" min="0" value={editForm.price} onChange={(e) => setEditForm((f) => ({ ...f, price: e.target.value }))} />
                        </div>
                        <div className="ap-form-row">
                            <label>Số lượng *</label>
                            <input type="number" min="0" value={editForm.quantity} onChange={(e) => setEditForm((f) => ({ ...f, quantity: e.target.value }))} />
                        </div>
                        <div className="ap-form-row">
                            <label>Trạng thái *</label>
                            <select value={editForm.status} onChange={(e) => setEditForm((f) => ({ ...f, status: e.target.value }))}>
                                <option value="active">Đang bán</option>
                                <option value="out_of_stock">Hết hàng</option>
                            </select>
                        </div>
                    </div>
                    <div className="ap-form-row">
                        <label>Mô tả đầy đủ</label>
                        <textarea
                            rows="5"
                            value={editForm.description}
                            onChange={(e) => setEditForm((f) => ({ ...f, description: e.target.value }))}
                        />
                    </div>

                    <div className="ap-form-row">
                        <label>Mô tả ngắn</label>
                        <textarea
                            rows="3"
                            value={editForm.short_description}
                            onChange={(e) => setEditForm((f) => ({ ...f, short_description: e.target.value }))}
                        />
                    </div>

                    <div className="ap-form-grid">
                        <div className="ap-form-row">
                            <label>Thành phần</label>
                            <textarea
                                rows="6"
                                value={editForm.ingredients}
                                onChange={(e) => setEditForm((f) => ({ ...f, ingredients: e.target.value }))}
                            />
                        </div>
                        <div className="ap-form-row">
                            <label>Hướng dẫn sử dụng</label>
                            <textarea
                                rows="6"
                                value={editForm.usage}
                                onChange={(e) => setEditForm((f) => ({ ...f, usage: e.target.value }))}
                            />
                        </div>
                    </div>
                </Modal>
            )}

            {deleteProduct && (
                <Modal
                    title="Xóa sản phẩm"
                    onClose={() => setDeleteProduct(null)}
                    footer={(
                        <>
                            <button className="ap-btn ap-btn--ghost" onClick={() => setDeleteProduct(null)}>Không</button>
                            <button className="ap-btn ap-btn--danger" disabled={busyId === deleteProduct.raw_id} onClick={() => confirmDeleteProduct(deleteProduct.raw_id)}>Xóa</button>
                        </>
                    )}
                >
                    <p>Bạn có chắc muốn xoá <strong>{deleteProduct.name}</strong>?</p>

                </Modal>
            )}
        </>
    );
}
