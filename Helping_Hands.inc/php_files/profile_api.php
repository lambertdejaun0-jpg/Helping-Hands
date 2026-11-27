<?php
require_once __DIR__ . '/storage.php';

$requestBody = file_get_contents('php://input');
$jsonInput = json_decode($requestBody, true);
$input = is_array($jsonInput) ? $jsonInput : $_POST;
$action = $_GET['action'] ?? ($input['action'] ?? 'get');

if ($_SERVER['REQUEST_METHOD'] === 'POST' && $action === 'logout') {
    $_SESSION = [];
    session_destroy();
    jsonResponse(true, 'You have been logged out.');
}

$users = [];
$userIndex = -1;
$currentUser = requireAuthenticatedUser($users, $userIndex);

if ($_SERVER['REQUEST_METHOD'] === 'GET' && $action === 'get') {
    $allBookings = readJsonStore('bookings.json');
    $userBookings = array_values(array_filter($allBookings, function ($b) use ($currentUser) {
        return (
            isset($currentUser['id'], $b['user_id'])
            && hash_equals((string) $currentUser['id'], (string) $b['user_id'])
        ) || (
            empty($b['user_id'])
            && strcasecmp($b['user_email'] ?? '', $currentUser['email']) === 0
        );
    }));

    $safeUser = $currentUser;
    unset($safeUser['password_hash']);

    jsonResponse(true, 'Profile loaded.', [
        'user' => $safeUser,
        'bookings' => $userBookings
    ]);
}

if ($_SERVER['REQUEST_METHOD'] === 'POST' && $action === 'create_booking') {
    if (!is_array($jsonInput)) {
        jsonResponse(false, 'Invalid booking request.', [], 400);
    }

    $services = [
        'Single Parents Support',
        'Educational and Career Support',
        'Health and Wellness Support',
        'Pre-natal and Postpartum Counselling'
    ];
    $service = trim($input['service'] ?? '');
    $meetingType = 'zoom';
    $contactEmail = trim($input['contact_email'] ?? '');

    if (!in_array($service, $services, true)) {
        jsonResponse(false, 'Please choose a valid service.', [], 400);
    }
    if (isset($input['meeting_type']) && $input['meeting_type'] !== 'zoom') {
        jsonResponse(false, 'Only online Zoom sessions can be booked.', [], 400);
    }
    if (!filter_var($contactEmail, FILTER_VALIDATE_EMAIL) || strlen($contactEmail) > 150) {
        jsonResponse(false, 'Please enter a valid email address for your booking confirmation.', [], 400);
    }

    $booking = [
        'id' => 'bkg_' . bin2hex(random_bytes(8)),
        'user_id' => (string) ($currentUser['id'] ?? ''),
        'user_email' => $currentUser['email'],
        'service' => $service,
        'meeting_type' => $meetingType,
        'contact_email' => $contactEmail,
        'created_at' => gmdate('c'),
        'status' => 'pending'
    ];

    $bookings = readJsonStore('bookings.json');
    $bookings[] = $booking;
    if (!writeJsonStore('bookings.json', $bookings)) {
        jsonResponse(false, 'Could not save your booking. Please try again later.', [], 500);
    }

    $emailSent = false;
    $sender = getenv('BOOKING_FROM_EMAIL') ?: '';
    if ($sender !== '' && filter_var($sender, FILTER_VALIDATE_EMAIL)) {
        $subject = 'Helping Hands online session booking confirmation';
        $body = implode("\n", [
            'Hello ' . (($currentUser['full_name'] ?? '') ?: 'there') . ',',
            '',
            'Your online session booking request is confirmed.',
            'Service: ' . $service,
            'Session type: Online via Zoom',
            'Booking reference: ' . $booking['id'],
            '',
            'Our team will contact you to arrange your session date and time. Your Zoom meeting link will be sent once the appointment is scheduled.',
            '',
            'Helping Hands Inc.'
        ]);
        $emailSent = mail(
            $contactEmail,
            $subject,
            $body,
            'From: ' . $sender . "\r\n" . 'Content-Type: text/plain; charset=UTF-8'
        );
    } else {
        error_log('BOOKING_FROM_EMAIL is missing or invalid; booking confirmation email was not sent.');
    }

    jsonResponse(true, 'Your booking request was saved.', [
        'booking' => $booking,
        'email_sent' => $emailSent
    ]);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    jsonResponse(false, 'Method not allowed.', [], 405);
}

if ($action === 'update_details') {
    $fullName = trim($input['full_name'] ?? '');
    $email = trim($input['email'] ?? '');
    $phone = trim($input['phone'] ?? '');

    if ($fullName === '' || mb_strlen($fullName) > 100) {
        jsonResponse(false, 'Please enter a valid full name.');
    }
    if (!filter_var($email, FILTER_VALIDATE_EMAIL) || mb_strlen($email) > 150) {
        jsonResponse(false, 'Please enter a valid email address.');
    }
    if (mb_strlen($phone) > 30) {
        jsonResponse(false, 'Phone number is too long.');
    }

    foreach ($users as $i => $u) {
        if ($i !== $userIndex && strcasecmp($u['email'] ?? '', $email) === 0) {
            jsonResponse(false, 'That email address is already in use by another account.');
        }
    }

    $oldEmail = $users[$userIndex]['email'];
    $users[$userIndex]['full_name'] = $fullName;
    $users[$userIndex]['email'] = $email;
    $users[$userIndex]['phone'] = $phone;

    if (!writeJsonStore('users.json', $users)) {
        jsonResponse(false, 'Could not save profile changes.', [], 500);
    }

    if (strcasecmp($oldEmail, $email) !== 0) {
        $_SESSION['user_email'] = $email;
        $bookings = readJsonStore('bookings.json');
        foreach ($bookings as &$b) {
            if (strcasecmp($b['user_email'] ?? '', $oldEmail) === 0) {
                $b['user_email'] = $email;
            }
        }
        unset($b);
        if (!writeJsonStore('bookings.json', $bookings)) {
            jsonResponse(false, 'Profile was saved, but linked bookings could not be updated.', [], 500);
        }
    }

    $safeUser = $users[$userIndex];
    unset($safeUser['password_hash']);
    jsonResponse(true, 'Profile details updated.', ['user' => $safeUser]);
}

