document.addEventListener('DOMContentLoaded', () => {
    const packet = document.getElementById('packet');
    const clientIpLabel = document.getElementById('client-ip');
    const logPanel = document.getElementById('log-panel');
    const packetDetails = document.getElementById('packet-details');
    
    const btnPlay = document.getElementById('btn-play');
    const btnNext = document.getElementById('btn-next');
    const btnReset = document.getElementById('btn-reset');
    const speedControl = document.getElementById('speed-control');

    let currentStep = 0;
    let isPlaying = false;
    let timer = null;

    // The left and right positions for animation
    const leftPos = '20%';
    const rightPos = '80%';

    const steps = [
        {
            name: 'Discover',
            type: 'client',
            text: 'Discover',
            startPos: leftPos,
            endPos: rightPos,
            logTitle: '1. DHCP Discover (Broadcast)',
            logDesc: 'The client broadcasts a message to locate a DHCP server because it lacks an IP address.',
            details: {
                'Src IP': '0.0.0.0',
                'Dst IP': '255.255.255.255',
                'Src MAC': 'AA:BB:CC:DD:EE:FF',
                'Dst MAC': 'FF:FF:FF:FF:FF:FF',
                'Protocol': 'UDP (Src 68, Dst 67)',
                'Message': 'DHCP Discover'
            }
        },
        {
            name: 'Offer',
            type: 'server',
            text: 'Offer',
            startPos: rightPos,
            endPos: leftPos,
            logTitle: '2. DHCP Offer (Unicast)',
            logDesc: 'The server receives the Discover packet and responds with an available IP address (192.168.1.100), lease time, and subnet mask.',
            details: {
                'Src IP': '192.168.1.1',
                'Dst IP': '255.255.255.255 (or Unicast)',
                'Src MAC': '11:22:33:44:55:66',
                'Dst MAC': 'AA:BB:CC:DD:EE:FF',
                'Offered IP': '192.168.1.100',
                'Message': 'DHCP Offer'
            }
        },
        {
            name: 'Request',
            type: 'client',
            text: 'Request',
            startPos: leftPos,
            endPos: rightPos,
            logTitle: '3. DHCP Request (Broadcast)',
            logDesc: 'The client formally requests the offered IP address. It broadcasts this to notify all other DHCP servers that it accepted this specific offer.',
            details: {
                'Src IP': '0.0.0.0',
                'Dst IP': '255.255.255.255',
                'Src MAC': 'AA:BB:CC:DD:EE:FF',
                'Dst MAC': 'FF:FF:FF:FF:FF:FF',
                'Requested IP': '192.168.1.100',
                'Server ID': '192.168.1.1',
                'Message': 'DHCP Request'
            }
        },
        {
            name: 'Acknowledge',
            type: 'server',
            text: 'ACK',
            startPos: rightPos,
            endPos: leftPos,
            logTitle: '4. DHCP Acknowledge (Unicast)',
            logDesc: 'The server finalizes the lease and sends an ACK. The client can now configure its network interface with the assigned IP.',
            details: {
                'Src IP': '192.168.1.1',
                'Dst IP': '255.255.255.255 (or Unicast)',
                'Src MAC': '11:22:33:44:55:66',
                'Dst MAC': 'AA:BB:CC:DD:EE:FF',
                'Assigned IP': '192.168.1.100',
                'Message': 'DHCP ACK'
            }
        }
    ];

    function renderLogs() {
        logPanel.innerHTML = steps.map((step, index) => `
            <div class="log-entry ${step.type}" id="log-${index}">
                <h6 class="fw-bold mb-1">${step.logTitle}</h6>
                <p class="small mb-0">${step.logDesc}</p>
            </div>
        `).join('');
    }

    function updateDetails(details) {
        packetDetails.innerHTML = Object.entries(details).map(([key, value]) => `
            <div class="col-md-6 mb-3">
                <span class="text-muted text-uppercase fw-bold" style="font-size:0.75rem;">${key}</span><br>
                <strong class="text-dark">${value}</strong>
            </div>
        `).join('');
    }

    function reset() {
        clearTimeout(timer);
        isPlaying = false;
        currentStep = 0;
        btnPlay.innerHTML = '▶ Play Auto';
        btnPlay.disabled = false;
        btnNext.disabled = false;
        clientIpLabel.innerHTML = 'IP: 0.0.0.0';
        clientIpLabel.classList.remove('text-success', 'fw-bold');
        
        packet.style.transition = 'none';
        packet.style.opacity = '0';
        packet.style.left = '50%';
        
        packetDetails.innerHTML = '<div class="col-6 mb-2 text-muted">Waiting for transmission...</div>';
        
        document.querySelectorAll('.log-entry').forEach(el => el.classList.remove('active'));
    }

    function runStep() {
        if (currentStep >= steps.length) {
            isPlaying = false;
            btnPlay.innerHTML = '▶ Play Auto';
            btnPlay.disabled = true;
            btnNext.disabled = true;
            clientIpLabel.innerHTML = 'IP: 192.168.1.100';
            clientIpLabel.classList.add('text-success', 'fw-bold');
            return;
        }

        const step = steps[currentStep];
        const duration = parseInt(speedControl.value);

        // Update Log UI
        document.querySelectorAll('.log-entry').forEach(el => el.classList.remove('active'));
        const activeLog = document.getElementById(`log-${currentStep}`);
        activeLog.classList.add('active');
        if (step.type === 'server') activeLog.classList.add('server');
        
        // Scroll slightly
        logPanel.scrollTop = activeLog.offsetTop - 20;

        // Update Packet details
        updateDetails(step.details);

        // Prep packet animation
        packet.style.transition = 'none';
        packet.style.left = step.startPos;
        packet.textContent = step.text;
        packet.className = `packet ${step.name.toLowerCase()}`;
        packet.style.opacity = '1';

        // Trigger reflow to ensure transition registers
        void packet.offsetWidth;

        // Animate
        packet.style.transition = `left ${duration}ms cubic-bezier(0.4, 0, 0.2, 1)`;
        packet.style.left = step.endPos;

        currentStep++;

        if (isPlaying) {
            timer = setTimeout(() => {
                packet.style.opacity = '0';
                timer = setTimeout(runStep, 300); // Gap between animations
            }, duration);
        } else {
            timer = setTimeout(() => {
                packet.style.opacity = '0';
            }, duration);
        }
    }

    btnPlay.addEventListener('click', () => {
        if (isPlaying) {
            isPlaying = false;
            btnPlay.innerHTML = '▶ Resume';
            clearTimeout(timer);
        } else {
            isPlaying = true;
            btnPlay.innerHTML = '⏸ Pause';
            if (currentStep > 0 && packet.style.opacity === '0') {
                runStep();
            } else if (currentStep === 0) {
                runStep();
            }
        }
    });

    btnNext.addEventListener('click', () => {
        isPlaying = false;
        btnPlay.innerHTML = '▶ Play Auto';
        clearTimeout(timer);
        packet.style.opacity = '0';
        // Need a tiny timeout to allow opacity reset before moving
        setTimeout(runStep, 50);
    });

    btnReset.addEventListener('click', reset);

    renderLogs();
    reset();
});
