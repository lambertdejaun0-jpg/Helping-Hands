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

    
///////////////To lazy to make another file rn///////////////////////////////

// 2. Booking Modal & Data Hiding Logic
    const bookingModal = document.getElementById("booking_modal");
    const closeBookingModal = document.getElementById("close_booking_modal");
    const modalServiceTitle = document.getElementById("modal_service_title");
    const slotsGrid = document.getElementById("slots_grid");
    const adminRoleToggle = document.getElementById("admin_role_toggle");

    // Mock Database State for Slots (with hidden client data)
    const mockTimeSlots = [
        { time: "09:00 AM - 10:00 AM", status: "available", client: null },
        { time: "10:30 AM - 11:30 AM", status: "booked", client: "Sarah Jenkins (Private)" },
        { time: "01:00 PM - 02:00 PM", status: "available", client: null },
        { time: "02:30 PM - 03:30 PM", status: "booked", client: "Anonymous User #402" },
        { time: "04:00 PM - 05:00 PM", status: "available", client: null }
    ];

    // Render slots based on Admin role view (Data Hiding implementation)
    const renderSlots = () => {
        if (!slotsGrid) return;
        slotsGrid.innerHTML = "";
        const isAdmin = adminRoleToggle ? adminRoleToggle.checked : false;

        mockTimeSlots.forEach(slot => {
            const slotDiv = document.createElement("div");
            slotDiv.className = `slot-card ${slot.status}`;
            
            if (slot.status === "available") {
                slotDiv.innerHTML = `<strong>${slot.time}</strong><br><span style="color:var(--secondary);">Available</span>`;
                slotDiv.onclick = () => alert(`Booking slot selected: ${slot.time}`);
            } else {
                // Data Hiding: If not admin, mask the client identity completely
                let displayClientText = isAdmin ? `Booked by: ${slot.client}` : `Booked (Unavailable)`;
                slotDiv.innerHTML = `<strong>${slot.time}</strong><br><span class="slot-details">${displayClientText}</span>`;
            }
            slotsGrid.appendChild(slotDiv);
        });
    };

    // Open Modal on "Book Now" click
    document.querySelectorAll(".book-btn").forEach(button => {
        button.addEventListener("click", (e) => {
            const serviceName = e.target.getAttribute("data-service");
            if (modalServiceTitle) modalServiceTitle.textContent = `Book: ${serviceName}`;
            if (bookingModal) bookingModal.classList.add("active");
            renderSlots();
        });
    });

    // Close Modal
    if (closeBookingModal) {
        closeBookingModal.addEventListener("click", () => {
            bookingModal.classList.remove("active");
        });
    }

    if (bookingModal) {
        bookingModal.addEventListener("click", (e) => {
            if (e.target === bookingModal) bookingModal.classList.remove("active");
        });
    }

    // Re-render slots when Admin toggle changes
    if (adminRoleToggle) {
        adminRoleToggle.addEventListener("change", renderSlots);
    }
});