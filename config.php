<?php
/**
 * Konfigurasi database.
 * Ubah dengan membuat file config.local.php yang me-return array sama.
 * Nilai di config.local.php akan menimpa default di sini.
 */
$cfg = [
  'db_host' => getenv('MYSQL_HOST') ?: 'sql110.infinityfree.com',
  'db_user' => getenv('MYSQL_USER') ?: 'if0_41303755',
  'db_pass' => getenv('MYSQL_PASSWORD') ?: 'UHsxa25iwBVOJ1',
  'db_name' => getenv('MYSQL_DB') ?: 'if0_41303755_XXX',
  'db_port' => intval(getenv('MYSQL_PORT') ?: '3306'),
];
if (file_exists(__DIR__ . '/config.local.php')) {
  $local = include __DIR__ . '/config.local.php';
  if (is_array($local)) $cfg = array_merge($cfg, $local);
}
return $cfg;
