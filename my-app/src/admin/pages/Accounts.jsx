import { useEffect, useMemo, useState } from 'react';
import Icon from '../icons';
import { adminFetch } from '../api';
import Modal from '../components/Modal';
import { useToast } from '../components/useToast';

const ROLES = {
    1: { name: 'Admin', cls: 'blue' },
    2: { name: 'Khách hàng', cls: 'gray' },
};

const EMPTY_FORM = {
    name: '',
    email: '',
    password: '',
    role_id: 2,
    is_active: true,
    avatar: '',
};

function initials(name = '') {
    return name.split(' ').slice(-1)[0]?.charAt(0).toUpperCase() || 'U';
}

function RoleBadge({ roleId }) {
    const role = ROLES[roleId] || { name: 'Khách hàng', cls: 'gray' };
    return <span className={`ap-badge ap-badge--${role.cls}`}><i />{role.name}</span>;
}

function StatusBadge({ isActive }) {
    return isActive ? (
        <span className="ap-badge ap-badge--green"><i />Đang hoạt động</span>
    ) : (
        <span className="ap-badge ap-badge--red"><i />Đã khoá</span>
    );
}

export default function Accounts() {
    const [users, setUsers] = useState([]);
    const [search, setSearch] = useState('');
    const [roleFilter, setRoleFilter] = useState('all');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [viewItem, setViewItem] = useState(null);
    const [editItem, setEditItem] = useState(null);
    const [deleteItem, setDeleteItem] = useState(null);
    const [resetItem, setResetItem] = useState(null);
    const [form, setForm] = useState(EMPTY_FORM);
    const [busyId, setBusyId] = useState(null);
    const { showToast, ToastContainer } = useToast();

    const loadUsers = () => {
        setLoading(true);
        adminFetch('/admin/users')
            .then((data) => setUsers(data.users || data.data || []))
            .catch((err) => setError(err.message))
            .finally(() => setLoading(false));
    };

    useEffect(() => {
        loadUsers();
    }, []);

    const filtered = useMemo(() => users.filter((u) => {
        const name = u.name || '';
        const email = u.email || '';
        const matchSearch =
            name.toLowerCase().includes(search.toLowerCase()) ||
            email.toLowerCase().includes(search.toLowerCase());
        const matchRole = roleFilter === 'all' || String(u.role_id) === roleFilter;
        return matchSearch && matchRole;
    }), [users, search, roleFilter]);

    const openCreate = () => {
        setEditItem({ mode: 'create' });
        setForm(EMPTY_FORM);
    };

    const openEdit = (u) => {
        setEditItem(u);
        setForm({
            name: u.name || '',
            email: u.email || '',
            password: '',
            role_id: Number(u.role_id || 2),
            is_active: !!u.is_active,
            avatar: u.avatar || '',
        });
    };

    const setField = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));

    const submitForm = async () => {
        const isCreate = editItem?.mode === 'create';
        setBusyId(isCreate ? 'create' : editItem.id);
        try {
            const body = {
                name: form.name,
                email: form.email,
                role_id: Number(form.role_id),
                is_active: !!form.is_active,
                avatar: form.avatar || null,
            };
            if (isCreate || form.password) body.password = form.password;

            await adminFetch(isCreate ? '/admin/users' : `/admin/users/${editItem.id}`, {
                method: isCreate ? 'POST' : 'PATCH',
                body: JSON.stringify(body),
            });
            showToast(isCreate ? 'Đã thêm tài khoản.' : 'Đã cập nhật tài khoản.', 'success');
            setEditItem(null);
            loadUsers();
        } catch (err) {
            showToast(err.message || 'Lưu tài khoản thất bại.', 'error');
        } finally {
            setBusyId(null);
        }
    };

    const initiateResetPassword = async (userId) => {
        if (!userId) return;

        setBusyId(`reset-${userId}`);

        try {
            const result = await adminFetch(
                `/admin/users/${userId}/reset-password`,
                { method: 'POST' }
            );

            showToast(
                result?.message || 'Đã gửi liên kết đặt lại mật khẩu.',
                'success'
            );
            setResetItem(null);
        } catch (err) {
            showToast(
                err.message || 'Không thể gửi email đặt lại mật khẩu.',
                'error'
            );
        } finally {
            setBusyId(null);
        }
    };

    const confirmDelete = async () => {
        if (!deleteItem) return;
        setBusyId(deleteItem.id);
        try {
            await adminFetch(`/admin/users/${deleteItem.id}`, { method: 'DELETE' });
            setUsers((list) => list.filter((u) => u.id !== deleteItem.id));
            showToast(`Đã xoá tài khoản ${deleteItem.email}.`, 'success');
            setDeleteItem(null);
        } catch (err) {
            showToast(err.message || 'Không thể xoá tài khoản này.', 'error');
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
                        placeholder="Tìm theo tên hoặc email..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </div>

                <select
                    className="ap-select"
                    value={roleFilter}
                    onChange={(e) => setRoleFilter(e.target.value)}
                >
                    <option value="all">Tất cả vai trò</option>
                    <option value="1">Admin</option>
                    <option value="2">Khách hàng</option>
                </select>

                <button className="ap-add-btn" type="button" onClick={openCreate}>
                    <Icon name="plus" size={16} /> Thêm tài khoản mới
                </button>
            </div>

            <div className="ap-table-card">
                <div className="ap-table-wrap">
                    <table className="ap-table">
                        <thead>
                            <tr>
                                <th>ID</th>
                                <th>Người dùng</th>
                                <th>Email</th>
                                <th>Vai trò</th>
                                <th>Trạng thái</th>
                                <th>Ngày tạo</th>
                                <th>Thao tác</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading && (
                                <tr><td colSpan={7} style={{ textAlign: 'center', color: '#8b93ad', padding: '28px 0' }}>Đang tải dữ liệu...</td></tr>
                            )}
                            {!loading && error && (
                                <tr><td colSpan={7} style={{ textAlign: 'center', color: '#ef4444', padding: '28px 0' }}>{error}</td></tr>
                            )}
                            {!loading && !error && filtered.map((u) => (
                                <tr key={u.id}>
                                    <td className="ap-id">#{String(u.id).padStart(4, '0')}</td>
                                    <td>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                                            {u.avatar ? (
                                                <img src={u.avatar} alt={u.name} className="ap-thumb" style={{ borderRadius: '50%' }} />
                                            ) : (
                                                <div className="ap-avatar-circle">{initials(u.name)}</div>
                                            )}
                                            <div className="ap-primary-cell">{u.name}</div>
                                        </div>
                                    </td>
                                    <td>{u.email}</td>
                                    <td><RoleBadge roleId={u.role_id} /></td>
                                    <td><StatusBadge isActive={u.is_active} /></td>
                                    <td>{u.created_at}</td>
                                    <td>
                                        <div className="ap-actions">
                                            <button className="ap-action ap-action--view" onClick={() => setViewItem(u)} aria-label="Xem" title="Xem chi tiết"><Icon name="eye" size={17} /></button>
                                            <button className="ap-action ap-action--edit" onClick={() => openEdit(u)} aria-label="Sửa" title="Chỉnh sửa"><Icon name="edit" size={17} /></button>
                                            <button className="ap-action ap-action--reset" onClick={() => setResetItem(u)} aria-label="Reset mật khẩu" title="Gửi link reset mật khẩu"><Icon name="key" size={17} /></button>
                                            <button className="ap-action ap-action--delete" onClick={() => setDeleteItem(u)} aria-label="Xoá" title="Xoá tài khoản"><Icon name="trash" size={17} /></button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                            {!loading && !error && filtered.length === 0 && (
                                <tr>
                                    <td colSpan={7} style={{ textAlign: 'center', color: '#8b93ad', padding: '28px 0' }}>
                                        Không tìm thấy tài khoản phù hợp.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                <div className="ap-pagination">
                    <span className="ap-pagination-info">Hiển thị {filtered.length} / {users.length} tài khoản</span>
                    <div className="ap-pagination-controls">
                        <button className="ap-page-nav" aria-label="Trang trước"><Icon name="chevronLeft" size={16} /></button>
                        <button className="ap-page-btn active">1</button>
                        <button className="ap-page-nav" aria-label="Trang sau"><Icon name="chevronRight" size={16} /></button>
                    </div>
                </div>
            </div>

            {viewItem && (
                <Modal title="Chi tiết tài khoản" onClose={() => setViewItem(null)}>
                    <div className="ap-modal-media">
                        {viewItem.avatar ? (
                            <img src={viewItem.avatar} alt={viewItem.name} />
                        ) : (
                            <div className="ap-avatar-circle" style={{ width: 64, height: 64, fontSize: 22 }}>{initials(viewItem.name)}</div>
                        )}
                        <div>
                            <div className="ap-modal-media-name">{viewItem.name}</div>
                            <div className="ap-modal-media-sub">{viewItem.email}</div>
                        </div>
                    </div>
                    <div className="ap-detail-grid">
                        <div className="ap-detail-item"><div className="label">Vai trò</div><div className="value">{(ROLES[viewItem.role_id] || ROLES[2]).name}</div></div>
                        <div className="ap-detail-item"><div className="label">Trạng thái</div><div className="value">{viewItem.is_active ? 'Đang hoạt động' : 'Đã khoá'}</div></div>
                        <div className="ap-detail-item"><div className="label">Ngày tạo</div><div className="value">{viewItem.created_at}</div></div>
                    </div>
                </Modal>
            )}

            {editItem && (
                <Modal
                    title={editItem.mode === 'create' ? 'Thêm tài khoản mới' : 'Chỉnh sửa tài khoản'}
                    onClose={() => setEditItem(null)}
                    footer={(
                        <>
                            <button className="ap-btn ap-btn--ghost" onClick={() => setEditItem(null)}>Huỷ</button>
                            <button className="ap-btn ap-btn--primary" disabled={busyId !== null} onClick={submitForm}>Lưu</button>
                        </>
                    )}
                >
                    <div className="ap-form-row">
                        <label>Họ tên</label>
                        <input value={form.name} onChange={(e) => setField('name', e.target.value)} />
                    </div>
                    <div className="ap-form-row">
                        <label>Email</label>
                        <input type="email" value={form.email} onChange={(e) => setField('email', e.target.value)} />
                    </div>
                    <div className="ap-form-row">
                        <label>Mật khẩu {editItem.mode !== 'create' ? '(để trống nếu không đổi)' : ''}</label>
                        <input type="password" value={form.password} onChange={(e) => setField('password', e.target.value)} />
                    </div>
                    <div className="ap-form-row">
                        <label>Vai trò</label>
                        <select value={form.role_id} onChange={(e) => setField('role_id', Number(e.target.value))}>
                            <option value={1}>Admin</option>
                            <option value={2}>Khách hàng</option>
                        </select>
                    </div>
                    <div className="ap-form-row">
                        <label>Trạng thái</label>
                        <select value={form.is_active ? '1' : '0'} onChange={(e) => setField('is_active', e.target.value === '1')}>
                            <option value="1">Đang hoạt động</option>
                            <option value="0">Đã khoá</option>
                        </select>
                    </div>
                    <div className="ap-form-row">
                        <label>Avatar URL</label>
                        <input value={form.avatar} onChange={(e) => setField('avatar', e.target.value)} placeholder="Có thể bỏ trống" />
                    </div>
                </Modal>
            )}

            {resetItem && (
                <Modal
                    title="Gửi liên kết đặt lại mật khẩu"
                    onClose={() => setResetItem(null)}
                    footer={(
                        <>
                            <button
                                className="ap-btn ap-btn--ghost"
                                onClick={() => setResetItem(null)}
                            >
                                Huỷ
                            </button>
                            <button
                                className="ap-btn ap-btn--primary"
                                disabled={busyId === `reset-${resetItem.id}`}
                                onClick={() => initiateResetPassword(resetItem.id)}
                            >
                                {busyId === `reset-${resetItem.id}`
                                    ? 'Đang gửi...'
                                    : 'Gửi email reset'}
                            </button>
                        </>
                    )}
                >
                    <p>
                        Hệ thống sẽ tạo liên kết đặt lại mật khẩu và gửi đến:
                    </p>
                    <p>
                        <strong>{resetItem.email}</strong>
                    </p>
                    <p style={{ color: '#8b93ad', fontSize: 13 }}>
                        Liên kết chỉ dùng được một lần và hết hạn sau 60 phút.
                        Sau khi đổi mật khẩu, toàn bộ phiên đăng nhập cũ của
                        tài khoản sẽ bị xoá.
                    </p>
                </Modal>
            )}

            {deleteItem && (
                <Modal
                    title="Xoá tài khoản"
                    onClose={() => setDeleteItem(null)}
                    footer={(
                        <>
                            <button className="ap-btn ap-btn--ghost" onClick={() => setDeleteItem(null)}>Huỷ</button>
                            <button className="ap-btn ap-btn--danger" disabled={busyId === deleteItem.id} onClick={confirmDelete}>Xoá tài khoản</button>
                        </>
                    )}
                >
                    <p>Bạn có chắc muốn xoá tài khoản <strong>{deleteItem.email}</strong>?</p>
                    <p style={{ color: '#8b93ad', fontSize: 13 }}>Tài khoản đã có đơn hàng sẽ không được xoá để tránh mất lịch sử đơn.</p>
                </Modal>
            )}
        </>
    );
}
