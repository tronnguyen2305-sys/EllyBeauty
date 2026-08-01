/* ---------------------------------------------------------
   ICONS — bộ icon dùng chung cho toàn bộ trang Admin
   Inline SVG, không phụ thuộc thư viện ngoài.
--------------------------------------------------------- */
export default function Icon({ name, size = 18 }) {
    const common = {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.8,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
    };

    switch (name) {
        case 'grid':
            return (
                <svg {...common}>
                    <rect x="3" y="3" width="7" height="7" rx="1.5" />
                    <rect x="14" y="3" width="7" height="7" rx="1.5" />
                    <rect x="3" y="14" width="7" height="7" rx="1.5" />
                    <rect x="14" y="14" width="7" height="7" rx="1.5" />
                </svg>
            );
        case 'user':
            return (
                <svg {...common}>
                    <circle cx="12" cy="8" r="4" />
                    <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
                </svg>
            );
        case 'cart':
            return (
                <svg {...common}>
                    <circle cx="9" cy="20" r="1.4" fill="currentColor" stroke="none" />
                    <circle cx="18" cy="20" r="1.4" fill="currentColor" stroke="none" />
                    <path d="M2 3h2l2.4 12.2a2 2 0 0 0 2 1.6h8.4a2 2 0 0 0 2-1.6L21 7H5.2" />
                </svg>
            );
        case 'box':
            return (
                <svg {...common}>
                    <path d="M21 8 12 3 3 8l9 5 9-5Z" />
                    <path d="M3 8v9l9 5 9-5V8" />
                    <path d="M12 13v9" />
                </svg>
            );
        case 'layers':
            return (
                <svg {...common}>
                    <path d="M12 3 3 8l9 5 9-5-9-5Z" />
                    <path d="m3 12 9 5 9-5" />
                    <path d="m3 16 9 5 9-5" />
                </svg>
            );
        case 'gear':
            return (
                <svg {...common}>
                    <circle cx="12" cy="12" r="3" />
                    <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.04 1.56V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1.04-1.56 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.56-1.04H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.6 8.93a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1.04-1.56V3a2 2 0 1 1 4 0v.09A1.7 1.7 0 0 0 15 4.6a1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.4 9a1.7 1.7 0 0 0 1.56 1.04H21a2 2 0 1 1 0 4h-.09A1.7 1.7 0 0 0 19.4 15Z" />
                </svg>
            );
        case 'megaphone':
            return (
                <svg {...common}>
                    <path d="M3 11v2a2 2 0 0 0 2 2h1l2 5h2l-1-5h4l6 4V6l-6 4H8a2 2 0 0 0-2 2Z" />
                </svg>
            );
        case 'tag':
            return (
                <svg {...common}>
                    <path d="M20.4 12.6 12.6 20.4a2 2 0 0 1-2.8 0l-7.2-7.2a2 2 0 0 1 0-2.8L10.4 2.6A2 2 0 0 1 11.8 2H18a2 2 0 0 1 2 2v6.2a2 2 0 0 1-.6 1.4Z" />
                    <circle cx="14.5" cy="7.5" r="1.5" fill="currentColor" stroke="none" />
                </svg>
            );
        case 'logout':
            return (
                <svg {...common}>
                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                    <path d="M16 17 21 12 16 7" />
                    <path d="M21 12H9" />
                </svg>
            );
        case 'bell':
            return (
                <svg {...common}>
                    <path d="M6 8a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6Z" />
                    <path d="M10 20a2 2 0 0 0 4 0" />
                </svg>
            );
        case 'search':
            return (
                <svg {...common}>
                    <circle cx="11" cy="11" r="7" />
                    <path d="m21 21-4.3-4.3" />
                </svg>
            );
        case 'refresh':
            return (
                <svg {...common}>
                    <path d="M21 12a9 9 0 0 1-15.3 6.4" />
                    <path d="M3 12A9 9 0 0 1 18.3 5.6" />
                    <path d="M18 2v4h-4" />
                    <path d="M6 22v-4h4" />
                </svg>
            );
        case 'filter':
            return (
                <svg {...common}>
                    <path d="M4 5h16" />
                    <path d="M7 12h10" />
                    <path d="M10 19h4" />
                </svg>
            );
        case 'plus':
            return (
                <svg {...common}>
                    <path d="M12 5v14" />
                    <path d="M5 12h14" />
                </svg>
            );
        case 'wallet':
            return (
                <svg {...common}>
                    <path d="M3 7a2 2 0 0 1 2-2h13a1 1 0 0 1 1 1v3" />
                    <path d="M3 7v10a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-6a1 1 0 0 0-1-1h-4a2 2 0 1 0 0 4h5" />
                </svg>
            );
        case 'bag':
            return (
                <svg {...common}>
                    <path d="M6 7h12l1 13H5L6 7Z" />
                    <path d="M9 10V6a3 3 0 0 1 6 0v4" />
                </svg>
            );
        case 'clipboard':
            return (
                <svg {...common}>
                    <rect x="6" y="4" width="12" height="17" rx="2" />
                    <path d="M9 4V3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1" />
                    <path d="M9 12h6" />
                    <path d="M9 16h6" />
                </svg>
            );
        case 'users':
            return (
                <svg {...common}>
                    <circle cx="9" cy="8" r="3.2" />
                    <path d="M2.5 19c0-3.4 3-6 6.5-6s6.5 2.6 6.5 6" />
                    <path d="M16 4.4a3.2 3.2 0 0 1 0 6.2" />
                    <path d="M18.5 13.4c2.2.7 3.5 2.7 3.5 5.6" />
                </svg>
            );
        case 'eye':
            return (
                <svg {...common}>
                    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
                    <circle cx="12" cy="12" r="3" />
                </svg>
            );
        case 'edit':
            return (
                <svg {...common}>
                    <path d="M12 20h9" />
                    <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
                </svg>
            );
        case 'key':
            return (
                <svg {...common}>
                    <circle cx="8" cy="15" r="4" />
                    <path d="m11 12 8-8" />
                    <path d="m15 8 3 3" />
                    <path d="m17 6 2 2" />
                </svg>
            );
        case 'trash':
            return (
                <svg {...common}>
                    <path d="M3 6h18" />
                    <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                    <path d="M10 11v6" />
                    <path d="M14 11v6" />
                </svg>
            );
        case 'chevronLeft':
            return (
                <svg {...common}>
                    <path d="m15 18-6-6 6-6" />
                </svg>
            );
        case 'chevronRight':
            return (
                <svg {...common}>
                    <path d="m9 18 6-6-6-6" />
                </svg>
            );
        case 'chart':
            return (
                <svg {...common}>
                    <path d="M4 19V10" />
                    <path d="M11 19V5" />
                    <path d="M18 19v-7" />
                    <path d="M3 19h18" />
                </svg>
            );
        case 'percent':
            return (
                <svg {...common}>
                    <path d="M19 5 5 19" />
                    <circle cx="7" cy="7" r="2.3" />
                    <circle cx="17" cy="17" r="2.3" />
                </svg>
            );
        case 'calendar':
            return (
                <svg {...common}>
                    <rect x="3" y="5" width="18" height="16" rx="2" />
                    <path d="M16 3v4" />
                    <path d="M8 3v4" />
                    <path d="M3 10h18" />
                </svg>
            );
        case 'creditCard':
            return (
                <svg {...common}>
                    <rect x="2" y="5" width="20" height="14" rx="2" />
                    <path d="M2 10h20" />
                    <path d="M6 15h4" />
                </svg>
            );
        case 'checkCircle':
            return (
                <svg {...common}>
                    <circle cx="12" cy="12" r="9" />
                    <path d="m8.5 12.3 2.3 2.3 4.7-4.9" />
                </svg>
            );
        case 'xCircle':
            return (
                <svg {...common}>
                    <circle cx="12" cy="12" r="9" />
                    <path d="m9.5 9.5 5 5" />
                    <path d="m14.5 9.5-5 5" />
                </svg>
            );
        case 'clock':
            return (
                <svg {...common}>
                    <circle cx="12" cy="12" r="9" />
                    <path d="M12 7v5l3.2 2" />
                </svg>
            );
        case 'truck':
            return (
                <svg {...common}>
                    <rect x="1.5" y="7" width="13" height="9" rx="1" />
                    <path d="M14.5 10h4l3 3v3h-7z" />
                    <circle cx="6" cy="18.5" r="1.6" />
                    <circle cx="17.5" cy="18.5" r="1.6" />
                </svg>
            );
        case 'ban':
            return (
                <svg {...common}>
                    <circle cx="12" cy="12" r="9" />
                    <path d="m6 6 12 12" />
                </svg>
            );
        default:
            return null;
    }
}
