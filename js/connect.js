const componentsDirectory = new URL("components/", document.currentScript.src);
const apiDirectory = new URL("api/", document.currentScript.src);

document.addEventListener("DOMContentLoaded", async () => {
    const loadComponent = async (file, placeholderId) => {
        const placeholder = document.getElementById(placeholderId);
        if (!placeholder) {
            throw new Error(`Missing page placeholder: #${placeholderId}`);
        }

        const componentUrl = new URL(file, componentsDirectory);
        const response = await fetch(componentUrl);
        if (!response.ok) {
            throw new Error(`Failed to load ${componentUrl}: ${response.status} ${response.statusText}`);
        }

        placeholder.innerHTML = await response.text();
    };

    try {
        await Promise.all([
            loadComponent("header.html", "header_placeholder"),
            loadComponent("footer.html", "footer_placeholder")
        ]);
        setupNewsletterForm();
        document.dispatchEvent(new Event("siteComponentsLoaded"));
    } catch (error) {
        console.error("Unable to load the page header and footer.", error);
    }

});

function setupNewsletterForm() {
    const form = document.querySelector(".subscribe-form");
    const status = document.querySelector(".subscribe-status");
    if (!form || !status) {
        return;
    }

    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        const submitButton = form.querySelector('button[type="submit"]');
        if (!(submitButton instanceof HTMLButtonElement)) {
            return;
        }

        status.textContent = "";
        submitButton.disabled = true;

        try {
            const response = await fetch(new URL("newsletter_api.php", apiDirectory), {
                method: "POST",
                headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
                body: new URLSearchParams(new FormData(form)),
                credentials: "same-origin"
            });
            const responseText = await response.text();
            if (response.status === 405) {
                throw new Error("The server is blocking newsletter requests. Please contact the site administrator.");
            }

            let result;
            try {
                result = JSON.parse(responseText);
            } catch {
                throw new Error("The server returned an invalid response. Please try again later.");
            }

            if (!response.ok || !result.success) {
                throw new Error(result.error || "Subscription failed. Please try again later.");
            }

            status.textContent = result.message;
            if (result.email_sent) {
                form.reset();
            }
        } catch (error) {
            status.textContent = error instanceof Error
                ? error.message
                : "Subscription failed. Please try again later.";
        } finally {
            submitButton.disabled = false;
        }
    });
}
