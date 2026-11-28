import { addDoc, collection, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.5/firebase-firestore.js";
import { db } from "./api/firebase-config.js";

const componentsDirectory = new URL("components/", import.meta.url);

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
            const emailInput = form.querySelector('input[type="email"]');
            const email = emailInput?.value.trim().toLowerCase();
            if (!email) throw new Error("Enter a valid email address.");
            await addDoc(collection(db, "newsletterSubscribers"), {
                email,
                subscribedAt: serverTimestamp()
            });
            status.textContent = "Thanks for subscribing.";
            form.reset();
        } catch (error) {
            status.textContent = error instanceof Error
                ? error.message
                : "Subscription failed. Please try again later.";
        } finally {
            submitButton.disabled = false;
        }
    });
}
