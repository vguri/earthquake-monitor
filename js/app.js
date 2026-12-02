/* BEGIN Vesa Sylqa. */
let allEvents = [];
let map;
let markerLayer;
let markersById = {};
let currentPage = 1;
let pageSize = 25;
let tableEvents = [];
const refreshInterval = 300000;

function getSeverity(magnitude) {
    if (magnitude >= 6) {
        return "severe";
    } else if (magnitude >= 4) {
        return "moderate";
    } else {
        return "mild";
    }
}

function getSeverityColor(magnitude) {
    let severity = getSeverity(magnitude);
    if (severity === "severe") {
        return "#e00000";
    } else if (severity === "moderate") {
        return "#e8743b";
    } else {
        return "#e3b341";
    }
}

function getSeverityLabel(magnitude) {
    let severity = getSeverity(magnitude);
    return severity.charAt(0).toUpperCase() + severity.slice(1);
}

function createSeverityBadge(magnitude) {
    let badge = document.createElement("span");
    badge.className = "badge severity-" + getSeverity(magnitude);
    badge.textContent = getSeverityLabel(magnitude);
    return badge;
}

function getFeltText(felt) {
    if (felt === 1) {
        return "Felt by 1 person";
    }
    return "Felt by " + felt.toLocaleString("en-GB") + " people";
}

function createExtraInfo(event) {
    let parts = [];
    if (event.felt > 0) {
        parts.push(getFeltText(event.felt));
    }
    if (event.tsunami === 1) {
        parts.push("Tsunami info issued");
    }
    let info = document.createElement("div");
    info.className = "extra-info";
    info.textContent = parts.join(" · ");
    return info;
}

function isFeltEnough(event) {
    let feltOnly = document.getElementById("felt-only").checked;
    return !feltOnly || event.felt > 0;
}

function formatTime(timestamp) {
    let date = new Date(timestamp);
    return date.toLocaleString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });
}

function formatTimeAgo(timestamp) {
    let minutes = Math.floor((Date.now() - timestamp) / 60000);
    if (minutes < 60) {
        return minutes + " minutes ago";
    }
    let hours = Math.floor(minutes / 60);
    if (hours < 24) {
        return hours + " hours ago";
    }
    return Math.floor(hours / 24) + " days ago";
}

function formatDepth(depth) {
    return depth.toFixed(1) + " km";
}

function formatMagnitude(magnitude) {
    return magnitude.toFixed(1);
}

function formatCoordinates(latitude, longitude) {
    let latitudeText = Math.abs(latitude).toFixed(3) + (latitude >= 0 ? "° N" : "° S");
    let longitudeText = Math.abs(longitude).toFixed(3) + (longitude >= 0 ? "° E" : "° W");
    return latitudeText + ", " + longitudeText;
}

