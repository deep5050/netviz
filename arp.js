document.addEventListener('DOMContentLoaded', () => {
  const nodes = {
    pc1: { id: 'pc1', ip: '10.0.0.1', mac: 'AA:AA:AA:AA:AA:AA', cache: {} },
    pc2: { id: 'pc2', ip: '10.0.0.2', mac: 'BB:BB:BB:BB:BB:BB', cache: {} },
    pc3: { id: 'pc3', ip: '10.0.0.3', mac: 'CC:CC:CC:CC:CC:CC', cache: {} },
    pc4: { id: 'pc4', ip: '10.0.0.4', mac: 'DD:DD:DD:DD:DD:DD', cache: {} }
  };

  const canvas = document.getElementById('network-canvas');
  const switchEl = document.getElementById('switch');
  const eventLog = document.getElementById('event-log');
  
  const btnPing = document.getElementById('btn-ping');
  const btnClear = document.getElementById('btn-clear');
  const selSrc = document.getElementById('src-node');
  const selDst = document.getElementById('dst-node');

  let animationInProgress = false;

  // --- Utility Functions ---

  function logEvent(msg, nodeColor = '#fff') {
    const time = new Date().toISOString().substring(11, 23);
    const msgEl = document.createElement('div');
    msgEl.innerHTML = `<span style="color: #6c757d">[${time}]</span> <span style="color: ${nodeColor}">${msg}</span>`;
    eventLog.appendChild(msgEl);
    eventLog.scrollTop = eventLog.scrollHeight;
  }

  function getCenterCoords(el) {
    const rect = el.getBoundingClientRect();
    const canvasRect = canvas.getBoundingClientRect();
    return {
      x: rect.left - canvasRect.left + rect.width / 2,
      y: rect.top - canvasRect.top + rect.height / 2
    };
  }

  function renderCache(nodeId) {
    const tbody = document.getElementById(`tbody-${nodeId}`);
    const cache = nodes[nodeId].cache;
    const entries = Object.entries(cache);
    
    if (entries.length === 0) {
      tbody.innerHTML = '<tr><td colspan="2" class="text-center text-muted">Cache is empty</td></tr>';
      return;
    }

    tbody.innerHTML = entries.map(([ip, mac]) => `<tr><td>${ip}</td><td>${mac}</td></tr>`).join('');
  }

  function renderAllCaches() {
    Object.keys(nodes).forEach(renderCache);
  }

  // Draw lines from Switch to each Node
  function drawLinks() {
    // Remove existing
    document.querySelectorAll('.link').forEach(el => el.remove());
    
    const swCenter = getCenterCoords(switchEl);
    
    Object.keys(nodes).forEach(id => {
      const nodeEl = document.getElementById(id);
      const nCenter = getCenterCoords(nodeEl);
      
      const length = Math.hypot(nCenter.x - swCenter.x, nCenter.y - swCenter.y);
      const angle = Math.atan2(nCenter.y - swCenter.y, nCenter.x - swCenter.x) * 180 / Math.PI;
      
      const line = document.createElement('div');
      line.className = 'link';
      line.style.width = `${length}px`;
      line.style.height = '2px';
      line.style.left = `${swCenter.x}px`;
      line.style.top = `${swCenter.y}px`;
      line.style.transform = `rotate(${angle}deg)`;
      canvas.appendChild(line);
    });
  }

  // Trigger on resize just in case
  window.addEventListener('resize', drawLinks);
  setTimeout(drawLinks, 100);

  // --- Animation Core ---

  function animatePacket(type, label, startEl, endEl, duration = 1500) {
    return new Promise((resolve) => {
      const start = getCenterCoords(startEl);
      const end = getCenterCoords(endEl);

      const packet = document.createElement('div');
      packet.className = `packet ${type}`;
      packet.innerHTML = label;
      
      packet.style.left = `${start.x}px`;
      packet.style.top = `${start.y}px`;
      
      canvas.appendChild(packet);

      // Trigger reflow
      packet.offsetWidth;

      packet.style.left = `${end.x}px`;
      packet.style.top = `${end.y}px`;

      setTimeout(() => {
        resolve(packet);
      }, duration);
    });
  }

  // --- Business Logic ---

  async function executePing() {
    if (animationInProgress) return;
    
    const srcId = selSrc.value;
    const dstId = selDst.value;

    if (srcId === dstId) {
      logEvent(`> ${srcId.toUpperCase()} cannot ping itself.`, '#dc3545');
      return;
    }

    const srcNode = nodes[srcId];
    const dstNode = nodes[dstId];

    animationInProgress = true;
    btnPing.disabled = true;
    btnClear.disabled = true;

    logEvent(`> Initiating Ping from ${srcId.toUpperCase()} (${srcNode.ip}) to ${dstNode.ip}...`, '#0dcaf0');

    let targetMac = srcNode.cache[dstNode.ip];

    // 1. Check ARP Cache
    if (!targetMac) {
      logEvent(`> MAC address for ${dstNode.ip} not in ARP cache. Initiating ARP Request.`, '#fd7e14');
      
      // ARP REQUEST (Broadcast)
      logEvent(`[${srcId.toUpperCase()}] Broadcasting ARP: "Who has ${dstNode.ip}? Tell ${srcNode.ip}"`);
      
      // Node to Switch
      let p = await animatePacket('arp-req', 'ARP Req (Bcast)', document.getElementById(srcId), switchEl);
      p.remove();

      // Switch to all others
      const promises = [];
      const packets = [];
      Object.keys(nodes).forEach(id => {
        if (id !== srcId) {
          promises.push(animatePacket('arp-req', 'ARP Req', switchEl, document.getElementById(id)).then(pkt => {
            packets.push({ id, pkt });
          }));
        }
      });
      await Promise.all(promises);

      // Evaluate logic at receivers
      for (const { id, pkt } of packets) {
        if (id === dstId) {
          logEvent(`[${id.toUpperCase()}] Received ARP Request. IP matches!`, '#198754');
          pkt.remove();
          // Update target's cache with source (typical ARP behavior)
          nodes[id].cache[srcNode.ip] = srcNode.mac;
          renderCache(id);
        } else {
          // Drop packet
          pkt.style.opacity = '0';
          setTimeout(() => pkt.remove(), 500);
          logEvent(`[${id.toUpperCase()}] Dropped ARP Req. IP ${nodes[id].ip} != ${dstNode.ip}`);
        }
      }

      await new Promise(r => setTimeout(r, 500)); // Small pause

      // ARP REPLY (Unicast)
      logEvent(`[${dstId.toUpperCase()}] Sending Unicast ARP Reply to ${srcNode.mac}`, '#198754');
      let pRep = await animatePacket('arp-rep', `ARP Rep (${dstNode.mac})`, document.getElementById(dstId), switchEl);
      pRep.remove();

      pRep = await animatePacket('arp-rep', `ARP Rep (${dstNode.mac})`, switchEl, document.getElementById(srcId));
      pRep.remove();

      logEvent(`[${srcId.toUpperCase()}] Received ARP Reply. Updating Cache.`, '#198754');
      srcNode.cache[dstNode.ip] = dstNode.mac;
      targetMac = dstNode.mac;
      renderCache(srcId);

      await new Promise(r => setTimeout(r, 500));
    } else {
      logEvent(`> MAC address found in cache: ${targetMac}. Skipping ARP.`, '#198754');
    }

    // 2. Perform ICMP Ping
    logEvent(`[${srcId.toUpperCase()}] Sending ICMP Echo Request to ${targetMac}`);
    let pIcmp = await animatePacket('icmp', 'ICMP Echo Req', document.getElementById(srcId), switchEl, 1200);
    pIcmp.remove();

    pIcmp = await animatePacket('icmp', 'ICMP Echo Req', switchEl, document.getElementById(dstId), 1200);
    pIcmp.remove();

    logEvent(`[${dstId.toUpperCase()}] Received Echo Request. Sending Echo Reply.`);
    let pIcmpRep = await animatePacket('icmp', 'ICMP Echo Rep', document.getElementById(dstId), switchEl, 1200);
    pIcmpRep.remove();

    pIcmpRep = await animatePacket('icmp', 'ICMP Echo Rep', switchEl, document.getElementById(srcId), 1200);
    pIcmpRep.remove();

    logEvent(`[${srcId.toUpperCase()}] Received ICMP Echo Reply! Ping Successful.`, '#0dcaf0');
    logEvent(`-----------------------------------------`);

    animationInProgress = false;
    btnPing.disabled = false;
    btnClear.disabled = false;
  }

  function clearCaches() {
    if (animationInProgress) return;
    Object.keys(nodes).forEach(id => {
      nodes[id].cache = {};
    });
    renderAllCaches();
    logEvent('> Cleared all ARP Caches.', '#ffc107');
  }

  // Events
  btnPing.addEventListener('click', executePing);
  btnClear.addEventListener('click', clearCaches);

});
