import { useEffect, useMemo, useState } from 'react';
import Icon from '../icons';
import { adminFetch } from '../api';
import Modal from '../components/Modal';
import StatusSelect from '../components/StatusSelect';
import { useToast } from '../components/useToast';

function initials(name = '') {
    return name.charAt(0).toUpperCase() || 'B';
}

const STATUS_OPTIONS = [
    { value: 'active', label: 'Đang hợp tác' },
    { value: 'inactive', label: 'Ngừng hợp tác' },
];

const STATUS_COLOR_MAP = { active: 'green', inactive: 'gray' };
const EMPTY_FORM = { name: '', image: '', status: 'active' };

export default function Brands() {
    const [brands, setBrands] = useState([]);
    const [search, setSearch] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [viewItem, setViewItem] = useState(null);
    const [editItem, setEditItem] = useState(null);
    const [form, setForm] = useState(EMPTY_FORM);
    const [deleteItem, setDeleteItem] = useState(null);
    const [busyId, setBusyId] = useState(null);
    const { showToast, ToastContainer } = useToast();

    const loadBrands = () => {
        setLoading(true);
        adminFetch('/admin/brands')
            .then((data) => setBrands(data.brands || data.data || []))
            .catch((err) => setError(err.message))
            .finally(() => setLoading(false));
    };

    useEffect(() => {
        loadBrands();
    }, []);

    const filtered = useMemo(
        () => brands.filter((b) => (b.name || '').toLowerCase().includes(search.toLowerCase())),
        [brands, search]
    );

    const setField = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));

    const openCreate = () => {
        setEditItem({ mode: 'create' });
        setForm(EMPTY_FORM);
    };

    const openEdit = (item) => {
        setEditItem(item);
        setForm({ name: item.name || '', image: item.logo || '', status: item.status || 'active' });
    };

    const handleStatusChange = async (item, newStatus) => {
        if (newStatus === item.status) return;
        const prev = item.status;
        setBrands((list) => list.map((b) => (b.id === item.id ? { ...b, status: newStatus } : b)));
        setBusyId(item.id);
        try {
            await adminFetch(`/admin/brands/${item.id}`, {
                method: 'PATCH',
                body: JSON.stringify({ status: newStatus }),
            });
            showToast(`Đã cập nhật trạng thái "${item.name}".`, 'success');
        } catch (err) {
            setBrands((list) => list.map((b) => (b.id === item.id ? { ...b, status: prev } : b)));
            showToast(err.message || 'Cập nhật trạng thái thất bại.', 'error');
        } finally {
            setBusyId(null);
        }
    };

    const submitForm = async () => {
        const isCreate = editItem?.mode === 'create';
        setBusyId(isCreate ? 'create' : editItem.id);
        try {
            await adminFetch(isCreate ? '/admin/brands' : `/admin/brands/${editItem.id}`, {
                method: isCreate ? 'POST' : 'PATCH',
                body: JSON.stringify({ name: form.name, image: form.image || '', status: form.status }),
            });
            showToast(isCreate ? 'Đã thêm thương hiệu.' : 'Đã lưu thay đổi thương hiệu.', 'success');
            setEditItem(null);
            loadBrands();
        } catch (err) {
            showToast(err.message || 'Lưu thương hiệu thất bại.', 'error');
        } finally {
            setBusyId(null);
        }
    };

    const confirmDelete = async () => {
        if (!deleteItem) return;
        setBusyId(deleteItem.id);
        try {
            await adminFetch(`/admin/brands/${deleteItem.id}`, { method: 'DELETE' });
            setBrands((list) => list.filter((b) => b.id !== deleteItem.id));
            showToast(`Đã xoá "${deleteItem.name}".`, 'success');
            setDeleteItem(null);
        } catch (err) {
            showToast(err.message || 'Không thể xoá thương hiệu này.', 'error');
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
                        placeholder="Tìm kiếm thương hiệu..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </div>
                <button className="ap-add-btn" type="button" onClick={openCreate}>
                    <Icon name="plus" size={16} /> Thêm thương hiệu mới
                </button>
            </div>

            <div className="ap-table-card">
                <div className="ap-table-wrap">
                    <table className="ap-table">
                        <thead>
                            <tr>
                                <th>ID</th>
                                <th>Thương hiệu</th>
                                <th>Xuất xứ</th>
                                <th>Số sản phẩm</th>
                                <th>Trạng thái</th>
                                <th>Thao tác</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading && <tr><td colSpan={6} style={{ textAlign: 'center', color: '#8b93ad', padding: '28px 0' }}>Đang tải dữ liệu...</td></tr>}
                            {!loading && error && <tr><td colSpan={6} style={{ textAlign: 'center', color: '#ef4444', padding: '28px 0' }}>{error}</td></tr>}
                            {!loading && !error && filtered.map((b) => (
                                <tr key={b.id}>
                                    <td className="ap-id">#{String(b.id).padStart(3, '0')}</td>
                                    <td>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                                            {b.logo ? (
                                                <img src={b.logo} alt={b.name} className="ap-thumb" />
                                            ) : (
                                                <div className="ap-avatar-circle">{initials(b.name)}</div>
                                            )}
                                            <div className="ap-primary-cell">{b.name}</div>
                                        </div>
                                    </td>
                                    <td>{b.origin}</td>
                                    <td>{Number(b.productCount || 0).toLocaleString('vi-VN')}</td>
                                    <td>
                                        <StatusSelect
                                            value={b.status}
                                            options={STATUS_OPTIONS}
                                            colorMap={STATUS_COLOR_MAP}
                                            disabled={busyId === b.id}
                                            onChange={(val) => handleStatusChange(b, val)}
                                        />
                                    </td>
                                    <td>
                                        <div className="ap-actions">
                                            <button className="ap-action ap-action--view" onClick={() => setViewItem(b)} aria-label="Xem"><Icon name="eye" size={17} /></button>
                                            <button className="ap-action ap-action--edit" onClick={() => openEdit(b)} aria-label="Sửa"><Icon name="edit" size={17} /></button>
                                            <button
                                                className="ap-action ap-action--delete"
                                                onClick={() => setDeleteItem(b)}
                                                aria-label="Xoá"
                                                disabled={b.productCount > 0}
                                                title={b.productCount > 0 ? 'Thương hiệu còn sản phẩm, không thể xoá' : 'Xoá'}
                                            >
                                                <Icon name="trash" size={17} />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                            {!loading && !error && filtered.length === 0 && (
                                <tr><td colSpan={6} style={{ textAlign: 'center', color: '#8b93ad', padding: '28px 0' }}>Không tìm thấy thương hiệu phù hợp.</td></tr>
                            )}
                        </tbody>
                    </table>
                </div>

                <div className="ap-pagination">
                    <span className="ap-pagination-info">Hiển thị {filtered.length} / {brands.length} thương hiệu</span>
                </div>
            </div>

            {viewItem && (
                <Modal title="Chi tiết thương hiệu" onClose={() => setViewItem(null)}>
                    <div className="ap-modal-media">
                        {viewItem.logo ? (
                            <img src={viewItem.logo} alt={viewItem.name} />
                        ) : (
                            <div className="ap-avatar-circle" style={{ width: 64, height: 64, fontSize: 22 }}>{initials(viewItem.name)}</div>
                        )}
                        <div>
                            <div className="ap-modal-media-name">{viewItem.name}</div>
                            <div className="ap-modal-media-sub">{viewItem.origin}</div>
                        </div>
                    </div>
                    <div className="ap-detail-grid">
                        <div className="ap-detail-item"><div className="label">Số sản phẩm</div><div className="value">{Number(viewItem.productCount || 0).toLocaleString('vi-VN')}</div></div>
                        <div className="ap-detail-item"><div className="label">Trạng thái</div><div className="value">{viewItem.status === 'active' ? 'Đang hợp tác' : 'Ngừng hợp tác'}</div></div>
                        <div className="ap-detail-item ap-detail-grid--full"><div className="label">Logo URL</div><div className="value">{viewItem.logo || '—'}</div></div>
                    </div>
                </Modal>
            )}

            {editItem && (
                <Modal
                    title={editItem.mode === 'create' ? 'Thêm thương hiệu mới' : 'Chỉnh sửa thương hiệu'}
                    onClose={() => setEditItem(null)}
                    footer={(
                        <>
                            <button className="ap-btn ap-btn--ghost" onClick={() => setEditItem(null)}>Huỷ</button>
                            <button className="ap-btn ap-btn--primary" disabled={busyId !== null} onClick={submitForm}>Lưu</button>
                        </>
                    )}
                >
                    <div className="ap-form-row">
                        <label>Tên thương hiệu</label>
                        <input value={form.name} onChange={(e) => setField('name', e.target.value)} />
                    </div>
                    <div className="ap-form-row">
                        <label>Logo URL</label>
                        <input value={form.image} onChange={(e) => setField('image', e.target.value)} placeholder="Có thể bỏ trống" />
                    </div>
                    <div className="ap-form-row">
                        <label>Trạng thái</label>
                        <select value={form.status} onChange={(e) => setField('status', e.target.value)}>
                            <option value="active">Đang hợp tác</option>
                            <option value="inactive">Ngừng hợp tác</option>
                        </select>
                    </div>
                </Modal>
            )}

            {deleteItem && (
                <Modal
                    title="Xoá thương hiệu"
                    onClose={() => setDeleteItem(null)}
                    footer={(
                        <>
                            <button className="ap-btn ap-btn--ghost" onClick={() => setDeleteItem(null)}>Huỷ</button>
                            <button className="ap-btn ap-btn--danger" disabled={busyId === deleteItem.id} onClick={confirmDelete}>Xoá thương hiệu</button>
                        </>
                    )}
                >
                    <p>Bạn có chắc muốn xoá thương hiệu <strong>{deleteItem.name}</strong>?</p>
                </Modal>
            )}
        </>
    );
}
