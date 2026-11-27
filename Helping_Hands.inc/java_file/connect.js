const componentsDirectory = new URL("../HTML_files/", document.currentScript.src);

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
        document.dispatchEvent(new Event("siteComponentsLoaded"));
    } catch (error) {
        console.error("Unable to load the page header and footer.", error);
    }

});