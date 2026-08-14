import { useEffect, useState } from "react";
import "./MyVoucher.css";
import { useNavigate } from "react-router-dom";
import VoucherDetailModal from "./VoucherDetailModal";
import { getMyVouchersApi, getVoucherDetailApi } from "../../services/authApi";
import { useTranslation } from '../../hooks/useTranslation';

export default function MyVoucher() {
    const navigate = useNavigate();
    const { language, tr } = useTranslation();
    const [myVouchers, setMyVouchers] = useState([]);
    const [selected, setSelected] = useState(null);

    useEffect(() => {
        getMyVouchersApi()
            .then((res) => {
                setMyVouchers(Array.isArray(res.data) ? res.data : []);
            })
            .catch((err) => console.log(err));
    }, [language]);

    const openDetail = async (item) => {
        const voucher = item.voucher || item;
        setSelected(voucher);

        try {
            const res = await getVoucherDetailApi(voucher.id);
            const detail = res.data?.data || res.data?.voucherDetail || voucher;
            setSelected(detail);
        } catch (error) {
            console.error(error);
        }
    };

    const formatMoney = (value) => {
        if (!value) return "0₫";
        const number = Number(value);

        if (number >= 1000000) return `${number / 1000000}${language === 'en' ? 'm' : 'tr'}₫`;
        if (number >= 1000) return `${number / 1000}k₫`;

        return `${number.toLocaleString(language === 'en' ? 'en-US' : 'vi-VN')}₫`;
    };

    const getTitle = (voucher) => {
        if (voucher.discount_type === "percent") {
            const max = Number(voucher.max_discount_value || 0);
            return max > 0
                ? tr(
                    `Giảm ${Number(voucher.discount_value)}% · Tối đa ${formatMoney(max)}`,
                    `${Number(voucher.discount_value)}% off · Up to ${formatMoney(max)}`
                )
                : tr(`Giảm ${Number(voucher.discount_value)}%`, `${Number(voucher.discount_value)}% off`);
        }

        return tr(`Giảm ${formatMoney(voucher.discount_value)}`, `${formatMoney(voucher.discount_value)} off`);
    };

    return (
        <>
            <div className="my-voucher-list">
                {myVouchers.map((item) => {
                    const voucher = item.voucher || item;

                    return (
                        <div className="my-voucher-card" key={item.id}>
                            <div className="voucher-left">
                                <div className="voucher-logo">VOUCHER<br />XTRA</div>
                                <div className="shop-name">ELLYBEAUTY</div>
                            </div>

                            <div className="voucher-info">
                                <div className="voucher-quantity">x {voucher.quantity}</div>

                                <h3>{getTitle(voucher)}</h3>
                                <p>{tr('Đơn tối thiểu', 'Minimum order')} {formatMoney(voucher.min_order_value)}</p>

                                <div className="voucher-footer">
                                    <button onClick={() => openDetail(item)}>
                                        {tr('Điều kiện', 'Conditions')}
                                    </button>
                                </div>
                            </div>
                            <button
                                type="button"
                                className="use-voucher-btn"
                                onClick={() => navigate(`/voucher/${voucher.id}/products`)}
                            >
                                {tr('Dùng ngay', 'Use now')}
                            </button>
                        </div>
                    );
                })}
            </div>

            <VoucherDetailModal
                voucher={selected}
                onClose={() => setSelected(null)}
                onUseNow={(voucher) => {
                    setSelected(null);
                    navigate(`/voucher/${voucher.id}/products`);
                }}
            />
        </>
    );
}
