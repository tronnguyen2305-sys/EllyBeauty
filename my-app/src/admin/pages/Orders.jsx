import { useEffect, useMemo, useState } from 'react';
import Icon from '../icons';
import { adminFetch } from '../api';
import Modal from '../components/Modal';
import StatusSelect from '../components/StatusSelect';
import { useToast } from '../components/useToast';

const STATUS_OPTIONS = [
    { value: 'processing', label: 'Xác nhận' },
    { value: 'shipping', label: 'Vận chuyển' },
    { value: 'completed', label: 'Hoàn thành' },
    { value: 'cancelled', label: 'Đã huỷ' },
];

const STATUS_MAP = {
    pending: { label: 'Xác nhận', cls: 'yellow' },
    processing: { label: 'Xác nhận', cls: 'yellow' },
    shipping: { label: 'Vận chuyển', cls: 'blue' },
    completed: { label: 'Hoàn thành', cls: 'green' },
    cancelled: { label: 'Đã huỷ', cls: 'red' },
};

const STATUS_COLOR_MAP = {
    pending: 'yellow',
    processing: 'yellow',
    shipping: 'blue',
    completed: 'green',
    cancelled: 'red',
};

const PAYMENT_OPTIONS = [
    { value: 'paid', label: 'Đã thanh toán' },
    { value: 'unpaid', label: 'Chưa thanh toán' },
];

const PAYMENT_COLOR_MAP = {
    paid: 'green',
    unpaid: 'yellow',
    pending: 'yellow',
    refunded: 'red',
};

const PAYMENT_MAP = {
    paid: { label: 'Đã thanh toán', cls: 'green' },
    unpaid: { label: 'Chưa thanh toán', cls: 'yellow' },
    pending: { label: 'Chưa thanh toán', cls: 'yellow' },
    refunded: { label: 'Đã hoàn tiền', cls: 'red' },
};

function normalizePayment(payment) {
    return payment === 'paid' ? 'paid' : 'unpaid';
}

function shortPaymentMethod(method) {
    const raw = String(method || '').trim();
    const text = raw.toLowerCase();

    if (!raw || raw === 'Chưa chọn') return 'Chưa chọn';
    if (text.includes('cod') || text.includes('nhận hàng')) return 'COD';
    if (text.includes('momo')) return 'MoMo';
    if (text.includes('ngân hàng') || text.includes('bank') || text.includes('visa') || text.includes('thẻ')) return 'Ngân hàng';

    return raw;
}

