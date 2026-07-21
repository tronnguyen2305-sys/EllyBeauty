import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Icon from '../icons';
import { adminFetch } from '../api';

const DEFAULT_STATS = [
    { id: 'revenue', label: 'Tổng doanh thu', value: '0đ', badge: 'Tổng cộng', badgeType: 'neutral', icon: 'wallet' },
    { id: 'orders', label: 'Tổng đơn hàng', value: '0', badge: 'Tổng cộng', badgeType: 'neutral', icon: 'bag' },
    { id: 'products', label: 'Tổng sản phẩm', value: '0', badge: 'Tổng cộng', badgeType: 'neutral', icon: 'clipboard' },
    { id: 'customers', label: 'Khách hàng', value: '0', badge: 'Tổng cộng', badgeType: 'neutral', icon: 'users' },
];

const STAT_LINKS = {
    orders: '/admin/orders',
    products: '/admin/products',
    customers: '/admin/accounts',
};

const ORDER_STATUS = {
    completed: { label: 'Hoàn thành', cls: 'green' },
    shipping: { label: 'Vận chuyển', cls: 'blue' },
    processing: { label: 'Xác nhận', cls: 'yellow' },
    pending: { label: 'Xác nhận', cls: 'yellow' },
    cancelled: { label: 'Đã huỷ', cls: 'red' },
};

const R = 46;
const CIRC = 2 * Math.PI * R;

function DonutChart({ breakdown, total, centerLabel = 'ĐƠN HÀNG' }) {
    if (!total) {
        return <div className="ap-empty-state">Chưa có dữ liệu để thống kê.</div>;
    }

    let cursor = 0;
    const segments = breakdown
        .filter((b) => b.count > 0)
        .map((b) => {
            const length = (b.percent / 100) * CIRC;
            const seg = { ...b, offset: cursor, length };
            cursor += length;
            return seg;
        });

    return (
        <div className="ap-donut-wrap">
            <svg width="160" height="160" viewBox="0 0 120 120">
                <circle cx="60" cy="60" r={R} fill="none" stroke="#eef0f5" strokeWidth="16" />
                {segments.map((seg) => (
                    <circle
                        key={seg.key}
                        cx="60"
                        cy="60"
                        r={R}
                        fill="none"
                        stroke={seg.color}
                        strokeWidth="16"
                        strokeDasharray={`${seg.length} ${CIRC - seg.length}`}
                        strokeDashoffset={-seg.offset}
                        transform="rotate(-90 60 60)"
                        strokeLinecap="butt"
                    />
                ))}
                <text x="60" y="56" textAnchor="middle" className="ap-donut-center-value">{total}</text>
                <text x="60" y="72" textAnchor="middle" className="ap-donut-center-label">{centerLabel}</text>
            </svg>

            <div className="ap-donut-legend">
                {breakdown.map((b) => (
                    <div className="ap-donut-legend-item" key={b.key}>
                        <span className="ap-donut-dot" style={{ background: b.color }} />
                        <span className="ap-donut-legend-label">{b.label}</span>
                        <span className="ap-donut-legend-value">{b.percent}% · {b.count}</span>
                    </div>
                ))}
            </div>
        </div>
    );
}


function formatProductId(product) {
    const raw = product.sku || product.id || '';
    const text = String(raw);

    if (!text) return '—';
    if (text.startsWith('#')) return text;
    if (text.startsWith('EB-')) return `#${text}`;

    const numeric = Number(text);
    if (Number.isFinite(numeric)) return `#EB-${String(numeric).padStart(5, '0')}`;

    return text;
}

function formatCount(value) {
    const num = Number(value || 0);
    return Number.isFinite(num) ? num.toLocaleString('vi-VN') : '0';
}

