
document.addEventListener("siteComponentsLoaded", () => {
/* =================================
   HEADER NAVIGATION
================================= */

const menuToggle = document.getElementById("menu_open");
const mainNav = document.getElementById("main_navigation");

// Toggle the mobile/tablet navigation menu
if (menuToggle && mainNav) {
    menuToggle.addEventListener("click", () => {
        const isOpen = mainNav.classList.toggle("open");

        menuToggle.setAttribute("aria-expanded", String(isOpen));
        menuToggle.setAttribute(
            "aria-label",
            isOpen ? "Close navigation" : "Open navigation"
        );
    });

    // Close the menu after selecting a link
    mainNav.addEventListener("click", (event) => {
        if (event.target.closest("a")) {
            mainNav.classList.remove("open");
            menuToggle.setAttribute("aria-expanded", "false");
            menuToggle.setAttribute("aria-label", "Open navigation");
        }
    });

    // Close the menu when clicking outside it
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


/* =================================
   LOGIN / SIGNUP MODAL
================================= */

// Get the modal elements from the HTML
const authTrigger = document.getElementById("auth_trigger");
const authModal = document.getElementById("auth_modal");
const closeModal = document.getElementById("close_modal");

const toggleLink = document.getElementById("toggle_auth_mode");
const titleText = document.querySelector(".modal_title");
const authPrompt = document.getElementById("auth_prompt");
const authForm = document.getElementById("email_auth_form");
const passwordInput = document.getElementById("auth_password");
const submitButton = document.querySelector(".submit_btn");

let isSignUpMode = true;


// Switch between signup and login modes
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

    authPrompt.textContent = isSignUp
        ? "Already have an account?"
        : "New to Helping Hands?";

    toggleLink.textContent = isSignUp ? "Log In" : "Sign Up";

    authForm.action = "../php_files/auth_api.php";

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


// Open the login/signup modal
function openAuthModal(isSignUp) {
    if (!authModal) return;

    setAuthMode(isSignUp);
    authModal.classList.add("show");
}

window.openAuthModal = (mode = "signup") => {
    openAuthModal(mode !== "login");
};

if (authForm) {
    authForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        const status = document.getElementById("auth_status");
        const formData = new FormData(authForm);
        const payload = {
            action: isSignUpMode ? "signup" : "login",
            email: formData.get("email"),
            password: formData.get("password")
        };

        if (status) {
            status.textContent = isSignUpMode ? "Creating your account..." : "Signing in...";
            status.className = "profile-status";
        }

        try {
            const response = await fetch("../php_files/auth_api.php", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "same-origin",
                body: JSON.stringify(payload)
            });
            const data = await response.json();
            if (!response.ok || !data.success) {
                throw new Error(data.error || "Authentication failed. Please try again.");
            }
            closeAuthModal();
            window.location.reload();
        } catch (error) {
            if (status) {
                status.textContent = error.message || "Unable to connect. Please try again.";
                status.className = "profile-status error";
            }
        }
    });
}


// Close the login/signup modal
function closeAuthModal() {
    if (!authModal) return;

    authModal.classList.remove("show");
}


// Combined login / signup button
if (authTrigger) {
    authTrigger.addEventListener("click", () => {
        openAuthModal(true);
    });
}


// Close button inside the modal
if (closeModal) {
    closeModal.addEventListener("click", closeAuthModal);
}


// Close the modal when clicking outside its content
if (authModal) {
    authModal.addEventListener("click", (event) => {
        if (event.target === authModal) {
            closeAuthModal();
        }
    });
}


// Switch between login and signup
if (toggleLink) {
    toggleLink.addEventListener("click", (event) => {
        event.preventDefault();
        setAuthMode(!isSignUpMode);
    });
}


/* =================================
   KEYBOARD ACCESSIBILITY
================================= */

// Close the modal and navigation with Escape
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