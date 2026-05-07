document.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('network-canvas');
  const eventLog = document.getElementById('event-log');
  const tbody = document.getElementById('conntrack-body');

  const btnSnat1 = document.getElementById('btn-snat1');
  const btnSnat2 = document.getElementById('btn-snat2');
  const btnDnat = document.getElementById('btn-dnat');

  let animationInProgress = false;
  let conntrackTable = [];

  // Port Fwd Rules
  const dnatRules = [
    { publicPort: 80, internalIp: '192.168.1.10', internalPort: 80 }
  ];

  // --- Utils ---
  function logEvent(msg, color = '#fff') {
    const time = new Date().toISOString().substring(11, 23);
    const msgEl = document.createElement('div');
    msgEl.innerHTML = `<span style="color: #6c757d">[${time}]</span> <span style="color: ${color}">${msg}</span>`;
    eventLog.appendChild(msgEl);
    eventLog.scrollTop = eventLog.scrollHeight;
  }

  function getCenterCoords(elId) {
    const el = document.getElementById(elId);
    const rect = el.getBoundingClientRect();
    const canvasRect = canvas.getBoundingClientRect();
    return {
      x: rect.left - canvasRect.left + rect.width / 2,
      y: rect.top - canvasRect.top + rect.height / 2
    };
  }

  function drawLinks() {
    const router = getCenterCoords('node-router');
    const nodes = ['node-pc1', 'node-pc2', 'node-server'];
    
    nodes.forEach(id => {
      const node = getCenterCoords(id);
      const link = document.getElementById(`link-${id.split('-')[1]}`);
      
      const length = Math.hypot(node.x - router.x, node.y - router.y);
      const angle = Math.atan2(node.y - router.y, node.x - router.x) * 180 / Math.PI;
      
      link.style.width = `${length}px`;
      link.style.left = `${router.x}px`;
      link.style.top = `${router.y}px`;
      link.style.transform = `rotate(${angle}deg)`;
    });
  }

  window.addEventListener('resize', drawLinks);
  setTimeout(drawLinks, 100);

  // --- UI Update ---
  function renderConntrack(highlightId = null) {
    if (conntrackTable.length === 0) {
      tbody.innerHTML = '<tr><td colspan="3" class="text-muted py-4">No active connections</td></tr>';
      return;
    }

    tbody.innerHTML = conntrackTable.map(c => `
      <tr class="${c.id === highlightId ? 'highlight-row' : ''}">
        <td class="text-start"><span class="badge bg-${c.state === 'ESTABLISHED' ? 'success' : 'warning'}">${c.state}</span></td>
        <td>
          <div style="font-size:0.75rem; color:#6c757d;">SRC: <span style="color:#212529">${c.origSrc}</span></div>
          <div style="font-size:0.75rem; color:#6c757d;">DST: <span style="color:#212529">${c.origDst}</span></div>
        </td>
        <td>
          <div style="font-size:0.75rem; color:#6c757d;">SRC: <span style="color:#212529">${c.replySrc}</span></div>
          <div style="font-size:0.75rem; color:#6c757d;">DST: <span style="color:#212529">${c.replyDst}</span></div>
        </td>
      </tr>
    `).join('');
  }

  function addConntrack(origSrc, origDst, replySrc, replyDst) {
    const id = Date.now();
    conntrackTable.push({
      id,
      state: 'NEW',
      origSrc, origDst,
      replySrc, replyDst
    });
    renderConntrack(id);
    return id;
  }

  function updateConntrackState(id, state) {
    const entry = conntrackTable.find(c => c.id === id);
    if (entry) {
      entry.state = state;
      renderConntrack(id);
    }
  }

  // --- Animation ---
  function createPacket(src, dst, bg = '#fff', border = '#0dcaf0') {
    const packet = document.createElement('div');
    packet.className = 'packet';
    packet.style.backgroundColor = bg;
    packet.style.borderColor = border;
    packet.innerHTML = `
      <div class="packet-header">
        <span style="color: #198754">S: ${src}</span>
        <span style="color: #dc3545">D: ${dst}</span>
      </div>
    `;
    canvas.appendChild(packet);
    return packet;
  }

  function updatePacketText(packet, src, dst) {
    packet.innerHTML = `
      <div class="packet-header">
        <span style="color: #198754">S: ${src}</span>
        <span style="color: #dc3545">D: ${dst}</span>
      </div>
    `;
  }

  function animateHop(packet, startNodeId, endNodeId, duration = 2500) {
    return new Promise((resolve) => {
      const start = getCenterCoords(startNodeId);
      const end = getCenterCoords(endNodeId);

      packet.style.transition = 'none';
      packet.style.left = `${start.x}px`;
      packet.style.top = `${start.y}px`;

      packet.offsetWidth; // reflow

      packet.style.transition = `left ${duration/1000}s linear, top ${duration/1000}s linear`;
      packet.style.left = `${end.x}px`;
      packet.style.top = `${end.y}px`;

      setTimeout(() => resolve(), duration);
    });
  }

  function setButtonsState(disabled) {
    btnSnat1.disabled = disabled;
    btnSnat2.disabled = disabled;
    btnDnat.disabled = disabled;
  }

  // --- Logic ---
  async function runSNAT(sourceIp, pcNodeId) {
    if (animationInProgress) return;
    animationInProgress = true;
    setButtonsState(true);

    const clientPort = Math.floor(Math.random() * 10000) + 50000;
    const serverIp = '8.8.8.8';
    const serverPort = 80;
    const routerWanIp = '203.0.113.1';
    const mappedPort = clientPort; // Assume NAT maps 1:1 for simplicity

    logEvent(`[${sourceIp}] Initiating connection to Web Server ${serverIp}:${serverPort}...`, '#0dcaf0');
    
    // Outbound
    let pSrc = `${sourceIp}:${clientPort}`;
    let pDst = `${serverIp}:${serverPort}`;
    let packet = createPacket(pSrc, pDst);

    await animateHop(packet, pcNodeId, 'node-router');

    // At Router (Outbound)
    logEvent(`[Router] Received outbound packet from ${pSrc}. Checking conntrack...`);
    await new Promise(r => setTimeout(r, 800));

    // Create SNAT Conntrack
    logEvent(`[Router] No connection found. Performing SNAT (Source NAT). Rewriting Source IP.`, '#ffc107');
    const connId = addConntrack(
      `${sourceIp}:${clientPort}`, `${serverIp}:${serverPort}`,
      `${serverIp}:${serverPort}`, `${routerWanIp}:${mappedPort}`
    );

    pSrc = `${routerWanIp}:${mappedPort}`;
    updatePacketText(packet, pSrc, pDst);
    packet.style.borderColor = '#fd7e14'; // Change color to show NAT
    
    await new Promise(r => setTimeout(r, 800));
    logEvent(`[Router] Forwarding to Internet -> Src: ${pSrc}, Dst: ${pDst}`);
    
    await animateHop(packet, 'node-router', 'node-server');
    packet.remove();

    logEvent(`[Web Server] Received request from ${pSrc}. Generating reply...`, '#198754');
    await new Promise(r => setTimeout(r, 1000));

    // Inbound (Reply)
    pSrc = `${serverIp}:${serverPort}`;
    pDst = `${routerWanIp}:${mappedPort}`;
    packet = createPacket(pSrc, pDst, '#fff', '#198754');

    updateConntrackState(connId, 'ESTABLISHED');
    logEvent(`[Web Server] Sending reply to ${pDst}...`);

    await animateHop(packet, 'node-server', 'node-router');

    // At Router (Inbound)
    logEvent(`[Router] Received inbound reply from ${pSrc}. Checking conntrack...`);
    await new Promise(r => setTimeout(r, 800));

    logEvent(`[Router] Match found in conntrack (ESTABLISHED). Reversing SNAT.`, '#ffc107');
    
    // Reverse SNAT
    pDst = `${sourceIp}:${clientPort}`;
    updatePacketText(packet, pSrc, pDst);
    packet.style.borderColor = '#0dcaf0';

    await new Promise(r => setTimeout(r, 800));
    logEvent(`[Router] Forwarding to LAN -> Src: ${pSrc}, Dst: ${pDst}`);

    await animateHop(packet, 'node-router', pcNodeId);
    packet.remove();

    logEvent(`[${sourceIp}] Reply received successfully!`, '#0dcaf0');
    logEvent('-----------------------------------------');

    animationInProgress = false;
    setButtonsState(false);
  }

  async function runDNAT() {
    if (animationInProgress) return;
    animationInProgress = true;
    setButtonsState(true);

    const clientIp = '8.8.8.8'; // Let's say someone from internet
    const clientPort = Math.floor(Math.random() * 10000) + 40000;
    const routerWanIp = '203.0.113.1';
    const routerWanPort = 80;

    logEvent(`[Internet User] Attempting to access Public IP ${routerWanIp}:${routerWanPort}...`, '#0dcaf0');
    
    // Inbound from Internet
    let pSrc = `${clientIp}:${clientPort}`;
    let pDst = `${routerWanIp}:${routerWanPort}`;
    let packet = createPacket(pSrc, pDst, '#fff', '#dc3545');

    await animateHop(packet, 'node-server', 'node-router');

    // At Router (Inbound)
    logEvent(`[Router] Received inbound packet from ${pSrc} destined for ${pDst}.`);
    await new Promise(r => setTimeout(r, 800));

    const rule = dnatRules.find(r => r.publicPort === routerWanPort);
    if (!rule) {
      logEvent(`[Router] No port forwarding rule for port ${routerWanPort}. Dropping packet.`, '#dc3545');
      packet.remove();
      animationInProgress = false;
      setButtonsState(false);
      return;
    }

    logEvent(`[Router] Port Forwarding rule matched (DNAT). Translating Destination IP.`, '#ffc107');
    
    const internalDest = `${rule.internalIp}:${rule.internalPort}`;
    const connId = addConntrack(
      `${clientIp}:${clientPort}`, `${routerWanIp}:${routerWanPort}`,
      `${internalDest}`, `${clientIp}:${clientPort}`
    );

    pDst = internalDest;
    updatePacketText(packet, pSrc, pDst);
    packet.style.borderColor = '#fd7e14';
    
    await new Promise(r => setTimeout(r, 800));
    logEvent(`[Router] Forwarding to LAN -> Src: ${pSrc}, Dst: ${pDst}`);

    await animateHop(packet, 'node-router', 'node-pc1');
    packet.remove();

    logEvent(`[PC1 (Web Server)] Received inbound request. Processing...`, '#198754');
    await new Promise(r => setTimeout(r, 1000));

    // Outbound Reply
    pSrc = internalDest;
    pDst = `${clientIp}:${clientPort}`;
    packet = createPacket(pSrc, pDst, '#fff', '#198754');

    updateConntrackState(connId, 'ESTABLISHED');
    logEvent(`[PC1] Sending reply back to internet user...`);

    await animateHop(packet, 'node-pc1', 'node-router');

    // At Router (Outbound)
    logEvent(`[Router] Received outbound reply from ${pSrc}. Checking conntrack...`);
    await new Promise(r => setTimeout(r, 800));

    logEvent(`[Router] Match found in conntrack (ESTABLISHED). Reversing DNAT.`, '#ffc107');
    
    pSrc = `${routerWanIp}:${routerWanPort}`;
    updatePacketText(packet, pSrc, pDst);
    packet.style.borderColor = '#dc3545';

    await new Promise(r => setTimeout(r, 800));
    logEvent(`[Router] Forwarding to Internet -> Src: ${pSrc}, Dst: ${pDst}`);

    await animateHop(packet, 'node-router', 'node-server');
    packet.remove();

    logEvent(`[Internet User] Received reply successfully!`, '#0dcaf0');
    logEvent('-----------------------------------------');

    animationInProgress = false;
    setButtonsState(false);
  }

  // Events
  btnSnat1.addEventListener('click', () => runSNAT('192.168.1.10', 'node-pc1'));
  btnSnat2.addEventListener('click', () => runSNAT('192.168.1.20', 'node-pc2'));
  btnDnat.addEventListener('click', runDNAT);
});