if ($action === 'upload_avatar') {
    if (!isset($_FILES['avatar']) || $_FILES['avatar']['error'] !== UPLOAD_ERR_OK) {
        jsonResponse(false, 'Please choose a valid image file to upload.');
    }

    $file = $_FILES['avatar'];
    $maxBytes = 2 * 1024 * 1024;
    if ($file['size'] > $maxBytes) {
        jsonResponse(false, 'Image must be 2 MB or smaller.');
    }

    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $mime = $finfo->file($file['tmp_name']);
    $allowed = [
        'image/jpeg' => 'jpg',
        'image/png'  => 'png',
        'image/webp' => 'webp'
    ];

    if (!isset($allowed[$mime])) {
        jsonResponse(false, 'Only JPG, PNG, and WebP images are allowed.');
    }

    $ext = $allowed[$mime];
    $safeKey = preg_replace('/[^a-zA-Z0-9_-]/', '_', $currentUser['id'] ?? md5($currentUser['email']));
    $fileName = 'avatar_' . $safeKey . '.' . $ext;
    $destPath = getAvatarsDir() . '/' . $fileName;

    foreach ($allowed as $oldExt) {
        $oldCandidate = getAvatarsDir() . '/avatar_' . $safeKey . '.' . $oldExt;
        if (file_exists($oldCandidate) && $oldCandidate !== $destPath) {
            @unlink($oldCandidate);
        }
    }

    if (!move_uploaded_file($file['tmp_name'], $destPath)) {
        jsonResponse(false, 'Failed to save uploaded photo.', [], 500);
    }

    $publicAvatarUrl = '../DB/avatars/' . $fileName . '?v=' . time();
    $users[$userIndex]['avatar'] = $publicAvatarUrl;

    if (!writeJsonStore('users.json', $users)) {
        jsonResponse(false, 'Could not save profile photo.', [], 500);
    }

    jsonResponse(true, 'Profile picture updated.', ['avatar' => $publicAvatarUrl]);
}

if ($action === 'remove_avatar') {
    $safeKey = preg_replace('/[^a-zA-Z0-9_-]/', '_', $currentUser['id'] ?? md5($currentUser['email']));
    foreach (['jpg', 'png', 'webp'] as $ext) {
        $candidate = getAvatarsDir() . '/avatar_' . $safeKey . '.' . $ext;
        if (file_exists($candidate)) {
            @unlink($candidate);
        }
    }

    $users[$userIndex]['avatar'] = '';
    if (!writeJsonStore('users.json', $users)) {
        jsonResponse(false, 'Could not remove profile photo.', [], 500);
    }

    jsonResponse(true, 'Profile picture removed.', ['avatar' => '']);
}

if ($action === 'change_password') {
    $currentPass = $input['current_password'] ?? '';
    $newPass = $input['new_password'] ?? '';

    if (strlen($newPass) < 8) {
        jsonResponse(false, 'New password must be at least 8 characters long.');
    }

    $storedHash = $users[$userIndex]['password_hash'] ?? '';
    if ($storedHash === '' || !password_verify($currentPass, $storedHash)) {
        jsonResponse(false, 'Current password is incorrect.');
    }

    $users[$userIndex]['password_hash'] = password_hash($newPass, PASSWORD_DEFAULT);
    if (!writeJsonStore('users.json', $users)) {
        jsonResponse(false, 'Could not update password.', [], 500);
    }

    jsonResponse(true, 'Password updated successfully.');
}

if ($action === 'cancel_booking') {
    $bookingId = trim($input['booking_id'] ?? '');

    if ($bookingId === '') {
        jsonResponse(false, 'Missing booking ID.');
    }

    $bookings = readJsonStore('bookings.json');
    $found = false;

    foreach ($bookings as &$b) {
        $belongsToUser = (
            isset($currentUser['id'], $b['user_id'])
            && hash_equals((string) $currentUser['id'], (string) $b['user_id'])
        ) || (
            empty($b['user_id'])
            && strcasecmp($b['user_email'] ?? '', $currentUser['email']) === 0
        );
        if (($b['id'] ?? '') === $bookingId && $belongsToUser) {
            $b['status'] = 'cancelled';
            $found = true;
            break;
        }
    }
    unset($b);

    if (!$found) {
        jsonResponse(false, 'Booking not found.', [], 404);
    }

    if (!writeJsonStore('bookings.json', $bookings)) {
        jsonResponse(false, 'Could not cancel booking.', [], 500);
    }

    jsonResponse(true, 'Booking cancelled.');
}

jsonResponse(false, 'Unknown action.', [], 400);