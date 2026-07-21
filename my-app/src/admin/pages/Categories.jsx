import { useEffect, useMemo, useState } from 'react';
import Icon from '../icons';
import { adminFetch } from '../api';
import Modal from '../components/Modal';
import StatusSelect from '../components/StatusSelect';
import { useToast } from '../components/useToast';

const STATUS_OPTIONS = [
    { value: 'active', label: 'Hiển thị' },
    { value: 'hidden', label: 'Đã ẩn' },
];

const STATUS_COLOR_MAP = { active: 'green', hidden: 'gray' };
const EMPTY_FORM = { name: '', name_en: '', parent_id: '', image: '', status: 'active' };

export default function Categories() {
    const [categories, setCategories] = useState([]);
    const [search, setSearch] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [viewItem, setViewItem] = useState(null);
    const [editItem, setEditItem] = useState(null);
    const [form, setForm] = useState(EMPTY_FORM);
    const [deleteItem, setDeleteItem] = useState(null);
    const [busyId, setBusyId] = useState(null);
    const { showToast, ToastContainer } = useToast();

    const loadCategories = () => {
        setLoading(true);
        adminFetch('/admin/categories')
            .then((data) => setCategories(data.categories || data.data || []))
            .catch((err) => setError(err.message))
            .finally(() => setLoading(false));
    };

    useEffect(() => {
        loadCategories();
    }, []);

    const filtered = useMemo(
        () => categories.filter((c) => (c.name || '').toLowerCase().includes(search.toLowerCase())),
        [categories, search]
    );

    const parentOptions = useMemo(
        () => categories.filter((c) => !editItem?.id || c.id !== editItem.id),
        [categories, editItem]
    );

    const setField = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));

    const openCreate = () => {
        setEditItem({ mode: 'create' });
        setForm(EMPTY_FORM);
    };

    const openEdit = (item) => {
        setEditItem(item);
        setForm({
            name: item.name || '',
            name_en: item.name_en || '',
            parent_id: item.parent_id || '',
            image: item.image || '',
            status: item.status || 'active',
        });
    };

    const handleStatusChange = async (item, newStatus) => {
        if (newStatus === item.status) return;
        const prev = item.status;
        setCategories((list) => list.map((c) => (c.id === item.id ? { ...c, status: newStatus } : c)));
        setBusyId(item.id);
        try {
            await adminFetch(`/admin/categories/${item.id}`, {
                method: 'PATCH',
                body: JSON.stringify({ status: newStatus }),
            });
            showToast(`Đã cập nhật trạng thái "${item.name}".`, 'success');
        } catch (err) {
            setCategories((list) => list.map((c) => (c.id === item.id ? { ...c, status: prev } : c)));
            showToast(err.message || 'Cập nhật trạng thái thất bại.', 'error');
        } finally {
            setBusyId(null);
        }
    };

    const submitForm = async () => {
        const isCreate = editItem?.mode === 'create';
        setBusyId(isCreate ? 'create' : editItem.id);
        try {
            await adminFetch(isCreate ? '/admin/categories' : `/admin/categories/${editItem.id}`, {
                method: isCreate ? 'POST' : 'PATCH',
                body: JSON.stringify({
                    name: form.name,
                    name_en: form.name_en || form.name,
                    parent_id: form.parent_id ? Number(form.parent_id) : null,
                    image: form.image || null,
                    status: form.status,
                }),
            });
            showToast(isCreate ? 'Đã thêm danh mục.' : 'Đã lưu thay đổi danh mục.', 'success');
            setEditItem(null);
            loadCategories();
        } catch (err) {
            showToast(err.message || 'Lưu danh mục thất bại.', 'error');
        } finally {
            setBusyId(null);
        }
    };

    const confirmDelete = async () => {
        if (!deleteItem) return;
        setBusyId(deleteItem.id);
        try {
            await adminFetch(`/admin/categories/${deleteItem.id}`, { method: 'DELETE' });
            setCategories((list) => list.filter((c) => c.id !== deleteItem.id));
            showToast(`Đã xoá "${deleteItem.name}".`, 'success');
            setDeleteItem(null);
        } catch (err) {
            showToast(err.message || 'Không thể xoá danh mục này.', 'error');
        } finally {
            setBusyId(null);
        }
    };

    return (
        <>
            <ToastContainer />

            <div className="ap-toolbar">
                <div className="ap-search">
                    <Icon name="search" size={16} />
                    <input
                        type="text"
                        placeholder="Tìm kiếm danh mục..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </div>
                <button className="ap-add-btn" type="button" onClick={openCreate}>
                    <Icon name="plus" size={16} /> Thêm danh mục mới
                </button>
            </div>

            <div className="ap-table-card">
                <div className="ap-table-wrap">
                    <table className="ap-table">
                        <thead>
                            <tr>
                                <th>ID</th>
                                <th>Tên danh mục</th>
                                <th>Danh mục cha</th>
                                <th>Số sản phẩm</th>
                                <th>Trạng thái</th>
                                <th>Thao tác</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading && <tr><td colSpan={6} style={{ textAlign: 'center', color: '#8b93ad', padding: '28px 0' }}>Đang tải dữ liệu...</td></tr>}
                            {!loading && error && <tr><td colSpan={6} style={{ textAlign: 'center', color: '#ef4444', padding: '28px 0' }}>{error}</td></tr>}
                            {!loading && !error && filtered.map((c) => (
                                <tr key={c.id}>
                                    <td className="ap-id">#{String(c.id).padStart(3, '0')}</td>
                                    <td className="ap-primary-cell">{c.name}</td>
                                    <td>{c.parent}</td>
                                    <td>{Number(c.productCount || 0).toLocaleString('vi-VN')}</td>
                                    <td>
                                        <StatusSelect
                                            value={c.status}
                                            options={STATUS_OPTIONS}
                                            colorMap={STATUS_COLOR_MAP}
                                            disabled={busyId === c.id}
                                            onChange={(val) => handleStatusChange(c, val)}
                                        />
                                    </td>
                                    <td>
                                        <div className="ap-actions">
                                            <button className="ap-action ap-action--view" onClick={() => setViewItem(c)} aria-label="Xem"><Icon name="eye" size={17} /></button>
                                            <button className="ap-action ap-action--edit" onClick={() => openEdit(c)} aria-label="Sửa"><Icon name="edit" size={17} /></button>
                                            <button
                                                className="ap-action ap-action--delete"
                                                onClick={() => setDeleteItem(c)}
                                                aria-label="Xoá"
                                                disabled={c.productCount > 0}
                                                title={c.productCount > 0 ? 'Danh mục còn sản phẩm, không thể xoá' : 'Xoá'}
                                            >
                                                <Icon name="trash" size={17} />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                            {!loading && !error && filtered.length === 0 && (
                                <tr><td colSpan={6} style={{ textAlign: 'center', color: '#8b93ad', padding: '28px 0' }}>Không tìm thấy danh mục phù hợp.</td></tr>
                            )}
                        </tbody>
                    </table>
                </div>

                <div className="ap-pagination">
                    <span className="ap-pagination-info">Hiển thị {filtered.length} / {categories.length} danh mục</span>
                </div>
            </div>

            {viewItem && (
                <Modal title="Chi tiết danh mục" onClose={() => setViewItem(null)}>
                    <div className="ap-detail-grid">
                        <div className="ap-detail-item"><div className="label">Tên danh mục</div><div className="value">{viewItem.name}</div></div>
                        <div className="ap-detail-item"><div className="label">Tên tiếng Anh</div><div className="value">{viewItem.name_en || '—'}</div></div>
                        <div className="ap-detail-item"><div className="label">Danh mục cha</div><div className="value">{viewItem.parent}</div></div>
                        <div className="ap-detail-item"><div className="label">Số sản phẩm</div><div className="value">{Number(viewItem.productCount || 0).toLocaleString('vi-VN')}</div></div>
                        <div className="ap-detail-item"><div className="label">Trạng thái</div><div className="value">{viewItem.status === 'active' ? 'Hiển thị' : 'Đã ẩn'}</div></div>
                        <div className="ap-detail-item ap-detail-grid--full"><div className="label">Ảnh</div><div className="value">{viewItem.image || '—'}</div></div>
                    </div>
                </Modal>
            )}

            {editItem && (
                <Modal
                    title={editItem.mode === 'create' ? 'Thêm danh mục mới' : 'Chỉnh sửa danh mục'}
                    onClose={() => setEditItem(null)}
                    footer={(
                        <>
                            <button className="ap-btn ap-btn--ghost" onClick={() => setEditItem(null)}>Huỷ</button>
                            <button className="ap-btn ap-btn--primary" disabled={busyId !== null} onClick={submitForm}>Lưu</button>
                        </>
                    )}
                >
                    <div className="ap-form-row">
                        <label>Tên danh mục</label>
                        <input value={form.name} onChange={(e) => setField('name', e.target.value)} />
                    </div>
                    <div className="ap-form-row">
                        <label>Tên tiếng Anh</label>
                        <input value={form.name_en} onChange={(e) => setField('name_en', e.target.value)} placeholder="Không nhập thì lấy giống tên danh mục" />
                    </div>
                    <div className="ap-form-row">
                        <label>Danh mục cha</label>
                        <select value={form.parent_id} onChange={(e) => setField('parent_id', e.target.value)}>
                            <option value="">Không có danh mục cha</option>
                            {parentOptions.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                        </select>
                    </div>
                    <div className="ap-form-row">
                        <label>Ảnh URL</label>
                        <input value={form.image} onChange={(e) => setField('image', e.target.value)} placeholder="Có thể bỏ trống" />
                    </div>
                    <div className="ap-form-row">
                        <label>Trạng thái</label>
                        <select value={form.status} onChange={(e) => setField('status', e.target.value)}>
                            <option value="active">Hiển thị</option>
                            <option value="hidden">Đã ẩn</option>
                        </select>
                    </div>
                </Modal>
            )}

            {deleteItem && (
                <Modal
                    title="Xoá danh mục"
                    onClose={() => setDeleteItem(null)}
                    footer={(
                        <>
                            <button className="ap-btn ap-btn--ghost" onClick={() => setDeleteItem(null)}>Huỷ</button>
                            <button className="ap-btn ap-btn--danger" disabled={busyId === deleteItem.id} onClick={confirmDelete}>Xoá danh mục</button>
                        </>
                    )}
                >
                    <p>Bạn có chắc muốn xoá danh mục <strong>{deleteItem.name}</strong>?</p>
                </Modal>
            )}
        </>
    );
}
