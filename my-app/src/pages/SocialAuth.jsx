import { useEffect } from 'react';

import { useNavigate } from 'react-router-dom';

function SocialAuth() {

    const navigate = useNavigate();

    useEffect(() => {

        /*
        |--------------------------------------------------------------------------
        | LẤY TOKEN TỪ URL
        |--------------------------------------------------------------------------
        */

        const params =
            new URLSearchParams(
                window.location.search
            );

        const token =
            params.get('token');

        /*
        |--------------------------------------------------------------------------
        | LƯU TOKEN
        |--------------------------------------------------------------------------
        */

        if (token) {

            localStorage.setItem(
                'token',
                token
            );

            navigate('/');

            window.location.reload();
        }

    }, []);

    return (
        <div>
            Đang đăng nhập...
        </div>
    );
}

export default SocialAuth;