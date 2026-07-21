import { useEffect, useMemo, useState } from 'react';
import Icon from '../icons';
import { adminFetch } from '../api';
import Modal from '../components/Modal';
import { useToast } from '../components/useToast';

const STATUS_MAP = {
    active: { label: 'Đang áp dụng', cls: 'green' },
    expired: { label: 'Hết hạn', cls: 'red' },
    disabled: { label: 'Tạm ngưng', cls: 'gray' },
};

const EMPTY_FORM = {
    code: '',
    discount_type: 'fixed',
    discount_value: '',
    min_order_value: 0,
    max_discount_value: '',
    quantity: 0,
    start_date: '',
    expired_at: '',
    description: '',
    is_active: true,
};

export default function Coupons() {
    const [coupons, setCoupons] = useState([]);
    const [search, setSearch] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [viewItem, setViewItem] = useState(null);
    const [editItem, setEditItem] = useState(null);
    const [deleteItem, setDeleteItem] = useState(null);
    const [form, setForm] = useState(EMPTY_FORM);
    const [busyId, setBusyId] = useState(null);
    const { showToast, ToastContainer } = useToast();

    const loadCoupons = () => {
        setLoading(true);
        adminFetch('/admin/coupons')
            .then((data) => setCoupons(data.coupons || data.vouchers || data.data || []))
            .catch((err) => setError(err.message))
            .finally(() => setLoading(false));
    };

    useEffect(() => {
        loadCoupons();
    }, []);

    const filtered = useMemo(
        () => coupons.filter((c) => (c.code || '').toLowerCase().includes(search.toLowerCase())),
        [coupons, search]
    );

    const setField = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));

    const openCreate = () => {
        setEditItem({ mode: 'create' });
        setForm(EMPTY_FORM);
    };

    const openEdit = (c) => {
        setEditItem(c);
        setForm({
            code: c.code || '',
            discount_type: c.discount_type || 'fixed',
            discount_value: c.discount_value || '',
            min_order_value: c.min_order_value || 0,
            max_discount_value: c.max_discount_value ?? '',
            quantity: c.quantity || 0,
            start_date: c.start_input || '',
            expired_at: c.expire_input || '',
            description: c.description || '',
            is_active: c.active_flag !== false,
        });
    };

    const submitForm = async () => {
        const isCreate = editItem?.mode === 'create';
        setBusyId(isCreate ? 'create' : editItem.id);
        try {
            await adminFetch(isCreate ? '/admin/coupons' : `/admin/coupons/${editItem.id}`, {
                method: isCreate ? 'POST' : 'PATCH',
                body: JSON.stringify({
                    code: form.code,
                    discount_type: form.discount_type,
                    discount_value: Number(form.discount_value || 0),
                    min_order_value: Number(form.min_order_value || 0),
                    max_discount_value: form.max_discount_value === '' ? null : Number(form.max_discount_value),
                    quantity: Number(form.quantity || 0),
                    start_date: form.start_date,
                    expired_at: form.expired_at,
                    description: form.description || null,
                    is_active: !!form.is_active,
                }),
            });
            showToast(isCreate ? 'Đã tạo mã giảm giá.' : 'Đã cập nhật mã giảm giá.', 'success');
            setEditItem(null);
            loadCoupons();
        } catch (err) {
            showToast(err.message || 'Lưu mã giảm giá thất bại.', 'error');
        } finally {
            setBusyId(null);
        }
    };

    const confirmDelete = async () => {
        if (!deleteItem) return;
        setBusyId(deleteItem.id);
        try {
            await adminFetch(`/admin/coupons/${deleteItem.id}`, { method: 'DELETE' });
            setCoupons((list) => list.filter((c) => c.id !== deleteItem.id));
            showToast(`Đã xoá mã ${deleteItem.code}.`, 'success');
            setDeleteItem(null);
        } catch (err) {
            showToast(err.message || 'Không thể xoá mã giảm giá này.', 'error');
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
                        placeholder="Tìm theo mã giảm giá..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </div>
                <button className="ap-add-btn" type="button" onClick={openCreate}>
                    <Icon name="plus" size={16} /> Tạo mã giảm giá
                </button>
            </div>

            <div className="ap-table-card">
                <div className="ap-table-wrap">
                    <table className="ap-table">
                        <thead>
                            <tr>
                                <th>Mã</th>
                                <th>Loại</th>
                                <th>Giá trị</th>
                                <th>Điều kiện</th>
                                <th>Lượt dùng</th>
                                <th>Hạn dùng</th>
                                <th>Trạng thái</th>
                                <th>Thao tác</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading && <tr><td colSpan={8} style={{ textAlign: 'center', color: '#8b93ad', padding: '28px 0' }}>Đang tải dữ liệu...</td></tr>}
                            {!loading && error && <tr><td colSpan={8} style={{ textAlign: 'center', color: '#ef4444', padding: '28px 0' }}>{error}</td></tr>}
                            {!loading && !error && filtered.map((c) => {
                                const s = STATUS_MAP[c.status] || STATUS_MAP.disabled;
                                return (
                                    <tr key={c.id}>
                                        <td className="ap-primary-cell">{c.code}</td>
                                        <td>{c.type}</td>
                                        <td className="ap-price">{c.value}</td>
                                        <td>{c.condition}</td>
                                        <td>{c.usage}</td>
                                        <td>{c.expire}</td>
                                        <td><span className={`ap-badge ap-badge--${s.cls}`}><i />{s.label}</span></td>
                                        <td>
                                            <div className="ap-actions">
                                                <button className="ap-action ap-action--view" onClick={() => setViewItem(c)} aria-label="Xem"><Icon name="eye" size={17} /></button>
                                                <button className="ap-action ap-action--edit" onClick={() => openEdit(c)} aria-label="Sửa"><Icon name="edit" size={17} /></button>
                                                <button className="ap-action ap-action--delete" onClick={() => setDeleteItem(c)} aria-label="Xoá"><Icon name="trash" size={17} /></button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                            {!loading && !error && filtered.length === 0 && (
                                <tr><td colSpan={8} style={{ textAlign: 'center', color: '#8b93ad', padding: '28px 0' }}>Không tìm thấy mã giảm giá phù hợp.</td></tr>
                            )}
                        </tbody>
                    </table>
                </div>

                <div className="ap-pagination">
                    <span className="ap-pagination-info">Hiển thị {filtered.length} / {coupons.length} mã giảm giá</span>
                </div>
            </div>

            {viewItem && (
                <Modal title="Chi tiết mã giảm giá" onClose={() => setViewItem(null)}>
                    <div className="ap-detail-grid">
                        <div className="ap-detail-item"><div className="label">Mã</div><div className="value">{viewItem.code}</div></div>
                        <div className="ap-detail-item"><div className="label">Loại</div><div className="value">{viewItem.type}</div></div>
                        <div className="ap-detail-item"><div className="label">Giá trị</div><div className="value">{viewItem.value}</div></div>
                        <div className="ap-detail-item"><div className="label">Điều kiện</div><div className="value">{viewItem.condition}</div></div>
                        <div className="ap-detail-item"><div className="label">Lượt dùng</div><div className="value">{viewItem.usage}</div></div>
                        <div className="ap-detail-item"><div className="label">Hạn dùng</div><div className="value">{viewItem.expire}</div></div>
                        <div className="ap-detail-item"><div className="label">Trạng thái</div><div className="value">{(STATUS_MAP[viewItem.status] || STATUS_MAP.disabled).label}</div></div>
                        <div className="ap-detail-item ap-detail-grid--full"><div className="label">Mô tả</div><div className="value">{viewItem.description || '—'}</div></div>
                    </div>
                </Modal>
            )}

            {editItem && (
                <Modal
                    title={editItem.mode === 'create' ? 'Tạo mã giảm giá' : 'Chỉnh sửa mã giảm giá'}
                    onClose={() => setEditItem(null)}
                    footer={(
                        <>
                            <button className="ap-btn ap-btn--ghost" onClick={() => setEditItem(null)}>Huỷ</button>
                            <button className="ap-btn ap-btn--primary" disabled={busyId !== null} onClick={submitForm}>Lưu</button>
                        </>
                    )}
                    wide
                >
                    <div className="ap-form-grid">
                        <div className="ap-form-row">
                            <label>Mã giảm giá</label>
                            <input value={form.code} onChange={(e) => setField('code', e.target.value.toUpperCase())} />
                        </div>
                        <div className="ap-form-row">
                            <label>Loại giảm</label>
                            <select value={form.discount_type} onChange={(e) => setField('discount_type', e.target.value)}>
                                <option value="fixed">Giảm số tiền</option>
                                <option value="percent">Giảm %</option>
                            </select>
                        </div>
                        <div className="ap-form-row">
                            <label>Giá trị</label>
                            <input type="number" min="0" value={form.discount_value} onChange={(e) => setField('discount_value', e.target.value)} />
                        </div>
                        <div className="ap-form-row">
                            <label>Đơn tối thiểu</label>
                            <input type="number" min="0" value={form.min_order_value} onChange={(e) => setField('min_order_value', e.target.value)} />
                        </div>
                        <div className="ap-form-row">
                            <label>Giảm tối đa</label>
                            <input type="number" min="0" value={form.max_discount_value} onChange={(e) => setField('max_discount_value', e.target.value)} placeholder="Dùng cho giảm %" />
                        </div>
                        <div className="ap-form-row">
                            <label>Số lượng</label>
                            <input type="number" min="0" value={form.quantity} onChange={(e) => setField('quantity', e.target.value)} />
                        </div>
                        <div className="ap-form-row">
                            <label>Ngày bắt đầu</label>
                            <input type="datetime-local" value={form.start_date} onChange={(e) => setField('start_date', e.target.value)} />
                        </div>
                        <div className="ap-form-row">
                            <label>Hạn dùng</label>
                            <input type="datetime-local" value={form.expired_at} onChange={(e) => setField('expired_at', e.target.value)} />
                        </div>
                        <div className="ap-form-row">
                            <label>Trạng thái</label>
                            <select value={form.is_active ? '1' : '0'} onChange={(e) => setField('is_active', e.target.value === '1')}>
                                <option value="1">Đang áp dụng</option>
                                <option value="0">Tạm ngưng</option>
                            </select>
                        </div>
                    </div>
                    <div className="ap-form-row">
                        <label>Mô tả</label>
                        <textarea rows="3" value={form.description} onChange={(e) => setField('description', e.target.value)} />
                    </div>
                </Modal>
            )}

            {deleteItem && (
                <Modal
                    title="Xoá mã giảm giá"
                    onClose={() => setDeleteItem(null)}
                    footer={(
                        <>
                            <button className="ap-btn ap-btn--ghost" onClick={() => setDeleteItem(null)}>Huỷ</button>
                            <button className="ap-btn ap-btn--danger" disabled={busyId === deleteItem.id} onClick={confirmDelete}>Xoá mã</button>
                        </>
                    )}
                >
                    <p>Bạn có chắc muốn xoá mã <strong>{deleteItem.code}</strong>?</p>
                    <p style={{ color: '#8b93ad', fontSize: 13 }}>Mã đã có lượt dùng sẽ không được xoá; hãy chuyển sang tạm ngưng.</p>
                </Modal>
            )}
        </>
    );
}
