document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('canvas');
    const logPanel = document.getElementById('log-panel');
    const cablesContainer = document.getElementById('cables-container');
    const packet = document.getElementById('packet');
    
    let isAnimating = false;

    // Relative coordinates
    const pos = {
        'iface-in': { top: 25, left: 8 },
        'prerouting': { top: 25, left: 24 },
        'route1': { top: 25, left: 42 },
        'forward': { top: 25, left: 62 },
        'postrouting': { top: 25, left: 80 },
        'iface-out': { top: 25, left: 94 },
        
        'input': { top: 55, left: 42 },
        'process-in': { top: 85, left: 42 }, // Virtual entry point for line drawing
        
        'process-out': { top: 85, left: 62 }, // Virtual exit point
        'route2': { top: 85, left: 80 },
        'output': { top: 55, left: 80 }
    };

    function drawCable(from, to) {
        const cWidth = canvas.clientWidth;
        const cHeight = canvas.clientHeight;

        const x1 = (pos[from].left / 100) * cWidth;
        const y1 = (pos[from].top / 100) * cHeight;
        const x2 = (pos[to].left / 100) * cWidth;
        const y2 = (pos[to].top / 100) * cHeight;

        const pdx = x2 - x1;
        const pdy = y2 - y1;
        const length = Math.sqrt(pdx*pdx + pdy*pdy);
        const angle = Math.atan2(pdy, pdx) * 180 / Math.PI;

        const cable = document.createElement('div');
        cable.className = `cable`;
        cable.style.width = `${length}px`;
        cable.style.top = `${pos[from].top}%`;
        cable.style.left = `${pos[from].left}%`;
        cable.style.transform = `rotate(${angle}deg)`;
        cablesContainer.appendChild(cable);
    }

    setTimeout(() => {
        // Draw standard lines
        drawCable('iface-in', 'prerouting');
        drawCable('prerouting', 'route1');
        drawCable('route1', 'forward');
        drawCable('forward', 'postrouting');
        drawCable('postrouting', 'iface-out');
        
        drawCable('route1', 'input');
        drawCable('input', 'process-in');
        
        drawCable('process-out', 'route2');
        drawCable('route2', 'output');
        drawCable('output', 'postrouting');
    }, 100);

    function log(title, message) {
        if (logPanel.innerHTML.includes('Select an action')) logPanel.innerHTML = '';
        const div = document.createElement('div');
        div.className = `mb-4 pb-3 border-bottom text-dark`;
        div.innerHTML = `<h6 class="fw-bold text-primary mb-2">${title}</h6><p class="small mb-0">${message}</p>`;
        logPanel.appendChild(div);
        logPanel.scrollTop = logPanel.scrollHeight;
    }

    function resetPacket() {
        packet.style.opacity = '0';
        packet.style.transition = 'none';
        packet.style.backgroundColor = '#ef4444';
        packet.style.boxShadow = '0 0 10px #ef4444';
    }

    function movePacket(node, duration, callback) {
        packet.style.transition = `top ${duration}ms linear, left ${duration}ms linear`;
        packet.style.top = `${pos[node].top}%`;
        packet.style.left = `${pos[node].left}%`;
        setTimeout(() => { if (callback) callback(); }, duration);
    }

    function runFlow(flowType) {
        if(isAnimating) return;
        isAnimating = true;
        logPanel.innerHTML = '';
        resetPacket();
        
        const speed = 1500;
        
        if (flowType === 'forward') {
            packet.style.top = `${pos['iface-in'].top}%`;
            packet.style.left = `${pos['iface-in'].left}%`;
            void packet.offsetWidth;
            packet.style.opacity = '1';
            
            log('Incoming Interface (RX)', 'Packet arrives on eth0.');
            movePacket('prerouting', speed, () => {
                log('PREROUTING Chain', 'First hook point. <strong>DNAT (Destination NAT)</strong> can occur here. The kernel can rewrite the destination IP before routing decisions are made.');
                movePacket('route1', speed, () => {
                    log('Routing Decision', 'The kernel looks at the Destination IP. "Is this packet meant for me? No. Do I know where to send it? Yes."');
                    movePacket('forward', speed, () => {
                        log('FORWARD Chain', 'The packet is traversing the machine. This is where you place <strong>filter rules</strong> for routed traffic (e.g., dropping unauthorized subnet traffic).');
                        movePacket('postrouting', speed, () => {
                            log('POSTROUTING Chain', 'Last hook point before leaving. <strong>SNAT / Masquerading</strong> occurs here. The kernel rewrites the Source IP if sharing a single public IP.');
                            movePacket('iface-out', speed, () => {
                                log('Outgoing Interface (TX)', '<span class="text-success fw-bold">Packet forwarded successfully via eth1.</span>');
                                packet.style.opacity = '0';
                                isAnimating = false;
                            });
                        });
                    });
                });
            });
        }
        else if (flowType === 'local-in') {
            packet.style.backgroundColor = '#10b981'; // Greenish
            packet.style.boxShadow = '0 0 10px #10b981';
            packet.style.top = `${pos['iface-in'].top}%`;
            packet.style.left = `${pos['iface-in'].left}%`;
            void packet.offsetWidth;
            packet.style.opacity = '1';
            
            log('Incoming Interface (RX)', 'Packet arrives on eth0 destined for the local machine.');
            movePacket('prerouting', speed, () => {
                log('PREROUTING Chain', 'First hook point. <strong>DNAT</strong> can redirect traffic destined for one local IP to another port or IP before the local route handles it.');
                movePacket('route1', speed, () => {
                    log('Routing Decision', 'The kernel looks at the Destination IP. "Is this packet meant for me? Yes! Let\'s send it up the stack."');
                    movePacket('input', speed, () => {
                        log('INPUT Chain', 'This chain filters traffic strictly destined for the local machine. This is where you <strong>DROP unwanted inbound traffic</strong> (e.g., block SSH from bad IPs).');
                        movePacket('process-in', speed, () => {
                            log('Local Application', '<span class="text-success fw-bold">Packet reaches the listening local application (e.g. Nginx, SSH daemon).</span>');
                            packet.style.opacity = '0';
                            isAnimating = false;
                        });
                    });
                });
            });
        }
        else if (flowType === 'local-out') {
            packet.style.backgroundColor = '#f59e0b'; // Yellow/Orange
            packet.style.boxShadow = '0 0 10px #f59e0b';
            packet.style.top = `${pos['process-out'].top}%`;
            packet.style.left = `${pos['process-out'].left}%`;
            void packet.offsetWidth;
            packet.style.opacity = '1';
            
            log('Local Application', 'The local process (e.g. Curl, an Nginx response) generates a packet to send out.');
            movePacket('route2', speed, () => {
                log('Routing Decision', 'The kernel determines which interface this packet should exit from based on the destination IP.');
                movePacket('output', speed, () => {
                    log('OUTPUT Chain', 'Filters locally generated traffic before it leaves. You can <strong>drop outgoing connections</strong> here (e.g., preventing a compromised server from phoning home).');
                    movePacket('postrouting', speed, () => {
                        log('POSTROUTING Chain', '<strong>SNAT/Masquerade</strong> can be applied to outgoing local traffic here just before it hits the physical wire.');
                        movePacket('iface-out', speed, () => {
                            log('Outgoing Interface (TX)', '<span class="text-success fw-bold">Packet successfully transmitted out to the network.</span>');
                            packet.style.opacity = '0';
                            isAnimating = false;
                        });
                    });
                });
            });
        }
    }

    document.getElementById('btn-forward').addEventListener('click', () => runFlow('forward'));
    document.getElementById('btn-local-in').addEventListener('click', () => runFlow('local-in'));
    document.getElementById('btn-local-out').addEventListener('click', () => runFlow('local-out'));

    window.addEventListener('resize', () => {
        cablesContainer.innerHTML = '';
        drawCable('iface-in', 'prerouting');
        drawCable('prerouting', 'route1');
        drawCable('route1', 'forward');
        drawCable('forward', 'postrouting');
        drawCable('postrouting', 'iface-out');
        
        drawCable('route1', 'input');
        drawCable('input', 'process-in');
        
        drawCable('process-out', 'route2');
        drawCable('route2', 'output');
        drawCable('output', 'postrouting');
    });
});