function getDistanceKm(latitude1, longitude1, latitude2, longitude2) {
    let toRadians = Math.PI / 180;
    let latitudeChange = (latitude2 - latitude1) * toRadians;
    let longitudeChange = (longitude2 - longitude1) * toRadians;
    let a = Math.sin(latitudeChange / 2) ** 2 + Math.cos(latitude1 * toRadians) * Math.cos(latitude2 * toRadians) * Math.sin(longitudeChange / 2) ** 2;
    return Math.round(6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function formatDistance(kilometres) {
    return kilometres.toLocaleString("en-GB") + " km";
}

function formatCountdown(totalSeconds) {
    let minutes = Math.floor(totalSeconds / 60);
    let seconds = totalSeconds % 60;
    let secondsText = seconds < 10 ? "0" + seconds : seconds;
    return minutes + ":" + secondsText;
}

function applyTheme(theme) {
    document.documentElement.setAttribute("data-bs-theme", theme);
    let isDark = theme === "dark";
    document.getElementById("theme-icon").className = isDark ? "bi bi-sun" : "bi bi-moon-stars";
    let button = document.getElementById("theme-toggle");
    button.title = isDark ? "Switch to light theme" : "Switch to dark theme";
    button.setAttribute("aria-label", button.title);
    localStorage.setItem("theme", theme);
}

function toggleTheme() {
    let current = document.documentElement.getAttribute("data-bs-theme");
    applyTheme(current === "dark" ? "light" : "dark");
}

function loadSavedTheme() {
    let saved = localStorage.getItem("theme");
    applyTheme(saved === "dark" ? "dark" : "light");
}

function setupNavLinks() {
    document.querySelectorAll("#main-nav .nav-link").forEach(function (link) {
        link.addEventListener("click", function () {
            let menu = document.getElementById("main-nav");
            let toggler = document.querySelector(".navbar-toggler");
            menu.classList.remove("show");
            toggler.classList.add("collapsed");
            toggler.setAttribute("aria-expanded", "false");
        });
    });
}

function showMessage(text, type) {
    let box = document.getElementById("message-box");
    box.className = "alert alert-" + type;
    box.textContent = text;
}

function hideMessage() {
    let box = document.getElementById("message-box");
    box.className = "alert d-none";
    box.textContent = "";
}
/* END Vesa Sylqa. */
/* BEGIN Jetik Gjonbalaj. */
let knownEventIds = {};
let newEventIds = {};
let newEventCount = 0;
let lastFeedUrl = "";
let nextRefreshTime = 0;
let countdownTimer = null;

function createCell(text) {
    let cell = document.createElement("td");
    cell.textContent = text;
    return cell;
}

function createTableRow(event) {
    let row = document.createElement("tr");
    let magnitudeCell = document.createElement("td");
    magnitudeCell.textContent = formatMagnitude(event.magnitude) + " ";
    magnitudeCell.appendChild(createSeverityBadge(event.magnitude));
    if (newEventIds[event.id]) {
        row.className = "new-row";
        let newBadge = document.createElement("span");
        newBadge.className = "badge badge-new";
        newBadge.textContent = "NEW";
        magnitudeCell.appendChild(newBadge);
    }
    row.appendChild(magnitudeCell);
    let placeCell = createCell(event.place);
    placeCell.appendChild(createExtraInfo(event));
    row.appendChild(placeCell);
    row.appendChild(createCell(formatDepth(event.depth)));
    row.appendChild(createCell(formatTime(event.time)));
    let coordinatesCell = createCell(formatCoordinates(event.latitude, event.longitude));
    coordinatesCell.className = "d-none d-md-table-cell";
    row.appendChild(coordinatesCell);
    row.addEventListener("click", function () {
        selectEvent(event);
    });
    return row;
}

function renderTable(events) {
    tableEvents = events;
    let tableBody = document.getElementById("events-body");
    let note = document.getElementById("table-note");
    tableBody.innerHTML = "";
    renderPagination(events.length);
    if (events.length === 0) {
        let emptyRow = document.createElement("tr");
        let emptyCell = createCell("No earthquakes to show.");
        emptyCell.colSpan = 5;
        emptyCell.className = "text-center text-muted py-4";
        emptyRow.appendChild(emptyCell);
        tableBody.appendChild(emptyRow);
        note.textContent = "Showing 0 earthquakes.";
        return;
    }
    let start = (currentPage - 1) * pageSize;
    let pageEvents = events.slice(start, start + pageSize);
    pageEvents.forEach(function (event) {
        tableBody.appendChild(createTableRow(event));
    });
    note.textContent = "Showing " + (start + 1) + " to " + (start + pageEvents.length) + " of " + events.length + " earthquakes.";
    if (newEventCount > 0) {
        note.textContent = note.textContent + " " + newEventCount + " new since the last update.";
    }
}

function renderPagination(totalEvents) {
    let pagination = document.getElementById("pagination");
    pagination.innerHTML = "";
    let totalPages = Math.ceil(totalEvents / pageSize);
    if (totalPages <= 1) {
        return;
    }
    let firstPage = Math.max(1, currentPage - 2);
    let lastPage = Math.min(totalPages, currentPage + 2);
    pagination.appendChild(createPageItem("First", 1, currentPage === 1, false));
    pagination.appendChild(createPageItem("Previous", currentPage - 1, currentPage === 1, false));
    for (let page = firstPage; page <= lastPage; page++) {
        pagination.appendChild(createPageItem(page, page, false, page === currentPage));
    }
    pagination.appendChild(createPageItem("Next", currentPage + 1, currentPage === totalPages, false));
    pagination.appendChild(createPageItem("Last", totalPages, currentPage === totalPages, false));
}

function updateSummary(events) {
    let strongest = 0;
    let strongestPlace = "";
    let total = 0;
    let strongCount = 0;
    for (let i = 0; i < events.length; i++) {
        let magnitude = events[i].magnitude;
        total = total + magnitude;
        if (i === 0 || magnitude > strongest) {
            strongest = magnitude;
            strongestPlace = events[i].place;
        }
        if (magnitude >= 4) {
            strongCount++;
        }
    }
    document.getElementById("stat-total").textContent = events.length;
    document.getElementById("stat-strong-count").textContent = strongCount;
    let range = document.getElementById("range-select");
    document.getElementById("stat-total-note").textContent = "in the " + range.options[range.selectedIndex].text.toLowerCase();
    document.getElementById("stat-strong-count-note").textContent = "magnitude 4.0 or higher";
    document.getElementById("stat-average-note").textContent = "of the earthquakes shown";
    document.getElementById("stat-strongest-note").textContent = strongestPlace;
    if (events.length === 0) {
        document.getElementById("stat-strongest").textContent = "-";
        document.getElementById("stat-average").textContent = "-";
    } else {
        document.getElementById("stat-strongest").textContent = "M " + formatMagnitude(strongest);
        document.getElementById("stat-average").textContent = formatMagnitude(total / events.length);
    }
}

function selectEvent(event) {
    showDetails(event);
    map.setView([event.latitude, event.longitude], 6);
    let marker = markersById[event.id];
    if (marker) {
        marker.openPopup();
    }
    document.getElementById("map-section").scrollIntoView({ behavior: "smooth" });
}

function changePageSize() {
    pageSize = parseInt(document.getElementById("page-size-select").value);
    currentPage = 1;
    renderTable(tableEvents);
}

function markNewEvents(events, feedUrl) {
    newEventIds = {};
    newEventCount = 0;
    if (feedUrl === lastFeedUrl) {
        events.forEach(function (event) {
            if (!knownEventIds[event.id]) {
                newEventIds[event.id] = true;
                newEventCount++;
            }
        });
    }
    knownEventIds = {};
    events.forEach(function (event) {
        knownEventIds[event.id] = true;
    });
    lastFeedUrl = feedUrl;
}

function startCountdown() {
    nextRefreshTime = Date.now() + refreshInterval;
    if (countdownTimer === null) {
        countdownTimer = setInterval(updateCountdown, 1000);
    }
    updateCountdown();
}

function updateCountdown() {
    let seconds = Math.max(0, Math.round((nextRefreshTime - Date.now()) / 1000));
    document.getElementById("refresh-countdown").textContent = "Next update in " + formatCountdown(seconds);
}

function createPageItem(label, page, disabled, active) {
    let item = document.createElement("li");
    item.className = "page-item";
    if (disabled) {
        item.classList.add("disabled");
    }
    if (active) {
        item.classList.add("active");
    }
    let button = document.createElement("button");
    button.type = "button";
    button.className = "page-link";
    button.textContent = label;
    button.addEventListener("click", function () {
        goToPage(page);
    });
    item.appendChild(button);
    return item;
}
/* END Jetik Gjonbalaj. */
/* BEGIN Eris Visoka. */
let selectedSeverity = "";

function buildFeedUrl() {
    let range = document.getElementById("range-select").value;
    let magnitude = document.getElementById("feed-select").value;
    return "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/" + magnitude + "_" + range + ".geojson";
}

function readFilters() {
    let minInput = document.getElementById("min-mag");
    let maxInput = document.getElementById("max-mag");
    minInput.classList.remove("is-invalid");
    maxInput.classList.remove("is-invalid");
    if (minInput.validity.badInput || maxInput.validity.badInput) {
        minInput.classList.add("is-invalid");
        maxInput.classList.add("is-invalid");
        showInvalidInput("Magnitude must be a number, for example 2.5.");
        return null;
    }
    let min = -10;
    let max = 10;
    if (minInput.value !== "") {
        min = parseFloat(minInput.value);
    }
    if (maxInput.value !== "") {
        max = parseFloat(maxInput.value);
    }
    if (minInput.value !== "" && (min < 0 || min > 10)) {
        minInput.classList.add("is-invalid");
        showInvalidInput("Minimum magnitude must be between 0 and 10.");
        return null;
    }
    if (max < 0 || max > 10) {
        maxInput.classList.add("is-invalid");
        showInvalidInput("Maximum magnitude must be between 0 and 10.");
        return null;
    }
    if (min > max) {
        minInput.classList.add("is-invalid");
        maxInput.classList.add("is-invalid");
        showInvalidInput("Minimum magnitude cannot be bigger than maximum magnitude.");
        return null;
    }
    let search = document.getElementById("search-input").value.trim().toLowerCase();
    return { min: min, max: max, search: search };
}

function showInvalidInput(text) {
    showMessage(text, "warning");
}

function filterEvents(events, filters) {
    return events.filter(function (event) {
        let inRange = event.magnitude >= filters.min && event.magnitude <= filters.max;
        let matchesSearch = event.place.toLowerCase().includes(filters.search);
        let matchesSeverity = selectedSeverity === "" || getSeverity(event.magnitude) === selectedSeverity;
        return inRange && matchesSearch && matchesSeverity && isFeltEnough(event);
    });
}

function updateView() {
    hideMessage();
    let filters = readFilters();
    if (filters === null) {
        return;
    }
    let sortValue = document.getElementById("sort-select").value;
    let filtered = filterEvents(allEvents, filters);
    let sorted = sortEvents(filtered, sortValue);
    currentPage = 1;
    updateSummary(sorted);
    renderTable(sorted);
    renderFeatured(sorted);
    renderMarkers(sorted);
    if (sorted.length === 0) {
        showEmptyResults();
    }
}

function showEmptyResults() {
    let search = document.getElementById("search-input").value.trim();
    let range = document.getElementById("range-select");
    let isPlace = placeNames.some(function (name) {
        return name.toLowerCase() === search.toLowerCase();
    });
    if (isPlace) {
        showMessage("No earthquakes found in " + search + " in the " + range.options[range.selectedIndex].text.toLowerCase() + ".", "info");
        return;
    }
    showMessage("No earthquakes match your filters. Try a longer time range, a lower magnitude or a different search.", "info");
}

function resetFilters() {
    document.getElementById("min-mag").value = "";
    document.getElementById("max-mag").value = "";
    document.getElementById("search-input").value = "";
    document.getElementById("sort-select").value = "time-desc";
    document.getElementById("felt-only").checked = false;
    hidePlaceSuggestions();
    selectedSeverity = "";
    updateLegendStyle();
    updateView();
}

function setupLegendFilter() {
    let dots = document.querySelectorAll(".legend-dot");
    dots.forEach(function (dot) {
        let item = dot.parentElement;
        let severity = dot.classList[1].replace("severity-", "");
        item.classList.add("legend-item");
        item.dataset.severity = severity;
        item.title = "Click to show only " + severity + " earthquakes";
        item.tabIndex = 0;
        item.setAttribute("role", "button");
        item.addEventListener("click", function () {
            toggleSeverity(severity);
        });
        item.addEventListener("keydown", function (event) {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                toggleSeverity(severity);
            }
        });
    });
}

function toggleSeverity(severity) {
    if (selectedSeverity === severity) {
        selectedSeverity = "";
    } else {
        selectedSeverity = severity;
    }
    updateLegendStyle();
    updateView();
}

function updateLegendStyle() {
    let items = document.querySelectorAll(".legend-item");
    items.forEach(function (item) {
        let isSelected = item.dataset.severity === selectedSeverity;
        item.classList.toggle("legend-active", isSelected);
        item.classList.toggle("legend-faded", selectedSeverity !== "" && !isSelected);
    });
}
let placeNames = [];

function setupPlaceSearch() {
    let input = document.getElementById("search-input");
    Object.values(usStates).concat(countries).forEach(function (name) {
        if (!placeNames.includes(name)) {
            placeNames.push(name);
        }
    });
    placeNames.sort();
    input.addEventListener("input", showPlaceSuggestions);
    input.addEventListener("blur", hidePlaceSuggestions);
    input.addEventListener("keydown", function (event) {
        if (event.key === "Escape") {
            hidePlaceSuggestions();
        }
    });
}

function showPlaceSuggestions() {
    let text = document.getElementById("search-input").value.trim().toLowerCase();
    let list = document.getElementById("place-suggestions");
    list.innerHTML = "";
    let matches = placeNames.filter(function (name) {
        return text !== "" && name.toLowerCase().startsWith(text);
    });
    if (matches.length === 0) {
        hidePlaceSuggestions();
        return;
    }
    matches.forEach(function (name) {
        let item = document.createElement("button");
        item.type = "button";
        item.className = "list-group-item list-group-item-action";
        item.textContent = name;
        item.addEventListener("mousedown", function (event) {
            event.preventDefault();
            pickPlace(name);
        });
        list.appendChild(item);
    });
    list.classList.remove("d-none");
}

function pickPlace(name) {
    document.getElementById("search-input").value = name;
    hidePlaceSuggestions();
    updateView();
}

function hidePlaceSuggestions() {
    document.getElementById("place-suggestions").classList.add("d-none");
}
/* END Eris Visoka. */
/* BEGIN Kleti Zekaj. */
let placeCache = {};

function renderFeatured(events) {
    let container = document.getElementById("featured-cards");
    container.innerHTML = "";
    let strongEvents = events.filter(function (event) {
        return event.magnitude >= 4.5;
    });
    strongEvents.sort(function (a, b) {
        return b.magnitude - a.magnitude;
    });
    let topEvents = strongEvents.slice(0, 3);
    if (topEvents.length === 0) {
        let note = document.createElement("p");
        note.className = "text-muted mb-0";
        note.textContent = "No high-magnitude (4.5+) earthquakes in this selection.";
        container.appendChild(note);
        return;
    }
    topEvents.forEach(function (event) {
        container.appendChild(createFeaturedCard(event));
    });
}

function createFeaturedCard(event) {
    let column = document.createElement("div");
    column.className = "col-md-6 col-lg-4";
    let card = document.createElement("div");
    card.className = "card featured-card h-100";
    card.style.borderTopColor = getSeverityColor(event.magnitude);
    let body = document.createElement("div");
    body.className = "card-body";
    let title = document.createElement("h5");
    title.className = "card-title";
    title.textContent = "M " + formatMagnitude(event.magnitude) + " ";
    title.appendChild(createSeverityBadge(event.magnitude));
    let place = document.createElement("p");
    place.className = "card-text mb-1";
    place.textContent = event.place;
    let info = document.createElement("p");
    info.className = "card-text small text-muted mb-1";
    info.textContent = formatTime(event.time) + " | Depth " + formatDepth(event.depth);
    let button = document.createElement("button");
    button.type = "button";
    button.className = "btn btn-sm btn-outline-accent";
    button.textContent = "View details";
    button.addEventListener("click", function () {
        selectEvent(event);
    });
    body.appendChild(title);
    body.appendChild(place);
    body.appendChild(info);
    body.appendChild(createExtraInfo(event));
    body.appendChild(button);
    card.appendChild(body);
    column.appendChild(card);
    return column;
}

function addDetailRow(list, label, value) {
    let term = document.createElement("dt");
    term.className = "col-5";
    term.textContent = label;
    let description = document.createElement("dd");
    description.className = "col-7";
    description.textContent = value;
    list.appendChild(term);
    list.appendChild(description);
    return description;
}

function showDetails(event) {
    let content = document.getElementById("details-content");
    content.innerHTML = "";
    let bigMagnitude = document.createElement("div");
    bigMagnitude.className = "details-magnitude";
    bigMagnitude.textContent = "M " + formatMagnitude(event.magnitude) + " ";
    content.appendChild(bigMagnitude);
    bigMagnitude.appendChild(createSeverityBadge(event.magnitude));
    let heading = document.createElement("h5");
    heading.textContent = event.place;
    content.appendChild(heading);
    let list = document.createElement("dl");
    list.className = "row mt-3 details-list";
    addDetailRow(list, "Magnitude", formatMagnitude(event.magnitude) + " (" + event.magType + ")");
    addDetailRow(list, "Time", formatTime(event.time));
    addDetailRow(list, "Time ago", formatTimeAgo(event.time));
    addDetailRow(list, "Depth", formatDepth(event.depth));
    addDetailRow(list, "Coordinates", formatCoordinates(event.latitude, event.longitude));
    addDetailRow(list, "Felt reports", event.felt);
    let tsunami = addDetailRow(list, "Tsunami flag", event.tsunami === 1 ? "Yes, tsunami info issued" : "No");
    if (event.tsunami === 1) {
        tsunami.classList.add("fw-bold");
    }
    addDetailRow(list, "Status", event.status);
    addDetailRow(list, "Significance", event.significance + " out of 1000");
    addDetailRow(list, "Alert level", event.alert ? event.alert.charAt(0).toUpperCase() + event.alert.slice(1) : "None");
    addDetailRow(list, "Last updated", formatTime(event.updated));
    let nearestPlace = addDetailRow(list, "Nearest place", "");
    let placeLink = document.createElement("a");
    placeLink.href = "https://www.openstreetmap.org/?mlat=" + event.latitude + "&mlon=" + event.longitude + "#map=8/" + event.latitude + "/" + event.longitude;
    placeLink.target = "_blank";
    placeLink.rel = "noopener";
    placeLink.className = "place-link";
    placeLink.title = "Open this area on OpenStreetMap";
    placeLink.textContent = "Loading...";
    nearestPlace.appendChild(placeLink);
    let credit = document.createElement("div");
    credit.className = "place-credit";
    credit.textContent = "from OpenStreetMap, click to open the area";
    nearestPlace.appendChild(credit);
    content.appendChild(list);
    loadNearestPlace(event, placeLink);
    let link = document.createElement("a");
    link.href = event.url;
    link.target = "_blank";
    link.rel = "noopener";
    link.className = "btn btn-outline-accent w-100 mt-auto";
    link.textContent = "Open event on USGS website";
    content.appendChild(link);
    let panel = document.getElementById("details-collapse");
    bootstrap.Collapse.getOrCreateInstance(panel, { toggle: false }).show();
}

async function loadNearestPlace(event, target) {
    if (placeCache[event.id]) {
        target.textContent = placeCache[event.id];
        return;
    }
    try {
        let url = "https://nominatim.openstreetmap.org/reverse?format=json&zoom=10&accept-language=en&lat=" + event.latitude + "&lon=" + event.longitude;
        let response = await fetch(url);
        if (!response.ok) {
            throw new Error("OpenStreetMap answered with status " + response.status);
        }
        let data = await response.json();
        let text = data.error ? "At sea, no nearby city" : getPlaceName(data.address);
        placeCache[event.id] = text;
        target.textContent = text;
    } catch (error) {
        target.textContent = "Not available right now";
    }
}

function getPlaceName(address) {
    let city = address.city || address.town || address.village || address.county || address.state || "";
    let country = address.country || "";
    if (city !== "" && country !== "") {
        return city + ", " + country;
    }
    return city + country;
}

function sortEvents(events, sortValue) {
    let parts = sortValue.split("-");
    let field = parts[0];
    let direction = parts[1];
    let sorted = events.slice();
    sorted.sort(function (a, b) {
        if (direction === "asc") {
            return a[field] - b[field];
        }
        return b[field] - a[field];
    });
    return sorted;
}
/* END Kleti Zekaj. */
/* BEGIN Viola Guri. */
let refreshTimer = null;
let userLocation = null;
let userMarker = null;

const usStates = {
    AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado", CT: "Connecticut",
    DE: "Delaware", FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois", IN: "Indiana", IA: "Iowa",
    KS: "Kansas", KY: "Kentucky", LA: "Louisiana", ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan",
    MN: "Minnesota", MS: "Mississippi", MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada", NH: "New Hampshire",
    NJ: "New Jersey", NM: "New Mexico", NY: "New York", NC: "North Carolina", ND: "North Dakota", OH: "Ohio",
    OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania", RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota",
    TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont", VA: "Virginia", WA: "Washington", WV: "West Virginia",
    WI: "Wisconsin", WY: "Wyoming", PR: "Puerto Rico", MX: "Mexico"
};
const countries = [
    "Afghanistan", "Albania", "Algeria", "Andorra", "Angola", "Argentina", "Armenia", "Australia", "Austria", "Azerbaijan",
    "Bahamas", "Bahrain", "Bangladesh", "Barbados", "Belarus", "Belgium", "Belize", "Benin", "Bhutan", "Bolivia",
    "Bosnia and Herzegovina", "Botswana", "Brazil", "Brunei", "Bulgaria", "Burkina Faso", "Burundi", "Cambodia",
    "Cameroon", "Canada", "Cape Verde", "Central African Republic", "Chad", "Chile", "China", "Colombia", "Comoros",
    "Congo", "Costa Rica", "Croatia", "Cuba", "Cyprus", "Czechia", "Denmark", "Djibouti", "Dominica",
    "Dominican Republic", "Ecuador", "Egypt", "El Salvador", "Equatorial Guinea", "Eritrea", "Estonia", "Eswatini",
    "Ethiopia", "Fiji", "Finland", "France", "Gabon", "Gambia", "Georgia", "Germany", "Ghana", "Greece", "Greenland",
    "Grenada", "Guatemala", "Guinea", "Guinea-Bissau", "Guyana", "Haiti", "Honduras", "Hungary", "Iceland", "India",
    "Indonesia", "Iran", "Iraq", "Ireland", "Israel", "Italy", "Ivory Coast", "Jamaica", "Japan", "Jordan",
    "Kazakhstan", "Kenya", "Kiribati", "Kosovo", "Kuwait", "Kyrgyzstan", "Laos", "Latvia", "Lebanon", "Lesotho",
    "Liberia", "Libya", "Liechtenstein", "Lithuania", "Luxembourg", "Madagascar", "Malawi", "Malaysia", "Maldives",
    "Mali", "Malta", "Marshall Islands", "Mauritania", "Mauritius", "Mexico", "Micronesia", "Moldova", "Monaco",
    "Mongolia", "Montenegro", "Morocco", "Mozambique", "Myanmar", "Namibia", "Nauru", "Nepal", "Netherlands",
    "New Zealand", "Nicaragua", "Niger", "Nigeria", "North Korea", "North Macedonia", "Norway", "Oman", "Pakistan",
    "Palau", "Panama", "Papua New Guinea", "Paraguay", "Peru", "Philippines", "Poland", "Portugal", "Qatar",
    "Romania", "Russia", "Rwanda", "Saint Lucia", "Samoa", "San Marino", "Saudi Arabia", "Senegal", "Serbia",
    "Seychelles", "Sierra Leone", "Singapore", "Slovakia", "Slovenia", "Solomon Islands", "Somalia", "South Africa",
    "South Korea", "South Sudan", "Spain", "Sri Lanka", "Sudan", "Suriname", "Sweden", "Switzerland", "Syria",
    "Taiwan", "Tajikistan", "Tanzania", "Thailand", "Timor Leste", "Togo", "Tonga", "Trinidad and Tobago", "Tunisia",
    "Turkey", "Turkmenistan", "Tuvalu", "Uganda", "Ukraine", "United Arab Emirates", "United Kingdom", "Uruguay",
    "Uzbekistan", "Vanuatu", "Vatican City", "Venezuela", "Vietnam", "Yemen", "Zambia", "Zimbabwe"
];

function getFullPlaceName(place) {
    let parts = place.split(", ");
    let last = parts[parts.length - 1];
    if (usStates[last]) {
        parts[parts.length - 1] = usStates[last];
    }
    return parts.join(", ");
}

function initMap() {
    map = L.map("map", {
        preferCanvas: true,
        minZoom: 2,
        maxBounds: [[-90, -180], [90, 180]],
        maxBoundsViscosity: 1.0
    }).setView([20, 0], 2);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 18,
        attribution: "&copy; OpenStreetMap contributors"
    }).addTo(map);
    markerLayer = L.layerGroup().addTo(map);
    new ResizeObserver(function () {
        map.invalidateSize();
    }).observe(document.getElementById("map"));
}

