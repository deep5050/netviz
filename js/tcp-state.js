document.addEventListener('DOMContentLoaded', () => {
  // DOM Elements
  const btnConnect = document.getElementById('btn-connect');
  const btnSendData = document.getElementById('btn-send-data');
  const btnClose = document.getElementById('btn-close');
  const btnReset = document.getElementById('btn-reset');

  const clientStateEl = document.getElementById('client-state');
  const serverStateEl = document.getElementById('server-state');

  const clientSeqEl = document.getElementById('client-seq');
  const clientAckEl = document.getElementById('client-ack');
  const serverSeqEl = document.getElementById('server-seq');
  const serverAckEl = document.getElementById('server-ack');
  const togglePacketLoss = document.getElementById('toggle-packet-loss');

  const packetContainer = document.getElementById('packet-container');
  const eventLog = document.getElementById('event-log');

  // State Variables
  let clientState = 'CLOSED';
  let serverState = 'LISTEN';
  let clientSeq = Math.floor(Math.random() * 10000) + 1000;
  let clientAck = 0;
  let serverSeq = Math.floor(Math.random() * 10000) + 5000;
  let serverAck = 0;

  let animationInProgress = false;
  let isConnectionOpen = false;

  const STATE_COLORS = {
    'CLOSED': 'bg-secondary',
    'LISTEN': 'bg-secondary',
    'SYN_SENT': 'bg-warning text-dark',
    'SYN_RCVD': 'bg-warning text-dark',
    'ESTABLISHED': 'bg-success',
    'FIN_WAIT_1': 'bg-info text-dark',
    'FIN_WAIT_2': 'bg-info text-dark',
    'CLOSE_WAIT': 'bg-info text-dark',
    'LAST_ACK': 'bg-warning text-dark',
    'TIME_WAIT': 'bg-warning text-dark'
  };

  // Helper Functions
  function updateUI() {
    clientStateEl.textContent = clientState;
    clientStateEl.className = `badge state-badge ${STATE_COLORS[clientState]}`;

    serverStateEl.textContent = serverState;
    serverStateEl.className = `badge state-badge ${STATE_COLORS[serverState]}`;

    clientSeqEl.textContent = clientSeq;
    clientAckEl.textContent = clientAck;
    serverSeqEl.textContent = serverSeq;
    serverAckEl.textContent = serverAck;
  }

  function logEvent(msg, isClient = true) {
    const time = new Date().toISOString().substring(11, 23);
    const prefix = isClient ? '<span style="color:#0d6efd">[CLIENT]</span>' : '<span style="color:#dc3545">[SERVER]</span>';
    const msgEl = document.createElement('div');
    msgEl.innerHTML = `${time} ${prefix} ${msg}`;
    eventLog.appendChild(msgEl);
    eventLog.scrollTop = eventLog.scrollHeight;
  }

  function logSystem(msg) {
    const time = new Date().toISOString().substring(11, 23);
    const msgEl = document.createElement('div');
    msgEl.style.color = '#fff';
    msgEl.innerHTML = `${time} [SYSTEM] ${msg}`;
    eventLog.appendChild(msgEl);
    eventLog.scrollTop = eventLog.scrollHeight;
  }

  function animatePacket(type, fromClient, label, seq, ack, duration = 3000) {
    return new Promise((resolve, reject) => {
      const shouldDrop = togglePacketLoss && togglePacketLoss.checked && Math.random() < 0.35;
      
      const packet = document.createElement('div');
      packet.className = `packet ${type}`;
      packet.innerHTML = `${label}<br><small>Seq=${seq} Ack=${ack}</small>`;
      packet.style.transition = `top 0.3s ease, left ${duration / 1000}s linear, opacity ${(duration / 2) / 1000}s ease`;

      const containerHeight = packetContainer.clientHeight;
      const startY = Math.floor(containerHeight / 2) - 20; // Center vertically initially

      // Determine start and end X positions
      const startX = fromClient ? '5%' : '85%';
      let endX = fromClient ? '85%' : '5%';
      
      if (shouldDrop) {
          endX = '45%'; // drop in the middle
      }

      packet.style.top = `${startY}px`;
      packet.style.left = startX;

      packetContainer.appendChild(packet);

      // Trigger reflow to ensure transition works
      packet.offsetWidth;

      // Animate to target
      packet.style.left = endX;

      if (shouldDrop) {
        setTimeout(() => {
          packet.style.opacity = '0';
          setTimeout(() => {
            packet.remove();
            reject('PACKET_LOST');
          }, duration / 2);
        }, duration / 2);
      } else {
        setTimeout(() => {
          packet.remove();
          resolve();
        }, duration);
      }
    });
  }

  function setButtonsState(connect, send, close) {
    btnConnect.disabled = !connect;
    btnSendData.disabled = !send;
    btnClose.disabled = !close;
  }

  // --- Animation Sequences ---

  async function startHandshake() {
    if (animationInProgress || clientState !== 'CLOSED') return;
    animationInProgress = true;
    setButtonsState(false, false, false);
    packetContainer.innerHTML = ''; // clear packets
    
    let complete = false;
    let attempts = 0;

    clientState = 'SYN_SENT';
    updateUI();

    while (!complete && attempts < 5) {
      attempts++;
      try {
        // 1. Client SYN
        logEvent(`Sending SYN (Seq=${clientSeq}) [Attempt ${attempts}]`, true);
        await animatePacket('syn', true, 'SYN', clientSeq, 0, 3000);
        
        // Server receives SYN
        serverState = 'SYN_RCVD';
        serverAck = clientSeq + 1;
        updateUI();
        logEvent(`Received SYN. State -> SYN_RCVD. Ack=${serverAck}`, false);

        // 2. Server SYN-ACK
        logEvent(`Sending SYN-ACK (Seq=${serverSeq}, Ack=${serverAck})`, false);
        await animatePacket('syn-ack', false, 'SYN-ACK', serverSeq, serverAck, 3000);
        
        // Client receives SYN-ACK
        clientState = 'ESTABLISHED';
        clientAck = serverSeq + 1;
        clientSeq = clientSeq + 1;
        updateUI();
        logEvent(`Received SYN-ACK. State -> ESTABLISHED. Seq=${clientSeq}, Ack=${clientAck}`, true);

        // 3. Client ACK
        logEvent(`Sending ACK (Seq=${clientSeq}, Ack=${clientAck})`, true);
        await animatePacket('ack', true, 'ACK', clientSeq, clientAck, 3000);

        // Server receives ACK
        serverState = 'ESTABLISHED';
        updateUI();
        logEvent(`Received ACK. State -> ESTABLISHED.`, false);
        
        complete = true;
      } catch (e) {
        logSystem('RTO (Retransmission Timeout) expired. Retrying Handshake...');
      }
    }

    if (!complete) {
        logSystem('Connection failed after max retries.');
        resetState();
        return;
    }

    animationInProgress = false;
    isConnectionOpen = true;
    setButtonsState(false, true, true);
    logSystem('3-way handshake complete. Connection established.');
  }

  async function sendData() {
    if (animationInProgress || !isConnectionOpen) return;
    animationInProgress = true;
    setButtonsState(false, false, false);

    const payloadSize = Math.floor(Math.random() * 500) + 100;
    
    let complete = false;
    let attempts = 0;

    while (!complete && attempts < 5) {
      attempts++;
      try {
        // Client sends Data
        logEvent(`Sending PSH, ACK (Seq=${clientSeq}, Ack=${clientAck}, Len=${payloadSize}) [Attempt ${attempts}]`, true);
        await animatePacket('data', true, `DATA (Len=${payloadSize})`, clientSeq, clientAck, 3000);

        // Server receives Data
        const expectedServerAck = clientSeq + payloadSize;
        if (serverAck !== expectedServerAck) {
          serverAck = expectedServerAck;
          updateUI();
          logEvent(`Received Data. Updating Ack=${serverAck}`, false);
        } else {
          logEvent(`Received Duplicate Data. Keeping Ack=${serverAck}`, false);
        }

        // Server sends ACK
        logEvent(`Sending ACK (Seq=${serverSeq}, Ack=${serverAck})`, false);
        await animatePacket('ack', false, 'ACK', serverSeq, serverAck, 3000);

        // Client receives ACK
        clientSeq = serverAck; // Update client's seq number for next transmission
        updateUI();
        logEvent(`Received ACK for Data.`, true);
        complete = true;
      } catch (e) {
        logSystem('RTO (Retransmission Timeout) expired for DATA. Retrying...');
      }
    }

    if (!complete) {
        logSystem('Connection dropped due to excessive packet loss.');
        resetState();
        return;
    }

    animationInProgress = false;
    setButtonsState(false, true, true);
  }

  async function closeConnection() {
    if (animationInProgress || !isConnectionOpen) return;
    animationInProgress = true;
    setButtonsState(false, false, false);
    isConnectionOpen = false;

    logSystem('Initiating 4-way teardown...');

    let complete = false;
    let attempts = 0;

    clientState = 'FIN_WAIT_1';
    updateUI();

    while (!complete && attempts < 5) {
      attempts++;
      try {
        // 1. Client FIN
        logEvent(`Sending FIN, ACK (Seq=${clientSeq}, Ack=${clientAck}) [Attempt ${attempts}]`, true);
        await animatePacket('fin', true, 'FIN', clientSeq, clientAck, 3000);

        // Server receives FIN
        if (serverState !== 'CLOSE_WAIT' && serverState !== 'LAST_ACK') {
          serverState = 'CLOSE_WAIT';
          serverAck = clientSeq + 1;
          updateUI();
          logEvent(`Received FIN. State -> CLOSE_WAIT. Ack=${serverAck}`, false);
        }

        // 2. Server ACK
        logEvent(`Sending ACK (Seq=${serverSeq}, Ack=${serverAck})`, false);
        await animatePacket('ack', false, 'ACK', serverSeq, serverAck, 3000);

        // Client receives ACK
        clientState = 'FIN_WAIT_2';
        updateUI();
        logEvent(`Received ACK. State -> FIN_WAIT_2.`, true);

        // (Simulate server application closing the socket)
        await new Promise(r => setTimeout(r, 800));

        // 3. Server FIN
        serverState = 'LAST_ACK';
        updateUI();
        logEvent(`Sending FIN, ACK (Seq=${serverSeq}, Ack=${serverAck})`, false);
        await animatePacket('fin', false, 'FIN', serverSeq, serverAck, 3000);

        // Client receives FIN
        clientState = 'TIME_WAIT';
        clientAck = serverSeq + 1;
        clientSeq = clientSeq + 1;
        updateUI();
        logEvent(`Received FIN. State -> TIME_WAIT. Ack=${clientAck}`, true);

        // 4. Client ACK
        logEvent(`Sending ACK (Seq=${clientSeq}, Ack=${clientAck})`, true);
        await animatePacket('ack', true, 'ACK', clientSeq, clientAck, 3000);

        // Server receives ACK
        serverState = 'CLOSED';
        updateUI();
        logEvent(`Received ACK. State -> CLOSED.`, false);
        
        complete = true;
      } catch (e) {
        logSystem('RTO (Retransmission Timeout) expired during teardown. Retrying...');
      }
    }

    if (complete) {
        // Simulate TIME_WAIT timeout
        logEvent(`Waiting in TIME_WAIT (2 MSL)...`, true);
        await new Promise(r => setTimeout(r, 2000));
        
        clientState = 'CLOSED';
        updateUI();
        logEvent(`TIME_WAIT expired. State -> CLOSED.`, true);
        logSystem('Connection closed successfully.');
    } else {
        logSystem('Connection closed forcibly due to packet loss.');
        resetState();
        return;
    }

    animationInProgress = false;
    setButtonsState(true, false, false);
  }

  function resetState() {
    if (animationInProgress) return; // Prevent reset during animation to avoid glitches

    clientState = 'CLOSED';
    serverState = 'LISTEN';
    clientSeq = Math.floor(Math.random() * 10000) + 1000;
    clientAck = 0;
    serverSeq = Math.floor(Math.random() * 10000) + 5000;
    serverAck = 0;
    isConnectionOpen = false;

    packetContainer.innerHTML = '';
    eventLog.innerHTML = '<div>> System initialized. Server in LISTEN state.</div>';

    updateUI();
    setButtonsState(true, false, false);
  }

  // Event Listeners
  btnConnect.addEventListener('click', startHandshake);
  btnSendData.addEventListener('click', sendData);
  btnClose.addEventListener('click', closeConnection);
  btnReset.addEventListener('click', resetState);

  // Initialization
  updateUI();
});
