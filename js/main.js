
"use strict";

const motionPreference = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
);

const desktopPointer = window.matchMedia(
    "(hover: hover) and (pointer: fine)"
);

const mobileBreakpoint = window.matchMedia(
    "(max-width: 1024px)"
);

const state = {
    activeFilter: "all",
    activeView: "grid",
    focusIndex: 0,
    viewerIndex: 0,
    commandIndex: 0,
    viewerArtworks: [],
    reducedMotion: motionPreference.matches,
    menuOpen: false
};

const elements = {
    body: document.body,

    loader: document.getElementById("archive-loader"),
    loaderProgress: document.getElementById("loader-progress-fill"),
    loaderPercentage: document.getElementById("loader-percentage"),

    header: document.getElementById("site-header"),
    navigation: document.getElementById("primary-navigation"),
    menuToggle: document.getElementById("menu-toggle"),
    navigationLinks: [...document.querySelectorAll(".navigation-link")],

    scrollProgress: document.getElementById("scroll-progress-fill"),
    cursor: document.getElementById("custom-cursor"),

    collection: document.getElementById("artwork-collection"),
    artworkCards: [...document.querySelectorAll(".artwork-card")],
    artworkTriggers: [...document.querySelectorAll(".artwork-trigger")],

    filterButtons: [...document.querySelectorAll(".filter-button")],
    viewButtons: [...document.querySelectorAll(".view-button")],

    archiveResults: document.getElementById("archive-results"),
    archiveEntryCount: document.getElementById("archive-entry-count"),
    emptyState: document.getElementById("archive-empty-state"),
    resetFilters: document.getElementById("reset-filters"),

    focusNavigation: document.getElementById("focus-navigation"),
    focusPrevious: document.getElementById("focus-previous"),
    focusNext: document.getElementById("focus-next"),
    focusPosition: document.getElementById("focus-position"),

    viewer: document.getElementById("artwork-viewer"),
    viewerClose: document.getElementById("viewer-close"),
    viewerImage: document.getElementById("viewer-image"),
    viewerTitle: document.getElementById("viewer-title"),
    viewerDescription: document.getElementById("viewer-description"),
    viewerReference: document.getElementById("viewer-reference"),
    viewerId: document.getElementById("viewer-id"),
    viewerCategory: document.getElementById("viewer-category"),
    viewerYear: document.getElementById("viewer-year"),
    viewerMedium: document.getElementById("viewer-medium"),
    viewerPrevious: document.getElementById("viewer-previous"),
    viewerNext: document.getElementById("viewer-next"),
    viewerPosition: document.getElementById("viewer-position"),

    commandPalette: document.getElementById("command-palette"),
    commandTrigger: document.getElementById("command-trigger"),
    commandClose: document.getElementById("command-close"),
    commandInput: document.getElementById("command-input"),
    commandResults: document.getElementById("command-results"),
    commandOptions: [...document.querySelectorAll(".command-option")],
    commandGroups: [...document.querySelectorAll(".command-group-label")],
    commandEmptyState: document.getElementById("command-empty-state"),

    revealElements: [...document.querySelectorAll("[data-reveal]")],
    parallaxElements: [...document.querySelectorAll("[data-parallax]")],

    currentYear: document.getElementById("current-year")
};

let artworks = [];
let revealObserver = null;
let viewerReturnFocus = null;
let commandReturnFocus = null;
let scrollFramePending = false;
let cursorFramePending = false;

const cursorPosition = {
    x: 0,
    y: 0
};

function formatNumber(value, digits = 2) {
    return String(value).padStart(digits, "0");
}

function clamp(value, minimum, maximum) {
    return Math.min(Math.max(value, minimum), maximum);
}

function setText(element, value) {
    if (element) {
        element.textContent = value;
    }
}

function focusElement(element) {
    if (
        element instanceof HTMLElement &&
        element.isConnected &&
        element.getClientRects().length > 0
    ) {
        element.focus({ preventScroll: true });
    }
}

function isTyping(element) {
    if (!(element instanceof HTMLElement)) {
        return false;
    }

    return (
        element.matches("input, textarea, select") ||
        element.isContentEditable
    );
}

