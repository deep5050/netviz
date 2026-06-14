document.addEventListener("DOMContentLoaded", () => {
  const canvas = document.getElementById("bgp-canvas");
  if (!canvas) return;

  // Clear SVG canvas securely
  while (canvas.firstChild) {
    canvas.removeChild(canvas.firstChild);
  }

  // Create SVG groups
  const linksGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
  linksGroup.setAttribute("id", "links-group");
  canvas.appendChild(linksGroup);

  const packetsGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
  packetsGroup.setAttribute("id", "packets-group");
  canvas.appendChild(packetsGroup);

  const nodesGroup = document.createElementNS("http://www.w3.org/2000/svg", "g");
  nodesGroup.setAttribute("id", "nodes-group");
  canvas.appendChild(nodesGroup);

  // Nodes (Autonomous Systems)
  const nodes = {
    100: { id: 100, name: "Enterprise ISP", icon: "🏢", prefixes: ["192.0.2.0/24"], x: 120, y: 225 },
    200: { id: 200, name: "Transit Provider A", icon: "📡", prefixes: [], x: 360, y: 110 },
    300: { id: 300, name: "Transit Provider B", icon: "📡", prefixes: [], x: 360, y: 340 },
    400: { id: 400, name: "Cloud Host / Netflix", icon: "☁️", prefixes: ["203.0.113.0/24"], x: 600, y: 225 },
    500: { id: 500, name: "Competitor Network", icon: "🏢", prefixes: ["198.51.100.0/24"], x: 740, y: 340 }
  };

  // Peering sessions (Links)
  let links = [
    { id: "L1", n1: 100, n2: 200, active: true },
    { id: "L2", n1: 100, n2: 300, active: true },
    { id: "L3", n1: 200, n2: 300, active: true },
    { id: "L4", n1: 200, n2: 400, active: true },
    { id: "L5", n1: 300, n2: 400, active: true },
    { id: "L6", n1: 400, n2: 500, active: true }
  ];

  // Routing state for each node
  // structure: routingTables[nodeId][prefix] = [ { path: [AS-Path], nextHop: AS, status: 'Best'|'Valid' } ]
  let routingTables = {};
  let selectedNodeId = 100;
  let isConverging = false;
  let isPacketAnimating = false;
  let msgQueue = [];

  // DOM elements
  const btnSendPacket = document.getElementById("btn-send-packet");
  const btnReset = document.getElementById("btn-reset");
  const btnClearLog = document.getElementById("btn-clear-log");
  const eventLog = document.getElementById("event-log");
  const tableTitle = document.getElementById("routing-table-title");
  const tableAsnBadge = document.getElementById("routing-table-asn");
  const tablePrefixes = document.getElementById("as-prefixes");
  const tableBody = document.getElementById("bgp-table-body");

  // Helper: Create secure SVG element
  function createSvgElement(tag, attrs = {}) {
    const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [key, val] of Object.entries(attrs)) {
      el.setAttribute(key, val);
    }
    return el;
  }

  // Logger helper
  function log(message, type = "system") {
    const line = document.createElement("div");
    line.className = `py-1 border-bottom border-dark-subtle ${
      type === "withdrawal" ? "bgp-log-withdrawal" :
      type === "announcement" ? "bgp-log-announcement" : "bgp-log-system"
    }`;
    line.textContent = `[${new Date().toLocaleTimeString()}] ${message}`;
    eventLog.appendChild(line);
    eventLog.scrollTop = eventLog.scrollHeight;
  }

  // Find peering link between two nodes
  function getPeeringLink(n1, n2) {
    return links.find(l => (l.n1 === n1 && l.n2 === n2) || (l.n1 === n2 && l.n2 === n1));
  }

  // Get active peers of a node
  function getPeers(asId) {
    const peers = [];
    links.forEach(l => {
      if (l.active) {
        if (l.n1 === asId) peers.push(l.n2);
        else if (l.n2 === asId) peers.push(l.n1);
      }
    });
    return peers;
  }

  // Run DFS to find all simple loop-free paths between start AS and target AS
  function findPaths(startAs, targetAs, visited = new Set()) {
    if (startAs === targetAs) {
      return [[targetAs]];
    }
    visited.add(startAs);
    const results = [];
    const peers = getPeers(startAs);
    for (const peer of peers) {
      if (!visited.has(peer)) {
        const paths = findPaths(peer, targetAs, new Set(visited));
        for (const p of paths) {
          results.push([startAs, ...p]);
        }
      }
    }
    return results;
  }

  // Calculate Routing Tables directly based on active links
  function calculateBgpTablesDirect() {
    const allPrefixes = [
      { prefix: "192.0.2.0/24", origin: 100 },
      { prefix: "203.0.113.0/24", origin: 400 },
      { prefix: "198.51.100.0/24", origin: 500 }
    ];

    // Reset routing tables
    Object.keys(nodes).forEach(asn => {
      routingTables[asn] = {};
    });

    allPrefixes.forEach(({ prefix, origin }) => {
      Object.keys(nodes).forEach(asn => {
        const currentAs = parseInt(asn);
        if (currentAs === origin) {
          routingTables[currentAs][prefix] = [{
            path: [],
            nextHop: "Self",
            status: "Best"
          }];
          return;
        }

        // Find all paths to the origin node using active links
        const rawPaths = findPaths(currentAs, origin);
        if (rawPaths.length === 0) {
          routingTables[currentAs][prefix] = [];
          return;
        }

        // Map raw paths to BGP entries
        const routes = rawPaths.map(p => {
          // AS-Path excludes self (startAs)
          const asPath = p.slice(1);
          return {
            path: asPath,
            nextHop: p[1],
            status: "Valid"
          };
        });

        // BGP Path Selection Criteria:
        // 1. Shortest AS-Path length
        // 2. Next-hop preference policies (Tie-breakers)
        routes.sort((a, b) => {
          if (a.path.length !== b.path.length) {
            return a.path.length - b.path.length;
          }
          // Tie-breakers
          if (currentAs === 100) {
            return a.nextHop === 200 ? -1 : 1; // Prefer Transit A (200) over Transit B (300)
          }
          if (currentAs === 200) {
            return a.nextHop === 400 ? -1 : 1; // Prefer direct link to 400
          }
          if (currentAs === 300) {
            return a.nextHop === 400 ? -1 : 1; // Prefer direct link to 400
          }
          return 0;
        });

        // Mark the first route in sorted list as 'Best'
        if (routes.length > 0) {
          routes[0].status = "Best";
        }
        routingTables[currentAs][prefix] = routes;
      });
    });
  }

  // Draw peering links on SVG
  function drawLinks() {
    linksGroup.replaceChildren();

    links.forEach(l => {
      const n1Node = nodes[l.n1];
      const n2Node = nodes[l.n2];

      const group = document.createElementNS("http://www.w3.org/2000/svg", "g");
      group.className.baseVal = "bgp-line-hover";

      // Thick invisible line to make hover tapping easy
      const lineBg = createSvgElement("line", {
        x1: n1Node.x,
        y1: n1Node.y,
        x2: n2Node.x,
        y2: n2Node.y,
        class: "bgp-line-bg"
      });

      // Visual line
      let lineClass = "bgp-line";
      if (!l.active) {
        lineClass += " broken";
      } else {
        // Highlight active path from AS 100 to AS 400
        const activePath = getActivePath(100, 400, "203.0.113.0/24");
        if (activePath.length > 0) {
          for (let i = 0; i < activePath.length - 1; i++) {
            if ((activePath[i] === l.n1 && activePath[i+1] === l.n2) || 
                (activePath[i] === l.n2 && activePath[i+1] === l.n1)) {
              lineClass += " active-path";
              break;
            }
          }
        }
      }

      const line = createSvgElement("line", {
        x1: n1Node.x,
        y1: n1Node.y,
        x2: n2Node.x,
        y2: n2Node.y,
        class: lineClass
      });

      // Show small tooltips on hover to guide users
      const title = document.createElementNS("http://www.w3.org/2000/svg", "title");
      title.textContent = `Click to ${l.active ? "break" : "restore"} session between AS ${l.n1} & AS ${l.n2}`;
      group.appendChild(title);

      group.appendChild(lineBg);
      group.appendChild(line);

      // Peering click listener to toggle link status
      group.addEventListener("click", () => {
        if (isConverging || isPacketAnimating) return;
        togglePeeringLink(l.id);
      });

      linksGroup.appendChild(group);
    });
  }

  // Draw node groups on SVG
  function drawNodes() {
    nodesGroup.replaceChildren();

    Object.values(nodes).forEach(n => {
      const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
      g.setAttribute("class", `as-node ${n.id === selectedNodeId ? "active" : ""}`);
      g.setAttribute("transform", `translate(${n.x}, ${n.y})`);

      const rect = createSvgElement("rect", {
        x: -60,
        y: -35,
        width: 120,
        height: 70
      });

      const icon = createSvgElement("text", {
        x: 0,
        y: -10,
        "text-anchor": "middle",
        class: "as-icon"
      });
      icon.textContent = n.icon;

      const label = createSvgElement("text", {
        x: 0,
        y: 12,
        "text-anchor": "middle",
        class: "as-label"
      });
      label.textContent = `AS ${n.id}`;

      const sub = createSvgElement("text", {
        x: 0,
        y: 25,
        "text-anchor": "middle",
        class: "as-sub"
      });
      sub.textContent = n.prefixes.length > 0 ? n.prefixes[0] : "Transit";

      g.appendChild(rect);
      g.appendChild(icon);
      g.appendChild(label);
      g.appendChild(sub);

      // Node click listener to select AS
      g.addEventListener("click", () => {
        selectedNodeId = n.id;
        drawNodes();
        updateBgpTableDisplay();
      });

      nodesGroup.appendChild(g);
    });
  }

  // Get current active path of nodes from start As to destination prefix
  function getActivePath(startNodeId, targetNodeId, prefix) {
    let current = startNodeId;
    const path = [current];
    const visited = new Set([current]);

    while (current !== targetNodeId) {
      const routes = routingTables[current]?.[prefix] || [];
      const bestRoute = routes.find(r => r.status === "Best");
      if (!bestRoute || bestRoute.nextHop === "Self" || visited.has(bestRoute.nextHop)) {
        return []; // No route or routing loop
      }
      current = bestRoute.nextHop;
      path.push(current);
      visited.add(current);
    }
    return path;
  }

  // Update table panel data in sidebar
  function updateBgpTableDisplay() {
    const node = nodes[selectedNodeId];
    tableTitle.textContent = `${node.name} BGP Table`;
    tableAsnBadge.textContent = `AS ${node.id}`;
    tablePrefixes.textContent = node.prefixes.length > 0 ? node.prefixes.join(", ") : "None (Transit Only)";

    tableBody.replaceChildren();

    const tableRoutes = routingTables[selectedNodeId] || {};
    let empty = true;

    Object.entries(tableRoutes).forEach(([prefix, routes]) => {
      routes.forEach(r => {
        empty = false;
        const tr = document.createElement("tr");

        const tdPrefix = document.createElement("td");
        tdPrefix.textContent = prefix;

        const tdPath = document.createElement("td");
        tdPath.textContent = r.path.length > 0 ? r.path.join(" ") : "self";

        const tdNextHop = document.createElement("td");
        tdNextHop.textContent = typeof r.nextHop === "number" ? `AS ${r.nextHop}` : r.nextHop;

        const tdStatus = document.createElement("td");
        tdStatus.className = "text-end";

        const badge = document.createElement("span");
        badge.className = `badge ${r.status === "Best" ? "bg-success" : "bg-secondary"}`;
        badge.textContent = r.status;
        tdStatus.appendChild(badge);

        tr.appendChild(tdPrefix);
        tr.appendChild(tdPath);
        tr.appendChild(tdNextHop);
        tr.appendChild(tdStatus);

        tableBody.appendChild(tr);
      });
    });

    if (empty) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.setAttribute("colspan", "4");
      td.className = "text-center text-muted py-3";
      td.textContent = "Routing table is empty / Unreachable";
      tr.appendChild(td);
      tableBody.appendChild(tr);
    }
  }

  // Animate a single packet visually along a link
  function animatePacket(fromId, toId, color, text, callback) {
    const fromNode = nodes[fromId];
    const toNode = nodes[toId];

    const circle = createSvgElement("circle", {
      cx: fromNode.x,
      cy: fromNode.y,
      r: 6,
      fill: color,
      class: "packet-pulse"
    });

    let textEl = null;
    if (text) {
      textEl = createSvgElement("text", {
        x: fromNode.x,
        y: fromNode.y - 12,
        "text-anchor": "middle",
        fill: color,
        "font-size": "0.7rem",
        "font-weight": "bold",
        "font-family": "var(--bs-font-monospace)"
      });
      textEl.textContent = text;
      packetsGroup.appendChild(textEl);
    }

    packetsGroup.appendChild(circle);

    const duration = 750; // Milliseconds
    const startTime = performance.now();

    function step(now) {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);

      const cx = fromNode.x + (toNode.x - fromNode.x) * progress;
      const cy = fromNode.y + (toNode.y - fromNode.y) * progress;

      circle.setAttribute("cx", cx);
      circle.setAttribute("cy", cy);
      if (textEl) {
        textEl.setAttribute("x", cx);
        textEl.setAttribute("y", cy - 12);
      }

      if (progress < 1) {
        requestAnimationFrame(step);
      } else {
        packetsGroup.removeChild(circle);
        if (textEl) packetsGroup.removeChild(textEl);
        callback();
      }
    }

    requestAnimationFrame(step);
  }

  // Toggle Peering link failure
  function togglePeeringLink(linkId) {
    const link = links.find(l => l.id === linkId);
    if (!link) return;

    link.active = !link.active;
    isConverging = true;
    btnSendPacket.disabled = true;

    log(`Link AS ${link.n1} Peering AS ${link.n2} goes ${link.active ? "UP" : "DOWN"}!`, "system");

    // Recalculate tables directly
    const previousTables = JSON.parse(JSON.stringify(routingTables));
    calculateBgpTablesDirect();
    drawLinks();

    // Trigger BGP message announcements queue
    queueBgpConvergencePackets(link, link.active, previousTables);
  }

  // Build the message sequence to visualize convergence
  function queueBgpConvergencePackets(link, wentUp, prevTables) {
    msgQueue = [];

    // Toggling the link triggers immediate local updates in endpoints
    const endpoints = [link.n1, link.n2];
    const prefixTarget = "203.0.113.0/24"; // Focus visual updates on remote cloud prefix

    endpoints.forEach(nodeId => {
      // Find if best route changed for the endpoint
      const prevBest = prevTables[nodeId]?.[prefixTarget]?.find(r => r.status === "Best");
      const currentBest = routingTables[nodeId]?.[prefixTarget]?.find(r => r.status === "Best");

      if (JSON.stringify(prevBest) !== JSON.stringify(currentBest)) {
        // Node experienced route change, advertise to all active peers
        const peers = getPeers(nodeId);
        peers.forEach(peerId => {
          if (peerId !== link.n1 && peerId !== link.n2) {
            // Queue messages
            const type = currentBest ? "ANNOUNCE" : "WITHDRAW";
            msgQueue.push({
              from: nodeId,
              to: peerId,
              type: type,
              prefix: prefixTarget,
              path: currentBest ? currentBest.path : []
            });
          }
        });
      }
    });

    // Handle mid-transit propagation ripples
    if (msgQueue.length > 0) {
      processNextMessageQueueItem(prevTables);
    } else {
      finalizeConvergence();
    }
  }

  // Process visual packets sequentially
  function processNextMessageQueueItem(prevTables) {
    if (msgQueue.length === 0) {
      finalizeConvergence();
      return;
    }

    const msg = msgQueue.shift();
    const linkObj = getPeeringLink(msg.from, msg.to);
    if (!linkObj || !linkObj.active) {
      // Peering session broke mid-transit
      processNextMessageQueueItem(prevTables);
      return;
    }

    const color = msg.type === "ANNOUNCE" ? "#10b981" : "#ef4444";
    const text = msg.type === "ANNOUNCE" ? "UPDATE" : "WITHDRAW";

    animatePacket(msg.from, msg.to, color, text, () => {
      // Process packet arrival
      const currentBest = routingTables[msg.to]["203.0.113.0/24"]?.find(r => r.status === "Best");
      const prevBest = prevTables[msg.to]?.["203.0.113.0/24"]?.find(r => r.status === "Best");

      if (msg.type === "ANNOUNCE") {
        log(`AS ${msg.to} received BGP Announcement from AS ${msg.from} for prefix ${msg.prefix} (AS-Path: ${msg.path.join(" ") || "self"})`, "announcement");
      } else {
        log(`AS ${msg.to} received BGP Withdrawal from AS ${msg.from} for prefix ${msg.prefix}`, "withdrawal");
      }

      // Flash target node yellow
      const nodeGroup = nodesGroup.childNodes[Object.keys(nodes).indexOf(msg.to.toString())];
      if (nodeGroup) {
        const rect = nodeGroup.querySelector("rect");
        rect.style.fill = "#fef08a"; // Yellow flash
        setTimeout(() => {
          rect.style.fill = msg.to === selectedNodeId ? "#f0f7ff" : "#ffffff";
        }, 400);
      }

      // If receiver's routing table best path changed, propagate updates to peers
      if (JSON.stringify(prevBest) !== JSON.stringify(currentBest)) {
        if (currentBest) {
          log(`AS ${msg.to} routing table updated. New best path selected: AS ${currentBest.nextHop} (Path: ${currentBest.path.join(" ")})`, "system");
        } else {
          log(`AS ${msg.to} routing table updated. No path to prefix ${msg.prefix} remains!`, "withdrawal");
        }

        const peers = getPeers(msg.to);
        peers.forEach(peerId => {
          if (peerId !== msg.from) { // Don't loop back to sender
            msgQueue.push({
              from: msg.to,
              to: peerId,
              type: currentBest ? "ANNOUNCE" : "WITHDRAW",
              prefix: msg.prefix,
              path: currentBest ? currentBest.path : []
            });
          }
        });
      }

      // Pulse update BGP Table panel
      updateBgpTableDisplay();
      drawLinks();

      // Proceed with remaining queued items after minor delay
      setTimeout(() => {
        processNextMessageQueueItem(prevTables);
      }, 100);
    });
  }

  // Log completion of routing updates
  function finalizeConvergence() {
    isConverging = false;
    btnSendPacket.disabled = false;
    log("BGP Routing Convergence complete. Network stabilized.", "system");
    drawLinks();
  }

  // Animate a Data Packet flowing hop-by-hop along the BGP Path
  function sendDataPacket() {
    if (isConverging || isPacketAnimating) return;

    const prefix = "203.0.113.0/24";
    const path = getActivePath(100, 400, prefix);

    if (path.length === 0) {
      log("Data packet dropped at AS 100. Destination 203.0.113.0/24 host is unreachable (no BGP route found).", "withdrawal");
      // Pulse node red
      const nodeGroup = nodesGroup.childNodes[0]; // AS 100
      if (nodeGroup) {
        const rect = nodeGroup.querySelector("rect");
        rect.style.fill = "#fecaca"; // red
        setTimeout(() => {
          rect.style.fill = selectedNodeId === 100 ? "#f0f7ff" : "#ffffff";
        }, 500);
      }
      return;
    }

    isPacketAnimating = true;
    btnSendPacket.disabled = true;
    btnReset.disabled = true;
    log(`Sending Data Packet from AS 100 to AS 400 (Dest: 203.0.113.10)`, "system");

    let currentHopIndex = 0;

    function hop() {
      if (currentHopIndex >= path.length - 1) {
        // Arrived!
        log(`Data Packet arrived at destination AS 400 successfully.`, "announcement");
        isPacketAnimating = false;
        btnSendPacket.disabled = false;
        btnReset.disabled = false;
        return;
      }

      const from = path[currentHopIndex];
      const to = path[currentHopIndex + 1];
      currentHopIndex++;

      log(`Forwarding packet: AS ${from} &rarr; AS ${to} along selected path`, "system");

      animatePacket(from, to, "#0d6efd", "DATA", () => {
        hop();
      });
    }

    hop();
  }

  // Reset to initial topology
  function resetpeeringLinks() {
    if (isConverging || isPacketAnimating) return;

    links.forEach(l => {
      l.active = true;
    });

    log("Peering links reset. All BGP sessions initialized UP.", "system");
    calculateBgpTablesDirect();
    drawLinks();
    drawNodes();
    updateBgpTableDisplay();
  }

  // Add click listeners to button controls
  btnSendPacket.addEventListener("click", sendDataPacket);
  btnReset.addEventListener("click", resetpeeringLinks);
  btnClearLog.addEventListener("click", () => {
    eventLog.replaceChildren();
    log("Console log cleared.", "system");
  });

  // Initial render
  calculateBgpTablesDirect();
  drawLinks();
  drawNodes();
  updateBgpTableDisplay();
  log("BGP simulator initialized. All peering sessions established. Click on links or nodes to experiment.", "system");
});
