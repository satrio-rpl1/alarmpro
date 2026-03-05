FROM php:8.2-apache

# Enable Apache rewrite and allow .htaccess overrides
RUN a2enmod rewrite && sed -ri 's/AllowOverride None/AllowOverride All/g' /etc/apache2/apache2.conf

# Copy app files
COPY . /var/www/html
WORKDIR /var/www/html

# Optional: configure PHP upload limits (kept small for safety; .htaccess can override)
RUN { \
  echo 'file_uploads = On'; \
  echo 'upload_max_filesize = 20M'; \
  echo 'post_max_size = 21M'; \
} > /usr/local/etc/php/conf.d/uploads.ini

EXPOSE 80
CMD ["apache2-foreground"]
