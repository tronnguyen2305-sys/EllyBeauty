import { useEffect, useMemo, useState } from 'react';
import Icon from '../icons';
import { adminFetch } from '../api';
import Modal from '../components/Modal';
import { useToast } from '../components/useToast';

const STATUS_MAP = {
    active: { label: 'Đang diễn ra', cls: 'green' },
    upcoming: { label: 'Sắp diễn ra', cls: 'blue' },
    ended: { label: 'Đã kết thúc', cls: 'gray' },
    inactive: { label: 'Không hoạt động', cls: 'gray' },
};

const DISCOUNT_TYPE_OPTIONS = [
    { value: 'amount', label: 'Giảm theo số tiền' },
    { value: 'percent', label: 'Giảm theo phần trăm' },
];

const SCOPE_OPTIONS = [
    { value: 'product', label: 'Sản phẩm được chọn' },
    { value: 'category', label: 'Danh mục được chọn' },
    { value: 'brand', label: 'Thương hiệu được chọn' },
    { value: 'all', label: 'Tất cả sản phẩm' },
];

const EMPTY_FORM = {
    name: '',
    discountType: 'amount',
    discountValue: '',
    startDate: '',
    endDate: '',
    applyScope: 'product',
    status: 'active',
    scopeIds: [],
};

const getScopeLabel = (scope) => (
    SCOPE_OPTIONS.find((item) => item.value === scope)?.label || 'Sản phẩm được chọn'
);

const normalizeDiscountType = (value) => {
    const type = String(value || '').trim().toLowerCase();

    if (['percent', 'percentage', 'phan_tram', 'phần trăm'].includes(type)) {
        return 'percent';
    }

    return 'amount';
};

const formatDiscountValue = (promotion = {}) => {
    const type = normalizeDiscountType(
        promotion.discountType ?? promotion.discount_type
    );
    const value = Number(
        promotion.discountValue ?? promotion.discount_value ?? 0
    );

    if (type === 'percent') {
        return `${Number.isInteger(value) ? value : value.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')}%`;
    }

    return `${value.toLocaleString('vi-VN')}đ`;
};

const getDiscountTypeLabel = (promotion = {}) => (
    normalizeDiscountType(promotion.discountType ?? promotion.discount_type) === 'percent'
        ? 'Giảm theo phần trăm'
        : 'Giảm theo số tiền'
);

const normalizePromotion = (promotion = {}) => ({
    ...promotion,
    id: Number(promotion.id),
    discountType: normalizeDiscountType(
        promotion.discountType ?? promotion.discount_type
    ),
    discountValue: promotion.discountValue ?? promotion.discount_value ?? 0,
    startDate: promotion.startDate || promotion.start_input || promotion.start_date || '',
    endDate: promotion.endDate || promotion.end_input || promotion.end_date || '',
    applyScope: promotion.applyScope || promotion.apply_scope || 'product',
    scopeIds: (promotion.scopeIds || promotion.selectedIds || []).map(Number),
    status: promotion.status || 'active',
});

