import {
    EmailAuthProvider,
    onAuthStateChanged,
    reauthenticateWithCredential,
    signOut,
    updatePassword,
    updateProfile
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
import {
    collection,
    doc,
    getDoc,
    getDocs,
    query,
    serverTimestamp,
    setDoc,
    updateDoc,
    where
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";
import { auth, db } from "./api/firebase-config.js";

document.addEventListener("DOMContentLoaded", () => {

    const signedOutBox = document.getElementById("profile_signed_out");
    const contentGrid = document.getElementById("profile_content");
    const loginBtn = document.getElementById("profile_login_btn");
    const retryBtn = document.getElementById("profile_retry_btn");
    const errorBox = document.getElementById("profile_error");
    const errorMessage = document.getElementById("profile_error_message");
    const logoutBtn = document.getElementById("logout_btn");
    const loadStatus = document.getElementById("profile_load_status");

    const avatarEl = document.getElementById("profile_avatar");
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
    let profileData = {};

    function setStatus(el, message, type = "") {
        if (!el) return;
        el.textContent = message;
        el.className = "profile-status" + (type ? ` ${type}` : "");
    }

    function getInitials(name, email) {
        const source = (name || email || "?").trim();
        const parts = source.split(/\s+/);
        if (parts.length >= 2) {
            return (parts[0][0] + parts[1][0]).toUpperCase();
        }
        return source.slice(0, 2).toUpperCase();
    }

    function renderInitials(user) {
        avatarEl.textContent = getInitials(user.displayName, user.email);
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
                "Single Parents Support": "img/single_parents_support.png",
                "Educational and Career Support": "img/educational_career_support.png",
                "Health and Wellness Support": "img/health_wellness_support.png",
                "Pre-natal and Postpartum Counselling": "img/prenatal_postpartum_counselling.png"
            };
            const serviceName = String(b.service || "Session Booking");
            const serviceImage = serviceImages[serviceName];
            const meetingType = b.meetingType === "zoom" ? "Online (Zoom)" : "In person";
            const createdAt = b.createdAt?.toDate ? b.createdAt.toDate() : b.createdAt;
            const requestedOn = createdAt
                ? new Date(createdAt).toLocaleDateString()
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
                            ${b.contactEmail ? `<span><strong>Contact:</strong> ${escapeHtml(b.contactEmail)}</span>` : ""}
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

        renderInitials(user);
        displayNameEl.textContent = user.displayName || "Client";
        emailTextEl.textContent = user.email || "";
        const createdAt = formatDate(user.createdAt);
        const lastLoginAt = formatDate(user.lastLoginAt);
        createdEl.textContent = createdAt === "—" ? formatDate(user.createdAtFallback) : createdAt;
        lastLoginEl.textContent = lastLoginAt === "—" ? formatDate(user.lastLoginAtFallback) : lastLoginAt;

        nameInput.value = user.displayName || "";
        emailInput.value = user.email || "";
        phoneInput.value = user.phone || "";

        renderBookings(bookings);
    }

    function formatDate(value) {
        if (!value) return "—";
        const date = value?.toDate ? value.toDate() : new Date(value);
        return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString();
    }

    async function loadProfile(user = auth.currentUser) {
        signedOutBox.hidden = true;
        errorBox.hidden = true;
        contentGrid.hidden = true;
        if (!user) {
            signedOutBox.hidden = false;
            setStatus(loadStatus, "Please log in to view your account.");
            return;
        }

        try {
            const userRef = doc(db, "users", user.uid);
            const userSnapshot = await getDoc(userRef);
            if (!userSnapshot.exists()) {
                profileData = {
                    uid: user.uid,
                    displayName: user.displayName || "",
                    email: user.email || "",
                    phone: "",
                    createdAt: serverTimestamp(),
                    lastLoginAt: serverTimestamp()
                };
                await setDoc(userRef, profileData);
            } else {
                profileData = userSnapshot.data();
            }

            const bookingsSnapshot = await getDocs(query(
                collection(db, "bookings"),
                where("uid", "==", user.uid)
            ));
            const bookings = bookingsSnapshot.docs.map((booking) => ({ id: booking.id, ...booking.data() }));
            populateProfile({
                ...profileData,
                displayName: profileData.displayName || user.displayName || "",
                email: user.email || profileData.email,
                phone: profileData.phone || "",
                createdAtFallback: user.metadata.creationTime,
                lastLoginAtFallback: user.metadata.lastSignInTime
            }, bookings);
            setStatus(loadStatus, "");
        } catch (err) {
            errorBox.hidden = false;
            errorMessage.textContent = err.message || "Unable to load your profile. Check your Firebase rules and try again.";
        }
    }

    loginBtn?.addEventListener("click", () => {
        if (typeof window.openAuthModal === "function") {
            window.openAuthModal("login");
        } else {
            setStatus(loadStatus, "The sign-in form is still loading. Please try again shortly.");
        }
    });

    retryBtn?.addEventListener("click", () => loadProfile());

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
            await signOut(auth);
        } catch (err) {
            setStatus(profileStatus, err.message || "Unable to log out. Please try again.", "error");
        }
    });

    profileForm?.addEventListener("submit", async (e) => {
        e.preventDefault();
        setStatus(profileStatus, "Saving changes...");

        try {
            const user = auth.currentUser;
            const displayName = nameInput.value.trim();
            const phone = phoneInput.value.trim();
            await updateProfile(user, { displayName });
            await updateDoc(doc(db, "users", user.uid), { displayName, phone });
            profileData = { ...profileData, displayName, phone };
            populateProfile({ ...profileData, email: user.email }, []);
            setStatus(profileStatus, "Profile updated.", "success");
        } catch (err) {
            setStatus(profileStatus, err.message || "Could not update your profile.", "error");
        }
    });

    bookingsListEl?.addEventListener("click", async (e) => {
        const btn = e.target.closest("[data-cancel-id]");
        if (!btn) return;

        const bookingId = btn.getAttribute("data-cancel-id");
        setStatus(bookingsStatus, "Cancelling booking...");

        try {
            await updateDoc(doc(db, "bookings", bookingId), { status: "cancelled" });
            setStatus(bookingsStatus, "Booking cancelled.", "success");
            await loadProfile();
        } catch (err) {
            setStatus(bookingsStatus, err.message || "Network error.", "error");
        }
    });

    passwordForm?.addEventListener("submit", async (e) => {
        e.preventDefault();
        setStatus(passwordStatus, "Updating password...");

        try {
            const user = auth.currentUser;
            const credential = EmailAuthProvider.credential(user.email, currentPassInput.value);
            await reauthenticateWithCredential(user, credential);
            await updatePassword(user, newPassInput.value);
            passwordForm.reset();
            setStatus(passwordStatus, "Password updated.", "success");
        } catch (err) {
            setStatus(passwordStatus, err.code === "auth/wrong-password"
                ? "Current password is incorrect."
                : err.message || "Could not update your password.", "error");
        }
    });

    onAuthStateChanged(auth, (user) => loadProfile(user));
});