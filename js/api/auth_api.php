<?php
require_once __DIR__ . '/storage.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    jsonResponse(false, 'Method not allowed.', [], 405);
}

$input = json_decode(file_get_contents('php://input'), true);
if (!is_array($input)) {
    jsonResponse(false, 'Invalid request.', [], 400);
}

$action = $input['action'] ?? '';
$email = trim($input['email'] ?? '');
$password = $input['password'] ?? '';

if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 150) {
    jsonResponse(false, 'Please enter a valid email address.');
}
if (!is_string($password) || $password === '') {
    jsonResponse(false, 'Please enter your password.');
}

$users = readJsonStore('users.json');

if ($action === 'signup') {
    if (strlen($password) < 8) {
        jsonResponse(false, 'Password must be at least 8 characters long.');
    }

    foreach ($users as $user) {
        if (strcasecmp($user['email'] ?? '', $email) === 0) {
            jsonResponse(false, 'An account already exists for that email address.');
        }
    }

    $now = gmdate('c');
    $user = [
        'id' => bin2hex(random_bytes(16)),
        'full_name' => strstr($email, '@', true) ?: $email,
        'email' => $email,
        'phone' => '',
        'avatar' => '',
        'password_hash' => password_hash($password, PASSWORD_DEFAULT),
        'created_at' => $now,
        'last_login' => $now
    ];
    $users[] = $user;

    if (!writeJsonStore('users.json', $users)) {
        jsonResponse(false, 'Could not create your account. Please try again later.', [], 500);
    }

    session_regenerate_id(true);
    $_SESSION['user_email'] = $email;
    jsonResponse(true, 'Account created successfully.');
}

if ($action === 'login') {
    foreach ($users as $index => $user) {
        if (
            strcasecmp($user['email'] ?? '', $email) === 0
            && password_verify($password, $user['password_hash'] ?? '')
        ) {
            $users[$index]['last_login'] = gmdate('c');
            if (!writeJsonStore('users.json', $users)) {
                jsonResponse(false, 'Could not update your login record.', [], 500);
            }

            session_regenerate_id(true);
            $_SESSION['user_email'] = $user['email'];
            jsonResponse(true, 'You are now logged in.');
        }
    }

    jsonResponse(false, 'Email or password is incorrect.', [], 401);
}

jsonResponse(false, 'Unknown action.', [], 400);
