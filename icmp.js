document.addEventListener('DOMContentLoaded', () => {
  const nodes = [
    { id: 'node-pc', ip: '192.168.1.10', name: 'PC' },
    { id: 'node-r1', ip: '10.0.0.1', name: 'Router 1' },
    { id: 'node-r2', ip: '172.16.0.1', name: 'Router 2' },
    { id: 'node-r3', ip: '203.0.113.1', name: 'Router 3' },
    { id: 'node-srv', ip: '8.8.8.8', name: 'Server' }
  ];

  const canvas = document.getElementById('network-canvas');
  const termOut = document.getElementById('term-out');
  const eventLog = document.getElementById('event-log');
  
  const btnPing = document.getElementById('btn-ping');
  const btnTrace = document.getElementById('btn-trace');
  const btnClear = document.getElementById('btn-clear');

  let animationInProgress = false;

  // --- Utility Functions ---

  function logTerminal(msg, type = '') {
    const msgEl = document.createElement('div');
    if (type) msgEl.className = `terminal-${type}`;
    msgEl.textContent = msg;
    termOut.appendChild(msgEl);
    termOut.scrollTop = termOut.scrollHeight;
  }

  function logEvent(msg) {
    const time = new Date().toISOString().substring(11, 23);
    const msgEl = document.createElement('div');
    msgEl.innerHTML = `<span style="color: #888">[${time}]</span> ${msg}`;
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

  function createPacket(type, label, ttl) {
    const packet = document.createElement('div');
    packet.className = `packet ${type}`;
    
    let html = `<span>${label}</span>`;
    if (ttl !== null) {
      html += `<span class="ttl-badge">${ttl}</span>`;
    }
    packet.innerHTML = html;
    
    canvas.appendChild(packet);
    return packet;
  }

  function updatePacketTTL(packet, ttl) {
    const badge = packet.querySelector('.ttl-badge');
    if (badge) {
      badge.textContent = ttl;
    }
  }

  function animateHop(packet, startNodeId, endNodeId, duration = 2500) {
    return new Promise((resolve) => {
      const start = getCenterCoords(startNodeId);
      const end = getCenterCoords(endNodeId);

      packet.style.transition = 'none'; // Snap to start
      packet.style.left = `${start.x}px`;
      packet.style.top = `${start.y}px`;

      // Trigger reflow
      packet.offsetWidth;

      packet.style.transition = `left ${duration / 1000}s linear, top ${duration / 1000}s linear, opacity 0.3s ease`;
      packet.style.left = `${end.x}px`;
      packet.style.top = `${end.y}px`;

      setTimeout(() => {
        resolve();
      }, duration);
    });
  }

  function setButtonsState(disabled) {
    btnPing.disabled = disabled;
    btnTrace.disabled = disabled;
    btnClear.disabled = disabled;
  }

  // --- Logic ---

  async function executePing() {
    if (animationInProgress) return;
    animationInProgress = true;
    setButtonsState(true);

    logTerminal('user@pc:~$ ping 8.8.8.8 -c 1');
    logTerminal('PING 8.8.8.8 (8.8.8.8) 56(84) bytes of data.');
    
    let ttl = 64; // Default Ping TTL
    logEvent(`<span style="color:#0dcaf0">Ping initiated. TTL=${ttl}</span>`);

    let packet = createPacket('echo-req', 'Echo Req', ttl);
    
    // Forward path
    for (let i = 0; i < nodes.length - 1; i++) {
      const src = nodes[i];
      const dst = nodes[i+1];
      
      logEvent(`${src.name} forwarding to ${dst.name}...`);
      await animateHop(packet, src.id, dst.id, 2000);
      
      if (dst.id !== 'node-srv') {
        ttl--;
        updatePacketTTL(packet, ttl);
        logEvent(`${dst.name} decrements TTL to ${ttl}`);
        await new Promise(r => setTimeout(r, 800));
      }
    }

    logEvent(`<span style="color:#198754">Server (8.8.8.8) received Echo Request.</span>`);
    packet.remove();

    await new Promise(r => setTimeout(r, 500));

    // Reverse path
    ttl = 64;
    logEvent(`<span style="color:#198754">Server generating Echo Reply. TTL=${ttl}</span>`);
    packet = createPacket('echo-rep', 'Echo Rep', ttl);

    for (let i = nodes.length - 1; i > 0; i--) {
      const src = nodes[i];
      const dst = nodes[i-1];
      
      await animateHop(packet, src.id, dst.id, 2000);
      
      if (dst.id !== 'node-pc') {
        ttl--;
        updatePacketTTL(packet, ttl);
        await new Promise(r => setTimeout(r, 800));
      }
    }

    packet.remove();
    logEvent(`<span style="color:#0dcaf0">PC received Echo Reply!</span>`);
    logTerminal('64 bytes from 8.8.8.8: icmp_seq=1 ttl=60 time=12 ms', 'green');
    logTerminal('user@pc:~$ ');

    animationInProgress = false;
    setButtonsState(false);
  }

  async function executeTraceroute() {
    if (animationInProgress) return;
    animationInProgress = true;
    setButtonsState(true);

    logTerminal('user@pc:~$ traceroute 8.8.8.8');
    logTerminal('traceroute to 8.8.8.8 (8.8.8.8), 30 hops max, 60 byte packets');

    let reachedTarget = false;
    let currentTTL = 1;

    while (!reachedTarget && currentTTL <= nodes.length) {
      logEvent(`--- <span style="color:#ffc107">Traceroute Probe (TTL = ${currentTTL})</span> ---`);
      
      let packet = createPacket('echo-req', 'Echo Req', currentTTL);
      let pktTTL = currentTTL;
      
      let hopIndex = 0;
      let timeExceededAt = null;

      // Forward Path
      while (hopIndex < nodes.length - 1) {
        const src = nodes[hopIndex];
        const dst = nodes[hopIndex + 1];
        
        await animateHop(packet, src.id, dst.id, 2000);
        hopIndex++;

        // At the destination
        if (dst.id === 'node-srv') {
          reachedTarget = true;
          logEvent(`<span style="color:#198754">Target reached!</span>`);
          break;
        }

        pktTTL--;
        updatePacketTTL(packet, pktTTL);
        logEvent(`${dst.name} decrements TTL to ${pktTTL}`);
        await new Promise(r => setTimeout(r, 800));

        if (pktTTL === 0) {
          logEvent(`<span style="color:#dc3545">TTL is 0! ${dst.name} dropping packet.</span>`);
          timeExceededAt = hopIndex;
          break;
        }
      }

      packet.remove();
      await new Promise(r => setTimeout(r, 500));

      if (timeExceededAt !== null) {
        // Reverse Path: Time Exceeded
        const excNode = nodes[timeExceededAt];
        logEvent(`${excNode.name} generating <span style="color:#dc3545">ICMP Time Exceeded</span>...`);
        let excPacket = createPacket('time-exc', 'Time Exceeded', null);

        for (let i = timeExceededAt; i > 0; i--) {
          const src = nodes[i];
          const dst = nodes[i - 1];
          await animateHop(excPacket, src.id, dst.id, 2000);
        }

        excPacket.remove();
        logEvent(`PC received Time Exceeded from ${excNode.ip}`);
        logTerminal(` ${currentTTL}  ${excNode.ip} (${excNode.ip})  4.123 ms`, 'blue');

      } else if (reachedTarget) {
        // Reverse Path: Echo Reply
        logEvent(`Server generating <span style="color:#198754">ICMP Echo Reply</span>...`);
        let repPacket = createPacket('echo-rep', 'Echo Rep', 64);

        for (let i = nodes.length - 1; i > 0; i--) {
          const src = nodes[i];
          const dst = nodes[i - 1];
          await animateHop(repPacket, src.id, dst.id, 2000);
        }

        repPacket.remove();
        const targetNode = nodes[nodes.length - 1];
        logEvent(`PC received Echo Reply from ${targetNode.ip}`);
        logTerminal(` ${currentTTL}  ${targetNode.ip} (${targetNode.ip})  12.456 ms`, 'green');
      }

      currentTTL++;
      await new Promise(r => setTimeout(r, 800));
    }

    logTerminal('user@pc:~$ ');
    logEvent(`--- Traceroute Complete ---`);
    animationInProgress = false;
    setButtonsState(false);
  }

  function clearTerminal() {
    if (animationInProgress) return;
    termOut.innerHTML = '<div>user@pc:~$ </div>';
    eventLog.innerHTML = '<div>[System] Event log cleared.</div>';
  }

  btnPing.addEventListener('click', executePing);
  btnTrace.addEventListener('click', executeTraceroute);
  btnClear.addEventListener('click', clearTerminal);
});
