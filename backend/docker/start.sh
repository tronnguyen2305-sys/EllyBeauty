#!/usr/bin/env bash

set -e

RENDER_PORT="${PORT:-10000}"

sed -i "s/Listen 80/Listen ${RENDER_PORT}/" /etc/apache2/ports.conf

sed -i \
    "s/<VirtualHost \*:80>/<VirtualHost *:${RENDER_PORT}>/" \
    /etc/apache2/sites-available/000-default.conf

php artisan storage:link || true
php artisan config:clear
php artisan cache:clear || true
php artisan config:cache

chown -R www-data:www-data storage bootstrap/cache

exec apache2-foreground