export default function Orders() {
    const [orders, setOrders] = useState([]);
    const [search, setSearch] = useState('');
    const [status, setStatus] = useState('all');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [viewOrder, setViewOrder] = useState(null);
    const [detailLoading, setDetailLoading] = useState(false);
    const [updatingId, setUpdatingId] = useState(null);
    const [updatingPaymentId, setUpdatingPaymentId] = useState(null);
    const { showToast, ToastContainer } = useToast();

    useEffect(() => {
        let mounted = true;

        adminFetch('/admin/orders')
            .then((data) => mounted && setOrders(data.orders || data.data || []))
            .catch((err) => mounted && setError(err.message))
            .finally(() => mounted && setLoading(false));

        return () => {
            mounted = false;
        };
    }, []);

    const filtered = useMemo(() => orders.filter((o) => {
        const id = o.id || '';
        const customer = o.customer || '';
        const method = o.paymentMethod || '';
        const matchSearch =
            id.toLowerCase().includes(search.toLowerCase()) ||
            customer.toLowerCase().includes(search.toLowerCase()) ||
            method.toLowerCase().includes(search.toLowerCase());
        const matchStatus = status === 'all' || o.status === status || (status === 'processing' && o.status === 'pending');
        return matchSearch && matchStatus;
    }), [orders, search, status]);

    const getOrderKey = (order) => order.raw_id || String(order.id || '').replace('#', '');

    const handleStatusChange = async (order, newStatus) => {
        if (newStatus === order.status) return;

        if (newStatus === 'completed' && normalizePayment(order.payment) !== 'paid') {
            showToast(`Đơn ${order.id} chưa "Đã thanh toán" nên không thể chuyển sang "Hoàn thành".`, 'error');
            return;
        }

        const prevStatus = order.status;
        setOrders((prev) => prev.map((o) => (o.id === order.id ? { ...o, status: newStatus } : o)));
        if (viewOrder?.id === order.id) setViewOrder((v) => ({ ...v, status: newStatus }));
        setUpdatingId(order.id);

        try {
            await adminFetch(`/admin/orders/${getOrderKey(order)}/status`, {
                method: 'PATCH',
                body: JSON.stringify({ status: newStatus }),
            });
            showToast(`Đã cập nhật trạng thái đơn ${order.id}.`, 'success');
        } catch (err) {
            setOrders((prev) => prev.map((o) => (o.id === order.id ? { ...o, status: prevStatus } : o)));
            if (viewOrder?.id === order.id) setViewOrder((v) => ({ ...v, status: prevStatus }));
            showToast(err.message || 'Cập nhật trạng thái thất bại.', 'error');
        } finally {
            setUpdatingId(null);
        }
    };

    const handlePaymentChange = async (order, newPayment) => {
        const currentPayment = normalizePayment(order.payment);
        if (newPayment === currentPayment) return;

        if (order.status === 'completed' && newPayment !== 'paid') {
            showToast('Đơn hàng đã hoàn thành thì thanh toán phải là "Đã thanh toán".', 'error');
            return;
        }

        const prevPayment = order.payment;
        setOrders((prev) => prev.map((o) => (o.id === order.id ? { ...o, payment: newPayment } : o)));
        if (viewOrder?.id === order.id) setViewOrder((v) => ({ ...v, payment: newPayment }));
        setUpdatingPaymentId(order.id);

        try {
            const res = await adminFetch(`/admin/orders/${getOrderKey(order)}/payment`, {
                method: 'PATCH',
                body: JSON.stringify({ payment: newPayment }),
            });
            setOrders((prev) => prev.map((o) => (
                o.id === order.id
                    ? { ...o, payment: res.payment, paymentMethod: res.paymentMethod || o.paymentMethod, paymentMethodId: res.paymentMethodId || o.paymentMethodId }
                    : o
            )));
            if (viewOrder?.id === order.id) {
                setViewOrder((v) => ({
                    ...v,
                    payment: res.payment,
                    paymentMethod: res.paymentMethod || v.paymentMethod,
                    paymentMethodId: res.paymentMethodId || v.paymentMethodId,
                }));
            }
            showToast(`Đã cập nhật thanh toán đơn ${order.id}.`, 'success');
        } catch (err) {
            setOrders((prev) => prev.map((o) => (o.id === order.id ? { ...o, payment: prevPayment } : o)));
            if (viewOrder?.id === order.id) setViewOrder((v) => ({ ...v, payment: prevPayment }));
            showToast(err.message || 'Cập nhật thanh toán thất bại.', 'error');
        } finally {
            setUpdatingPaymentId(null);
        }
    };

    const openDetail = async (order) => {
        setViewOrder({ ...order, detailItems: [] });
        setDetailLoading(true);
        try {
            const data = await adminFetch(`/admin/orders/${getOrderKey(order)}`);
            const detail = data.order || order;
            setViewOrder({
                ...detail,
                detailItems: Array.isArray(detail.items) ? detail.items : [],
            });
        } catch (err) {
            showToast(err.message || 'Không thể tải chi tiết đơn hàng.', 'error');
        } finally {
            setDetailLoading(false);
        }
    };

    const viewOrderItems = Array.isArray(viewOrder?.detailItems)
        ? viewOrder.detailItems
        : Array.isArray(viewOrder?.items)
            ? viewOrder.items
            : [];

    const viewOrderItemCount = viewOrder?.items_count
        ?? (typeof viewOrder?.items === 'number'
            ? viewOrder.items
            : viewOrderItems.reduce((sum, item) => sum + Number(item.quantity || 0), 0));

    return (
        <>
            <ToastContainer />

            <div className="ap-toolbar">
                <div className="ap-search">
                    <Icon name="search" size={16} />
                    <input
                        type="text"
                        placeholder="Tìm theo mã đơn, khách hàng hoặc phương thức thanh toán..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                    />
                </div>

                <select className="ap-select" value={status} onChange={(e) => setStatus(e.target.value)}>
                    <option value="all">Tất cả trạng thái</option>
                    <option value="processing">Xác nhận</option>
                    <option value="shipping">Vận chuyển</option>
                    <option value="completed">Hoàn thành</option>
                    <option value="cancelled">Đã huỷ</option>
                </select>
            </div>

            <div className="ap-table-card ap-orders-card">
                <div className="ap-table-wrap ap-orders-table-wrap">
                    <table className="ap-table ap-orders-table">
                        <thead>
                            <tr>
                                <th>Mã đơn</th>
                                <th>Khách hàng</th>
                                <th>Ngày đặt</th>
                                <th>Sản phẩm</th>
                                <th>Tổng tiền</th>
                                <th>Phương thức</th>
                                <th>Thanh toán</th>
                                <th>Trạng thái</th>
                                <th>Thao tác</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading && <tr><td colSpan={9} style={{ textAlign: 'center', color: '#8b93ad', padding: '28px 0' }}>Đang tải dữ liệu...</td></tr>}
                            {!loading && error && <tr><td colSpan={9} style={{ textAlign: 'center', color: '#ef4444', padding: '28px 0' }}>{error}</td></tr>}
                            {!loading && !error && filtered.map((o) => (
                                <tr key={o.id}>
                                    <td className="ap-id">{o.id}</td>
                                    <td className="ap-primary-cell">{o.customer}</td>
                                    <td>{o.date}</td>
                                    <td className="ap-order-items-count">{o.items} SP</td>
                                    <td className="ap-price">{o.total}</td>
                                    <td><span className="ap-payment-method">{shortPaymentMethod(o.paymentMethod)}</span></td>
                                    <td>
                                        <StatusSelect
                                            value={normalizePayment(o.payment)}
                                            options={PAYMENT_OPTIONS}
                                            colorMap={PAYMENT_COLOR_MAP}
                                            disabled={updatingPaymentId === o.id}
                                            onChange={(val) => handlePaymentChange(o, val)}
                                        />
                                    </td>
                                    <td>
                                        <StatusSelect
                                            value={o.status === 'pending' ? 'processing' : o.status}
                                            options={STATUS_OPTIONS}
                                            colorMap={STATUS_COLOR_MAP}
                                            disabled={updatingId === o.id}
                                            onChange={(val) => handleStatusChange(o, val)}
                                        />
                                    </td>
                                    <td>
                                        <div className="ap-actions">
                                            <button className="ap-action ap-action--view" onClick={() => openDetail(o)} aria-label="Xem chi tiết"><Icon name="eye" size={17} /></button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                            {!loading && !error && filtered.length === 0 && (
                                <tr><td colSpan={9} style={{ textAlign: 'center', color: '#8b93ad', padding: '28px 0' }}>Không tìm thấy đơn hàng phù hợp.</td></tr>
                            )}
                        </tbody>
                    </table>
                </div>

                <div className="ap-pagination">
                    <span className="ap-pagination-info">Hiển thị {filtered.length} / {orders.length} đơn hàng</span>
                    <div className="ap-pagination-controls">
                        <button className="ap-page-nav" aria-label="Trang trước"><Icon name="chevronLeft" size={16} /></button>
                        <button className="ap-page-btn active">1</button>
                        <button className="ap-page-nav" aria-label="Trang sau"><Icon name="chevronRight" size={16} /></button>
                    </div>
                </div>
            </div>

            {viewOrder && (
                <Modal title={`Chi tiết đơn hàng ${viewOrder.id}`} onClose={() => setViewOrder(null)} wide>
                    {detailLoading && <div style={{ color: '#8b93ad', padding: '8px 0 18px' }}>Đang tải chi tiết đơn hàng...</div>}

                    <div className="ap-detail-grid">
                        <div className="ap-detail-item">
                            <div className="label">Khách hàng</div>
                            <div className="value">{viewOrder.customer}</div>
                        </div>
                        <div className="ap-detail-item">
                            <div className="label">Ngày đặt</div>
                            <div className="value">{viewOrder.date}</div>
                        </div>
                        <div className="ap-detail-item">
                            <div className="label">Số lượng</div>
                            <div className="value">{viewOrderItemCount} sản phẩm</div>
                        </div>
                        <div className="ap-detail-item">
                            <div className="label">Tổng tiền</div>
                            <div className="value">{viewOrder.total}</div>
                        </div>
                        <div className="ap-detail-item">
                            <div className="label">Phương thức thanh toán</div>
                            <div className="value">{viewOrder.paymentMethod || 'Chưa chọn'}</div>
                        </div>
                        <div className="ap-detail-item">
                            <div className="label">Thanh toán</div>
                            <div className="value">{(PAYMENT_MAP[viewOrder.payment] || PAYMENT_MAP.unpaid).label}</div>
                        </div>
                        <div className="ap-detail-item">
                            <div className="label">Trạng thái</div>
                            <div className="value">{(STATUS_MAP[viewOrder.status] || STATUS_MAP.processing).label}</div>
                        </div>
                        <div className="ap-detail-item">
                            <div className="label">Số điện thoại</div>
                            <div className="value">{viewOrder.phone || '—'}</div>
                        </div>
                        <div className="ap-detail-item ap-detail-grid--full">
                            <div className="label">Địa chỉ giao hàng</div>
                            <div className="value">{viewOrder.address || '—'}</div>
                        </div>
                    </div>

                    <h4 className="ap-modal-section-title">Sản phẩm trong đơn hàng</h4>
                    <div className="ap-table-wrap ap-order-detail-table-wrap">
                        <table className="ap-table ap-table--compact ap-order-detail-table">
                            <thead>
                                <tr>
                                    <th>Sản phẩm</th>
                                    <th>Thương hiệu</th>
                                    <th>Số lượng</th>
                                    <th>Giá</th>
                                    <th>Thành tiền</th>
                                </tr>
                            </thead>
                            <tbody>
                                {viewOrderItems.map((item) => (
                                    <tr key={item.id}>
                                        <td>
                                            <div className="ap-order-product-cell">
                                                {item.image ? (
                                                    <img src={item.image} alt={item.name} className="ap-thumb" />
                                                ) : (
                                                    <div className="ap-thumb ap-thumb--placeholder"><Icon name="box" size={15} /></div>
                                                )}
                                                <div className="ap-order-product-text">
                                                    <div className="ap-order-product-name" title={item.name}>{item.name}</div>
                                                    <div className="ap-order-product-sku">{item.sku}</div>
                                                </div>
                                            </div>
                                        </td>
                                        <td>{item.brand}</td>
                                        <td>{item.quantity}</td>
                                        <td className="ap-price">{item.price}</td>
                                        <td className="ap-price">{item.line_total}</td>
                                    </tr>
                                ))}
                                {!detailLoading && viewOrderItems.length === 0 && (
                                    <tr><td colSpan={5} style={{ textAlign: 'center', color: '#8b93ad', padding: '20px 0' }}>Đơn hàng chưa có sản phẩm.</td></tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    {normalizePayment(viewOrder.payment) !== 'paid' && (
                        <div className="ap-inline-warning">
                            <Icon name="xCircle" size={16} />
                            <span>Đơn hàng chưa được thanh toán — không thể chuyển sang trạng thái "Hoàn thành" cho tới khi thanh toán được xác nhận.</span>
                        </div>
                    )}
                </Modal>
            )}
        </>
    );
}
