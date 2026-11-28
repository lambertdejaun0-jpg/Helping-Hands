
import {
    createUserWithEmailAndPassword,
    onAuthStateChanged,
    sendPasswordResetEmail,
    signInWithEmailAndPassword,
    signOut,
    updateProfile
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
import { doc, serverTimestamp, setDoc } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";
import { auth, db } from "./api/firebase-config.js";

document.addEventListener("siteComponentsLoaded", () => {
const menuToggle = document.getElementById("menu_open");
const mainNav = document.getElementById("main_navigation");

if (menuToggle && mainNav) {
    menuToggle.addEventListener("click", () => {
        const isOpen = mainNav.classList.toggle("open");

        menuToggle.setAttribute("aria-expanded", String(isOpen));
        menuToggle.setAttribute(
            "aria-label",
            isOpen ? "Close navigation" : "Open navigation"
        );
    });

    mainNav.addEventListener("click", (event) => {
        if (event.target.closest("a")) {
            mainNav.classList.remove("open");
            menuToggle.setAttribute("aria-expanded", "false");
            menuToggle.setAttribute("aria-label", "Open navigation");
        }
    });

    document.addEventListener("click", (event) => {
        if (
            !mainNav.contains(event.target) &&
            !menuToggle.contains(event.target)
        ) {
            mainNav.classList.remove("open");
            menuToggle.setAttribute("aria-expanded", "false");
            menuToggle.setAttribute("aria-label", "Open navigation");
        }
    });
}


const authTrigger = document.getElementById("auth_trigger");
const authModal = document.getElementById("auth_modal");
const closeModal = document.getElementById("close_modal");

const toggleLink = document.getElementById("toggle_auth_mode");
const titleText = document.querySelector(".modal_title");
const authPrompt = document.getElementById("auth_prompt");
const authForm = document.getElementById("email_auth_form");
const passwordInput = document.getElementById("auth_password");
const submitButton = document.querySelector(".submit_btn");
const nameGroup = document.getElementById("auth_name_group");
const nameInput = document.getElementById("auth_name");
const passwordResetButton = document.querySelector("[data-password-reset]");

let isSignUpMode = true;


function setAuthMode(isSignUp) {
    isSignUpMode = isSignUp;

    if (
        !titleText ||
        !authPrompt ||
        !toggleLink ||
        !authForm ||
        !passwordInput ||
        !submitButton
    ) {
        return;
    }

    titleText.textContent = isSignUp ? "Sign Up" : "Log In";
    if (passwordResetButton) passwordResetButton.hidden = isSignUp;

    authPrompt.textContent = isSignUp
        ? "Already have an account?"
        : "New to Helping Hands?";

    toggleLink.textContent = isSignUp ? "Log In" : "Sign Up";

    if (nameGroup && nameInput) {
        nameGroup.hidden = !isSignUp;
        nameInput.required = isSignUp;
    }

    passwordInput.autocomplete = isSignUp
        ? "new-password"
        : "current-password";

    if (isSignUp) {
        passwordInput.minLength = 8;
    } else {
        passwordInput.removeAttribute("minlength");
    }

    submitButton.textContent = isSignUp
        ? "Create Account"
        : "Log In";
}


function openAuthModal(isSignUp) {
    if (!authModal) return;

    setAuthMode(isSignUp);
    authModal.classList.add("show");
    authModal.setAttribute("aria-hidden", "false");
    document.getElementById("auth_email")?.focus();
}

window.openAuthModal = (mode = "signup") => {
    openAuthModal(mode !== "login");
};

if (authForm) {
    authForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        const status = document.getElementById("auth_status");
        const submitLabel = submitButton.textContent;
        const formData = new FormData(authForm);
        const email = String(formData.get("email") || "").trim();
        const password = String(formData.get("password") || "");
        const name = String(formData.get("name") || "").trim();

        if (status) {
            status.textContent = isSignUpMode ? "Creating your account..." : "Signing in...";
            status.className = "profile-status";
        }
        submitButton.disabled = true;

        try {
            if (isSignUpMode) {
                const credential = await createUserWithEmailAndPassword(auth, email, password);
                await updateProfile(credential.user, { displayName: name });
                await setDoc(doc(db, "users", credential.user.uid), {
                    uid: credential.user.uid,
                    displayName: name,
                    email,
                    phone: "",
                    createdAt: serverTimestamp(),
                    lastLoginAt: serverTimestamp()
                });
            } else {
                const credential = await signInWithEmailAndPassword(auth, email, password);
                await setDoc(doc(db, "users", credential.user.uid), {
                    uid: credential.user.uid,
                    email: credential.user.email,
                    lastLoginAt: serverTimestamp()
                }, { merge: true });
            }
            closeAuthModal();
            window.location.reload();
        } catch (error) {
            if (status) {
                const messages = {
                    "auth/email-already-in-use": "An account already exists for this email. Log in instead.",
                    "auth/invalid-credential": "Email or password is incorrect.",
                    "auth/invalid-email": "Enter a valid email address.",
                    "auth/weak-password": "Choose a password with at least 6 characters.",
                    "auth/too-many-requests": "Too many attempts. Please try again later."
                };
                status.textContent = messages[error.code] || error.message || "Unable to connect. Please try again.";
                status.className = "profile-status error";
            }
        } finally {
            submitButton.disabled = false;
            submitButton.textContent = submitLabel;
        }
    });
}


function closeAuthModal() {
    if (!authModal) return;

    authModal.classList.remove("show");
    authModal.setAttribute("aria-hidden", "true");
}


if (authTrigger) {
    authTrigger.addEventListener("click", () => {
        if (auth.currentUser) {
            signOut(auth).then(() => window.location.reload());
        } else {
            openAuthModal(true);
        }
    });
}

onAuthStateChanged(auth, (user) => {
    const triggerLabel = authTrigger?.querySelector("span");
    if (triggerLabel) triggerLabel.textContent = user ? "Log Out" : "Log In / Sign Up";
});

document.getElementById("email_auth_form")?.addEventListener("click", async (event) => {
    const resetButton = event.target.closest("[data-password-reset]");
    if (!resetButton) return;
    event.preventDefault();
    const email = document.getElementById("auth_email")?.value.trim();
    const status = document.getElementById("auth_status");
    if (!email) {
        status.textContent = "Enter your email address first.";
        status.className = "profile-status error";
        return;
    }
    try {
        await sendPasswordResetEmail(auth, email);
        status.textContent = "Password reset email sent.";
        status.className = "profile-status success";
    } catch (error) {
        status.textContent = error.message || "Could not send a password reset email.";
        status.className = "profile-status error";
    }
});


if (closeModal) {
    closeModal.addEventListener("click", closeAuthModal);
}


if (authModal) {
    authModal.addEventListener("click", (event) => {
        if (event.target === authModal) {
            closeAuthModal();
        }
    });
}


if (toggleLink) {
    toggleLink.addEventListener("click", (event) => {
        event.preventDefault();
        setAuthMode(!isSignUpMode);
    });
}


document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
        closeAuthModal();

        if (mainNav && menuToggle) {
            mainNav.classList.remove("open");
            menuToggle.setAttribute("aria-expanded", "false");
            menuToggle.setAttribute("aria-label", "Open navigation");
        }
    }
});
});