function renderMarkers(events) {
    markerLayer.clearLayers();
    markersById = {};
    events.forEach(function (event) {
        let color = getSeverityColor(event.magnitude);
        let marker = L.circleMarker([event.latitude, event.longitude], {
            radius: Math.max(4, event.magnitude * 3),
            color: color,
            fillColor: color,
            fillOpacity: 0.7,
            weight: 1
        });
        let popupText = document.createElement("div");
        popupText.textContent = "M " + formatMagnitude(event.magnitude) + " - " + event.place;
        if (userLocation !== null) {
            popupText.textContent = popupText.textContent + " (" + formatDistance(getDistanceFromUser(event)) + " from you)";
        }
        marker.bindPopup(popupText);
        marker.on("click", function () {
            showDetails(event);
        });
        marker.addTo(markerLayer);
        markersById[event.id] = marker;
    });
    showNearestEarthquake(events);
}

function simplifyFeature(feature) {
    let properties = feature.properties;
    let coordinates = feature.geometry.coordinates;
    return {
        id: feature.id,
        magnitude: properties.mag === null ? 0 : properties.mag,
        magType: properties.magType,
        place: properties.place === null ? "Unknown location" : getFullPlaceName(properties.place),
        time: properties.time,
        url: properties.url,
        felt: properties.felt === null ? 0 : properties.felt,
        tsunami: properties.tsunami,
        status: properties.status,
        significance: properties.sig === null ? 0 : properties.sig,
        alert: properties.alert,
        updated: properties.updated,
        longitude: coordinates[0],
        latitude: coordinates[1],
        depth: coordinates[2]
    };
}