function updateScrollLock() {
    const modalOpen = Boolean(
        elements.viewer?.open ||
        elements.commandPalette?.open
    );

    elements.body.classList.toggle(
        "is-scroll-locked",
        modalOpen
    );
}

function createArtworkCollection() {
    artworks = elements.artworkCards.map((card) => {
        const image = card.querySelector("img");
        const title = card.querySelector("h3");
        const description = card.querySelector(".artwork-description");
        const metadata = card.querySelectorAll(".artwork-metadata span");

        return {
            id: card.dataset.artworkId,
            category: card.dataset.category,
            title: title?.textContent.trim() || "Untitled",
            description: description?.textContent.trim() || "",
            image: image?.getAttribute("src") || "",
            alt: image?.getAttribute("alt") || "",
            categoryLabel: metadata[0]?.textContent.trim() || "Uncategorized",
            year: metadata[1]?.textContent.trim() || "Unspecified",
            medium: card.dataset.medium || "Not specified",
            card
        };
    });

    setText(
        elements.archiveEntryCount,
        formatNumber(artworks.length)
    );
}

function getFilteredArtworks() {
    if (state.activeFilter === "all") {
        return artworks;
    }

    return artworks.filter((artwork) => {
        return artwork.category === state.activeFilter;
    });
}

function getVisibleCommands() {
    return elements.commandOptions.filter((option) => {
        return !option.hidden;
    });
}

function initializeLoader() {
    const {
        loader,
        loaderProgress,
        loaderPercentage
    } = elements;

    if (!loader || !loaderProgress || !loaderPercentage) {
        return;
    }

    if (state.reducedMotion) {
        loader.hidden = true;
        return;
    }

    try {
        if (sessionStorage.getItem("null-archive-initialized")) {
            loader.hidden = true;
            return;
        }
    } catch {
        // Storage may be unavailable in restricted browser sessions.
    }

    loader.hidden = false;
    loader.classList.remove("is-complete");

    const duration = 850;
    const startTime = performance.now();

    function finishLoader() {
        loaderProgress.style.width = "100%";
        setText(loaderPercentage, "100%");

        loader.classList.add("is-complete");

        window.setTimeout(() => {
            loader.hidden = true;
        }, 500);

        try {
            sessionStorage.setItem(
                "null-archive-initialized",
                "true"
            );
        } catch {
            // The archive remains usable without session storage.
        }
    }

    function animateLoader(currentTime) {
        if (state.reducedMotion) {
            finishLoader();
            return;
        }

        const elapsed = currentTime - startTime;

        const progress = clamp(
            elapsed / duration,
            0,
            1
        );

        const easedProgress = 1 - Math.pow(1 - progress, 3);
        const percentage = Math.round(easedProgress * 100);

        loaderProgress.style.width = `${percentage}%`;

        setText(
            loaderPercentage,
            `${formatNumber(percentage, 3)}%`
        );

        if (progress < 1) {
            requestAnimationFrame(animateLoader);
        } else {
            finishLoader();
        }
    }

    requestAnimationFrame(animateLoader);
}

function setMenuState(open, restoreFocus = false) {
    if (!elements.navigation || !elements.menuToggle) {
        return;
    }

    state.menuOpen = open && mobileBreakpoint.matches;

    elements.navigation.classList.toggle(
        "is-open",
        state.menuOpen
    );

    elements.menuToggle.setAttribute(
        "aria-expanded",
        String(state.menuOpen)
    );

    elements.menuToggle.setAttribute(
        "aria-label",
        state.menuOpen
            ? "Close navigation"
            : "Open navigation"
    );

    if (restoreFocus) {
        focusElement(elements.menuToggle);
    }
}