function StatCard({ stat, onClick }) {
    return (
        <div className={`ap-stat-card ${onClick ? 'clickable' : ''}`} onClick={onClick} role={onClick ? 'button' : undefined} tabIndex={onClick ? 0 : undefined}>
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

export default function Dashboard() {
    const navigate = useNavigate();
    const [stats, setStats] = useState(DEFAULT_STATS);
    const [recentOrders, setRecentOrders] = useState([]);
    const [topProducts, setTopProducts] = useState([]);
    const [orderStatus, setOrderStatus] = useState({ total: 0, breakdown: [] });
    const [topCategories, setTopCategories] = useState({ total: 0, breakdown: [] });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        let mounted = true;

        adminFetch('/admin/dashboard')
            .then((data) => {
                if (!mounted) return;
                setStats(data.stats || DEFAULT_STATS);
                setRecentOrders(data.recent_orders || []);
                setTopProducts(data.top_products || []);
                setOrderStatus(data.order_status || { total: 0, breakdown: [] });
                setTopCategories(data.top_categories || { total: 0, breakdown: [] });
            })
            .catch((err) => mounted && setError(err.message))
            .finally(() => mounted && setLoading(false));

        return () => {
            mounted = false;
        };
    }, []);

    return (
        <>
            {error && <div className="ap-table-card" style={{ padding: 16, color: '#ef4444' }}>{error}</div>}

            <div className="ap-stats-grid">
                {stats.map((s) => (
                    <StatCard
                        key={s.id}
                        stat={s}
                        onClick={STAT_LINKS[s.id] ? () => navigate(STAT_LINKS[s.id]) : undefined}
                    />
                ))}
            </div>

            <div className="ap-dashboard-chart-row">
                <div className="ap-panel ap-chart-panel">
                    <h2 className="ap-panel-title">Tỉ lệ trạng thái đơn hàng</h2>
                    {loading
                        ? <div style={{ color: '#8b93ad', padding: '16px 0' }}>Đang tải dữ liệu...</div>
                        : <DonutChart breakdown={orderStatus.breakdown} total={orderStatus.total} centerLabel="ĐƠN HÀNG" />}
                </div>

                <div className="ap-panel ap-chart-panel">
                    <h2 className="ap-panel-title">Tỉ lệ sản phẩm bán chạy theo danh mục</h2>
                    {loading
                        ? <div style={{ color: '#8b93ad', padding: '16px 0' }}>Đang tải dữ liệu...</div>
                        : <DonutChart breakdown={topCategories.breakdown} total={topCategories.total} centerLabel="SẢN PHẨM" />}
                </div>
            </div>

            <div className="ap-panel ap-recent-orders-panel">
                <h2 className="ap-panel-title">Đơn hàng gần đây</h2>
                <div className="ap-table-wrap">
                    <table className="ap-table ap-dashboard-orders-table">
                        <thead>
                            <tr>
                                <th>Mã đơn</th>
                                <th>Khách hàng</th>
                                <th>Ngày đặt</th>
                                <th>Tổng tiền</th>
                                <th>Trạng thái</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading && <tr><td colSpan={5} style={{ textAlign: 'center', color: '#8b93ad', padding: '28px 0' }}>Đang tải dữ liệu...</td></tr>}
                            {!loading && recentOrders.map((o) => {
                                const s = ORDER_STATUS[o.status] || ORDER_STATUS.pending;
                                return (
                                    <tr key={o.id}>
                                        <td className="ap-id">{o.id}</td>
                                        <td>{o.customer}</td>
                                        <td>{o.date}</td>
                                        <td className="ap-price">{o.total}</td>
                                        <td><span className={`ap-badge ap-badge--${s.cls}`}><i />{s.label}</span></td>
                                    </tr>
                                );
                            })}
                            {!loading && recentOrders.length === 0 && (
                                <tr><td colSpan={5} style={{ textAlign: 'center', color: '#8b93ad', padding: '28px 0' }}>Chưa có đơn hàng.</td></tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            <div className="ap-panel ap-top-products-panel">
                <h2 className="ap-panel-title">Sản phẩm bán chạy</h2>
                {loading && <div style={{ color: '#8b93ad', padding: '16px 0' }}>Đang tải dữ liệu...</div>}
                {!loading && topProducts.length > 0 && (
                    <div className="ap-table-wrap">
                        <table className="ap-table ap-dashboard-products-table">
                            <thead>
                                <tr>
                                    <th>ID</th>
                                    <th>Tên SP</th>
                                    <th>SL đã bán</th>
                                    <th>SL còn lại</th>
                                    <th>Giá bán</th>
                                </tr>
                            </thead>
                            <tbody>
                                {topProducts.map((p) => {
                                    const stockValue = Number(p.stock_remaining ?? p.stock ?? p.stock_count ?? 0);
                                    const isLowStock = Number.isFinite(stockValue) && stockValue < 20;
                                    const soldText = p.sold_text || p.sold || `${formatCount(p.sold_qty)} SP`;
                                    const stockText = p.stock_text || `${formatCount(stockValue)} SP`;

                                    return (
                                        <tr key={p.id || p.name}>
                                            <td className="ap-id">{formatProductId(p)}</td>
                                            <td>
                                                <div className="ap-dashboard-product-cell">
                                                    {p.image ? (
                                                        <img src={p.image} alt={p.name} className="ap-thumb" />
                                                    ) : (
                                                        <div className="ap-thumb ap-thumb--placeholder">
                                                            <Icon name="box" size={15} />
                                                        </div>
                                                    )}
                                                    <span className="ap-dashboard-product-name" title={p.name}>{p.name}</span>
                                                </div>
                                            </td>
                                            <td className="ap-table-number">{soldText}</td>
                                            <td className={`ap-table-number ${isLowStock ? 'ap-stock-low' : ''}`}>{stockText}</td>
                                            <td className="ap-price">{p.price}</td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
                {!loading && topProducts.length === 0 && <div style={{ color: '#8b93ad', padding: '16px 0' }}>Chưa có sản phẩm.</div>}
            </div>
        </>
    );
}
