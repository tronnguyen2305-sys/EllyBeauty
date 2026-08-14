import './RatingStars.css';
import { useTranslation } from '../../hooks/useTranslation';

export default function RatingStars({
    average = 0,
    count = 0,
    size = 'md',
    showEmpty = false,
    className = '',
}) {
    const { tr } = useTranslation();
    const safeAverage = Math.max(0, Math.min(5, Number(average || 0)));
    const safeCount = Number(count || 0);

    if (!showEmpty && safeCount <= 0) {
        return null;
    }

    return (
        <span className={`rating-stars rating-stars--${size} ${className}`.trim()}>
            <span className="rating-stars-icons" aria-label={`${safeAverage.toFixed(1)} / 5`}>
                {[1, 2, 3, 4, 5].map((star) => (
                    <span
                        className={star <= Math.round(safeAverage) ? 'rating-star filled' : 'rating-star'}
                        key={star}
                    >
                        ★
                    </span>
                ))}
            </span>

            {safeCount > 0 ? (
                <span className="rating-stars-count">({safeCount})</span>
            ) : (
                <span className="rating-stars-count">{tr('Chưa có đánh giá', 'No reviews yet')}</span>
            )}
        </span>
    );
}
