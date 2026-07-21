import './Footer.css';
import { useTranslation } from '../../hooks/useTranslation';

function Footer() {
    const { t } = useTranslation();
    const f = t.footer;
    const storeAddress = import.meta.env.VITE_STORE_ADDRESS || f.address;

    return (
        <>
            <footer className="footer">

                <div className="footer-top">
                    <div className="footer-newsletter">
                        <div className="footer-newsletter-text">
                            <h2>{f.newsletter_title}</h2>
                            <p>Nhận ngay cẩm nang chăm sóc da và thông báo khuyến mãi mới nhất từ Elly Beauty.</p>
                        </div>
                        <div className="newsletter-box">
                            <input type="email" placeholder={f.newsletter_placeholder} />
                            <button>{f.newsletter_btn}</button>
                        </div>
                    </div>
                </div>

                <div className="footer-content">

                    <div className="footer-col">
                        <h3>{f.company}</h3>
                        <p>Mang đến vẻ đẹp dịu thuần qua các sản phẩm và mỹ phẩm cao cấp. Chăm sóc và bảo vệ làn da Việt theo cách riêng.</p>

                    </div>

                    <div className="footer-col">
                        <h3>{f.contact}</h3>
                        <ul className="footer-contact-list">
                            <li>
                                <span className="footer-contact-icon">📍</span>
                                <span>{storeAddress}</span>
                            </li>
                            <li>
                                <span className="footer-contact-icon">📞</span>
                                <span>{f.hotline} 0352048502</span>
                            </li>
                            <li>
                                <span className="footer-contact-icon">✉️</span>
                                <span>tronnguyen2305@gmail.com</span>
                            </li>
                        </ul>
                    </div>


                    <div className="footer-col">
                        <h3>Hỗ trợ khách hàng</h3>
                        <ul>
                            <li><a href="#">{f.privacy_policy}</a></li>
                            <li><a href="#">{f.return_policy}</a></li>
                            <li><a href="#">{f.payment_policy}</a></li>
                            <li><a href="#">Hệ thống cửa hàng</a></li>
                        </ul>
                    </div>

                    <div className="footer-col">
                        <h3>Thanh toán</h3>
                        <div className="payment-list">
                            <span className="payment-badge">Visa</span>
                            <span className="payment-badge">VNPAY</span>
                            <span className="payment-badge">COD</span>
                        </div>
                                        <h3 className="footer-follow-title">Theo dõi chúng tôi</h3>
                                                <div className="socials">
                            <a href="https://www.facebook.com/elly.nguyen.112931"><i className="fab fa-facebook-f"></i></a>
                            <a href="#"><i className="fab fa-instagram"></i></a>
                            <a href="#"><i className="fab fa-youtube"></i></a>
                            <a href="https://www.tiktok.com/@ellynguyen2305?is_from_webapp=1&sender_device=pc"><i className="fab fa-tiktok"></i></a>
                        </div>
                        
                    </div>

                </div>
                
                <div className="footer-bottom">
                    © {new Date().getFullYear()} Elly Beauty. Đã đăng ký bản quyền.
                </div>
            </footer>

            <div className="floating-buttons">
                <a href="https://zalo.me/" target="_blank" rel="noreferrer"
                    className="float-btn zalo-btn">
                    <img src="https://upload.wikimedia.org/wikipedia/commons/9/91/Icon_of_Zalo.svg" alt="zalo" />
                </a>
                <a href="tel:0352048502" className="float-btn call-btn">
                    <i className="fas fa-phone-alt"></i>
                </a>
                <button className="float-btn top-btn"
                    onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
                    ↑
                </button>
            </div>
        </>
    );
}

export default Footer;