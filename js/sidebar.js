document.addEventListener("DOMContentLoaded", () => {
  const sidebarContainer = document.getElementById("sidebarMenu");
  if (!sidebarContainer) return;

  const isRoot = !window.location.pathname.includes('/pages/');
  const rootPrefix = isRoot ? '' : '../';
  const pagesPrefix = isRoot ? 'pages/' : '';

  // Define the menu structure with categories
  const menuItems = [
    { title: "Home", url: rootPrefix + "index.html" },
    { header: "Network Tools" },
    { title: "CIDR Visualizer", url: pagesPrefix + "cidr.html" },
    { title: "Protocol Headers", url: pagesPrefix + "headers.html" },
    { title: "DHCP Animation", url: pagesPrefix + "dhcp.html" },
    { header: "Interactive Games" },
    { title: "Connection Challenge", url: pagesPrefix + "pc-setup.html" },
    { title: "IP Fragmentation", url: pagesPrefix + "fragmentation.html" },
    { title: "Physical Cabling Lab", url: pagesPrefix + "cabling-lab.html" },
    { header: "Core Protocols" },
    { title: "ARP Discovery", url: pagesPrefix + "arp.html" },
    { title: "ICMP & Traceroute", url: pagesPrefix + "icmp.html" },
    { title: "TCP State Machine", url: pagesPrefix + "tcp-state.html" },
    { title: "DNS Resolution", url: pagesPrefix + "dns-journey.html" },
    { header: "Switching & VLANs" },
    { title: "VLAN Domains", url: pagesPrefix + "vlan-domain.html" },
    { title: "Access & Trunk Links", url: pagesPrefix + "vlan-trunk.html" },
    { header: "Routing & NAT" },
    { title: "NAT & PAT", url: pagesPrefix + "nat.html" },
    { header: "Linux Networking" },
    { title: "Kernel RX Path", url: pagesPrefix + "kernel-rx.html" },
    { title: "Netfilter / iptables", url: pagesPrefix + "iptables.html" }
  ];

  const currentFilename = window.location.pathname.split("/").pop() || "index.html";

  let html = '<div class="position-sticky"><ul class="nav flex-column px-2">';

  menuItems.forEach(item => {
    if (item.header) {
      html += `<li class="nav-item mt-3"><span class="nav-link text-muted small fw-bold text-uppercase pb-2">${item.header}</span></li>`;
    } else if (item.url) {
      const itemFilename = item.url.split("/").pop();
      const isActive = currentFilename === itemFilename ? "active" : "";
      html += `<li class="nav-item"><a class="nav-link ${isActive}" href="${item.url}">${item.title}</a></li>`;
    }
  });

  html += '</ul></div>';

  sidebarContainer.innerHTML = html;
});