function initializeNavigation() {
    if (!elements.navigation || !elements.menuToggle) {
        return;
    }

    elements.body.classList.add("js-navigation-ready");

    elements.menuToggle.addEventListener("click", () => {
        setMenuState(!state.menuOpen);
    });

    elements.navigationLinks.forEach((link) => {
        link.addEventListener("click", () => {
            setMenuState(false);
        });
    });

    document.addEventListener("click", (event) => {
        if (!state.menuOpen) {
            return;
        }

        const clickedInsideNavigation =
            elements.navigation.contains(event.target);

        const clickedMenuToggle =
            elements.menuToggle.contains(event.target);

        if (!clickedInsideNavigation && !clickedMenuToggle) {
            setMenuState(false);
        }
    });

    mobileBreakpoint.addEventListener("change", () => {
        setMenuState(false);
        updateActiveNavigation();
    });
}

function updateActiveNavigation() {
    const headerHeight = elements.header?.offsetHeight || 0;
    const activationPoint = headerHeight + 100;

    let activeSection = null;

    elements.navigationLinks.forEach((link) => {
        const target = link.getAttribute("href");

        if (!target?.startsWith("#")) {
            return;
        }

        const section = document.getElementById(target.slice(1));

        if (
            section &&
            section.getBoundingClientRect().top <= activationPoint
        ) {
            activeSection = target;
        }
    });

    if (!activeSection) {
        activeSection = "#home";
    }

    const documentHeight = document.documentElement.scrollHeight;

    const reachedBottom =
        window.scrollY + window.innerHeight >= documentHeight - 5;

    if (reachedBottom) {
        activeSection = "#contact";
    }

    elements.navigationLinks.forEach((link) => {
        if (link.getAttribute("href") === activeSection) {
            link.setAttribute("aria-current", "location");
        } else {
            link.removeAttribute("aria-current");
        }
    });
}

function updateScrollProgress() {
    if (!elements.scrollProgress) {
        return;
    }

    const scrollableHeight =
        document.documentElement.scrollHeight - window.innerHeight;

    const progress = scrollableHeight > 0
        ? clamp(window.scrollY / scrollableHeight, 0, 1)
        : 0;

    elements.scrollProgress.style.transform =
        `scaleX(${progress})`;
}

function updateHeader() {
    elements.header?.classList.toggle(
        "is-scrolled",
        window.scrollY > 24
    );
}

function updateParallax() {
    if (
        state.reducedMotion ||
        !desktopPointer.matches ||
        elements.viewer?.open ||
        elements.commandPalette?.open
    ) {
        elements.parallaxElements.forEach((element) => {
            const image = element.querySelector(".hero-image");

            if (image) {
                image.style.removeProperty("translate");
            }
        });

        return;
    }

    elements.parallaxElements.forEach((element) => {
        const image = element.querySelector(".hero-image");

        if (!image) {
            return;
        }

        const bounds = element.getBoundingClientRect();

        if (bounds.bottom < 0 || bounds.top > window.innerHeight) {
            return;
        }

        const viewportCenter = window.innerHeight / 2;
        const elementCenter = bounds.top + bounds.height / 2;

        const distance = elementCenter - viewportCenter;
        const offset = clamp(distance * 0.025, -18, 18);

        image.style.translate = `0 ${offset}px`;
    });
}

function updateScrollInterface() {
    updateScrollProgress();
    updateHeader();
    updateActiveNavigation();
    updateParallax();
}

function requestScrollUpdate() {
    if (scrollFramePending) {
        return;
    }

    scrollFramePending = true;

    requestAnimationFrame(() => {
        updateScrollInterface();
        scrollFramePending = false;
    });
}

function initializeScrollInterface() {
    window.addEventListener(
        "scroll",
        requestScrollUpdate,
        { passive: true }
    );

    window.addEventListener(
        "resize",
        requestScrollUpdate
    );

    window.addEventListener(
        "load",
        requestScrollUpdate
    );

    requestScrollUpdate();
}

function updateFilterButtons() {
    elements.filterButtons.forEach((button) => {
        const active =
            button.dataset.filter === state.activeFilter;

        button.classList.toggle("is-active", active);

        button.setAttribute(
            "aria-pressed",
            String(active)
        );
    });
}

function updateViewButtons() {
    elements.viewButtons.forEach((button) => {
        const active =
            button.dataset.view === state.activeView;

        button.classList.toggle("is-active", active);

        button.setAttribute(
            "aria-pressed",
            String(active)
        );
    });
}

