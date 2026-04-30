document.addEventListener('DOMContentLoaded', () => {
    const packet = document.getElementById('packet');
    const logPanel = document.getElementById('log-panel');
    const btnStart = document.getElementById('btn-start');
    const btnReset = document.getElementById('btn-reset');
    
    let isAnimating = false;

    const steps = [
        {
            id: 'layer-nic',
            title: '1. Arrival at Network Interface Card',
            desc: 'The physical NIC receives electrical signals or light pulses, converts them into digital frames, and verifies the FCS (Frame Check Sequence) to ensure data integrity.'
        },
        {
            id: 'layer-dma',
            title: '2. Direct Memory Access (DMA)',
            desc: 'Instead of bothering the CPU with raw data copying, the NIC uses DMA to copy the packet directly into a pre-allocated Ring Buffer in system RAM (Linux represents these as <code>sk_buff</code> structures).'
        },
        {
            id: 'layer-hardirq',
            title: '3. Hardware Interrupt (Hard IRQ)',
            desc: 'The NIC sends a hardware interrupt signal to the CPU. The CPU briefly pauses its current task, acknowledges the interrupt, masks further interrupts from this NIC, and schedules a SoftIRQ.'
        },
        {
            id: 'layer-softirq',
            title: '4. NAPI & SoftIRQ (NET_RX_SOFTIRQ)',
            desc: 'Linux uses NAPI (New API) to switch from interrupt-driven to polling mode under load. The <code>net_rx_action</code> loop polls the ring buffer, pulls out the <code>sk_buffs</code>, and passes them up to the network stack.'
        },
        {
            id: 'layer-stack',
            title: '5. The Protocol Stack (L2/L3/L4)',
            desc: 'The packet traverses <code>ip_rcv()</code> (checking IP headers, checksums), goes through Netfilter (iptables) for firewall rules, and uses the routing table. If meant for this machine, it is passed up to <code>tcp_v4_rcv()</code> or <code>udp_rcv()</code>.'
        },
        {
            id: 'layer-socket',
            title: '6. Socket Receive Queue',
            desc: 'The transport layer finds the correct socket based on the Destination Port. It strips the network headers and appends the raw payload into the socket\'s receive buffer queue.'
        },
        {
            id: 'layer-app',
            title: '7. User Space Context Switch',
            desc: 'The application (e.g. Nginx, Node.js) invokes a system call like <code>recv()</code>, <code>read()</code>, or <code>epoll_wait()</code>. The kernel copies the data from the kernel socket buffer into the application\'s user-space memory.'
        }
    ];

    function log(step) {
        if (logPanel.innerHTML.includes('Click \'Receive Packet\'')) logPanel.innerHTML = '';
        
        const div = document.createElement('div');
        div.className = `mb-4 pb-3 border-bottom`;
        div.innerHTML = `<h6 class="fw-bold text-primary mb-2">${step.title}</h6>
                         <p class="text-dark small mb-0">${step.desc}</p>`;
        logPanel.appendChild(div);
        logPanel.scrollTop = logPanel.scrollHeight;
    }

    function reset() {
        packet.classList.remove('active');
        packet.style.top = '100%'; // Start below view
        packet.style.backgroundColor = '#ef4444'; // Red
        
        document.querySelectorAll('.stack-layer').forEach(layer => layer.classList.remove('active'));
        logPanel.innerHTML = '<div class="text-muted small">Click \'Receive Packet\' to trace the RX path.</div>';
        isAnimating = false;
        btnStart.disabled = false;
    }

    btnStart.addEventListener('click', () => {
        if(isAnimating) return;
        isAnimating = true;
        btnStart.disabled = true;
        logPanel.innerHTML = '';
        
        let currentStep = 0;
        
        packet.classList.add('active');
        
        const canvasRect = document.getElementById('canvas').getBoundingClientRect();

        function nextStep() {
            if(currentStep >= steps.length) {
                isAnimating = false;
                btnStart.disabled = false;
                
                const div = document.createElement('div');
                div.className = `alert alert-success mt-3`;
                div.innerHTML = `<strong>Delivery Complete!</strong> Data is now ready to be processed by the user's application logic.`;
                logPanel.appendChild(div);
                logPanel.scrollTop = logPanel.scrollHeight;
                
                packet.style.backgroundColor = '#10b981'; // Green
                return;
            }

            const step = steps[currentStep];
            const layerEl = document.getElementById(step.id);
            
            document.querySelectorAll('.stack-layer').forEach(l => l.classList.remove('active'));
            layerEl.classList.add('active');

            const layerRect = layerEl.getBoundingClientRect();
            const relTop = layerRect.top - canvasRect.top + (layerRect.height / 2);
            
            packet.style.top = `${relTop}px`;

            log(step);

            currentStep++;
            
            setTimeout(nextStep, 1800); // 1.8s delay per step
        }

        packet.style.top = `${canvasRect.height + 20}px`;
        
        setTimeout(nextStep, 100);
    });

    btnReset.addEventListener('click', reset);

    reset();
});
