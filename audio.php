<?php
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }
$method = $_SERVER['REQUEST_METHOD'];
$id = isset($_GET['id']) ? $_GET['id'] : '';
if ($id === '') { header('Content-Type: application/json'); http_response_code(400); echo json_encode(['error'=>'missing_id']); exit; }
$cfg = include __DIR__ . '/config.php';
$mysqli = @new mysqli($cfg['db_host'], $cfg['db_user'], $cfg['db_pass'], $cfg['db_name'], $cfg['db_port']);
if ($mysqli->connect_errno) { header('Content-Type: application/json'); http_response_code(500); echo json_encode(['error'=>'db_connect','detail'=>$mysqli->connect_error]); exit; }
@$mysqli->query("CREATE TABLE IF NOT EXISTS audio (id VARCHAR(64) PRIMARY KEY, name VARCHAR(255), mime VARCHAR(100), data LONGBLOB NOT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)");
if ($method === 'POST') {
  if (!isset($_FILES['file'])) { header('Content-Type: application/json'); http_response_code(400); echo json_encode(['error'=>'no_file']); exit; }
  $file = $_FILES['file'];
  $name = isset($_POST['name']) && $_POST['name'] !== '' ? $_POST['name'] : ($file['name'] ?? $id);
  $mime = isset($file['type']) ? $file['type'] : 'application/octet-stream';
  $data = file_get_contents($file['tmp_name']);
  $stmt = $mysqli->prepare("INSERT INTO audio (id,name,mime,data) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE name=VALUES(name), mime=VALUES(mime), data=VALUES(data), created_at=CURRENT_TIMESTAMP");
  $tmp = null;
  $stmt->bind_param('sssb', $id, $name, $mime, $tmp);
  $stmt->send_long_data(3, $data);
  $ok = $stmt->execute();
  if (!$ok) { header('Content-Type: application/json'); http_response_code(500); echo json_encode(['error'=>'db_error','sqlstate'=>$stmt->sqlstate,'message'=>$stmt->error]); exit; }
  header('Content-Type: application/json'); echo json_encode(['ok'=>true,'id'=>$id]); exit;
}
if ($method === 'GET') {
  $stmt = $mysqli->prepare("SELECT name,mime,data FROM audio WHERE id=?");
  $stmt->bind_param('s', $id);
  $stmt->execute();
  $res = $stmt->get_result();
  $row = $res->fetch_assoc();
  if (!$row) { http_response_code(404); exit; }
  header('Content-Type: '.($row['mime'] ?: 'application/octet-stream'));
  header('Content-Disposition: inline; filename="'.($row['name'] ?: $id).'"');
  echo $row['data']; exit;
}
if ($method === 'DELETE') {
  $stmt = $mysqli->prepare("DELETE FROM audio WHERE id=?");
  $stmt->bind_param('s', $id);
  $stmt->execute();
  header('Content-Type: application/json'); echo json_encode(['ok'=>true]); exit;
}
header('Content-Type: application/json'); http_response_code(405); echo json_encode(['error'=>'method_not_allowed']);
