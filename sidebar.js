document.addEventListener("DOMContentLoaded", () => {
  const sidebarContainer = document.getElementById("sidebarMenu");
  if (!sidebarContainer) return;

  // Define the menu structure with categories
  const menuItems = [
    { title: "Home", url: "index.html" },
    { header: "Network Tools" },
    { title: "CIDR Visualizer", url: "cidr.html" },
    { title: "Protocol Headers", url: "headers.html" },
    { title: "DHCP Animation", url: "dhcp.html" },
    { header: "Core Protocols" },
    { title: "ARP Discovery", url: "arp.html" },
    { title: "ICMP & Traceroute", url: "icmp.html" },
    { title: "TCP State Machine", url: "tcp-state.html" },
    { header: "Switching & VLANs" },
    { title: "VLAN Domains", url: "vlan-domain.html" },
    { title: "Access & Trunk Links", url: "vlan-trunk.html" },
    { header: "Linux Networking" },
    { title: "Kernel RX Path", url: "kernel-rx.html" },
    { title: "Netfilter / iptables", url: "iptables.html" }
  ];

  const currentPath = window.location.pathname.split("/").pop() || "index.html";

  let html = '<div class="position-sticky"><ul class="nav flex-column px-2">';

  menuItems.forEach(item => {
    if (item.header) {
      html += `<li class="nav-item mt-3"><span class="nav-link text-muted small fw-bold text-uppercase pb-2">${item.header}</span></li>`;
    } else if (item.url) {
      const isActive = currentPath === item.url ? "active" : "";
      html += `<li class="nav-item"><a class="nav-link ${isActive}" href="${item.url}">${item.title}</a></li>`;
    }
  });

  html += '</ul></div>';

  sidebarContainer.innerHTML = html;
});