export default function Promotions() {
    const [promotions, setPromotions] = useState([]);
    const [search, setSearch] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [viewItem, setViewItem] = useState(null);
    const [editItem, setEditItem] = useState(null);
    const [deleteItem, setDeleteItem] = useState(null);
    const [form, setForm] = useState(EMPTY_FORM);
    const [scopeItems, setScopeItems] = useState([]);
    const [scopeSearch, setScopeSearch] = useState('');
    const [scopeLoading, setScopeLoading] = useState(false);
    const [busyId, setBusyId] = useState(null);
    const { showToast, ToastContainer } = useToast();

    const loadPromotions = async () => {
        setLoading(true);
        setError('');

        try {
            const data = await adminFetch('/admin/promotions');
            const list = (data.promotions || data.data || []).map(normalizePromotion);
            setPromotions(list);
            return list;
        } catch (err) {
            const message = err.message || 'Không thể tải danh sách khuyến mãi.';
            setError(message);
            return [];
        } finally {
            setLoading(false);
        }
    };

    const loadScopeData = async (scopeType) => {
        setScopeSearch('');

        if (scopeType === 'all') {
            setScopeItems([]);
            return [];
        }

        setScopeLoading(true);
        try {
            const data = await adminFetch(`/admin/promotions/scope/${scopeType}`);
            const list = data.data || data.products || data.categories || data.brands || [];
            setScopeItems(list);
            return list;
        } catch (err) {
            setScopeItems([]);
            showToast(err.message || 'Không thể tải đối tượng áp dụng.', 'error');
            return [];
        } finally {
            setScopeLoading(false);
        }
    };

    useEffect(() => {
        loadPromotions();
    }, []);

    const filtered = useMemo(() => {
        const keyword = search.trim().toLowerCase();
        if (!keyword) return promotions;

        return promotions.filter((promotion) =>
            String(promotion.name || '').toLowerCase().includes(keyword)
        );
    }, [promotions, search]);

    const filteredScopeItems = useMemo(() => {
        const keyword = scopeSearch.trim().toLowerCase();
        if (!keyword) return scopeItems;

        return scopeItems.filter((item) =>
            String(item.name || '').toLowerCase().includes(keyword)
        );
    }, [scopeItems, scopeSearch]);

    const setField = (field, value) => {
        setForm((previous) => ({ ...previous, [field]: value }));
    };

    const changeScope = async (scopeType) => {
        setForm((previous) => ({
            ...previous,
            applyScope: scopeType,
            scopeIds: [],
        }));
        await loadScopeData(scopeType);
    };

    const toggleScopeId = (id) => {
        const numericId = Number(id);

        setForm((previous) => {
            const selected = previous.scopeIds.includes(numericId);
            return {
                ...previous,
                scopeIds: selected
                    ? previous.scopeIds.filter((value) => value !== numericId)
                    : [...previous.scopeIds, numericId],
            };
        });
    };


    const selectAllVisibleScopeItems = () => {
        const visibleIds = filteredScopeItems.map((item) => Number(item.id));

        setForm((previous) => ({
            ...previous,
            scopeIds: Array.from(new Set([...previous.scopeIds, ...visibleIds])),
        }));
    };

    const clearScopeSelection = () => {
        setForm((previous) => ({ ...previous, scopeIds: [] }));
    };

    const openCreate = async () => {
        setEditItem({ mode: 'create' });
        setForm(EMPTY_FORM);
        setScopeItems([]);
        await loadScopeData(EMPTY_FORM.applyScope);
    };

    const openView = async (promotionId) => {
        setBusyId(promotionId);
        try {
            const data = await adminFetch(`/admin/promotions/${promotionId}`);
            setViewItem(normalizePromotion(data.promotion || data.data || data));
        } catch (err) {
            showToast(err.message || 'Không thể xem chi tiết khuyến mãi.', 'error');
        } finally {
            setBusyId(null);
        }
    };

    const openEdit = async (promotionId) => {
        setBusyId(promotionId);
        try {
            const data = await adminFetch(`/admin/promotions/${promotionId}/edit`);
            const promotion = normalizePromotion(data.promotion || data.data || data);

            setEditItem(promotion);
            setForm({
                name: promotion.name || '',
                discountType: promotion.discountType,
                discountValue: promotion.discountValue,
                startDate: promotion.startDate,
                endDate: promotion.endDate,
                applyScope: promotion.applyScope,
                status: ['inactive'].includes(promotion.status) ? 'inactive' : 'active',
                scopeIds: promotion.scopeIds,
            });

            await loadScopeData(promotion.applyScope);
        } catch (err) {
            showToast(err.message || 'Không thể mở form cập nhật khuyến mãi.', 'error');
        } finally {
            setBusyId(null);
        }
    };

    const requestDelete = async (promotionId) => {
        setBusyId(promotionId);
        try {
            const data = await adminFetch(`/admin/promotions/${promotionId}/delete-check`);
            setDeleteItem(normalizePromotion(data.promotion || data.data || data));
        } catch (err) {
            showToast(err.message || 'Không thể kiểm tra khuyến mãi cần xoá.', 'error');
        } finally {
            setBusyId(null);
        }
    };

    const validateForm = () => {
        if (!form.name.trim() || !form.discountValue || !form.startDate || !form.endDate) {
            showToast('Vui lòng điền đầy đủ thông tin bắt buộc.', 'error');
            return false;
        }

        const discountValue = Number(form.discountValue);
        if (!Number.isFinite(discountValue) || discountValue <= 0) {
            showToast('Giá trị giảm phải lớn hơn 0.', 'error');
            return false;
        }

        if (form.discountType === 'percent' && discountValue > 100) {
            showToast('Giá trị giảm phần trăm không được vượt quá 100.', 'error');
            return false;
        }

        if (new Date(form.endDate).getTime() < new Date(form.startDate).getTime()) {
            showToast('Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu.', 'error');
            return false;
        }

        if (form.applyScope !== 'all' && form.scopeIds.length === 0) {
            showToast('Vui lòng chọn ít nhất một đối tượng áp dụng.', 'error');
            return false;
        }

        return true;
    };

    const submitForm = async () => {
        if (!validateForm()) return;

        const isCreate = editItem?.mode === 'create';
        const actionId = isCreate ? 'create' : editItem.id;
        setBusyId(actionId);

        try {
            const normalizedType = normalizeDiscountType(form.discountType);
            const normalizedValue = Number(form.discountValue);

            const payload = {
                name: form.name.trim(),

                // Gửi đồng thời camelCase và snake_case để tương thích mọi route/controller.
                discountType: normalizedType,
                discount_type: normalizedType,
                discountValue: normalizedValue,
                discount_value: normalizedValue,

                startDate: form.startDate,
                start_date: form.startDate,
                endDate: form.endDate,
                end_date: form.endDate,
                applyScope: form.applyScope,
                apply_scope: form.applyScope,
                status: form.status,
                scopeIds: form.applyScope === 'all' ? [] : form.scopeIds,
            };

            await adminFetch(
                isCreate ? '/admin/promotions' : `/admin/promotions/${editItem.id}`,
                {
                    method: isCreate ? 'POST' : 'PATCH',
                    body: JSON.stringify(payload),
                }
            );

            showToast(
                isCreate ? 'Thêm khuyến mãi thành công.' : 'Cập nhật khuyến mãi thành công.',
                'success'
            );
            setEditItem(null);
            setForm(EMPTY_FORM);
            setScopeItems([]);
            await loadPromotions();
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
            const data = await adminFetch(`/admin/promotions/${deleteItem.id}`, {
                method: 'DELETE',
            });

            const returnedList = data.promotions || data.data;
            if (Array.isArray(returnedList)) {
                setPromotions(returnedList.map(normalizePromotion));
            } else {
                setPromotions((list) => list.filter((item) => item.id !== deleteItem.id));
            }

            showToast(data.message || `Đã xoá "${deleteItem.name}".`, 'success');
            setDeleteItem(null);
        } catch (err) {
            showToast(err.message || 'Không thể xoá khuyến mãi này.', 'error');
        } finally {
            setBusyId(null);
        }
    };

    const getScopeItemMeta = (item) => {
        if (form.applyScope === 'product') {
            const price = Number(item.price || 0).toLocaleString('vi-VN');
            return `Mã #${item.id} · ${price}đ`;
        }

        if (form.applyScope === 'category') {
            return `Danh mục #${item.id}`;
        }

        return `Thương hiệu #${item.id}`;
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
                        onChange={(event) => setSearch(event.target.value)}
                    />
                </div>

                <button className="ap-filter-btn" type="button" onClick={loadPromotions}>
                    <Icon name="refresh" size={16} /> Làm mới
                </button>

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
                                <th>Áp dụng</th>
                                <th>Bắt đầu</th>
                                <th>Kết thúc</th>
                                <th>Trạng thái</th>
                                <th>Thao tác</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading && (
                                <tr>
                                    <td colSpan={8} style={{ textAlign: 'center', color: '#8b93ad', padding: '28px 0' }}>
                                        Đang tải dữ liệu...
                                    </td>
                                </tr>
                            )}

                            {!loading && error && (
                                <tr>
                                    <td colSpan={8} style={{ textAlign: 'center', color: '#ef4444', padding: '28px 0' }}>
                                        {error}
                                    </td>
                                </tr>
                            )}

                            {!loading && !error && filtered.map((promotion) => {
                                const status = STATUS_MAP[promotion.status] || STATUS_MAP.ended;
                                return (
                                    <tr key={promotion.id}>
                                        <td className="ap-primary-cell">{promotion.name}</td>
                                        <td>{getDiscountTypeLabel(promotion)}</td>
                                        <td className="ap-price">{formatDiscountValue(promotion)}</td>
                                        <td>{getScopeLabel(promotion.applyScope)}</td>
                                        <td>{promotion.start}</td>
                                        <td>{promotion.end}</td>
                                        <td>
                                            <span className={`ap-badge ap-badge--${status.cls}`}>
                                                <i />{status.label}
                                            </span>
                                        </td>
                                        <td>
                                            <div className="ap-actions">
                                                <button
                                                    className="ap-action ap-action--view"
                                                    disabled={busyId === promotion.id}
                                                    onClick={() => openView(promotion.id)}
                                                    aria-label="Xem"
                                                >
                                                    <Icon name="eye" size={17} />
                                                </button>
                                                <button
                                                    className="ap-action ap-action--edit"
                                                    disabled={busyId === promotion.id}
                                                    onClick={() => openEdit(promotion.id)}
                                                    aria-label="Sửa"
                                                >
                                                    <Icon name="edit" size={17} />
                                                </button>
                                                <button
                                                    className="ap-action ap-action--delete"
                                                    disabled={busyId === promotion.id}
                                                    onClick={() => requestDelete(promotion.id)}
                                                    aria-label="Xoá"
                                                >
                                                    <Icon name="trash" size={17} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}

                            {!loading && !error && filtered.length === 0 && (
                                <tr>
                                    <td colSpan={8} style={{ textAlign: 'center', color: '#8b93ad', padding: '28px 0' }}>
                                        Không tìm thấy khuyến mãi phù hợp.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                <div className="ap-pagination">
                    <span className="ap-pagination-info">
                        Hiển thị {filtered.length} / {promotions.length} chương trình
                    </span>
                </div>
            </div>

            {viewItem && (
                <Modal title="Chi tiết khuyến mãi" onClose={() => setViewItem(null)}>
                    <div className="ap-detail-grid">
                        <div className="ap-detail-item"><div className="label">Chương trình</div><div className="value">{viewItem.name}</div></div>
                        <div className="ap-detail-item"><div className="label">Loại giảm</div><div className="value">{getDiscountTypeLabel(viewItem)}</div></div>
                        <div className="ap-detail-item"><div className="label">Giá trị</div><div className="value">{formatDiscountValue(viewItem)}</div></div>
                        <div className="ap-detail-item"><div className="label">Phạm vi áp dụng</div><div className="value">{getScopeLabel(viewItem.applyScope)}</div></div>
                        <div className="ap-detail-item"><div className="label">Số sản phẩm áp dụng</div><div className="value">{viewItem.applied_count ?? 0}</div></div>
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
                            <button className="ap-btn ap-btn--ghost" onClick={() => setEditItem(null)}>
                                Huỷ
                            </button>
                            <button
                                className="ap-btn ap-btn--primary"
                                disabled={busyId !== null || scopeLoading}
                                onClick={submitForm}
                            >
                                {busyId !== null ? 'Đang lưu...' : 'Lưu'}
                            </button>
                        </>
                    )}
                >
                    <div className="ap-form-row">
                        <label>Tên chương trình *</label>
                        <input
                            value={form.name}
                            onChange={(event) => setField('name', event.target.value)}
                        />
                    </div>

                    <div className="ap-form-row">
                        <label>Loại giảm *</label>
                        <select
                            value={form.discountType}
                            onChange={(event) => setField('discountType', event.target.value)}
                        >
                            {DISCOUNT_TYPE_OPTIONS.map((option) => (
                                <option key={option.value} value={option.value}>{option.label}</option>
                            ))}
                        </select>
                    </div>

                    <div className="ap-form-row">
                        <label>{form.discountType === 'percent' ? 'Phần trăm giảm *' : 'Giá trị giảm trực tiếp *'}</label>
                        <input
                            type="number"
                            min="0"
                            max={form.discountType === 'percent' ? 100 : undefined}
                            value={form.discountValue}
                            onChange={(event) => setField('discountValue', event.target.value)}
                        />
                    </div>

                    <div className="ap-form-row">
                        <label>Ngày bắt đầu *</label>
                        <input
                            type="datetime-local"
                            value={form.startDate}
                            onChange={(event) => setField('startDate', event.target.value)}
                        />
                    </div>

                    <div className="ap-form-row">
                        <label>Ngày kết thúc *</label>
                        <input
                            type="datetime-local"
                            value={form.endDate}
                            min={form.startDate || undefined}
                            onChange={(event) => setField('endDate', event.target.value)}
                        />
                    </div>

                    <div className="ap-form-row">
                        <label>Phạm vi áp dụng *</label>
                        <select
                            value={form.applyScope}
                            onChange={(event) => changeScope(event.target.value)}
                        >
                            {SCOPE_OPTIONS.map((option) => (
                                <option key={option.value} value={option.value}>{option.label}</option>
                            ))}
                        </select>
                    </div>

                    {form.applyScope !== 'all' && (
                        <div className="ap-form-row promo-scope-field">
                            <div className="promo-scope-panel">
                                <div className="promo-scope-header">
                                    <div>
                                        <div className="promo-scope-title">Chọn đối tượng áp dụng *</div>
                                        <div className="promo-scope-description">
                                            Có thể chọn nhiều {form.applyScope === 'product' ? 'sản phẩm' : form.applyScope === 'category' ? 'danh mục' : 'thương hiệu'}.
                                        </div>
                                    </div>
                                    <span className="promo-scope-count">
                                        {form.scopeIds.length} đã chọn
                                    </span>
                                </div>

                                <div className="promo-scope-search">
                                    <Icon name="search" size={17} />
                                    <input
                                        type="text"
                                        placeholder="Tìm theo tên..."
                                        value={scopeSearch}
                                        onChange={(event) => setScopeSearch(event.target.value)}
                                    />
                                </div>

                                <div className="promo-scope-actions">
                                    <span>{filteredScopeItems.length} kết quả</span>
                                    <div>
                                        <button
                                            type="button"
                                            className="promo-scope-action"
                                            onClick={selectAllVisibleScopeItems}
                                            disabled={scopeLoading || filteredScopeItems.length === 0}
                                        >
                                            Chọn tất cả
                                        </button>
                                        <button
                                            type="button"
                                            className="promo-scope-action promo-scope-action--clear"
                                            onClick={clearScopeSelection}
                                            disabled={form.scopeIds.length === 0}
                                        >
                                            Bỏ chọn
                                        </button>
                                    </div>
                                </div>

                                <div className="promo-scope-list">
                                    {scopeLoading && (
                                        <div className="promo-scope-state">
                                            <span className="promo-scope-spinner" />
                                            Đang tải dữ liệu...
                                        </div>
                                    )}

                                    {!scopeLoading && filteredScopeItems.length === 0 && (
                                        <div className="promo-scope-state">
                                            Không có dữ liệu phù hợp.
                                        </div>
                                    )}

                                    {!scopeLoading && filteredScopeItems.map((item) => {
                                        const selected = form.scopeIds.includes(Number(item.id));

                                        return (
                                            <label
                                                key={item.id}
                                                className={`promo-scope-card ${selected ? 'is-selected' : ''}`}
                                            >
                                                <input
                                                    className="promo-scope-checkbox"
                                                    type="checkbox"
                                                    checked={selected}
                                                    onChange={() => toggleScopeId(item.id)}
                                                />
                                                <span className="promo-scope-checkmark" aria-hidden="true" />
                                                <span className="promo-scope-content">
                                                    <span className="promo-scope-name">{item.name}</span>
                                                    <span className="promo-scope-meta">{getScopeItemMeta(item)}</span>
                                                </span>
                                            </label>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                    )}

                    <div className="ap-form-row">
                        <label>Trạng thái *</label>
                        <select
                            value={form.status}
                            onChange={(event) => setField('status', event.target.value)}
                        >
                            <option value="active">Hoạt động</option>
                            <option value="inactive">Không hoạt động</option>
                        </select>
                    </div>
                </Modal>
            )}

            {deleteItem && (
                <Modal
                    title="Xoá khuyến mãi"
                    onClose={() => setDeleteItem(null)}
                    footer={(
                        <>
                            <button className="ap-btn ap-btn--ghost" onClick={() => setDeleteItem(null)}>
                                Huỷ
                            </button>
                            <button
                                className="ap-btn ap-btn--danger"
                                disabled={busyId === deleteItem.id}
                                onClick={confirmDelete}
                            >
                                {busyId === deleteItem.id ? 'Đang xoá...' : 'Xoá khuyến mãi'}
                            </button>
                        </>
                    )}
                >
                    <p>Bạn có chắc muốn xoá khuyến mãi <strong>{deleteItem.name}</strong>?</p>
                    <p style={{ color: '#8b93ad', fontSize: 13 }}>
                        Các sản phẩm đang gắn với chương trình này sẽ được bỏ liên kết khuyến mãi.
                    </p>
                </Modal>
            )}
        </>
    );
}