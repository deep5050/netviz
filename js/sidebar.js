document.addEventListener("DOMContentLoaded", () => {
  const sidebarContainer = document.getElementById("sidebarMenu");
  if (!sidebarContainer) return;

  const isRoot = !window.location.pathname.includes('/pages/');
  const rootPrefix = isRoot ? '' : '../';
  const pagesPrefix = isRoot ? 'pages/' : '';

  const currentFilename = window.location.pathname.split("/").pop() || "index.html";

  // Categories and their pages
  const categories = [
    {
      id: "tools",
      name: "Network Tools",
      icon: "🛠️",
      items: [
        { title: "CIDR Visualizer", url: pagesPrefix + "cidr.html" },
        { title: "Protocol Headers", url: pagesPrefix + "headers.html" }
      ]
    },
    {
      id: "games",
      name: "Interactive Games",
      icon: "🎮",
      items: [
        { title: "Connection Challenge", url: pagesPrefix + "pc-setup.html" },
        { title: "IP Fragmentation", url: pagesPrefix + "fragmentation.html" },
        { title: "Physical Cabling Lab", url: pagesPrefix + "cabling-lab.html" }
      ]
    },
    {
      id: "protocols",
      name: "Core Protocols",
      icon: "🌐",
      items: [
        { title: "ARP Discovery", url: pagesPrefix + "arp.html" },
        { title: "DHCP Animation", url: pagesPrefix + "dhcp.html" },
        { title: "ICMP & Traceroute", url: pagesPrefix + "icmp.html" },
        { title: "TCP State Machine", url: pagesPrefix + "tcp-state.html" },
        { title: "DNS Resolution", url: pagesPrefix + "dns-journey.html" }
      ]
    },
    {
      id: "switching",
      name: "Switching & VLANs",
      icon: "🔀",
      items: [
        { title: "VLAN Domains", url: pagesPrefix + "vlan-domain.html" },
        { title: "Access & Trunk Links", url: pagesPrefix + "vlan-trunk.html" }
      ]
    },
    {
      id: "routing",
      name: "Routing & NAT",
      icon: "🧭",
      items: [
        { title: "NAT & PAT", url: pagesPrefix + "nat.html" },
        { title: "BGP Pathfinder", url: pagesPrefix + "bgp.html" }
      ]
    },
    {
      id: "linux",
      name: "Linux Networking",
      icon: "🐧",
      items: [
        { title: "Kernel RX Path", url: pagesPrefix + "kernel-rx.html" },
        { title: "Netfilter / iptables", url: pagesPrefix + "iptables.html" }
      ]
    }
  ];

  // Clear container securely
  sidebarContainer.replaceChildren();

  // Create brand
  const brandDiv = document.createElement("div");
  brandDiv.className = "sidebar-brand";
  const brandSpan = document.createElement("span");
  brandSpan.className = "fs-4 fw-bold text-primary";
  brandSpan.textContent = "🌐 NetViz";
  brandDiv.appendChild(brandSpan);
  sidebarContainer.appendChild(brandDiv);

  // Create Home section
  const homeDiv = document.createElement("div");
  homeDiv.className = "px-2";
  const homeUl = document.createElement("ul");
  homeUl.className = "nav flex-column mb-3";
  const homeLi = document.createElement("li");
  homeLi.className = "nav-item";
  const homeA = document.createElement("a");
  const isHomeActive = currentFilename === "index.html";
  homeA.className = `nav-link ${isHomeActive ? "active" : ""}`;
  homeA.href = rootPrefix + "index.html";
  homeA.textContent = "🏠 Home";
  homeLi.appendChild(homeA);
  homeUl.appendChild(homeLi);
  homeDiv.appendChild(homeUl);
  sidebarContainer.appendChild(homeDiv);

  // Create categories wrapper
  const categoriesDiv = document.createElement("div");
  categoriesDiv.className = "sidebar-categories px-2";

  categories.forEach(cat => {
    let hasActiveChild = false;
    const itemsList = [];

    cat.items.forEach(item => {
      const itemFilename = item.url.split("/").pop();
      const isActive = currentFilename === itemFilename;
      if (isActive) {
        hasActiveChild = true;
      }

      const li = document.createElement("li");
      li.className = "nav-item";

      const a = document.createElement("a");
      a.className = `nav-link ${isActive ? "active" : ""}`;
      a.href = item.url;
      a.textContent = item.title;

      li.appendChild(a);
      itemsList.push(li);
    });

    // Main Category Container
    const catContainer = document.createElement("div");
    catContainer.className = `sidebar-category ${hasActiveChild ? "expanded" : ""}`;
    catContainer.id = `cat-${cat.id}`;

    // Header Button
    const button = document.createElement("button");
    button.className = "sidebar-category-header";
    button.setAttribute("aria-expanded", hasActiveChild ? "true" : "false");

    const titleWrapper = document.createElement("span");
    titleWrapper.className = "category-title-wrapper";

    const iconSpan = document.createElement("span");
    iconSpan.textContent = cat.icon;

    const nameSpan = document.createElement("span");
    nameSpan.textContent = cat.name;

    titleWrapper.appendChild(iconSpan);
    titleWrapper.appendChild(nameSpan);
    button.appendChild(titleWrapper);

    // Chevron SVG using DOMParser to safely load static structure
    const chevronSvgString = `
      <svg class="chevron-icon" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <polyline points="9 18 15 12 9 6"></polyline>
      </svg>
    `;
    const doc = new DOMParser().parseFromString(chevronSvgString, "image/svg+xml");
    button.appendChild(doc.documentElement);

    catContainer.appendChild(button);

    // Content container
    const contentDiv = document.createElement("div");
    contentDiv.className = "sidebar-category-content";
    if (hasActiveChild) {
      contentDiv.style.maxHeight = "none";
    } else {
      contentDiv.style.maxHeight = "0px";
    }

    const ul = document.createElement("ul");
    ul.className = "nav flex-column ps-2 py-1";
    itemsList.forEach(li => ul.appendChild(li));

    contentDiv.appendChild(ul);
    catContainer.appendChild(contentDiv);
    categoriesDiv.appendChild(catContainer);

    // Setup interactive toggle logic
    button.addEventListener("click", () => {
      const isCurrentlyExpanded = catContainer.classList.contains("expanded");
      if (isCurrentlyExpanded) {
        // Smooth Collapse
        contentDiv.style.maxHeight = contentDiv.scrollHeight + "px";
        contentDiv.offsetHeight; // Force reflow
        contentDiv.style.maxHeight = "0px";
        catContainer.classList.remove("expanded");
        button.setAttribute("aria-expanded", "false");
      } else {
        // Smooth Expand
        catContainer.classList.add("expanded");
        button.setAttribute("aria-expanded", "true");
        contentDiv.style.maxHeight = contentDiv.scrollHeight + "px";

        // Reset to none after animation completes so it works with transitions and dynamic height updates
        const onTransitionEnd = (e) => {
          if (e.propertyName === "max-height" && catContainer.classList.contains("expanded")) {
            contentDiv.style.maxHeight = "none";
          }
          contentDiv.removeEventListener("transitionend", onTransitionEnd);
        };
        contentDiv.addEventListener("transitionend", onTransitionEnd);
      }
    });
  });

  sidebarContainer.appendChild(categoriesDiv);
});
