/* ---------------------------------------------------------
   StatusSelect — dropdown trạng thái, hiển thị như badge màu
--------------------------------------------------------- */
export default function StatusSelect({ value, options, colorMap, onChange, disabled }) {
    const cls = colorMap[value] || 'gray';

    return (
        <select
            className={`ap-status-select ${cls}`}
            value={value}
            disabled={disabled}
            onChange={(e) => onChange(e.target.value)}
        >
            {options.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
            ))}
        </select>
    );
}
