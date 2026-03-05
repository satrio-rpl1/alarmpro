# Alarm App (PHP + Apache)

Simple alarm web app with custom audio upload.

## Features
- Create alarms for specific times and days
- Upload custom audio (stored in MySQL as BLOB)
- Service Worker for notifications

## Deploy to Railway
- This repo includes a Dockerfile to run PHP + Apache.
- Steps:
  - Create a new Railway project and select “Deploy from Repo”.
  - Railway will detect Dockerfile and build automatically.
  - Set environment variables in the service:
    - MYSQL_HOST
    - MYSQL_PORT (3306)
    - MYSQL_USER
    - MYSQL_PASSWORD
    - MYSQL_DB
  - After deploy, open the public URL. The API endpoints will be:
    - POST/GET/DELETE: https://your-app/audio/{id}

### Notes
- Ensure your MySQL instance is reachable from Railway (use Railway MySQL plugin or a cloud provider).
- Upload limit is 20MB (configurable via audio/.htaccess or uploads.ini).
- UI paths and Service Worker are relative, so the app works on root or subfolder.

## Development
- Open index.php locally with Apache (XAMPP).
- Audio API path is relative: /audio/{id}
- Database config is read from config.php; you can override by adding config.local.php.