function updateGridLayout(visibleArtworks) {
    const columnPattern = [7, 5, 5, 7, 6, 6];

    artworks.forEach((artwork) => {
        artwork.card.style.removeProperty("--artwork-span");
    });

    visibleArtworks.forEach((artwork, index) => {
        const isLast = index === visibleArtworks.length - 1;

        const span = isLast && visibleArtworks.length % 2 !== 0
            ? 12
            : columnPattern[index % columnPattern.length];

        artwork.card.style.setProperty(
            "--artwork-span",
            span
        );
    });
}

function updateFocusNavigation(visibleArtworks) {
    const focusMode = state.activeView === "focus";
    const total = visibleArtworks.length;

    if (elements.focusNavigation) {
        elements.focusNavigation.hidden =
            !focusMode || total === 0;
    }

    if (elements.focusPrevious) {
        elements.focusPrevious.disabled =
            state.focusIndex <= 0;
    }

    if (elements.focusNext) {
        elements.focusNext.disabled =
            state.focusIndex >= total - 1;
    }

    setText(
        elements.focusPosition,
        `${formatNumber(total ? state.focusIndex + 1 : 0)} / ${formatNumber(total)}`
    );
}

function renderArchive() {
    if (!elements.collection) {
        return;
    }

    const visibleArtworks = getFilteredArtworks();
    const visibleSet = new Set(visibleArtworks);

    state.focusIndex = clamp(
        state.focusIndex,
        0,
        Math.max(visibleArtworks.length - 1, 0)
    );

    const focusedArtwork = visibleArtworks[state.focusIndex];

    elements.collection.dataset.view = state.activeView;

    artworks.forEach((artwork) => {
        const filteredOut = !visibleSet.has(artwork);

        const focusHidden =
            state.activeView === "focus" &&
            artwork !== focusedArtwork;

        artwork.card.classList.toggle(
            "is-filtered-out",
            filteredOut
        );

        artwork.card.classList.toggle(
            "is-focus-hidden",
            focusHidden
        );

        artwork.card.hidden = filteredOut || focusHidden;

        if (!artwork.card.hidden) {
            artwork.card.classList.add("is-visible");
        }
    });

    updateGridLayout(visibleArtworks);
    updateFilterButtons();
    updateViewButtons();
    updateFocusNavigation(visibleArtworks);

    setText(
        elements.archiveResults,
        `SHOWING ${formatNumber(visibleArtworks.length)} / ${formatNumber(artworks.length)} ENTRIES`
    );

    if (elements.emptyState) {
        elements.emptyState.hidden =
            visibleArtworks.length !== 0;
    }

    elements.collection.hidden =
        visibleArtworks.length === 0;

    requestScrollUpdate();
}

function setFilter(filter) {
    const validFilters = new Set(
        elements.filterButtons.map((button) => {
            return button.dataset.filter;
        })
    );

    if (!validFilters.has(filter)) {
        return;
    }

    state.activeFilter = filter;
    state.focusIndex = 0;

    renderArchive();
}

function setView(view) {
    const validViews = ["grid", "index", "focus"];

    if (!validViews.includes(view)) {
        return;
    }

    state.activeView = view;

    renderArchive();
}

function changeFocus(direction) {
    const visibleArtworks = getFilteredArtworks();

    if (!visibleArtworks.length) {
        return;
    }

    state.focusIndex = clamp(
        state.focusIndex + direction,
        0,
        visibleArtworks.length - 1
    );

    renderArchive();
}

function initializeArchive() {
    elements.filterButtons.forEach((button) => {
        button.addEventListener("click", () => {
            setFilter(button.dataset.filter);
        });
    });

    elements.viewButtons.forEach((button) => {
        button.addEventListener("click", () => {
            setView(button.dataset.view);
        });
    });

    elements.resetFilters?.addEventListener("click", () => {
        setFilter("all");

        const allWorksButton = elements.filterButtons.find(
            (button) => button.dataset.filter === "all"
        );

        focusElement(allWorksButton);
    });

    elements.focusPrevious?.addEventListener("click", () => {
        changeFocus(-1);
    });

    elements.focusNext?.addEventListener("click", () => {
        changeFocus(1);
    });

    renderArchive();
}

