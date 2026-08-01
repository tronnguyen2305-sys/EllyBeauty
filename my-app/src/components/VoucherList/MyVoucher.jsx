import { useEffect, useState } from "react";
import "./MyVoucher.css";
import { useNavigate } from "react-router-dom";
import VoucherDetailModal from "./VoucherDetailModal";
import { getMyVouchersApi, getVoucherDetailApi } from "../../services/authApi";

export default function MyVoucher() {
    const navigate = useNavigate();
    const [myVouchers, setMyVouchers] = useState([]);
    const [selected, setSelected] = useState(null);

    useEffect(() => {
        getMyVouchersApi()
            .then((res) => {
                setMyVouchers(Array.isArray(res.data) ? res.data : []);
            })
            .catch((err) => console.log(err));
    }, []);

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

        if (number >= 1000000) return `${number / 1000000}tr₫`;
        if (number >= 1000) return `${number / 1000}k₫`;

        return `${number.toLocaleString("vi-VN")}₫`;
    };

    const getTitle = (voucher) => {
        if (voucher.discount_type === "percent") {
            return `Giảm ${Number(voucher.discount_value)}%
           Giảm tối đa ${formatMoney(voucher.max_discount_value)}`;
        }

        return `Giảm ${formatMoney(voucher.discount_value)}`;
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
                                <p>Đơn Tối Thiểu {formatMoney(voucher.min_order_value)}</p>

                                <div className="voucher-footer">
                                    <button onClick={() => openDetail(item)}>
                                        Điều kiện
                                    </button>
                                </div>
                            </div>
                            <button
                                type="button"
                                className="use-voucher-btn"
                                onClick={() => navigate(`/voucher/${voucher.id}/products`)}
                            >
                                Dùng Ngay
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
