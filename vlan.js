document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('canvas');
    const logPanel = document.getElementById('log-panel');
    const cablesContainer = document.getElementById('cables-container');
    
    let isAnimating = false;

    // Device coordinates (percentages)
    const pos = {
        pc1: { top: 20, left: 20 },
        pc2: { top: 80, left: 20 },
        pc3: { top: 20, left: 80 },
        pc4: { top: 80, left: 80 },
        switch: { top: 50, left: 50 }
    };

    // Draw cables from the centers
    function drawCable(from, to) {
        const cWidth = canvas.clientWidth;
        const cHeight = canvas.clientHeight;

        const x1 = (from.left / 100) * cWidth;
        const y1 = (from.top / 100) * cHeight;
        const x2 = (to.left / 100) * cWidth;
        const y2 = (to.top / 100) * cHeight;

        const pdx = x2 - x1;
        const pdy = y2 - y1;
        const length = Math.sqrt(pdx*pdx + pdy*pdy);
        const angle = Math.atan2(pdy, pdx) * 180 / Math.PI;

        const cable = document.createElement('div');
        cable.className = 'cable';
        cable.style.width = `${length}px`;
        cable.style.height = '3px';
        cable.style.top = `${from.top}%`;
        cable.style.left = `${from.left}%`;
        cable.style.transform = `rotate(${angle}deg)`;
        cablesContainer.appendChild(cable);
    }

    setTimeout(() => {
        drawCable(pos.pc1, pos.switch);
        drawCable(pos.pc2, pos.switch);
        drawCable(pos.pc3, pos.switch);
        drawCable(pos.pc4, pos.switch);
    }, 100);

    function log(message, isError = false) {
        if (logPanel.innerHTML.includes('Select an action')) {
            logPanel.innerHTML = '';
        }
        const div = document.createElement('div');
        div.className = `mb-3 pb-3 border-bottom ${isError ? 'text-danger fw-semibold' : 'text-dark'}`;
        div.innerHTML = message;
        logPanel.appendChild(div);
        logPanel.scrollTop = logPanel.scrollHeight;
    }

    function createPacket(className, startNode) {
        const p = document.createElement('div');
        p.className = `packet ${className}`;
        p.style.top = `${pos[startNode].top}%`;
        p.style.left = `${pos[startNode].left}%`;
        canvas.appendChild(p);
        
        void p.offsetWidth;
        p.style.opacity = '1';
        return p;
    }

    function movePacket(packet, endNode, callback) {
        packet.style.top = `${pos[endNode].top}%`;
        packet.style.left = `${pos[endNode].left}%`;
        
        setTimeout(() => {
            if (callback) callback();
        }, 1000);
    }

    function removePacket(packet) {
        packet.style.opacity = '0';
        setTimeout(() => {
            if(packet.parentNode) packet.parentNode.removeChild(packet);
        }, 200);
    }

    function dropAnimation() {
        const dropText = document.createElement('div');
        dropText.className = 'dropped-text';
        dropText.textContent = 'DROPPED';
        dropText.style.top = `${pos.switch.top}%`;
        dropText.style.left = `${pos.switch.left}%`;
        canvas.appendChild(dropText);

        void dropText.offsetWidth;
        dropText.style.opacity = '1';
        dropText.style.top = `${pos.switch.top - 15}%`; // float up

        setTimeout(() => {
            dropText.style.opacity = '0';
            setTimeout(() => {
                if(dropText.parentNode) dropText.parentNode.removeChild(dropText);
            }, 1000);
        }, 1000);
    }

    document.getElementById('btn-bcast10').addEventListener('click', () => {
        if(isAnimating) return;
        isAnimating = true;
        logPanel.innerHTML = '';
        
        log('<strong>PC1 (VLAN 10)</strong> sends a Broadcast frame (e.g. ARP request).');
        
        const p = createPacket('bcast-10', 'pc1');
        movePacket(p, 'switch', () => {
            log('<strong>Switch receives frame.</strong> It examines the incoming port and tags the frame internally as <strong>VLAN 10</strong>.');
            removePacket(p);
            
            setTimeout(() => {
                log('<strong>Switch floods the frame</strong> ONLY to other ports assigned to VLAN 10. It completely blocks it from VLAN 20 ports.');
                const p2 = createPacket('bcast-10', 'switch');
                movePacket(p2, 'pc2', () => {
                    log('<strong class="text-primary">PC2 receives the broadcast.</strong> Isolation successful.');
                    removePacket(p2);
                    isAnimating = false;
                });
            }, 500);
        });
    });

    document.getElementById('btn-bcast20').addEventListener('click', () => {
        if(isAnimating) return;
        isAnimating = true;
        logPanel.innerHTML = '';
        
        log('<strong>PC3 (VLAN 20)</strong> sends a Broadcast frame.');
        
        const p = createPacket('bcast-20', 'pc3');
        movePacket(p, 'switch', () => {
            log('<strong>Switch receives frame.</strong> The incoming port identifies it as <strong>VLAN 20</strong>.');
            removePacket(p);
            
            setTimeout(() => {
                log('<strong>Switch floods the frame</strong> ONLY to other ports configured for VLAN 20.');
                const p4 = createPacket('bcast-20', 'switch');
                movePacket(p4, 'pc4', () => {
                    log('<strong class="text-warning">PC4 receives the broadcast.</strong> Broadcast domain isolated correctly.');
                    removePacket(p4);
                    isAnimating = false;
                });
            }, 500);
        });
    });

    document.getElementById('btn-ping').addEventListener('click', () => {
        if(isAnimating) return;
        isAnimating = true;
        logPanel.innerHTML = '';
        
        log('<strong>PC1 (VLAN 10)</strong> attempts to send a Unicast packet to PC3 (VLAN 20).');
        
        const p = createPacket('bcast-10', 'pc1');
        movePacket(p, 'switch', () => {
            p.classList.add('drop');
            log('<strong>Switch checks MAC table and VLAN bounds.</strong>', true);
            
            dropAnimation();
            
            setTimeout(() => {
                removePacket(p);
                log('<strong>Frame Dropped!</strong> Layer 2 switches cannot forward frames between different VLANs. Inter-VLAN communication requires a Layer 3 device (like a Router or L3 Switch).', true);
                isAnimating = false;
            }, 500);
        });
    });

    document.getElementById('btn-random').addEventListener('click', () => {
        if(isAnimating) return;
        isAnimating = true;
        logPanel.innerHTML = '';
        
        let packetsSent = 0;
        let packetsDropped = 0;
        let packetsDelivered = 0;
        const maxPackets = 50;
        
        log('<strong>Starting High-Volume Random Traffic Simulation...</strong>');
        
        const summaryDiv = document.createElement('div');
        summaryDiv.className = 'alert alert-dark mt-3 fs-5';
        logPanel.appendChild(summaryDiv);
        
        const nodes = [
            { id: 'pc1', vlan: 10 },
            { id: 'pc2', vlan: 10 },
            { id: 'pc3', vlan: 20 },
            { id: 'pc4', vlan: 20 }
        ];

        function updateSummary() {
            summaryDiv.innerHTML = `<span class="d-block mb-2">Packets Sent: <strong>${packetsSent} / ${maxPackets}</strong></span>
                                    <span class="text-success fw-bold d-block">Delivered (Same VLAN): ${packetsDelivered}</span>
                                    <span class="text-danger fw-bold d-block">Dropped (Cross VLAN): ${packetsDropped}</span>`;
            logPanel.scrollTop = logPanel.scrollHeight;
        }
        
        updateSummary();

        const interval = setInterval(() => {
            if (packetsSent >= maxPackets) {
                clearInterval(interval);
                setTimeout(() => {
                    log('<strong class="text-primary">Simulation Complete.</strong>');
                    isAnimating = false;
                }, 1500);
                return;
            }

            packetsSent++;
            updateSummary();

            const srcNode = nodes[Math.floor(Math.random() * nodes.length)];
            let dstNode;
            do {
                dstNode = nodes[Math.floor(Math.random() * nodes.length)];
            } while(srcNode.id === dstNode.id);

            const isSameVlan = (srcNode.vlan === dstNode.vlan);
            const pClass = srcNode.vlan === 10 ? 'bcast-10' : 'bcast-20';

            const p = createPacket(pClass, srcNode.id);
            
            // Fast speeds
            p.style.transition = 'top 0.4s linear, left 0.4s linear, opacity 0.2s';
            p.style.top = `${pos.switch.top}%`;
            p.style.left = `${pos.switch.left}%`;

            setTimeout(() => {
                if (isSameVlan) {
                    packetsDelivered++;
                    updateSummary();
                    p.style.top = `${pos[dstNode.id].top}%`;
                    p.style.left = `${pos[dstNode.id].left}%`;
                    setTimeout(() => removePacket(p), 400);
                } else {
                    packetsDropped++;
                    updateSummary();
                    p.classList.add('drop');
                    
                    // Create tiny explosion/drop marker
                    const dropMarker = document.createElement('div');
                    dropMarker.className = 'packet drop';
                    dropMarker.style.width = '12px';
                    dropMarker.style.height = '12px';
                    dropMarker.style.top = `${pos.switch.top}%`;
                    dropMarker.style.left = `${pos.switch.left}%`;
                    dropMarker.style.opacity = '1';
                    dropMarker.style.transition = 'opacity 0.2s';
                    canvas.appendChild(dropMarker);
                    
                    setTimeout(() => {
                        dropMarker.style.opacity = '0';
                        setTimeout(() => { if(dropMarker.parentNode) dropMarker.remove(); }, 200);
                    }, 200);

                    removePacket(p);
                }
            }, 400);

        }, 150);
    });
    
    window.addEventListener('resize', () => {
        cablesContainer.innerHTML = '';
        drawCable(pos.pc1, pos.switch);
        drawCable(pos.pc2, pos.switch);
        drawCable(pos.pc3, pos.switch);
        drawCable(pos.pc4, pos.switch);
    });
});