function createImagePlaceholder(label = "ARTWORK UNAVAILABLE") {
    const safeLabel = String(label)
        .replace(/[^a-zA-Z0-9 _/-]/g, "")
        .slice(0, 60);

    const svg = `
        <svg xmlns="http://www.w3.org/2000/svg"
            width="1600"
            height="1000"
            viewBox="0 0 1600 1000">

            <rect width="1600" height="1000" fill="#141619"/>

            <path
                d="M0 0L1600 1000M1600 0L0 1000"
                stroke="#30343a"
                stroke-width="1"/>

            <rect
                x="30"
                y="30"
                width="1540"
                height="940"
                fill="none"
                stroke="#30343a"/>

            <text
                x="800"
                y="440"
                text-anchor="middle"
                fill="#c6ff38"
                font-family="monospace"
                font-size="48">[N]</text>

            <text
                x="800"
                y="510"
                text-anchor="middle"
                fill="#e8e9e6"
                font-family="monospace"
                font-size="24">${safeLabel}</text>

            <text
                x="800"
                y="555"
                text-anchor="middle"
                fill="#858b94"
                font-family="monospace"
                font-size="16">NULL/ARCHIVE / ASSET PENDING</text>
        </svg>
    `;

    return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function handleImageError(image) {
    if (image.dataset.fallbackApplied === "true") {
        return;
    }

    image.dataset.fallbackApplied = "true";

    const artwork = image.closest(".artwork-card");

    const label = artwork
        ? `NA_${artwork.dataset.artworkId}`
        : "ARTWORK UNAVAILABLE";

    image.alt = `${label} — image currently unavailable`;
    image.src = createImagePlaceholder(label);
}

function initializeImageHandling() {
    const images = document.querySelectorAll("img");

    images.forEach((image) => {
        image.addEventListener("error", () => {
            handleImageError(image);
        });

        if (
            image.hasAttribute("src") &&
            image.complete &&
            image.naturalWidth === 0
        ) {
            handleImageError(image);
        }
    });
}

function updateArtworkViewer() {
    const artwork = state.viewerArtworks[state.viewerIndex];

    if (!artwork) {
        return;
    }

    const reference = `NA_${artwork.id}`;

    setText(elements.viewerTitle, artwork.title);
    setText(elements.viewerDescription, artwork.description);
    setText(elements.viewerReference, reference);
    setText(elements.viewerId, reference);
    setText(elements.viewerCategory, artwork.categoryLabel);
    setText(elements.viewerYear, artwork.year);
    setText(elements.viewerMedium, artwork.medium);

    if (elements.viewerImage) {
        delete elements.viewerImage.dataset.fallbackApplied;

        elements.viewerImage.alt = artwork.alt;

        elements.viewerImage.src =
            artwork.image ||
            createImagePlaceholder(reference);

        elements.viewerImage.hidden = false;
    }

    setText(
        elements.viewerPosition,
        `${formatNumber(state.viewerIndex + 1)} / ${formatNumber(state.viewerArtworks.length)}`
    );

    if (elements.viewerPrevious) {
        elements.viewerPrevious.disabled =
            state.viewerIndex === 0;
    }

    if (elements.viewerNext) {
        elements.viewerNext.disabled =
            state.viewerIndex >= state.viewerArtworks.length - 1;
    }
}

function openArtworkViewer(artworkId, trigger) {
    if (!elements.viewer || elements.viewer.open) {
        return;
    }

    const selectedArtwork = artworks.find((artwork) => {
        return artwork.id === artworkId;
    });

    if (!selectedArtwork) {
        return;
    }

    const filteredArtworks = getFilteredArtworks();

    state.viewerArtworks = filteredArtworks.includes(selectedArtwork)
        ? [...filteredArtworks]
        : [...artworks];

    state.viewerIndex =
        state.viewerArtworks.indexOf(selectedArtwork);

    viewerReturnFocus = trigger || document.activeElement;

    if (elements.commandPalette?.open) {
        elements.commandPalette.close();
    }

    setMenuState(false);

    updateArtworkViewer();

    elements.viewer.showModal();

    updateScrollLock();
    hideCursor();

    focusElement(elements.viewerClose);
}

function closeArtworkViewer() {
    if (elements.viewer?.open) {
        elements.viewer.close();
    }
}

function changeViewerArtwork(direction) {
    if (!elements.viewer?.open) {
        return;
    }

    state.viewerIndex = clamp(
        state.viewerIndex + direction,
        0,
        state.viewerArtworks.length - 1
    );

    updateArtworkViewer();
}

function initializeArtworkViewer() {
    if (!elements.viewer) {
        return;
    }

    elements.artworkTriggers.forEach((trigger) => {
        trigger.addEventListener("click", () => {
            openArtworkViewer(
                trigger.dataset.artworkId,
                trigger
            );
        });
    });

    elements.viewerClose?.addEventListener(
        "click",
        closeArtworkViewer
    );

    elements.viewerPrevious?.addEventListener("click", () => {
        changeViewerArtwork(-1);
    });

    elements.viewerNext?.addEventListener("click", () => {
        changeViewerArtwork(1);
    });

    elements.viewer.addEventListener("close", () => {
        updateScrollLock();

        if (elements.viewerImage) {
            elements.viewerImage.hidden = true;
        }

        if (!elements.commandPalette?.open) {
            focusElement(viewerReturnFocus);
        }

        viewerReturnFocus = null;

        requestScrollUpdate();
    });
}

function updateCommandSelection(index, scroll = false) {
    const visibleCommands = getVisibleCommands();

    elements.commandOptions.forEach((option) => {
        option.classList.remove("is-selected");
    });

    if (!visibleCommands.length) {
        state.commandIndex = -1;
        return;
    }

    state.commandIndex = clamp(
        index,
        0,
        visibleCommands.length - 1
    );

    const selectedCommand = visibleCommands[state.commandIndex];

    selectedCommand.classList.add("is-selected");

    if (scroll) {
        selectedCommand.scrollIntoView({
            block: "nearest",
            behavior: "instant"
        });
    }
}

function updateCommandGroups() {
    elements.commandGroups.forEach((group) => {
        let sibling = group.nextElementSibling;
        let hasVisibleOption = false;

        while (
            sibling &&
            !sibling.classList.contains("command-group-label")
        ) {
            if (
                sibling.classList.contains("command-option") &&
                !sibling.hidden
            ) {
                hasVisibleOption = true;
            }

            sibling = sibling.nextElementSibling;
        }

        group.hidden = !hasVisibleOption;
    });
}

function filterCommands() {
    const query =
        elements.commandInput?.value.trim().toLowerCase() || "";

    elements.commandOptions.forEach((option) => {
        const label = option.textContent
            .trim()
            .toLowerCase();

        const target =
            option.dataset.target?.toLowerCase() || "";

        const searchText = `${label} ${target}`;

        option.hidden = !query
            .split(/\s+/)
            .every((word) => searchText.includes(word));
    });

    const visibleCommands = getVisibleCommands();

    if (elements.commandEmptyState) {
        elements.commandEmptyState.hidden =
            visibleCommands.length !== 0;
    }

    updateCommandGroups();
    updateCommandSelection(0);
}

function openCommandPalette() {
    if (
        !elements.commandPalette ||
        elements.commandPalette.open ||
        elements.viewer?.open
    ) {
        return;
    }

    commandReturnFocus = document.activeElement;

    setMenuState(false);

    if (elements.commandInput) {
        elements.commandInput.value = "";
    }

    filterCommands();

    elements.commandPalette.showModal();

    updateScrollLock();
    hideCursor();

    focusElement(elements.commandInput);
}

function closeCommandPalette() {
    if (elements.commandPalette?.open) {
        elements.commandPalette.close();
    }
}

function navigateToSection(target) {
    if (!target?.startsWith("#")) {
        return;
    }

    const section = document.getElementById(target.slice(1));

    if (!section) {
        return;
    }

    const behavior = state.reducedMotion
        ? "instant"
        : "smooth";

    if (window.location.hash !== target) {
        history.pushState(null, "", target);
    }

    section.scrollIntoView({
        behavior,
        block: "start"
    });

    const heading = section.querySelector("h1, h2");

    if (heading) {
        heading.setAttribute("tabindex", "-1");

        heading.focus({
            preventScroll: true
        });
    }

    requestScrollUpdate();
}

function executeCommand(option) {
    if (!option || option.hidden) {
        return;
    }

    const command = option.dataset.command;
    const target = option.dataset.target;

    commandReturnFocus = null;

    closeCommandPalette();
    updateScrollLock();

    if (command === "navigate") {
        navigateToSection(target);
    }

    if (command === "view") {
        setView(target);
        navigateToSection("#archive");
    }
}

function handleCommandKeyboard(event) {
    const visibleCommands = getVisibleCommands();

    if (event.key === "ArrowDown") {
        event.preventDefault();

        updateCommandSelection(
            state.commandIndex + 1,
            true
        );
    }

    if (event.key === "ArrowUp") {
        event.preventDefault();

        updateCommandSelection(
            state.commandIndex - 1,
            true
        );
    }

    if (
        event.key === "Enter" &&
        event.target === elements.commandInput
    ) {
        event.preventDefault();

        executeCommand(
            visibleCommands[state.commandIndex]
        );
    }
}

function initializeCommandPalette() {
    if (!elements.commandPalette) {
        return;
    }

    elements.commandTrigger?.addEventListener(
        "click",
        openCommandPalette
    );

    elements.commandClose?.addEventListener(
        "click",
        closeCommandPalette
    );

    elements.commandInput?.addEventListener(
        "input",
        filterCommands
    );

    elements.commandOptions.forEach((option) => {
        option.addEventListener("click", () => {
            executeCommand(option);
        });

        option.addEventListener("pointerenter", () => {
            const index = getVisibleCommands().indexOf(option);

            if (index >= 0) {
                updateCommandSelection(index);
            }
        });

        option.addEventListener("focus", () => {
            const index = getVisibleCommands().indexOf(option);

            if (index >= 0) {
                updateCommandSelection(index);
            }
        });
    });

    elements.commandPalette.addEventListener(
        "keydown",
        handleCommandKeyboard
    );

    elements.commandPalette.addEventListener("click", (event) => {
        if (event.target !== elements.commandPalette) {
            return;
        }

        const bounds =
            elements.commandPalette.getBoundingClientRect();

        const outside =
            event.clientX < bounds.left ||
            event.clientX > bounds.right ||
            event.clientY < bounds.top ||
            event.clientY > bounds.bottom;

        if (outside) {
            closeCommandPalette();
        }
    });

    elements.commandPalette.addEventListener("close", () => {
        updateScrollLock();

        if (!elements.viewer?.open) {
            focusElement(commandReturnFocus);
        }

        commandReturnFocus = null;
    });
}

function revealAllElements() {
    elements.revealElements.forEach((element) => {
        element.classList.add("is-visible");
    });

    elements.body.classList.remove("js-reveal-ready");
}

function initializeRevealAnimations() {
    if (
        state.reducedMotion ||
        !("IntersectionObserver" in window)
    ) {
        revealAllElements();
        return;
    }

    revealObserver?.disconnect();

    revealObserver = new IntersectionObserver(
        (entries, observer) => {
            entries.forEach((entry) => {
                if (!entry.isIntersecting) {
                    return;
                }

                entry.target.classList.add("is-visible");

                observer.unobserve(entry.target);
            });
        },
        {
            threshold: 0.08,
            rootMargin: "0px 0px -24px 0px"
        }
    );

    elements.revealElements.forEach((element) => {
        if (element.classList.contains("is-visible")) {
            return;
        }

        revealObserver.observe(element);
    });

    elements.body.classList.add("js-reveal-ready");
}

function hideCursor() {
    elements.cursor?.classList.remove(
        "is-visible",
        "is-active"
    );
}

function updateCursorPosition() {
    if (!elements.cursor) {
        return;
    }

    elements.cursor.style.transform =
        `translate3d(${cursorPosition.x}px, ${cursorPosition.y}px, 0) translate(-50%, -50%)`;
}

function handlePointerMove(event) {
    if (
        !desktopPointer.matches ||
        state.reducedMotion ||
        event.pointerType !== "mouse" ||
        elements.viewer?.open ||
        elements.commandPalette?.open
    ) {
        hideCursor();
        return;
    }

    cursorPosition.x = event.clientX;
    cursorPosition.y = event.clientY;

    elements.cursor?.classList.add("is-visible");

    const interactiveTarget =
        event.target instanceof Element &&
        event.target.closest(
            "a, button, input, [role='button']"
        );

    elements.cursor?.classList.toggle(
        "is-active",
        Boolean(interactiveTarget)
    );

    if (cursorFramePending) {
        return;
    }

    cursorFramePending = true;

    requestAnimationFrame(() => {
        updateCursorPosition();
        cursorFramePending = false;
    });
}

function initializeCursor() {
    if (!elements.cursor) {
        return;
    }

    document.addEventListener(
        "pointermove",
        handlePointerMove,
        { passive: true }
    );

    document.documentElement.addEventListener(
        "pointerleave",
        hideCursor
    );

    window.addEventListener(
        "blur",
        hideCursor
    );

    desktopPointer.addEventListener("change", () => {
        hideCursor();
        requestScrollUpdate();
    });
}

function initializeKeyboardControls() {
    document.addEventListener("keydown", (event) => {
        hideCursor();

        const commandShortcut =
            (event.ctrlKey || event.metaKey) &&
            event.key.toLowerCase() === "k";

        if (commandShortcut && !event.altKey) {
            if (elements.viewer?.open) {
                return;
            }

            event.preventDefault();

            if (elements.commandPalette?.open) {
                closeCommandPalette();
            } else {
                openCommandPalette();
            }

            return;
        }

        if (elements.commandPalette?.open) {
            return;
        }

        if (elements.viewer?.open) {
            if (event.key === "ArrowLeft") {
                event.preventDefault();
                changeViewerArtwork(-1);
            }

            if (event.key === "ArrowRight") {
                event.preventDefault();
                changeViewerArtwork(1);
            }

            return;
        }

        if (event.key === "Escape" && state.menuOpen) {
            setMenuState(false, true);
            return;
        }

        if (
            isTyping(event.target) ||
            event.ctrlKey ||
            event.metaKey ||
            event.altKey ||
            event.shiftKey
        ) {
            return;
        }

        const archive = document.getElementById("archive");

        const archiveFocused =
            archive?.contains(document.activeElement);

        if (
            state.activeView === "focus" &&
            archiveFocused
        ) {
            if (event.key === "ArrowLeft") {
                event.preventDefault();
                changeFocus(-1);
            }

            if (event.key === "ArrowRight") {
                event.preventDefault();
                changeFocus(1);
            }
        }
    });
}

function initializeMotionPreferences() {
    motionPreference.addEventListener("change", (event) => {
        state.reducedMotion = event.matches;

        if (state.reducedMotion) {
            revealObserver?.disconnect();
            revealAllElements();
            hideCursor();

            if (elements.loader) {
                elements.loader.hidden = true;
            }
        } else {
            initializeRevealAnimations();
        }

        requestScrollUpdate();
    });
}

function initializeSystemInformation() {
    setText(
        elements.currentYear,
        new Date().getFullYear()
    );
}

function initializeApplication() {
    createArtworkCollection();

    initializeSystemInformation();
    initializeImageHandling();
    initializeNavigation();
    initializeArchive();
    initializeArtworkViewer();
    initializeCommandPalette();
    initializeRevealAnimations();
    initializeScrollInterface();
    initializeCursor();
    initializeKeyboardControls();
    initializeMotionPreferences();
    initializeLoader();
}

initializeApplication();
