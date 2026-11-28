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
            const response = await fetch(apiUrl, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                credentials: "same-origin",
                body: JSON.stringify({
                    action: "create_booking",
                    service: selectedService,
                    meeting_type: "zoom",
                    contact_email: contactEmail
                })
            });
            const responseText = await response.text();
            let data;
            try {
                data = JSON.parse(responseText);
            } catch {
                const detail = responseText.trim()
                    ? "The server returned a non-JSON response."
                    : "The server returned an empty response.";
                throw new Error(
                    `${detail} Check that the site is running through a PHP-enabled web server and review its PHP error log. (HTTP ${response.status})`
                );
            }

            if (response.status === 401) {
                setStatus("Please log in before booking. Sign in, then submit your request again.", "error");
                window.openAuthModal?.("login");
                return;
            }
            if (!response.ok || !data.success) {
                throw new Error(data.error || "Could not save your booking. Please try again.");
            }

            if (!data.email_sent) {
                setStatus("Your booking was saved, but we couldn’t send the confirmation email. Please contact us to confirm your booking.", "error");
            } else {
                setStatus("Your online booking is confirmed. A confirmation email was sent; your Zoom link will follow after your session time is arranged.", "success");
            }
            form.reset();
            emailGroup.hidden = false;
            emailInput.required = true;
        } catch (error) {
            setStatus(error.message || "Unable to submit your booking. Please try again.", "error");
        } finally {
            submitButton.disabled = false;
        }
    });
});