async function loadEarthquakes() {
    let loading = document.getElementById("loading");
    loading.classList.remove("d-none");
    try {
        let feedUrl = buildFeedUrl();
        let response = await fetch(feedUrl);
        if (!response.ok) {
            throw new Error("USGS answered with status " + response.status);
        }
        let data = await response.json();
        allEvents = data.features.map(simplifyFeature);
        markNewEvents(allEvents, feedUrl);
        document.getElementById("last-updated").textContent = "Updated " + formatTime(data.metadata.generated);
        updateView();
    } catch (error) {
        allEvents = [];
        updateView();
        showMessage("Could not load earthquake data. Check your internet connection and try again. (" + error.message + ")", "danger");
    } finally {
        loading.classList.add("d-none");
        clearInterval(refreshTimer);
        refreshTimer = setInterval(loadEarthquakes, refreshInterval);
        startCountdown();
    }
}

function goToPage(page) {
    currentPage = page;
    renderTable(tableEvents);
    document.getElementById("table-section").scrollIntoView({ behavior: "smooth" });
}

function setupEventListeners() {
    document.getElementById("range-select").addEventListener("change", loadEarthquakes);
    document.getElementById("feed-select").addEventListener("change", loadEarthquakes);
    document.getElementById("refresh-btn").addEventListener("click", loadEarthquakes);
    document.getElementById("min-mag").addEventListener("input", updateView);
    document.getElementById("max-mag").addEventListener("input", updateView);
    document.getElementById("search-input").addEventListener("input", updateView);
    document.getElementById("sort-select").addEventListener("change", updateView);
    document.getElementById("reset-btn").addEventListener("click", resetFilters);
    document.getElementById("page-size-select").addEventListener("change", changePageSize);
    document.getElementById("felt-only").addEventListener("change", updateView);
    document.getElementById("near-me-btn").addEventListener("click", findNearMe);
    document.getElementById("theme-toggle").addEventListener("click", toggleTheme);
}

