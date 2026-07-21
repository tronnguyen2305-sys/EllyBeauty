import { useEffect, useMemo, useState } from 'react';
import Icon from '../icons';
import { adminFetch } from '../api';
import Modal from '../components/Modal';
import { useToast } from '../components/useToast';

const STATUS_MAP = {
    active: { label: 'Đang diễn ra', cls: 'green' },
    upcoming: { label: 'Sắp diễn ra', cls: 'blue' },
    ended: { label: 'Đã kết thúc', cls: 'gray' },
};

const EMPTY_FORM = {
    name: '',
    discount_value: '',
    start_date: '',
    end_date: '',
};

export default function Promotions() {
    const [promotions, setPromotions] = useState([]);
    const [search, setSearch] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [viewItem, setViewItem] = useState(null);
    const [editItem, setEditItem] = useState(null);
    const [deleteItem, setDeleteItem] = useState(null);
    const [form, setForm] = useState(EMPTY_FORM);
    const [busyId, setBusyId] = useState(null);
    const { showToast, ToastContainer } = useToast();

    const loadPromotions = () => {
        setLoading(true);
        adminFetch('/admin/promotions')
            .then((data) => setPromotions(data.promotions || data.data || []))
            .catch((err) => setError(err.message))
            .finally(() => setLoading(false));
    };

    useEffect(() => {
        loadPromotions();
    }, []);

    const filtered = useMemo(
        () => promotions.filter((p) => (p.name || '').toLowerCase().includes(search.toLowerCase())),
        [promotions, search]
    );

    const setField = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));

    const openCreate = () => {
        setEditItem({ mode: 'create' });
        setForm(EMPTY_FORM);
    };

    const openEdit = (p) => {
        setEditItem(p);
        setForm({
            name: p.name || '',
            discount_value: p.discount_value || '',
            start_date: p.start_input || '',
            end_date: p.end_input || '',
        });
    };

    const submitForm = async () => {
        const isCreate = editItem?.mode === 'create';
        setBusyId(isCreate ? 'create' : editItem.id);
        try {
            await adminFetch(isCreate ? '/admin/promotions' : `/admin/promotions/${editItem.id}`, {
                method: isCreate ? 'POST' : 'PATCH',
                body: JSON.stringify({
                    name: form.name,
                    discount_value: Number(form.discount_value || 0),
                    start_date: form.start_date,
                    end_date: form.end_date,
                }),
            });
            showToast(isCreate ? 'Đã tạo khuyến mãi.' : 'Đã cập nhật khuyến mãi.', 'success');
            setEditItem(null);
            loadPromotions();
        } catch (err) {
            showToast(err.message || 'Lưu khuyến mãi thất bại.', 'error');
        } finally {
            setBusyId(null);
        }
    };

    const confirmDelete = async () => {
        if (!deleteItem) return;
        setBusyId(deleteItem.id);
        try {
            await adminFetch(`/admin/promotions/${deleteItem.id}`, { method: 'DELETE' });
            setPromotions((list) => list.filter((p) => p.id !== deleteItem.id));
            showToast(`Đã xoá "${deleteItem.name}".`, 'success');
            setDeleteItem(null);
        } catch (err) {
            showToast(err.message || 'Không thể xoá khuyến mãi này.', 'error');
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
                        placeholder="Tìm kiếm chương trình khuyến mãi..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </div>
                <button className="ap-add-btn" type="button" onClick={openCreate}>
                    <Icon name="plus" size={16} /> Tạo khuyến mãi mới
                </button>
            </div>

            <div className="ap-table-card">
                <div className="ap-table-wrap">
                    <table className="ap-table">
                        <thead>
                            <tr>
                                <th>Chương trình</th>
                                <th>Loại</th>
                                <th>Giá trị</th>
                                <th>Bắt đầu</th>
                                <th>Kết thúc</th>
                                <th>Trạng thái</th>
                                <th>Thao tác</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading && <tr><td colSpan={7} style={{ textAlign: 'center', color: '#8b93ad', padding: '28px 0' }}>Đang tải dữ liệu...</td></tr>}
                            {!loading && error && <tr><td colSpan={7} style={{ textAlign: 'center', color: '#ef4444', padding: '28px 0' }}>{error}</td></tr>}
                            {!loading && !error && filtered.map((p) => {
                                const s = STATUS_MAP[p.status] || STATUS_MAP.ended;
                                return (
                                    <tr key={p.id}>
                                        <td className="ap-primary-cell">{p.name}</td>
                                        <td>{p.type}</td>
                                        <td className="ap-price">{p.value}</td>
                                        <td>{p.start}</td>
                                        <td>{p.end}</td>
                                        <td><span className={`ap-badge ap-badge--${s.cls}`}><i />{s.label}</span></td>
                                        <td>
                                            <div className="ap-actions">
                                                <button className="ap-action ap-action--view" onClick={() => setViewItem(p)} aria-label="Xem"><Icon name="eye" size={17} /></button>
                                                <button className="ap-action ap-action--edit" onClick={() => openEdit(p)} aria-label="Sửa"><Icon name="edit" size={17} /></button>
                                                <button className="ap-action ap-action--delete" onClick={() => setDeleteItem(p)} aria-label="Xoá"><Icon name="trash" size={17} /></button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                            {!loading && !error && filtered.length === 0 && (
                                <tr><td colSpan={7} style={{ textAlign: 'center', color: '#8b93ad', padding: '28px 0' }}>Không tìm thấy khuyến mãi phù hợp.</td></tr>
                            )}
                        </tbody>
                    </table>
                </div>

                <div className="ap-pagination">
                    <span className="ap-pagination-info">Hiển thị {filtered.length} / {promotions.length} chương trình</span>
                </div>
            </div>

            {viewItem && (
                <Modal title="Chi tiết khuyến mãi" onClose={() => setViewItem(null)}>
                    <div className="ap-detail-grid">
                        <div className="ap-detail-item"><div className="label">Chương trình</div><div className="value">{viewItem.name}</div></div>
                        <div className="ap-detail-item"><div className="label">Loại</div><div className="value">{viewItem.type}</div></div>
                        <div className="ap-detail-item"><div className="label">Giá trị</div><div className="value">{viewItem.value}</div></div>
                        <div className="ap-detail-item"><div className="label">Bắt đầu</div><div className="value">{viewItem.start}</div></div>
                        <div className="ap-detail-item"><div className="label">Kết thúc</div><div className="value">{viewItem.end}</div></div>
                        <div className="ap-detail-item"><div className="label">Trạng thái</div><div className="value">{(STATUS_MAP[viewItem.status] || STATUS_MAP.ended).label}</div></div>
                    </div>
                </Modal>
            )}

            {editItem && (
                <Modal
                    title={editItem.mode === 'create' ? 'Tạo khuyến mãi mới' : 'Chỉnh sửa khuyến mãi'}
                    onClose={() => setEditItem(null)}
                    footer={(
                        <>
                            <button className="ap-btn ap-btn--ghost" onClick={() => setEditItem(null)}>Huỷ</button>
                            <button className="ap-btn ap-btn--primary" disabled={busyId !== null} onClick={submitForm}>Lưu</button>
                        </>
                    )}
                >
                    <div className="ap-form-row">
                        <label>Tên chương trình</label>
                        <input value={form.name} onChange={(e) => setField('name', e.target.value)} />
                    </div>
                    <div className="ap-form-row">
                        <label>Giá trị giảm trực tiếp</label>
                        <input type="number" min="0" value={form.discount_value} onChange={(e) => setField('discount_value', e.target.value)} />
                    </div>
                    <div className="ap-form-row">
                        <label>Ngày bắt đầu</label>
                        <input type="datetime-local" value={form.start_date} onChange={(e) => setField('start_date', e.target.value)} />
                    </div>
                    <div className="ap-form-row">
                        <label>Ngày kết thúc</label>
                        <input type="datetime-local" value={form.end_date} onChange={(e) => setField('end_date', e.target.value)} />
                    </div>
                </Modal>
            )}

            {deleteItem && (
                <Modal
                    title="Xoá khuyến mãi"
                    onClose={() => setDeleteItem(null)}
                    footer={(
                        <>
                            <button className="ap-btn ap-btn--ghost" onClick={() => setDeleteItem(null)}>Huỷ</button>
                            <button className="ap-btn ap-btn--danger" disabled={busyId === deleteItem.id} onClick={confirmDelete}>Xoá khuyến mãi</button>
                        </>
                    )}
                >
                    <p>Bạn có chắc muốn xoá khuyến mãi <strong>{deleteItem.name}</strong>?</p>
                    <p style={{ color: '#8b93ad', fontSize: 13 }}>Các sản phẩm đang gắn với chương trình này sẽ được bỏ liên kết khuyến mãi.</p>
                </Modal>
            )}
        </>
    );
}
