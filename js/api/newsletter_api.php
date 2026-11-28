<?php
require_once __DIR__ . '/storage.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    jsonResponse(false, 'Method not allowed.', [], 405);
}

$email = trim($_POST['email'] ?? '');
if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 150) {
    jsonResponse(false, 'Please enter a valid email address.', [], 400);
}

$email = strtolower($email);
$lockPath = getDataDir() . '/subscribers.lock';
$lockHandle = fopen($lockPath, 'c');
if ($lockHandle === false) {
    error_log('Unable to open newsletter subscription lock.');
    jsonResponse(false, 'Subscriptions are temporarily unavailable. Please try again later.', [], 500);
}

if (!flock($lockHandle, LOCK_EX)) {
    fclose($lockHandle);
    error_log('Unable to lock newsletter subscriptions.');
    jsonResponse(false, 'Subscriptions are temporarily unavailable. Please try again later.', [], 500);
}

$subscribers = readJsonStore('subscribers.json');
$alreadySubscribed = false;
foreach ($subscribers as $subscriber) {
    if (strcasecmp($subscriber['email'] ?? '', $email) === 0) {
        $alreadySubscribed = true;
        break;
    }
}

if (!$alreadySubscribed) {
    $subscribers[] = [
        'email' => $email,
        'subscribed_at' => gmdate('c')
    ];
    $saved = writeJsonStore('subscribers.json', $subscribers);
    if (!$saved) {
        flock($lockHandle, LOCK_UN);
        fclose($lockHandle);
        error_log('Unable to save newsletter subscription.');
        jsonResponse(false, 'Your subscription could not be saved. Please try again later.', [], 500);
    }
}

flock($lockHandle, LOCK_UN);
fclose($lockHandle);

$sender = getenv('HELPING_HANDS_FROM_EMAIL') ?: (getenv('BOOKING_FROM_EMAIL') ?: '');
$emailSent = false;
if ($sender !== '' && filter_var($sender, FILTER_VALIDATE_EMAIL)) {
    $subject = 'Welcome to Helping Hands';
    $body = implode("\n", [
        'Hello,',
        '',
        'You are subscribed to email updates from Helping Hands Inc.',
        'We are glad to have you with us.',
        '',
        'Helping Hands Inc.'
    ]);
    $emailSent = mail(
        $email,
        $subject,
        $body,
        'From: ' . $sender . "\r\n" . 'Content-Type: text/plain; charset=UTF-8'
    );
} else {
    error_log('HELPING_HANDS_FROM_EMAIL is missing or invalid; newsletter confirmation email was not sent.');
}

if (!$emailSent) {
    jsonResponse(true, 'You are subscribed, but we could not send the confirmation email. Please try again later or contact us.', [
        'email_sent' => false,
        'already_subscribed' => $alreadySubscribed
    ]);
}

$message = $alreadySubscribed
    ? 'You are already subscribed. We sent a confirmation email.'
    : 'You are subscribed! A confirmation email is on its way.';
jsonResponse(true, $message, [
    'email_sent' => true,
    'already_subscribed' => $alreadySubscribed
]);
