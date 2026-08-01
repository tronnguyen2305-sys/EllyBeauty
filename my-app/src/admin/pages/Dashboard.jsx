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

const MONTH_OPTIONS = Array.from({ length: 12 }, (_, index) => ({
    value: String(index + 1),
    label: `Tháng ${index + 1}`,
}));

const R = 46;
const CIRC = 2 * Math.PI * R;

function localDateValue(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

const NOW = new Date();
const DEFAULT_FILTER = {
    filter_type: 'all',
    year: String(NOW.getFullYear()),
    month: String(NOW.getMonth() + 1),
    date: localDateValue(NOW),
};

function DonutChart({ breakdown, total, centerLabel = 'ĐƠN HÀNG' }) {
    if (!total) {
        return <div className="ap-empty-state">Chưa có dữ liệu để thống kê.</div>;
    }

    const segments = breakdown
        .filter((b) => b.count > 0)
        .reduce((items, b) => {
            const previous = items[items.length - 1];
            const offset = previous ? previous.offset + previous.length : 0;
            const length = (b.percent / 100) * CIRC;
            return [...items, { ...b, offset, length }];
        }, []);

    return (
        <div className="ap-donut-wrap">
            <svg width="160" height="160" viewBox="0 0 120 120" role="img" aria-label={`${centerLabel}: ${total}`}>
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

function niceMaximum(value) {
    if (!Number.isFinite(value) || value <= 0) return 1;
    const exponent = Math.floor(Math.log10(value));
    const power = 10 ** exponent;
    const normalized = value / power;
    const nice = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
    return nice * power;
}

function compactMoney(value) {
    const amount = Number(value || 0);
    if (amount >= 1_000_000_000) return `${(amount / 1_000_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} tỷ`;
    if (amount >= 1_000_000) return `${(amount / 1_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} tr`;
    if (amount >= 1_000) return `${(amount / 1_000).toLocaleString('vi-VN', { maximumFractionDigits: 0 })} nghìn`;
    return amount.toLocaleString('vi-VN');
}

function RevenuePointChart({ chart }) {
    const data = Array.isArray(chart?.data) ? chart.data : [];
    if (!data.length) {
        return <div className="ap-empty-state">Chưa có dữ liệu doanh thu.</div>;
    }

    const width = 980;
    const height = 330;
    const padding = { top: 30, right: 26, bottom: 58, left: 82 };
    const chartWidth = width - padding.left - padding.right;
    const chartHeight = height - padding.top - padding.bottom;
    const values = data.map((item) => Number(item.revenue || 0));
    const maxValue = niceMaximum(Math.max(...values, 0));
    const gridCount = 4;
    const xAt = (index) => {
        if (data.length === 1) return padding.left + chartWidth / 2;
        return padding.left + (index / (data.length - 1)) * chartWidth;
    };
    const yAt = (value) => padding.top + chartHeight - (Number(value || 0) / maxValue) * chartHeight;
    const path = data.map((item, index) => `${index === 0 ? 'M' : 'L'} ${xAt(index)} ${yAt(item.revenue)}`).join(' ');
    const labelStep = data.length > 18 ? Math.ceil(data.length / 10) : data.length > 12 ? 2 : 1;

    return (
        <div className="ap-revenue-chart-wrap">
            <div className="ap-revenue-summary">
                <span>Tổng trong kỳ</span>
                <strong>{chart?.total_text || '0đ'}</strong>
            </div>

            <svg className="ap-revenue-svg" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${chart?.title || 'Doanh thu'} - ${chart?.period_label || ''}`}>
                {Array.from({ length: gridCount + 1 }, (_, index) => {
                    const value = (maxValue / gridCount) * (gridCount - index);
                    const y = padding.top + (index / gridCount) * chartHeight;
                    return (
                        <g key={`grid-${index}`}>
                            <line x1={padding.left} y1={y} x2={width - padding.right} y2={y} className="ap-revenue-grid-line" />
                            <text x={padding.left - 14} y={y + 4} textAnchor="end" className="ap-revenue-axis-text">{compactMoney(value)}</text>
                        </g>
                    );
                })}

                <line x1={padding.left} y1={padding.top + chartHeight} x2={width - padding.right} y2={padding.top + chartHeight} className="ap-revenue-axis-line" />
                <path d={path} className="ap-revenue-line" />

                {data.map((item, index) => {
                    const x = xAt(index);
                    const y = yAt(item.revenue);
                    const showLabel = index % labelStep === 0 || index === data.length - 1;
                    return (
                        <g key={item.key || `${item.label}-${index}`} className="ap-revenue-point-group">
                            {showLabel && (
                                <text x={x} y={height - 25} textAnchor="middle" className="ap-revenue-axis-text ap-revenue-x-label">
                                    {item.label}
                                </text>
                            )}
                            <circle cx={x} cy={y} r="7" className="ap-revenue-point-halo" />
                            <circle cx={x} cy={y} r="4" className="ap-revenue-point">
                                <title>{`${item.label}: ${item.revenue_text || `${Number(item.revenue || 0).toLocaleString('vi-VN')}đ`}`}</title>
                            </circle>
                        </g>
                    );
                })}
            </svg>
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

function buildDashboardQuery(filter) {
    const params = new URLSearchParams({ filter_type: filter.filter_type });

    if (filter.filter_type === 'year') {
        params.set('year', filter.year);
    } else if (filter.filter_type === 'month') {
        params.set('year', filter.year);
        params.set('month', filter.month);
    } else if (filter.filter_type === 'day') {
        params.set('date', filter.date);
    }

    return params.toString();
}

export default function Dashboard() {
    const navigate = useNavigate();
    const [stats, setStats] = useState(DEFAULT_STATS);
    const [recentOrders, setRecentOrders] = useState([]);
    const [topProducts, setTopProducts] = useState([]);
    const [orderStatus, setOrderStatus] = useState({ total: 0, breakdown: [] });
    const [topCategories, setTopCategories] = useState({ total: 0, breakdown: [] });
    const [revenueChart, setRevenueChart] = useState({ title: 'Doanh thu theo tháng', total_text: '0đ', data: [] });
    const [availableYears, setAvailableYears] = useState([NOW.getFullYear()]);
    const [draftFilter, setDraftFilter] = useState(DEFAULT_FILTER);
    const [appliedFilter, setAppliedFilter] = useState(DEFAULT_FILTER);
    const [periodLabel, setPeriodLabel] = useState('Toàn bộ dữ liệu');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        let mounted = true;
        const query = buildDashboardQuery(appliedFilter);

        adminFetch(`/admin/dashboard?${query}`)
            .then((data) => {
                if (!mounted) return;
                setStats(data.stats || DEFAULT_STATS);
                setRecentOrders(data.recent_orders || []);
                setTopProducts(data.top_products || []);
                setOrderStatus(data.order_status || { total: 0, breakdown: [] });
                setTopCategories(data.top_categories || { total: 0, breakdown: [] });
                setRevenueChart(data.revenue_chart || { title: 'Doanh thu theo tháng', total_text: '0đ', data: [] });
                setAvailableYears(data.chart_filter?.available_years?.length ? data.chart_filter.available_years : [NOW.getFullYear()]);
                setPeriodLabel(data.chart_filter?.period_label || 'Toàn bộ dữ liệu');
            })
            .catch((err) => mounted && setError(err.message))
            .finally(() => mounted && setLoading(false));

        return () => {
            mounted = false;
        };
    }, [appliedFilter]);

    const handleFilterSubmit = (event) => {
        event.preventDefault();
        setLoading(true);
        setError('');
        setAppliedFilter({ ...draftFilter });
    };

    const handleFilterReset = () => {
        setLoading(true);
        setError('');
        setDraftFilter(DEFAULT_FILTER);
        setAppliedFilter(DEFAULT_FILTER);
    };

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

            <form className="ap-dashboard-filter" onSubmit={handleFilterSubmit}>
                <div className="ap-dashboard-filter-heading">
                    <div className="ap-dashboard-filter-icon"><Icon name="calendar" size={19} /></div>
                    <div>
                        <strong>Bộ lọc chung cho biểu đồ</strong>
                        <span>Dữ liệu đang hiển thị: {periodLabel}</span>
                    </div>
                </div>

                <div className="ap-dashboard-filter-controls">
                    <label className="ap-dashboard-filter-field">
                        <span>Kiểu lọc</span>
                        <select
                            value={draftFilter.filter_type}
                            onChange={(event) => setDraftFilter((current) => ({ ...current, filter_type: event.target.value }))}
                        >
                            <option value="all">Toàn bộ</option>
                            <option value="year">Theo năm</option>
                            <option value="month">Theo tháng</option>
                            <option value="day">Theo ngày</option>
                        </select>
                    </label>

                    {(draftFilter.filter_type === 'year' || draftFilter.filter_type === 'month') && (
                        <label className="ap-dashboard-filter-field">
                            <span>Năm</span>
                            <select
                                value={draftFilter.year}
                                onChange={(event) => setDraftFilter((current) => ({ ...current, year: event.target.value }))}
                            >
                                {availableYears.map((year) => <option key={year} value={String(year)}>{year}</option>)}
                            </select>
                        </label>
                    )}

                    {draftFilter.filter_type === 'month' && (
                        <label className="ap-dashboard-filter-field">
                            <span>Tháng</span>
                            <select
                                value={draftFilter.month}
                                onChange={(event) => setDraftFilter((current) => ({ ...current, month: event.target.value }))}
                            >
                                {MONTH_OPTIONS.map((month) => <option key={month.value} value={month.value}>{month.label}</option>)}
                            </select>
                        </label>
                    )}

                    {draftFilter.filter_type === 'day' && (
                        <label className="ap-dashboard-filter-field">
                            <span>Ngày</span>
                            <input
                                type="date"
                                value={draftFilter.date}
                                onChange={(event) => setDraftFilter((current) => ({ ...current, date: event.target.value }))}
                                required
                            />
                        </label>
                    )}

                    <div className="ap-dashboard-filter-actions">
                        <button type="button" className="ap-dashboard-filter-reset" onClick={handleFilterReset} disabled={loading}>Đặt lại</button>
                        <button type="submit" className="ap-dashboard-filter-apply" disabled={loading}>
                            <Icon name="filter" size={15} />
                            {loading ? 'Đang lọc...' : 'Áp dụng'}
                        </button>
                    </div>
                </div>
            </form>

            <div className="ap-panel ap-revenue-panel">
                <div className="ap-revenue-panel-heading">
                    <div>
                        <h2 className="ap-panel-title">{revenueChart.title || 'Doanh thu theo tháng'}</h2>
                        <p>{revenueChart.period_label || periodLabel}</p>
                    </div>
                    <span className="ap-chart-period-badge">{periodLabel}</span>
                </div>
                {loading
                    ? <div className="ap-chart-loading">Đang tải dữ liệu...</div>
                    : <RevenuePointChart chart={revenueChart} />}
            </div>

            <div className="ap-dashboard-chart-row">
                <div className="ap-panel ap-chart-panel">
                    <div className="ap-chart-panel-heading">
                        <h2 className="ap-panel-title">Tỉ lệ trạng thái đơn hàng</h2>
                        <span>{periodLabel}</span>
                    </div>
                    {loading
                        ? <div className="ap-chart-loading">Đang tải dữ liệu...</div>
                        : <DonutChart breakdown={orderStatus.breakdown} total={orderStatus.total} centerLabel="ĐƠN HÀNG" />}
                </div>

                <div className="ap-panel ap-chart-panel">
                    <div className="ap-chart-panel-heading">
                        <h2 className="ap-panel-title">Tỉ lệ sản phẩm bán chạy theo danh mục</h2>
                        <span>{periodLabel}</span>
                    </div>
                    {loading
                        ? <div className="ap-chart-loading">Đang tải dữ liệu...</div>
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
