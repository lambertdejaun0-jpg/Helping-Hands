import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-auth.js";
import { addDoc, collection, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";
import { auth, db } from "./api/firebase-config.js";

document.addEventListener("DOMContentLoaded", () => {
    const modal = document.getElementById("booking_modal");
    const closeButton = document.getElementById("close_booking_modal");
    const title = document.getElementById("modal_service_title");
    const description = document.getElementById("modal_service_description");
    const form = document.getElementById("booking_form");
    const emailGroup = document.getElementById("zoom_email_group");
    const emailInput = document.getElementById("zoom_email");
    const status = document.getElementById("booking_status");
    const submitButton = form?.querySelector('[type="submit"]');
    let selectedService = "";

    if (!modal || !form || !emailGroup || !emailInput || !status || !submitButton) {
        return;
    }

    const setStatus = (message, type = "") => {
        status.textContent = message;
        status.className = `profile-status${type ? ` ${type}` : ""}`;
    };

    const closeModal = () => {
        modal.classList.remove("active");
        modal.setAttribute("aria-hidden", "true");
    };

    document.querySelectorAll(".book-btn[data-service]").forEach((button) => {
        button.addEventListener("click", () => {
            const card = button.closest(".service-card");
            selectedService = button.dataset.service || "";
            title.textContent = `Book: ${selectedService}`;
            description.textContent = card?.querySelector(".service-desc")?.textContent.trim() || "";
            form.reset();
            emailGroup.hidden = false;
            emailInput.required = true;
            setStatus("");
            modal.classList.add("active");
            modal.setAttribute("aria-hidden", "false");
            emailInput.focus();
        });
    });

    closeButton?.addEventListener("click", closeModal);
    modal.addEventListener("click", (event) => {
        if (event.target === modal) closeModal();
    });
    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && modal.classList.contains("active")) closeModal();
    });

    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (!selectedService) {
            setStatus("Choose a service before submitting.", "error");
            return;
        }

        const contactEmail = emailInput.value.trim();
        if (!emailInput.validity.valid || !contactEmail) {
            emailInput.reportValidity();
            return;
        }

        submitButton.disabled = true;
        setStatus("Saving your booking request...");

        try {
            await auth.authStateReady();
            const user = auth.currentUser;
            if (!user) {
                setStatus("Please log in before booking. Sign in, then submit your request again.", "error");
                window.openAuthModal?.("login");
                return;
            }

            await addDoc(collection(db, "bookings"), {
                uid: user.uid,
                userEmail: user.email,
                service: selectedService,
                meetingType: "zoom",
                contactEmail,
                status: "pending",
                createdAt: serverTimestamp()
            });
            setStatus("Your booking request is saved. We’ll contact you by email to arrange a time.", "success");
            form.reset();
            emailGroup.hidden = false;
            emailInput.required = true;
        } catch (error) {
            setStatus(error.message || "Unable to save your booking. Check your Firebase rules and try again.", "error");
        } finally {
            submitButton.disabled = false;
        }
    });
});