function findNearMe() {
    if (!navigator.geolocation) {
        showMessage("Your browser cannot share its location.", "warning");
        return;
    }
    navigator.geolocation.getCurrentPosition(function (position) {
        userLocation = { latitude: position.coords.latitude, longitude: position.coords.longitude };
        if (userMarker !== null) {
            userMarker.remove();
        }
        userMarker = L.circleMarker([userLocation.latitude, userLocation.longitude], {
            radius: 9,
            color: "#ffffff",
            weight: 3,
            fillColor: "#27272a",
            fillOpacity: 1
        }).bindPopup("You are here").addTo(map);
        map.setView([userLocation.latitude, userLocation.longitude], 4);
        updateView();
    }, function () {
        showMessage("Your location is blocked or not available, so we cannot show earthquakes near you.", "warning");
    });
}

function getDistanceFromUser(event) {
    return getDistanceKm(userLocation.latitude, userLocation.longitude, event.latitude, event.longitude);
}

function showNearestEarthquake(events) {
    let info = document.getElementById("near-me-info");
    if (userLocation === null) {
        return;
    }
    info.classList.remove("d-none");
    if (events.length === 0) {
        info.textContent = "No earthquakes to compare with your location.";
        return;
    }
    let nearest = events[0];
    events.forEach(function (event) {
        if (getDistanceFromUser(event) < getDistanceFromUser(nearest)) {
            nearest = event;
        }
    });
    info.textContent = "Nearest earthquake to you: " + formatDistance(getDistanceFromUser(nearest)) + " away, M " + formatMagnitude(nearest.magnitude) + ", " + nearest.place + ".";
}

function init() {
    loadSavedTheme();
    initMap();
    setupEventListeners();
    setupLegendFilter();
    setupPlaceSearch();
    setupNavLinks();
    loadEarthquakes();
}

document.addEventListener("DOMContentLoaded", init);
/* END Viola Guri. */
