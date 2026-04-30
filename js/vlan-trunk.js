document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('canvas');
    const logPanel = document.getElementById('log-panel');
    const cablesContainer = document.getElementById('cables-container');
    const labelsContainer = document.getElementById('labels-container');
    
    let isAnimating = false;

    const pos = {
        pc1: { top: 20, left: 10 },
        pc2: { top: 80, left: 10 },
        sw1: { top: 50, left: 35 },
        sw2: { top: 50, left: 65 },
        pc3: { top: 20, left: 90 },
        pc4: { top: 80, left: 90 }
    };

    function drawCable(from, to, isTrunk = false) {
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
        cable.className = `cable ${isTrunk ? 'trunk' : ''}`;
        cable.style.width = `${length}px`;
        cable.style.height = '3px';
        cable.style.top = `${from.top}%`;
        cable.style.left = `${from.left}%`;
        cable.style.transform = `rotate(${angle}deg)`;
        cablesContainer.appendChild(cable);
    }

    function addLabel(text, t, l, isTrunk = false) {
        const label = document.createElement('div');
        label.className = 'port-label';
        if(isTrunk) {
            label.style.backgroundColor = '#1e293b';
            label.style.color = 'white';
        }
        label.innerHTML = text;
        label.style.top = `${t}%`;
        label.style.left = `${l}%`;
        labelsContainer.appendChild(label);
    }

    setTimeout(() => {
        // Access Links
        drawCable(pos.pc1, pos.sw1);
        drawCable(pos.pc2, pos.sw1);
        drawCable(pos.sw2, pos.pc3);
        drawCable(pos.sw2, pos.pc4);
        
        // Trunk Link
        drawCable(pos.sw1, pos.sw2, true);

        // Labels
        addLabel('Access', 35, 22);
        addLabel('Access', 65, 22);
        addLabel('Trunk', 45, 50, true);
        addLabel('Access', 35, 78);
        addLabel('Access', 65, 78);
    }, 100);

    function log(message) {
        if (logPanel.innerHTML.includes('Select an action')) logPanel.innerHTML = '';
        const div = document.createElement('div');
        div.className = `mb-3 pb-3 border-bottom text-dark`;
        div.innerHTML = message;
        logPanel.appendChild(div);
        logPanel.scrollTop = logPanel.scrollHeight;
    }

    function createPacket(startNode) {
        const p = document.createElement('div');
        p.className = `packet untagged`;
        p.innerHTML = `DATA <span class="tag"></span>`;
        p.style.top = `${pos[startNode].top}%`;
        p.style.left = `${pos[startNode].left}%`;
        canvas.appendChild(p);
        
        void p.offsetWidth;
        p.style.opacity = '1';
        return p;
    }

    function movePacket(packet, endNode, duration, callback) {
        packet.style.transition = `top ${duration}ms linear, left ${duration}ms linear, opacity 0.2s, background-color 0.3s`;
        packet.style.top = `${pos[endNode].top}%`;
        packet.style.left = `${pos[endNode].left}%`;
        setTimeout(() => { if (callback) callback(); }, duration);
    }

    function removePacket(packet) {
        packet.style.opacity = '0';
        setTimeout(() => { if(packet.parentNode) packet.parentNode.removeChild(packet); }, 200);
    }

    function runSimulation(vlan, pcStart, pcEnd) {
        if(isAnimating) return;
        isAnimating = true;
        logPanel.innerHTML = '';
        
        const tagClass = `tagged-${vlan}`;
        const tagLabel = `VLAN ${vlan}`;
        const duration = 2000; // Slowed down significantly for learners
        
        log(`<strong>1. PC Sends Untagged Frame</strong><br>The computer sends a normal Ethernet frame. It has no idea what a VLAN is. Visually, the frame is plain grey.`);
        
        const p = createPacket(pcStart);
        
        movePacket(p, 'sw1', duration, () => {
            log(`<strong>2. SW1 Ingress (Access Port)</strong><br>The frame enters SW1 on an Access port configured for VLAN ${vlan}. SW1 mentally assigns it to VLAN ${vlan}.`);
            
            setTimeout(() => {
                log(`<strong>3. SW1 Egress (Trunk Port)</strong><br>SW1 realizes the destination is across the Trunk link. It <strong>inserts an 802.1Q Tag</strong> into the Ethernet header so SW2 will know its VLAN. Notice the packet changes color and adds a tag label.`);
                p.className = `packet ${tagClass}`;
                p.querySelector('.tag').textContent = `T:${vlan}`;
                
                movePacket(p, 'sw2', duration, () => {
                    log(`<strong>4. SW2 Ingress (Trunk Port)</strong><br>SW2 receives the frame, reads the 802.1Q tag, and identifies it as VLAN ${vlan}. It then <strong>strips the tag off</strong> before processing it locally.`);
                    p.className = `packet untagged`;
                    
                    setTimeout(() => {
                        log(`<strong>5. SW2 Egress (Access Port)</strong><br>The <strong>untagged</strong> frame is forwarded out of the correct access port to the receiving PC.`);
                        movePacket(p, pcEnd, duration, () => {
                            log(`<strong class="text-success">Delivery Complete!</strong><br>The end devices only ever saw untagged frames, thanks to the Access ports. The Trunk link securely multiplexed the traffic.`);
                            removePacket(p);
                            isAnimating = false;
                        });
                    }, 800); // short pause at switch
                });
            }, 800); // short pause at switch
        });
    }

    document.getElementById('btn-vlan10').addEventListener('click', () => runSimulation(10, 'pc1', 'pc3'));
    document.getElementById('btn-vlan20').addEventListener('click', () => runSimulation(20, 'pc2', 'pc4'));

    document.getElementById('btn-random').addEventListener('click', () => {
        if(isAnimating) return;
        isAnimating = true;
        logPanel.innerHTML = '';
        
        let packetsSent = 0;
        const maxPackets = 50;
        
        log('<strong>Starting Random Trunk Traffic Simulation...</strong>');
        
        const summaryDiv = document.createElement('div');
        summaryDiv.className = 'alert alert-dark mt-3 fs-5';
        logPanel.appendChild(summaryDiv);
        
        // Define the only valid pathways that cross the trunk
        const paths = [
            { src: 'pc1', dst: 'pc3', vlan: 10, swSrc: 'sw1', swDst: 'sw2' },
            { src: 'pc3', dst: 'pc1', vlan: 10, swSrc: 'sw2', swDst: 'sw1' },
            { src: 'pc2', dst: 'pc4', vlan: 20, swSrc: 'sw1', swDst: 'sw2' },
            { src: 'pc4', dst: 'pc2', vlan: 20, swSrc: 'sw2', swDst: 'sw1' }
        ];

        function updateSummary() {
            summaryDiv.innerHTML = `<span class="d-block mb-2">Packets Sent: <strong>${packetsSent} / ${maxPackets}</strong></span>
                                    <span class="text-success fw-bold d-block">Trunk Multiplexing Active!</span>
                                    <span class="small text-muted d-block mt-2">Notice how multiple tagged packets (Blue VLAN 10 and Orange VLAN 20) share the Trunk link safely.</span>`;
            logPanel.scrollTop = logPanel.scrollHeight;
        }
        
        updateSummary();

        const duration = 2000; // Slowed down so multiple packets overlap on the trunk

        const interval = setInterval(() => {
            if (packetsSent >= maxPackets) {
                clearInterval(interval);
                setTimeout(() => {
                    log('<strong class="text-primary">Simulation Complete.</strong>');
                    isAnimating = false;
                }, duration * 3);
                return;
            }

            packetsSent++;
            updateSummary();

            const path = paths[Math.floor(Math.random() * paths.length)];
            const tagClass = `tagged-${path.vlan}`;

            const p = createPacket(path.src);
            
            // Leg 1: PC -> SW
            p.style.transition = `top ${duration}ms linear, left ${duration}ms linear, background-color 0.3s`;
            p.style.top = `${pos[path.swSrc].top}%`;
            p.style.left = `${pos[path.swSrc].left}%`;

            setTimeout(() => {
                // Leg 2: SW -> SW (Trunk)
                p.className = `packet ${tagClass}`;
                p.querySelector('.tag').textContent = `T:${path.vlan}`;
                
                p.style.top = `${pos[path.swDst].top}%`;
                p.style.left = `${pos[path.swDst].left}%`;
                
                setTimeout(() => {
                    // Leg 3: SW -> Dest PC
                    p.className = `packet untagged`;
                    
                    p.style.top = `${pos[path.dst].top}%`;
                    p.style.left = `${pos[path.dst].left}%`;
                    
                    setTimeout(() => {
                        removePacket(p);
                    }, duration);
                }, duration);
            }, duration);

        }, 800); // 800ms between packet spawns. They will overlap in transit!
    });

    window.addEventListener('resize', () => {
        cablesContainer.innerHTML = '';
        labelsContainer.innerHTML = '';
        
        drawCable(pos.pc1, pos.sw1);
        drawCable(pos.pc2, pos.sw1);
        drawCable(pos.sw2, pos.pc3);
        drawCable(pos.sw2, pos.pc4);
        drawCable(pos.sw1, pos.sw2, true);

        addLabel('Access', 35, 22);
        addLabel('Access', 65, 22);
        addLabel('Trunk', 45, 50, true);
        addLabel('Access', 35, 78);
        addLabel('Access', 65, 78);
    });
});
