document.addEventListener("DOMContentLoaded", () => {
    const apiUrl = "../php_files/profile_api.php";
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
            emailGroup.hidden = true;
            emailInput.required = false;
            setStatus("");
            modal.classList.add("active");
            modal.setAttribute("aria-hidden", "false");
            modal.querySelector('input[name="meeting_type"]')?.focus();
        });
    });

    form.querySelectorAll('input[name="meeting_type"]').forEach((input) => {
        input.addEventListener("change", () => {
            const needsEmail = form.querySelector('input[name="meeting_type"]:checked')?.value === "zoom";
            emailGroup.hidden = !needsEmail;
            emailInput.required = needsEmail;
            if (needsEmail) emailInput.focus();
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

        const meetingType = form.querySelector('input[name="meeting_type"]:checked')?.value;
        if (!meetingType) {
            setStatus("Choose online via Zoom or in person.", "error");
            return;
        }

        submitButton.disabled = true;
        setStatus("Saving your booking request...");

        try {
            const response = await fetch(apiUrl, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "same-origin",
                body: JSON.stringify({
                    action: "create_booking",
                    service: selectedService,
                    meeting_type: meetingType,
                    contact_email: meetingType === "zoom" ? emailInput.value.trim() : ""
                })
            });
            const data = await response.json();

            if (response.status === 401) {
                setStatus("Please log in before booking. Sign in, then submit your request again.", "error");
                window.openAuthModal?.("login");
                return;
            }
            if (!response.ok || !data.success) {
                throw new Error(data.error || "Could not save your booking. Please try again.");
            }

            if (meetingType === "zoom" && !data.email_sent) {
                setStatus("Your booking request was saved, but the sample email could not be sent. Please contact us to confirm your email.", "error");
            } else if (meetingType === "zoom") {
                setStatus("Your booking request was saved and a sample confirmation email was sent. Your Zoom link will follow after the session is scheduled.", "success");
            } else {
                setStatus("Your in-person booking request was saved. We will contact you to arrange a time.", "success");
            }
            form.reset();
            emailGroup.hidden = true;
            emailInput.required = false;
        } catch (error) {
            setStatus(error.message || "Unable to submit your booking. Please try again.", "error");
        } finally {
            submitButton.disabled = false;
        }
    });
});
