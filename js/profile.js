document.addEventListener("DOMContentLoaded", () => {
    const API_URL = "../php_files/profile_api.php";

    const signedOutBox = document.getElementById("profile_signed_out");
    const contentGrid = document.getElementById("profile_content");
    const loginBtn = document.getElementById("profile_login_btn");
    const retryBtn = document.getElementById("profile_retry_btn");
    const errorBox = document.getElementById("profile_error");
    const errorMessage = document.getElementById("profile_error_message");
    const logoutBtn = document.getElementById("logout_btn");
    const loadStatus = document.getElementById("profile_load_status");

    const avatarEl = document.getElementById("profile_avatar");
    const avatarInput = document.getElementById("avatar_input");
    const uploadAvatarBtn = document.getElementById("upload_avatar_btn");
    const removeAvatarBtn = document.getElementById("remove_avatar_btn");
    const avatarStatus = document.getElementById("avatar_status");

    const displayNameEl = document.getElementById("profile_display_name");
    const emailTextEl = document.getElementById("profile_email_text");
    const createdEl = document.getElementById("profile_created");
    const lastLoginEl = document.getElementById("profile_last_login");

    const profileForm = document.getElementById("profile_form");
    const nameInput = document.getElementById("profile_name");
    const emailInput = document.getElementById("profile_email");
    const phoneInput = document.getElementById("profile_phone");
    const profileStatus = document.getElementById("profile_status");

    const bookingsListEl = document.getElementById("bookings_list");
    const bookingsStatus = document.getElementById("bookings_status");

    const passwordForm = document.getElementById("password_form");
    const resetPasswordBtn = document.getElementById("reset_password_btn");
    const passwordDialog = document.getElementById("password_dialog");
    const closePasswordDialogBtn = document.getElementById("close_password_dialog");
    const currentPassInput = document.getElementById("current_password");
    const newPassInput = document.getElementById("new_password");
    const passwordStatus = document.getElementById("password_status");

    function setStatus(el, message, type = "") {
        if (!el) return;
        el.textContent = message;
        el.className = "profile-status" + (type ? ` ${type}` : "");
    }

    async function requestApi(url, options = {}) {
        const response = await fetch(url, options);
        const responseText = await response.text();
        let data;

        try {
            data = JSON.parse(responseText);
        } catch {
            const detail = responseText.trim()
                ? "The profile server returned a non-JSON response."
                : "The profile server returned an empty response.";
            const hint = response.status === 405
                ? "The web host is rejecting this request method."
                : "Check that the site is running through a PHP-enabled web server.";
            throw new Error(`${detail} ${hint} Review the PHP error log. (HTTP ${response.status})`);
        }

        return { response, data };
    }

    function getInitials(name, email) {
        const source = (name || email || "?").trim();
        const parts = source.split(/\s+/);
        if (parts.length >= 2) {
            return (parts[0][0] + parts[1][0]).toUpperCase();
        }
        return source.slice(0, 2).toUpperCase();
    }

    function renderAvatar(user) {
        if (user.avatar) {
            avatarEl.innerHTML = `<img src="${escapeAttr(user.avatar)}" alt="${escapeAttr(user.full_name || "Profile photo")}" loading="lazy">`;
            removeAvatarBtn.hidden = false;
        } else {
            avatarEl.textContent = getInitials(user.full_name, user.email);
            removeAvatarBtn.hidden = true;
        }
    }

    function escapeHtml(str) {
        const div = document.createElement("div");
        div.textContent = str ?? "";
        return div.innerHTML;
    }

    function escapeAttr(str) {
        return escapeHtml(String(str ?? "")).replace(/"/g, "&quot;");
    }

    function renderBookings(bookings) {
        if (!Array.isArray(bookings) || bookings.length === 0) {
            bookingsListEl.innerHTML = `
                <div class="bookings-empty">
                    <p>You don&rsquo;t have any bookings yet.</p>
                </div>
            `;
            return;
        }

        bookingsListEl.innerHTML = bookings.map((b) => {
            const rawStatus = String(b.status || "pending").toLowerCase();
            const status = ["pending", "upcoming", "completed", "cancelled"].includes(rawStatus)
                ? rawStatus
                : "pending";
            const serviceImages = {
                "Single Parents Support": "../../img/single_parents_support.png",
                "Educational and Career Support": "../../img/educational_career_support.png",
                "Health and Wellness Support": "../../img/health_wellness_support.png",
                "Pre-natal and Postpartum Counselling": "../../img/prenatal_postpartum_counselling.png"
            };
            const serviceName = String(b.service || "Session Booking");
            const serviceImage = serviceImages[serviceName];
            const meetingType = b.meeting_type === "zoom" ? "Online (Zoom)" : "In person";
            const requestedOn = b.created_at
                ? new Date(b.created_at).toLocaleDateString()
                : "—";
            const canCancel = status === "pending" || status === "upcoming";
            return `
                <article class="booking-item" data-booking-id="${escapeAttr(b.id)}">
                    ${serviceImage ? `
                        <div class="booking-image">
                            <img src="${escapeAttr(serviceImage)}" alt="${escapeAttr(serviceName)}" loading="lazy">
                        </div>
                    ` : ""}
                    <div class="booking-body">
                        <div class="booking-top">
                            <span class="booking-title">${escapeHtml(b.service || "Session Booking")}</span>
                            <span class="booking-badge ${escapeAttr(status)}">${escapeHtml(status)}</span>
                        </div>
                        <div class="booking-details">
                            <span><strong>Format:</strong> ${meetingType}</span>
                            <span><strong>Requested:</strong> ${escapeHtml(requestedOn)}</span>
                            ${b.contact_email ? `<span><strong>Contact:</strong> ${escapeHtml(b.contact_email)}</span>` : ""}
                        </div>
                    </div>
                    ${canCancel ? `
                        <div class="booking-actions">
                            <button type="button" class="booking-cancel-btn" data-cancel-id="${escapeAttr(b.id)}">Cancel</button>
                        </div>
                    ` : ""}
                </article>
            `;
        }).join("");
    }

    function populateProfile(user, bookings) {
        signedOutBox.hidden = true;
        errorBox.hidden = true;
        contentGrid.hidden = false;

        renderAvatar(user);
        displayNameEl.textContent = user.full_name || "Client";
        emailTextEl.textContent = user.email || "";
        createdEl.textContent = user.created_at || "—";
        lastLoginEl.textContent = user.last_login || "—";

        nameInput.value = user.full_name || "";
        emailInput.value = user.email || "";
        phoneInput.value = user.phone || "";

        renderBookings(bookings);
    }

    async function loadProfile() {
        signedOutBox.hidden = true;
        errorBox.hidden = true;
        contentGrid.hidden = true;
        try {
            const { response: res, data } = await requestApi(`${API_URL}?action=get`, {
                credentials: "same-origin"
            });
            if (res.status === 401) {
                signedOutBox.hidden = false;
                setStatus(loadStatus, "Please log in to view your account.", "");
                return;
            }
            if (!res.ok || !data.success) {
                throw new Error(data.error || "Could not load your profile.");
            }
            populateProfile(data.user, data.bookings || []);
            setStatus(loadStatus, "");
        } catch (err) {
            errorBox.hidden = false;
            errorMessage.textContent = err.message || "Unable to load your profile. Please try again.";
        }
    }

    loginBtn?.addEventListener("click", () => {
        if (typeof window.openAuthModal === "function") {
            window.openAuthModal("login");
        } else {
            setStatus(loadStatus, "The sign-in form is still loading. Please try again shortly.");
        }
    });

    retryBtn?.addEventListener("click", loadProfile);

    resetPasswordBtn?.addEventListener("click", () => {
        passwordForm.reset();
        setStatus(passwordStatus, "");
        passwordDialog.showModal();
        currentPassInput.focus();
    });

    closePasswordDialogBtn?.addEventListener("click", () => passwordDialog.close());

    passwordDialog?.addEventListener("click", (event) => {
        if (event.target === passwordDialog) passwordDialog.close();
    });

    logoutBtn?.addEventListener("click", async () => {
        try {
            const { response: res, data } = await requestApi(API_URL, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "same-origin",
                body: JSON.stringify({ action: "logout" })
            });
            if (!res.ok || !data.success) {
                throw new Error(data.error || "Could not log out.");
            }
            window.location.reload();
        } catch (err) {
            setStatus(profileStatus, err.message || "Unable to log out. Please try again.", "error");
        }
    });

    uploadAvatarBtn?.addEventListener("click", () => avatarInput.click());

    avatarInput?.addEventListener("change", async () => {
        const file = avatarInput.files?.[0];
        if (!file) return;

        setStatus(avatarStatus, "Uploading photo...");
        const formData = new FormData();
        formData.append("action", "upload_avatar");
        formData.append("avatar", file);

        try {
            const { response: res, data } = await requestApi(API_URL, {
                method: "POST",
                body: formData,
                credentials: "same-origin"
            });
            if (!res.ok || !data.success) {
                setStatus(avatarStatus, data.error || "Upload failed.", "error");
                return;
            }
            renderAvatar({ avatar: data.avatar, full_name: nameInput.value, email: emailInput.value });
            setStatus(avatarStatus, data.message, "success");
        } catch (err) {
            setStatus(avatarStatus, err.message || "Network error while uploading.", "error");
        } finally {
            avatarInput.value = "";
        }
    });

    removeAvatarBtn?.addEventListener("click", async () => {
        setStatus(avatarStatus, "Removing photo...");
        const formData = new FormData();
        formData.append("action", "remove_avatar");

        try {
            const { response: res, data } = await requestApi(API_URL, {
                method: "POST",
                body: formData,
                credentials: "same-origin"
            });
            if (!res.ok || !data.success) {
                setStatus(avatarStatus, data.error || "Could not remove photo.", "error");
                return;
            }
            renderAvatar({ avatar: "", full_name: nameInput.value, email: emailInput.value });
            setStatus(avatarStatus, data.message, "success");
        } catch (err) {
            setStatus(avatarStatus, err.message || "Network error.", "error");
        }
    });

    profileForm?.addEventListener("submit", async (e) => {
        e.preventDefault();
        setStatus(profileStatus, "Saving changes...");

        try {
            const { response: res, data } = await requestApi(API_URL, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "same-origin",
                body: JSON.stringify({
                    action: "update_details",
                    full_name: nameInput.value.trim(),
                    email: emailInput.value.trim(),
                    phone: phoneInput.value.trim()
                })
            });
            if (!res.ok || !data.success) {
                setStatus(profileStatus, data.error || "Could not update profile.", "error");
                return;
            }
            populateProfile(data.user, []);
            await loadProfile();
            setStatus(profileStatus, data.message, "success");
        } catch (err) {
            setStatus(profileStatus, err.message || "Network error while saving.", "error");
        }
    });

    bookingsListEl?.addEventListener("click", async (e) => {
        const btn = e.target.closest("[data-cancel-id]");
        if (!btn) return;

        const bookingId = btn.getAttribute("data-cancel-id");
        setStatus(bookingsStatus, "Cancelling booking...");

        try {
            const { response: res, data } = await requestApi(API_URL, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "same-origin",
                body: JSON.stringify({
                    action: "cancel_booking",
                    booking_id: bookingId
                })
            });
            if (!res.ok || !data.success) {
                setStatus(bookingsStatus, data.error || "Could not cancel booking.", "error");
                return;
            }
            setStatus(bookingsStatus, data.message, "success");
            loadProfile();
        } catch (err) {
            setStatus(bookingsStatus, err.message || "Network error.", "error");
        }
    });

    passwordForm?.addEventListener("submit", async (e) => {
        e.preventDefault();
        setStatus(passwordStatus, "Updating password...");

        try {
            const { response: res, data } = await requestApi(API_URL, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "same-origin",
                body: JSON.stringify({
                    action: "change_password",
                    current_password: currentPassInput.value,
                    new_password: newPassInput.value
                })
            });
            if (!res.ok || !data.success) {
                setStatus(passwordStatus, data.error || "Could not update password.", "error");
                return;
            }
            passwordForm.reset();
            setStatus(passwordStatus, data.message, "success");
        } catch (err) {
            setStatus(passwordStatus, err.message || "Network error.", "error");
        }
    });

    loadProfile();
});