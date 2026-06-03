document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('canvas-container');
    const cableSvg = document.getElementById('cable-svg');
    const packetEl = document.getElementById('packet');
    const logPanel = document.getElementById('log-panel');

    const btnReset = document.getElementById('btn-reset');
    const btnPing = document.getElementById('btn-ping');
    const pingSrc = document.getElementById('ping-src');
    const pingDst = document.getElementById('ping-dst');

    const toolCopper = document.getElementById('tool-copper');
    const toolFiber = document.getElementById('tool-fiber');
    const toolDelete = document.getElementById('tool-delete');
    const toolDesc = document.getElementById('tool-desc');

    const checklistPcLan = document.getElementById('obj-pc-lan');
    const checklistLanRouter = document.getElementById('obj-lan-router');
    const checklistRouterOnu = document.getElementById('obj-router-onu');
    const checklistOnuWan = document.getElementById('obj-onu-wan');

    let activeTool = 'copper'; // 'copper', 'fiber', 'delete'
    let selectedPort = null;
    let connections = []; // Array of { id, portA, portB, type }

    // Helper: Secure HTML escape
    function escapeHtml(str) {
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    // Helper: Add log entry
    function addLog(text, type = 'info') {
        const entry = document.createElement('div');
        entry.className = `log-entry ${type === 'error' ? 'log-error' : (type === 'success' ? 'log-success' : '')}`;
        entry.textContent = `[${new Date().toLocaleTimeString()}] ${text}`;
        logPanel.appendChild(entry);
        logPanel.scrollTop = logPanel.scrollHeight;
    }

    // Update active tool styling and description
    function selectTool(tool) {
        activeTool = tool;
        [toolCopper, toolFiber, toolDelete].forEach(btn => btn.classList.remove('active'));
        
        if (selectedPort) {
            selectedPort.classList.remove('selected');
            selectedPort = null;
        }

        if (tool === 'copper') {
            toolCopper.classList.add('active');
            toolDesc.innerHTML = 'Active Tool: <strong>Copper Ethernet</strong>. Connect Ethernet RJ45 ports together.';
        } else if (tool === 'fiber') {
            toolFiber.classList.add('active');
            toolDesc.innerHTML = 'Active Tool: <strong>Fiber Optic</strong>. Connect Optical Fiber ports together.';
        } else if (tool === 'delete') {
            toolDelete.classList.add('active');
            toolDesc.innerHTML = 'Active Tool: <strong>Cut Cable</strong>. Click any connected port to cut/remove its cable.';
        }
    }

    toolCopper.addEventListener('click', () => selectTool('copper'));
    toolFiber.addEventListener('click', () => selectTool('fiber'));
    toolDelete.addEventListener('click', () => selectTool('delete'));

    // Retrieve center coordinates of a port relative to canvas
    function getPortCoordinates(portEl) {
        const canvasRect = canvas.getBoundingClientRect();
        const portRect = portEl.getBoundingClientRect();
        return {
            x: portRect.left - canvasRect.left + portRect.width / 2,
            y: portRect.top - canvasRect.top + portRect.height / 2
        };
    }

    // Draw all cables in SVG layer
    function drawCables() {
        // Clear previous lines
        cableSvg.innerHTML = '';

        connections.forEach(conn => {
            const posA = getPortCoordinates(conn.portA);
            const posB = getPortCoordinates(conn.portB);

            const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            const color = conn.type === 'copper' ? '#d97706' : '#06b6d4';
            const dashStyle = conn.type === 'fiber' ? '3,3' : 'none';

            // Draw a slight curved path
            const dx = posB.x - posA.x;
            const dy = posB.y - posA.y;
            const cx1 = posA.x + dx * 0.25;
            const cy1 = posA.y + dy * 0.1 - 20; // curve offset
            const cx2 = posA.x + dx * 0.75;
            const cy2 = posA.y + dy * 0.9 + 20;

            const dAttribute = `M ${posA.x} ${posA.y} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${posB.x} ${posB.y}`;

            path.setAttribute('d', dAttribute);
            path.setAttribute('stroke', color);
            path.setAttribute('stroke-width', '4');
            path.setAttribute('fill', 'none');
            if (conn.type === 'fiber') {
                path.setAttribute('stroke-dasharray', dashStyle);
            }

            cableSvg.appendChild(path);

            // Add text label along the cable line
            const midX = posA.x + dx * 0.5;
            const midY = posA.y + dy * 0.5;
        });
    }

    // Check if port is already connected
    function getPortConnection(portEl) {
        return connections.find(c => c.portA === portEl || c.portB === portEl);
    }

    // Connect ports click logic
    function handlePortClick(e) {
        const portEl = e.currentTarget;
        const deviceName = portEl.getAttribute('data-device');
        const portName = portEl.getAttribute('data-port');
        const portType = portEl.getAttribute('data-type'); // 'copper', 'fiber'

        // 1. Delete Tool active
        if (activeTool === 'delete') {
            const conn = getPortConnection(portEl);
            if (conn) {
                // Delete connection
                connections = connections.filter(c => c !== conn);
                conn.portA.classList.remove('connected');
                conn.portB.classList.remove('connected');
                addLog(`Cut cable between ${escapeHtml(conn.portA.getAttribute('data-device'))}:${escapeHtml(conn.portA.getAttribute('data-port'))} and ${escapeHtml(conn.portB.getAttribute('data-device'))}:${escapeHtml(conn.portB.getAttribute('data-port'))}`);
                drawCables();
                evaluateChecklist();
            } else {
                addLog(`Port ${escapeHtml(deviceName)}:${escapeHtml(portName)} is not connected.`, 'error');
            }
            return;
        }

        // 2. Select Port A
        if (!selectedPort) {
            const conn = getPortConnection(portEl);
            if (conn) {
                addLog(`Port ${escapeHtml(deviceName)}:${escapeHtml(portName)} is already connected! Select 'Cut Cable' to disconnect.`, 'error');
                return;
            }
            if (portType !== activeTool) {
                addLog(`Cable tool mismatch! Port type is ${escapeHtml(portType)}, but active tool is ${escapeHtml(activeTool)}.`, 'error');
                return;
            }
            selectedPort = portEl;
            portEl.classList.add('selected');
            addLog(`Selected Port A: ${escapeHtml(deviceName)}:${escapeHtml(portName)}. Select Port B to connect.`);
            return;
        }

        // 3. Connect Port B
        if (selectedPort === portEl) {
            // Deselect
            selectedPort.classList.remove('selected');
            selectedPort = null;
            const tempPath = document.getElementById('temp-cable');
            if (tempPath) tempPath.remove();
            addLog('Deselected port.');
            return;
        }

        const conn = getPortConnection(portEl);
        if (conn) {
            addLog(`Port ${escapeHtml(deviceName)}:${escapeHtml(portName)} is already connected!`, 'error');
            return;
        }

        const selectedDevice = selectedPort.getAttribute('data-device');
        const selectedPortType = selectedPort.getAttribute('data-type');

        if (selectedDevice === deviceName) {
            addLog('Cannot connect two ports on the same device!', 'error');
            selectedPort.classList.remove('selected');
            selectedPort = null;
            const tempPath = document.getElementById('temp-cable');
            if (tempPath) tempPath.remove();
            return;
        }

        if (portType !== selectedPortType) {
            addLog(`Port type mismatch! Cannot connect ${escapeHtml(selectedPortType)} port to ${escapeHtml(portType)} port.`, 'error');
            selectedPort.classList.remove('selected');
            selectedPort = null;
            const tempPath = document.getElementById('temp-cable');
            if (tempPath) tempPath.remove();
            return;
        }

        // Create connection
        const newConn = {
            id: 'c-' + Date.now(),
            portA: selectedPort,
            portB: portEl,
            type: portType
        };

        connections.push(newConn);
        selectedPort.classList.remove('selected');
        selectedPort.classList.add('connected');
        portEl.classList.add('connected');

        addLog(`Connected ${escapeHtml(selectedDevice)}:${escapeHtml(selectedPort.getAttribute('data-port'))} to ${escapeHtml(deviceName)}:${escapeHtml(portName)} via ${escapeHtml(portType === 'copper' ? 'RJ45 Copper' : 'Fiber Optic')} cable.`, 'success');
        
        selectedPort = null;
        const tempPath = document.getElementById('temp-cable');
        if (tempPath) tempPath.remove();
        
        drawCables();
        evaluateChecklist();
    }

    // Bind event listeners to ports
    document.querySelectorAll('.port').forEach(port => {
        port.addEventListener('click', handlePortClick);
    });

    // Evaluate current network topology objectives
    function evaluateChecklist() {
        let pc1Connected = false;
        let pc2Connected = false;
        let lanGatewayConnected = false;
        let routerOnuConnected = false;
        let onuWanConnected = false;

        // PC Connections to Switch/Hub
        connections.forEach(conn => {
            const devA = conn.portA.getAttribute('data-device');
            const devB = conn.portB.getAttribute('data-device');
            
            // Check PC1 connection to Switch or Hub
            if ((devA === 'pc1' && (devB === 'switch' || devB === 'hub')) ||
                (devB === 'pc1' && (devA === 'switch' || devA === 'hub'))) {
                pc1Connected = true;
            }

            // Check PC2 connection to Switch or Hub
            if ((devA === 'pc2' && (devB === 'switch' || devB === 'hub')) ||
                (devB === 'pc2' && (devA === 'switch' || devA === 'hub'))) {
                pc2Connected = true;
            }

            // LAN connected to Router LAN
            if ((conn.portA.getAttribute('data-port') === 'lan' && devA === 'router' && (devB === 'switch' || devB === 'hub')) ||
                (conn.portB.getAttribute('data-port') === 'lan' && devB === 'router' && (devA === 'switch' || devA === 'hub'))) {
                lanGatewayConnected = true;
            }

            // Router WAN to ONU LAN
            if ((conn.portA.getAttribute('data-port') === 'wan' && devA === 'router' && conn.portB.getAttribute('data-port') === 'lan' && devB === 'onu') ||
                (conn.portB.getAttribute('data-port') === 'wan' && devB === 'router' && conn.portA.getAttribute('data-port') === 'lan' && devA === 'onu')) {
                routerOnuConnected = true;
            }

            // ONU Fiber to WAN Fiber
            if ((conn.portA.getAttribute('data-port') === 'fiber' && devA === 'onu' && devB === 'wan') ||
                (conn.portB.getAttribute('data-port') === 'fiber' && devB === 'onu' && devA === 'wan')) {
                onuWanConnected = true;
            }
        });

        // Update Checklist UI
        updateChecklistItem(checklistPcLan, pc1Connected && pc2Connected);
        updateChecklistItem(checklistLanRouter, lanGatewayConnected);
        updateChecklistItem(checklistRouterOnu, routerOnuConnected);
        updateChecklistItem(checklistOnuWan, onuWanConnected);

        if (pc1Connected && pc2Connected && lanGatewayConnected && routerOnuConnected && onuWanConnected) {
            addLog('🎉 Objective complete! Full network topology successfully wired!', 'success');
        }
    }

    function updateChecklistItem(itemEl, isDone) {
        if (isDone) {
            itemEl.classList.add('done');
            itemEl.querySelector('.checklist-icon').textContent = '✅';
        } else {
            itemEl.classList.remove('done');
            itemEl.querySelector('.checklist-icon').textContent = '❌';
        }
    }

    // Packet Animation along coordinates
    function animatePacket(pathPoints, callback) {
        if (pathPoints.length < 2) {
            if (callback) callback();
            return;
        }

        packetEl.style.transition = 'none';
        packetEl.style.left = `${pathPoints[0].x}px`;
        packetEl.style.top = `${pathPoints[0].y}px`;
        packetEl.style.opacity = '1';
        packetEl.className = 'packet';

        // Trigger reflow
        void packetEl.offsetWidth;

        let index = 1;
        const duration = 800; // time per segment

        function nextSegment() {
            if (index >= pathPoints.length) {
                setTimeout(() => {
                    packetEl.style.opacity = '0';
                    if (callback) callback();
                }, 300);
                return;
            }

            packetEl.style.transition = `left ${duration}ms linear, top ${duration}ms linear`;
            packetEl.style.left = `${pathPoints[index].x}px`;
            packetEl.style.top = `${pathPoints[index].y}px`;

            index++;
            setTimeout(nextSegment, duration);
        }

        setTimeout(nextSegment, 50);
    }

    // Verify Graph Topology and trace path
    function buildAdjacencyList() {
        const adj = {};
        
        // Populate all devices
        ['pc1', 'pc2', 'hub', 'switch', 'router', 'onu', 'wan'].forEach(dev => {
            adj[dev] = [];
        });

        connections.forEach(conn => {
            const devA = conn.portA.getAttribute('data-device');
            const portA = conn.portA.getAttribute('data-port');
            const devB = conn.portB.getAttribute('data-device');
            const portB = conn.portB.getAttribute('data-port');

            adj[devA].push({
                device: devB,
                localPort: portA,
                remotePort: portB,
                portEl: conn.portB,
                localPortEl: conn.portA
            });

            adj[devB].push({
                device: devA,
                localPort: portB,
                remotePort: portA,
                portEl: conn.portA,
                localPortEl: conn.portB
            });
        });

        return adj;
    }

    // Execute Ping Path tracing
    btnPing.addEventListener('click', () => {
        const src = pingSrc.value;
        const dst = pingDst.value;

        addLog(`Initiating ping (ICMP Echo Request) from ${escapeHtml(src.toUpperCase())} to ${escapeHtml(dst.toUpperCase())}...`);

        const adj = buildAdjacencyList();
        const path = findPath(src, dst, adj);

        if (!path) {
            addLog(`Ping failed: Destination Host Unreachable. (No physical path wired between ${escapeHtml(src.toUpperCase())} and ${escapeHtml(dst.toUpperCase())}).`, 'error');
            
            // Short animation to show packet dropping
            const srcPort = document.querySelector(`.port[data-device="${src}"]`);
            const coords = getPortCoordinates(srcPort);
            animatePacket([coords, { x: coords.x, y: coords.y + 40 }], () => {
                packetEl.className = 'packet fail';
                packetEl.style.opacity = '1';
                setTimeout(() => packetEl.style.opacity = '0', 800);
            });
            return;
        }

        // We have a physical path! Convert device nodes list to port coordinate steps
        const coordSteps = [];
        const logSteps = [];

        logSteps.push(`Packet leaving ${src.toUpperCase()}...`);

        // First step: starting port
        const startPort = document.querySelector(`.port[data-device="${src}"]`);
        coordSteps.push(getPortCoordinates(startPort));

        for (let i = 0; i < path.length - 1; i++) {
            const currentDev = path[i];
            const nextDev = path[i+1];

            // Find connection edge in adjacency list
            const edge = adj[currentDev].find(e => e.device === nextDev);

            if (currentDev === 'hub') {
                logSteps.push(`HUB: Received packet on port ${edge.remotePort}. Repeating broadcast frame to all other ports.`);
            } else if (currentDev === 'switch') {
                logSteps.push(`SWITCH: Received packet on port ${edge.remotePort}. Forwarding unicast frame directly to target port.`);
            } else if (currentDev === 'router') {
                logSteps.push(`ROUTER: Routing packet from gateway interface.`);
            } else if (currentDev === 'onu') {
                logSteps.push(`ONU: Converting Ethernet copper packet to Fiber Optic light waves.`);
            }

            coordSteps.push(getPortCoordinates(edge.localPortEl));
            coordSteps.push(getPortCoordinates(edge.portEl));
        }

        logSteps.push(`Packet successfully arrived at ${dst.toUpperCase()}! Sending ICMP Echo Reply back.`);

        // Animate trace logs
        let logIndex = 0;
        function showLogs() {
            if (logIndex < logSteps.length) {
                addLog(logSteps[logIndex]);
                logIndex++;
                setTimeout(showLogs, 800);
            }
        }

        showLogs();

        // Run animations
        animatePacket(coordSteps, () => {
            addLog(`Ping successful! Round trip complete.`, 'success');
            packetEl.className = 'packet success';
            packetEl.style.opacity = '1';
            setTimeout(() => packetEl.style.opacity = '0', 1000);
        });
    });

    // BFS Shortest path algorithm to verify gateway constraints
    function findPath(start, end, adj) {
        const queue = [[start]];
        const visited = new Set([start]);

        while (queue.length > 0) {
            const path = queue.shift();
            const node = path[path.length - 1];

            if (node === end) {
                return path;
            }

            for (const edge of adj[node]) {
                // Enforce Router routing path boundaries
                if (node === 'router') {
                    // Router can only pass traffic if entering lan and leaving wan (or entering wan and leaving lan)
                    const inPort = path.length > 1 ? adj[node].find(e => e.device === path[path.length - 2]).localPort : null;
                    const outPort = edge.localPort;
                    if (inPort && inPort === outPort) continue; // no loopbacks
                }

                // Enforce ONU conversion constraints
                if (node === 'onu') {
                    const inPort = path.length > 1 ? adj[node].find(e => e.device === path[path.length - 2]).localPort : null;
                    const outPort = edge.localPort;
                    if (inPort && inPort === outPort) continue;
                }

                if (!visited.has(edge.device)) {
                    visited.add(edge.device);
                    queue.push([...path, edge.device]);
                }
            }
        }

        return null;
    }

    // Reset Lab State
    btnReset.addEventListener('click', () => {
        connections.forEach(conn => {
            conn.portA.classList.remove('connected', 'selected');
            conn.portB.classList.remove('connected', 'selected');
        });
        
        connections = [];
        selectedPort = null;
        const tempPath = document.getElementById('temp-cable');
        if (tempPath) tempPath.remove();
        drawCables();
        evaluateChecklist();
        logPanel.innerHTML = '';
        addLog('Lab reset. Select a cable and click ports to connect devices.');
    });

    // Mousemove for Sticky Wire
    document.addEventListener('mousemove', (e) => {
        if (!selectedPort) return;

        const canvasRect = canvas.getBoundingClientRect();
        const mouseX = e.clientX - canvasRect.left;
        const mouseY = e.clientY - canvasRect.top;

        const posA = getPortCoordinates(selectedPort);
        
        let tempPath = document.getElementById('temp-cable');
        if (!tempPath) {
            tempPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            tempPath.setAttribute('id', 'temp-cable');
            tempPath.setAttribute('stroke-width', '4');
            tempPath.setAttribute('fill', 'none');
            cableSvg.appendChild(tempPath);
        }

        const color = activeTool === 'copper' ? '#d97706' : '#06b6d4';
        tempPath.setAttribute('stroke', color);
        if (activeTool === 'fiber') {
            tempPath.setAttribute('stroke-dasharray', '3,3');
        } else {
            tempPath.removeAttribute('stroke-dasharray');
        }

        // Draw curved line to cursor
        const dx = mouseX - posA.x;
        const dy = mouseY - posA.y;
        const cx1 = posA.x + dx * 0.25;
        const cy1 = posA.y + dy * 0.1 - 10;
        const cx2 = posA.x + dx * 0.75;
        const cy2 = posA.y + dy * 0.9 + 10;

        tempPath.setAttribute('d', `M ${posA.x} ${posA.y} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${mouseX} ${mouseY}`);
        tempPath.style.opacity = '0.7';
    });

    // Cancel selection on Canvas Background Click
    canvas.addEventListener('click', (e) => {
        if (e.target === canvas || e.target === cableSvg) {
            if (selectedPort) {
                selectedPort.classList.remove('selected');
                selectedPort = null;
                const tempPath = document.getElementById('temp-cable');
                if (tempPath) tempPath.remove();
                addLog('Cancelled connection.');
            }
        }
    });

    // Cancel selection on Escape key
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && selectedPort) {
            selectedPort.classList.remove('selected');
            selectedPort = null;
            const tempPath = document.getElementById('temp-cable');
            if (tempPath) tempPath.remove();
            addLog('Cancelled connection.');
        }
    });

    // Drag and Drop for Devices
    let activeDragDevice = null;
    let dragStartX = 0;
    let dragStartY = 0;
    let devStartX = 0;
    let devStartY = 0;

    document.querySelectorAll('.device').forEach(device => {
        device.addEventListener('mousedown', (e) => {
            // Do not drag if clicking a port
            if (e.target.classList.contains('port')) return;

            activeDragDevice = device;
            device.classList.add('dragging');
            
            const rect = device.getBoundingClientRect();
            const canvasRect = canvas.getBoundingClientRect();
            
            devStartX = rect.left - canvasRect.left;
            devStartY = rect.top - canvasRect.top;

            dragStartX = e.clientX;
            dragStartY = e.clientY;

            e.preventDefault();
        });
    });

    document.addEventListener('mousemove', (e) => {
        if (!activeDragDevice) return;

        const dx = e.clientX - dragStartX;
        const dy = e.clientY - dragStartY;

        let newX = devStartX + dx;
        let newY = devStartY + dy;

        const canvasRect = canvas.getBoundingClientRect();
        const devRect = activeDragDevice.getBoundingClientRect();
        const maxX = canvasRect.width - devRect.width;
        const maxY = canvasRect.height - devRect.height;

        newX = Math.max(0, Math.min(newX, maxX));
        newY = Math.max(0, Math.min(newY, maxY));

        activeDragDevice.style.left = `${newX}px`;
        activeDragDevice.style.top = `${newY}px`;

        // Update SVG line paths dynamically
        drawCables();
    });

    document.addEventListener('mouseup', () => {
        if (activeDragDevice) {
            activeDragDevice.classList.remove('dragging');
            activeDragDevice = null;
        }
    });

    // Refresh canvas coordinates on resize/zoom to keep connections aligned
    window.addEventListener('resize', drawCables);
    window.addEventListener('load', drawCables);
    setTimeout(drawCables, 200);
});
