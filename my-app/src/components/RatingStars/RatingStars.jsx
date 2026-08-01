import "./RatingStars.css";

/**
 * Hiển thị số sao đánh giá trung bình (kiểu Shopee).
 * - size="sm": dùng trong product-card (danh sách sản phẩm).
 * - size="lg": dùng trong trang chi tiết sản phẩm / khu vực đánh giá.
 *
 * Nếu sản phẩm chưa có đánh giá nào (count = 0), mặc định ẩn (showEmpty=false)
 * để không làm rối giao diện card sản phẩm.
 */
function RatingStars({ average = 0, count = 0, size = "sm", showEmpty = false, className = "" }) {
  const safeAverage = Math.max(0, Math.min(5, Number(average) || 0));
  const safeCount = Math.max(0, Number(count) || 0);

  if (safeCount === 0 && !showEmpty) {
    return null;
  }

  const stars = [1, 2, 3, 4, 5].map((star) => {
    const fillPercent = Math.max(0, Math.min(1, safeAverage - (star - 1))) * 100;

    return (
      <span className="rating-star" key={star}>
        <span className="rating-star-base">★</span>
        <span className="rating-star-fill" style={{ width: `${fillPercent}%` }}>
          ★
        </span>
      </span>
    );
  });

  return (
    <span className={`rating-stars rating-stars--${size} ${className}`}>
      <span className="rating-stars-icons">{stars}</span>

      {safeCount > 0 ? (
        <>
          <span className="rating-stars-value">{safeAverage.toFixed(1)}</span>
          <span className="rating-stars-count">({safeCount})</span>
        </>
      ) : (
        <span className="rating-stars-count">Chưa có đánh giá</span>
      )}
    </span>
  );
}

export default RatingStars;
