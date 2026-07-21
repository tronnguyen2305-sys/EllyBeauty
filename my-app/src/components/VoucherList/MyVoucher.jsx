import { useEffect, useState } from "react";
import "./MyVoucher.css";
import { useNavigate } from "react-router-dom";

export default function MyVoucher() {
    const navigate = useNavigate();
    const [myVouchers, setMyVouchers] = useState([]);
    const [selected, setSelected] = useState(null);

    useEffect(() => {
        fetch("https://ellybeauty-api.onrender.com/api/my-vouchers", {
            headers: {
                Authorization: `Bearer ${localStorage.getItem("token")}`,
                Accept: "application/json",
            },
        })
            .then((res) => res.json())
            .then((data) => setMyVouchers(data))
            .catch((err) => console.log(err));
    }, []);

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
                    const voucher = item.voucher;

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
                                    <button onClick={() => setSelected(item)}>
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

            {selected && (
                <div className="voucher-modal">
                    <div className="voucher-modal-box">
                        <button className="close-btn" onClick={() => setSelected(null)}>
                            ×
                        </button>

                        <div className="modal-top"></div>

                        <div className="modal-card">
                            <div className="voucher-left">
                                <div className="voucher-logo">VOUCHER<br />XTRA</div>
                                <div className="shop-name">ELLYBEAUTY</div>
                            </div>

                            <div className="voucher-info">
                                <h3>{getTitle(selected.voucher)}</h3>
                                <p>
                                    Đơn Tối Thiểu{" "}
                                    {formatMoney(selected.voucher.min_order_value)}
                                </p>
                            </div>
                        </div>

                        <div className="modal-content">
                            <h4>Hạn sử dụng mã</h4>
                            <p>
                                {selected.voucher.start_date} - {selected.voucher.expired_at}
                            </p>

                            <h4>Ưu đãi</h4>
                            <p>{selected.voucher.description || getTitle(selected.voucher)}</p>

                            <h4>Áp dụng cho sản phẩm</h4>
                            <p>Chỉ áp dụng cho một số sản phẩm trong chương trình.</p>

                            <h4>Thanh toán</h4>
                            <p>Tất cả các hình thức thanh toán</p>
                        </div>

                        <button
                            type="button"
                            className="modal-use-btn"
                            onClick={() => navigate(`/voucher/${selected.voucher.id}/products`)}
                        >
                            Dùng Ngay
                        </button>
                    </div>
                </div>
            )}
        </>
    );
}
