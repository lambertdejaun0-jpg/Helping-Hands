<?php
// PHP/storage.php

if (session_status() === PHP_SESSION_NONE) {
    session_start();
}

function getDataDir() {
    $dir = __DIR__ . '/../DB';
    if (!is_dir($dir) && !mkdir($dir, 0755, true) && !is_dir($dir)) {
        error_log('Unable to create the Helping Hands database directory.');
        jsonResponse(false, 'The database is unavailable.', [], 500);
    }
    return $dir;
}

function getAvatarsDir() {
    $dir = getDataDir() . '/avatars';
    if (!is_dir($dir) && !mkdir($dir, 0755, true) && !is_dir($dir)) {
        error_log('Unable to create the Helping Hands avatar directory.');
        jsonResponse(false, 'Profile photo storage is unavailable.', [], 500);
    }
    return $dir;
}

function readJsonStore($filename) {
    if (basename($filename) !== $filename) {
        throw new InvalidArgumentException('Invalid storage filename.');
    }

    $path = getDataDir() . '/' . $filename;

    if (!file_exists($path)) {
        if (file_put_contents($path, '[]', LOCK_EX) === false) {
            error_log('Unable to initialize JSON store: ' . $filename);
            jsonResponse(false, 'The database is unavailable.', [], 500);
        }
        return [];
    }

    $handle = fopen($path, 'r');
    if (!$handle) {
        error_log('Unable to open JSON store: ' . $filename);
        jsonResponse(false, 'The database is unavailable.', [], 500);
    }

    if (!flock($handle, LOCK_SH)) {
        fclose($handle);
        error_log('Unable to lock JSON store: ' . $filename);
        jsonResponse(false, 'The database is unavailable.', [], 500);
    }
    $raw = stream_get_contents($handle);
    flock($handle, LOCK_UN);
    fclose($handle);

    $decoded = json_decode($raw, true);
    if (json_last_error() !== JSON_ERROR_NONE || !is_array($decoded)) {
        error_log('Invalid JSON in store: ' . $filename);
        jsonResponse(false, 'The database contains invalid data.', [], 500);
    }
    return $decoded;
}

function writeJsonStore($filename, array $data) {
    if (basename($filename) !== $filename) {
        throw new InvalidArgumentException('Invalid storage filename.');
    }

    $encoded = json_encode($data, JSON_PRETTY_PRINT | JSON_INVALID_UTF8_SUBSTITUTE);
    if ($encoded === false) {
        error_log('Unable to encode JSON store: ' . $filename);
        return false;
    }

    $path = getDataDir() . '/' . $filename;
    $handle = fopen($path, 'c+');
    if (!$handle) {
        return false;
    }

    // Exclusive lock prevents two requests from corrupting the JSON file at once
    if (!flock($handle, LOCK_EX)) {
        fclose($handle);
        return false;
    }

    ftruncate($handle, 0);
    rewind($handle);
    $written = fwrite($handle, $encoded);
    fflush($handle);
    flock($handle, LOCK_UN);
    fclose($handle);

    return $written === strlen($encoded);
}

function jsonResponse($success, $message = '', $extra = [], $statusCode = 200) {
    http_response_code($statusCode);
    header('Content-Type: application/json');
    echo json_encode(array_merge([
        'success' => $success,
        'message' => $success ? $message : '',
        'error' => $success ? '' : $message
    ], $extra));
    exit;
}

function requireAuthenticatedUser(&$users, &$userIndex) {
    $email = $_SESSION['user_email'] ?? '';
    if ($email === '') {
        jsonResponse(false, 'You must be logged in.', [], 401);
    }

    $users = readJsonStore('users.json');
    foreach ($users as $idx => $u) {
        if (strcasecmp($u['email'] ?? '', $email) === 0) {
            if (empty($u['id'])) {
                $u['id'] = bin2hex(random_bytes(16));
                $users[$idx] = $u;
                if (!writeJsonStore('users.json', $users)) {
                    jsonResponse(false, 'Could not load your account.', [], 500);
                }
            }
            $userIndex = $idx;
            return $u;
        }
    }

    jsonResponse(false, 'Account not found.', [], 404);
}