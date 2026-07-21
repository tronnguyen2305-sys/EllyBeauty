<?php
// lang/en/messages.php

return [
    // ════ AUTH - LOGIN/REGISTER ════
    'auth' => [
        'register_success' => 'Registration successful! Please check your email.',
        'register_failed' => 'Registration failed!',
        'login_success' => 'Login successful!',
        'login_failed' => 'Login failed!',
        'email_not_found' => 'Email does not exist in the system.',
        'password_wrong' => 'Incorrect password.',
        'account_inactive' => 'Account has been deactivated.',
        'logout_success' => 'Logout successful!',
        'please_login' => 'Please login.',
        'token_invalid' => 'Invalid token.',
        'email_verified' => 'Email has been verified.',
        'reset_password_sent' => 'Password reset link sent to your email.',
    ],

    // ════ VALIDATION ════
    'validation' => [
        'name_required' => 'Please enter your name.',
        'email_required' => 'Please enter your email.',
        'email_invalid' => 'Invalid email address.',
        'email_unique' => 'Email has already been taken.',
        'password_required' => 'Please enter your password.',
        'password_min' => 'Password must be at least 8 characters.',
        'password_confirmed' => 'Password confirmation does not match.',
        'phone_required' => 'Please enter your phone number.',
        'address_required' => 'Please enter your address.',
        'content_required' => 'Please enter content.',
        'title_required' => 'Please enter a title.',
        'category_required' => 'Please select a category.',
    ],

    // ════ GENERAL ════
    'general' => [
        'success' => 'Success!',
        'failed' => 'Failed!',
        'error' => 'An error occurred!',
        'not_found' => 'Data not found!',
        'server_error' => 'Server error!',
        'unauthorized' => 'You do not have permission to access.',
        'bad_request' => 'Invalid request.',
        'not_acceptable' => 'Not acceptable.',
    ],

    // ════ PAGINATION ════
    'pagination' => [
        'showing' => 'Showing :from to :to of :total products',
        'previous' => 'Previous',
        'next' => 'Next',
        'page' => 'Page :page/:pages',
    ],

    // ════ CART ════
    'cart' => [
        'added' => 'Added to cart!',
        'removed' => 'Removed from cart!',
        'updated' => 'Cart updated!',
        'empty' => 'Cart is empty!',
        'total' => 'Total',
        'subtotal' => 'Subtotal',
        'checkout' => 'Checkout',
    ],

    // ════ ORDER ════
    'order' => [
        'created' => 'Order placed successfully!',
        'failed' => 'Order failed!',
        'cancelled' => 'Order has been cancelled.',
        'completed' => 'Order completed.',
        'processing' => 'Order is being processed.',
        'shipping' => 'Order is being shipped.',
    ],

    // ════ REVIEW ════
    'review' => [
        'created' => 'Thank you for your review!',
        'failed' => 'Failed to submit review!',
        'pending' => 'Review pending approval.',
    ],
];