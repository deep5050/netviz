document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('network-canvas');
    const packet = document.getElementById('dns-packet');
    const logPanel = document.getElementById('log-panel');
    const scenarioSelect = document.getElementById('scenario-select');
    const customDomainContainer = document.getElementById('custom-domain-container');
    const domainInput = document.getElementById('domain-input');
    const speedControl = document.getElementById('speed-control');

    const btnPlay = document.getElementById('btn-play');
    const btnNext = document.getElementById('btn-next');
    const btnReset = document.getElementById('btn-reset');

    const clientNode = document.getElementById('node-client');
    const resolverNode = document.getElementById('node-resolver');
    const rootNode = document.getElementById('node-root');
    const tldNode = document.getElementById('node-tld');
    const authNode = document.getElementById('node-auth');

    const clientCacheTag = document.getElementById('client-cache-tag');
    const resolverCacheTag = document.getElementById('resolver-cache-tag');

    const tldTitle = document.getElementById('tld-title');
    const tldIpLabel = document.getElementById('tld-ip');
    const authTitle = document.getElementById('auth-title');
    const authIpLabel = document.getElementById('auth-ip');

    // Inspector elements
    const inspectorDefaultMsg = document.getElementById('inspector-default-msg');
    const inspectorContent = document.getElementById('inspector-content');
    const pkTxId = document.getElementById('pk-tx-id');
    const pkFlags = document.getElementById('pk-flags');
    const pkQuestions = document.getElementById('pk-questions');
    const pkAnswers = document.getElementById('pk-answers');
    const pkAuthRrs = document.getElementById('pk-auth-rrs');
    const pkAddRrs = document.getElementById('pk-add-rrs');
    const pkQName = document.getElementById('pk-q-name');
    const pkQType = document.getElementById('pk-q-type');
    const pkAnswersBody = document.getElementById('pk-answers-body');
    const pkAuthBody = document.getElementById('pk-auth-body');
    const pkAddBody = document.getElementById('pk-add-body');

    let currentStep = 0;
    let isPlaying = false;
    let timer = null;
    let steps = [];

    // Helper: secure HTML escape
    function escapeHtml(str) {
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    // Helper: string hash for deterministic IP generation
    function getDeterministicIP(domain) {
        if (domain === 'example.com') return '93.184.216.34';
        if (domain === 'wikipedia.org') return '208.80.154.224';
        
        let hash = 0;
        for (let i = 0; i < domain.length; i++) {
            hash = domain.charCodeAt(i) + ((hash << 5) - hash);
        }
        hash = Math.abs(hash);
        const octet3 = (hash % 100) + 10;
        const octet4 = (hash % 200) + 5;
        return `104.244.${octet3}.${octet4}`;
    }

    // Draw SVG connections and retrieve node center coordinates
    function updateConnectionPaths() {
        const canvasRect = canvas.getBoundingClientRect();

        function getCenter(el) {
            const rect = el.getBoundingClientRect();
            return {
                x: rect.left - canvasRect.left + rect.width / 2,
                y: rect.top - canvasRect.top + rect.height / 2
            };
        }

        const pClient = getCenter(clientNode);
        const pResolver = getCenter(resolverNode);
        const pRoot = getCenter(rootNode);
        const pTld = getCenter(tldNode);
        const pAuth = getCenter(authNode);

        document.getElementById('line-client-resolver').setAttribute('d', `M ${pClient.x} ${pClient.y} L ${pResolver.x} ${pResolver.y}`);
        document.getElementById('line-resolver-root').setAttribute('d', `M ${pResolver.x} ${pResolver.y} L ${pRoot.x} ${pRoot.y}`);
        document.getElementById('line-resolver-tld').setAttribute('d', `M ${pResolver.x} ${pResolver.y} L ${pTld.x} ${pTld.y}`);
        document.getElementById('line-resolver-auth').setAttribute('d', `M ${pResolver.x} ${pResolver.y} L ${pAuth.x} ${pAuth.y}`);

        return {
            client: pClient,
            resolver: pResolver,
            root: pRoot,
            tld: pTld,
            auth: pAuth
        };
    }

    // Generate steps based on active scenario and domain
    function generateSteps() {
        const scenario = scenarioSelect.value;
        let domain = 'example.com';
        
        if (scenario === 'custom-domain') {
            const val = domainInput.value.trim().toLowerCase();
            if (val) domain = val;
        } else if (scenario === 'resolver-cache') {
            domain = 'example.com';
        } else if (scenario === 'client-cache') {
            domain = 'example.com';
        }

        // TLD and Auth values based on domain
        const parts = domain.split('.');
        const tldSuffix = parts.length > 1 ? '.' + parts[parts.length - 1] : '.com';
        const domainName = parts.length > 1 ? parts[parts.length - 2] + tldSuffix : domain;

        const tldIP = tldSuffix === '.org' ? '199.19.56.1' : (tldSuffix === '.net' ? '192.5.6.30' : '192.5.6.30');
        const tldServerName = `a.gtld-servers${tldSuffix}`;
        const authServerName = `ns1.${domainName}`;
        const authIP = '199.43.135.53';
        const resolvedIP = getDeterministicIP(domain);

        // Update Labels on Nodes
        tldTitle.textContent = `TLD Server (${escapeHtml(tldSuffix)})`;
        tldIpLabel.textContent = `${tldIP} (${escapeHtml(tldServerName)})`;
        authTitle.textContent = `Auth Server`;
        authIpLabel.textContent = `${escapeHtml(authServerName)}`;

        const txIdHex = '0x' + Math.floor(Math.random() * 65535).toString(16).toUpperCase();

        if (scenario === 'client-cache') {
            return [
                {
                    name: 'Client local cache search',
                    startNode: 'client',
                    endNode: 'client',
                    type: 'local-check',
                    logTitle: '1. Local Cache Check (Hosts/Cache)',
                    logDesc: `The client checks its local resolver cache and /etc/hosts for "${escapeHtml(domain)}".`,
                    details: null,
                    onStart: () => {
                        clientCacheTag.textContent = 'Local Cache: HIT';
                        clientCacheTag.classList.add('cache-active');
                    }
                },
                {
                    name: 'Client Local Cache Hit Resolved',
                    startNode: 'client',
                    endNode: 'client',
                    type: 'success',
                    logTitle: '2. Local Cache Hit (Success)',
                    logDesc: `Found A record in local cache: "${escapeHtml(domain)} IN A ${resolvedIP}". Bypassing network resolution.`,
                    details: null,
                    onStart: () => {
                        clientNode.classList.add('highlight-success');
                    }
                }
            ];
        }

        if (scenario === 'resolver-cache') {
            return [
                {
                    name: 'Client local cache search',
                    startNode: 'client',
                    endNode: 'client',
                    type: 'local-check',
                    logTitle: '1. Local Cache Check',
                    logDesc: `Client checks local cache for "${escapeHtml(domain)}". Cache Miss.`,
                    details: null,
                    onStart: () => {
                        clientCacheTag.textContent = 'Local Cache: MISS';
                        clientCacheTag.classList.remove('cache-active');
                    }
                },
                {
                    name: 'Client query to Resolver',
                    startNode: 'client',
                    endNode: 'resolver',
                    type: 'query',
                    logTitle: '2. Recursive Query to 8.8.8.8',
                    logDesc: `Client PC sends recursive DNS query to Recursive Resolver (8.8.8.8) looking for "${escapeHtml(domain)}".`,
                    details: {
                        txId: txIdHex,
                        flags: '0x0100 (Standard Query, Recursion Desired)',
                        questions: 1,
                        answers: 0,
                        auth: 0,
                        add: 0,
                        qName: domain,
                        qType: 'A (IPv4 Address)',
                        ansRows: [],
                        authRows: [],
                        addRows: []
                    },
                    onStart: () => {
                        clientNode.classList.add('active-node');
                    }
                },
                {
                    name: 'Resolver Cache Check',
                    startNode: 'resolver',
                    endNode: 'resolver',
                    type: 'local-check',
                    logTitle: '3. Resolver Cache Check',
                    logDesc: `Recursive Resolver (8.8.8.8) checks its own database for "${escapeHtml(domain)}". Cache HIT.`,
                    details: null,
                    onStart: () => {
                        resolverCacheTag.textContent = 'Resolver Cache: HIT';
                        resolverCacheTag.classList.add('cache-active');
                    }
                },
                {
                    name: 'Resolver response to Client',
                    startNode: 'resolver',
                    endNode: 'client',
                    type: 'response',
                    logTitle: '4. Resolver Response (Cached)',
                    logDesc: `Resolver returns cached A record back to Client PC: ${resolvedIP} (TTL: 3600s remaining).`,
                    details: {
                        txId: txIdHex,
                        flags: '0x8180 (Standard Query Response, Recursion Avail, Authenticated)',
                        questions: 1,
                        answers: 1,
                        auth: 0,
                        add: 0,
                        qName: domain,
                        qType: 'A (IPv4 Address)',
                        ansRows: [[domain, 'A (IPv4)', '3600', resolvedIP]],
                        authRows: [],
                        addRows: []
                    },
                    onStart: () => {
                        resolverNode.classList.add('highlight-success');
                    }
                },
                {
                    name: 'Resolution Complete',
                    startNode: 'client',
                    endNode: 'client',
                    type: 'success',
                    logTitle: '5. DNS Resolution Successful',
                    logDesc: `Client PC receives IP ${resolvedIP} and caches it. Page loaded successfully.`,
                    details: null,
                    onStart: () => {
                        clientNode.classList.add('highlight-success');
                        clientCacheTag.textContent = 'Local Cache: Cached';
                        clientCacheTag.classList.add('cache-active');
                    }
                }
            ];
        }

        // Cold Start / Custom Domain (Full Iterative Path)
        return [
            {
                name: 'Client local cache search',
                startNode: 'client',
                endNode: 'client',
                type: 'local-check',
                logTitle: '1. Local Cache Check',
                logDesc: `Client PC checks local cache and /etc/hosts for "${escapeHtml(domain)}". Cache Miss.`,
                details: null,
                onStart: () => {
                    clientCacheTag.textContent = 'Local Cache: MISS';
                    clientCacheTag.classList.remove('cache-active');
                }
            },
            {
                name: 'Client query to Resolver',
                startNode: 'client',
                endNode: 'resolver',
                type: 'query',
                logTitle: '2. Recursive Query to Resolver',
                logDesc: `Client PC sends recursive DNS query to Recursive Resolver (8.8.8.8) for "${escapeHtml(domain)}".`,
                details: {
                    txId: txIdHex,
                    flags: '0x0100 (Standard Query, Recursion Desired)',
                    questions: 1,
                    answers: 0,
                    auth: 0,
                    add: 0,
                    qName: domain,
                    qType: 'A (IPv4 Address)',
                    ansRows: [],
                    authRows: [],
                    addRows: []
                },
                onStart: () => {
                    clientNode.classList.add('active-node');
                }
            },
            {
                name: 'Resolver Cache Check',
                startNode: 'resolver',
                endNode: 'resolver',
                type: 'local-check',
                logTitle: '3. Resolver Cache Check',
                logDesc: `Recursive Resolver checks cache. Cache Miss. Resolver prepares iterative path starting at Root.`,
                details: null,
                onStart: () => {
                    resolverCacheTag.textContent = 'Resolver Cache: MISS';
                    resolverCacheTag.classList.remove('cache-active');
                }
            },
            {
                name: 'Resolver to Root Iterative Query',
                startNode: 'resolver',
                endNode: 'root',
                type: 'query',
                logTitle: '4. Iterative Query to Root Server',
                logDesc: `Resolver queries Root Nameserver (.) for "${escapeHtml(domain)}" (Recursion Disabled).`,
                details: {
                    txId: '0x01F2',
                    flags: '0x0000 (Standard Query, No Recursion)',
                    questions: 1,
                    answers: 0,
                    auth: 0,
                    add: 0,
                    qName: domain,
                    qType: 'A (IPv4 Address)',
                    ansRows: [],
                    authRows: [],
                    addRows: []
                },
                onStart: () => {
                    resolverNode.classList.add('active-node');
                }
            },
            {
                name: 'Root Referral to TLD',
                startNode: 'root',
                endNode: 'resolver',
                type: 'response',
                logTitle: '5. Root Referral response',
                logDesc: `Root Server sends referral: "I don't know ${escapeHtml(domain)}, but query the TLD Server (${escapeHtml(tldSuffix)}) at ${tldIP}."`,
                details: {
                    txId: '0x01F2',
                    flags: '0x8000 (Standard Query Response, Referral)',
                    questions: 1,
                    answers: 0,
                    auth: 1,
                    add: 1,
                    qName: domain,
                    qType: 'A (IPv4 Address)',
                    ansRows: [],
                    authRows: [[tldSuffix, 'NS (Nameserver)', '518400', tldServerName]],
                    addRows: [[tldServerName, 'A (IPv4)', '518400', tldIP]]
                },
                onStart: () => {
                    rootNode.classList.add('active-node');
                }
            },
            {
                name: 'Resolver to TLD Iterative Query',
                startNode: 'resolver',
                endNode: 'tld',
                type: 'query',
                logTitle: `6. Iterative Query to TLD Server (${escapeHtml(tldSuffix)})`,
                logDesc: `Resolver queries the TLD server at ${tldIP} for "${escapeHtml(domain)}".`,
                details: {
                    txId: '0x8A2C',
                    flags: '0x0000 (Standard Query, No Recursion)',
                    questions: 1,
                    answers: 0,
                    auth: 0,
                    add: 0,
                    qName: domain,
                    qType: 'A (IPv4 Address)',
                    ansRows: [],
                    authRows: [],
                    addRows: []
                },
                onStart: () => {
                    resolverNode.classList.add('active-node');
                }
            },
            {
                name: 'TLD Referral to Auth',
                startNode: 'tld',
                endNode: 'resolver',
                type: 'response',
                logTitle: '7. TLD Referral response',
                logDesc: `TLD Server sends referral: "Query the Authoritative Server for ${escapeHtml(domain)} at ${authServerName} (${authIP})."`,
                details: {
                    txId: '0x8A2C',
                    flags: '0x8000 (Standard Query Response, Referral)',
                    questions: 1,
                    answers: 0,
                    auth: 1,
                    add: 1,
                    qName: domain,
                    qType: 'A (IPv4 Address)',
                    ansRows: [],
                    authRows: [[domainName, 'NS (Nameserver)', '172800', authServerName]],
                    addRows: [[authServerName, 'A (IPv4)', '172800', authIP]]
                },
                onStart: () => {
                    tldNode.classList.add('active-node');
                }
            },
            {
                name: 'Resolver to Auth Iterative Query',
                startNode: 'resolver',
                endNode: 'auth',
                type: 'query',
                logTitle: `8. Iterative Query to Auth Server`,
                logDesc: `Resolver queries the Authoritative nameserver (${escapeHtml(authServerName)}) for "${escapeHtml(domain)}".`,
                details: {
                    txId: '0xEF43',
                    flags: '0x0000 (Standard Query, No Recursion)',
                    questions: 1,
                    answers: 0,
                    auth: 0,
                    add: 0,
                    qName: domain,
                    qType: 'A (IPv4 Address)',
                    ansRows: [],
                    authRows: [],
                    addRows: []
                },
                onStart: () => {
                    resolverNode.classList.add('active-node');
                }
            },
            {
                name: 'Auth returns final IP',
                startNode: 'auth',
                endNode: 'resolver',
                type: 'response',
                logTitle: '9. Authoritative Response (Answer)',
                logDesc: `Auth server returns the final answer: "${escapeHtml(domain)} A ${resolvedIP}".`,
                details: {
                    txId: '0xEF43',
                    flags: '0x8400 (Standard Query Response, Authoritative Answer)',
                    questions: 1,
                    answers: 1,
                    auth: 0,
                    add: 0,
                    qName: domain,
                    qType: 'A (IPv4 Address)',
                    ansRows: [[domain, 'A (IPv4)', '86400', resolvedIP]],
                    authRows: [],
                    addRows: []
                },
                onStart: () => {
                    authNode.classList.add('active-node');
                }
            },
            {
                name: 'Resolver returns Answer to Client',
                startNode: 'resolver',
                endNode: 'client',
                type: 'response',
                logTitle: '10. Resolver returns A record to Client',
                logDesc: `Resolver caches the record and returns the IP address ${resolvedIP} to the Client PC.`,
                details: {
                    txId: txIdHex,
                    flags: '0x8180 (Standard Query Response, Recursion Avail)',
                    questions: 1,
                    answers: 1,
                    auth: 0,
                    add: 0,
                    qName: domain,
                    qType: 'A (IPv4 Address)',
                    ansRows: [[domain, 'A (IPv4)', '86400', resolvedIP]],
                    authRows: [],
                    addRows: []
                },
                onStart: () => {
                    resolverNode.classList.add('active-node');
                    resolverCacheTag.textContent = 'Resolver Cache: Cached';
                    resolverCacheTag.classList.add('cache-active');
                }
            },
            {
                name: 'Done',
                startNode: 'client',
                endNode: 'client',
                type: 'success',
                logTitle: '11. Success & Local Cache Saved',
                logDesc: `Client PC caches "${escapeHtml(domain)} A ${resolvedIP}" and contacts host. DNS Resolution complete!`,
                details: null,
                onStart: () => {
                    clientNode.classList.add('highlight-success');
                    clientCacheTag.textContent = 'Local Cache: Cached';
                    clientCacheTag.classList.add('cache-active');
                }
            }
        ];
    }

    // Render static steps layout on log sidebar
    function renderLogs() {
        logPanel.innerHTML = steps.map((step, index) => {
            let extraClass = '';
            if (step.type === 'success') extraClass = 'success';
            return `
                <div class="log-entry ${extraClass}" id="log-${index}">
                    <h6 class="fw-bold mb-1">${escapeHtml(step.logTitle)}</h6>
                    <p class="small mb-0">${escapeHtml(step.logDesc)}</p>
                </div>
            `;
        }).join('');
    }

    // Update DNS Inspector panel fields
    function updateInspector(details) {
        if (!details) {
            inspectorDefaultMsg.style.display = 'block';
            inspectorContent.style.display = 'none';
            return;
        }

        inspectorDefaultMsg.style.display = 'none';
        inspectorContent.style.display = 'block';

        pkTxId.textContent = escapeHtml(details.txId);
        pkFlags.textContent = escapeHtml(details.flags);
        pkQuestions.textContent = escapeHtml(details.questions);
        pkAnswers.textContent = escapeHtml(details.answers);
        pkAuthRrs.textContent = escapeHtml(details.auth);
        pkAddRrs.textContent = escapeHtml(details.add);

        pkQName.textContent = escapeHtml(details.qName);
        pkQType.textContent = escapeHtml(details.qType);

        // Answers
        if (details.answers > 0 && details.ansRows.length > 0) {
            document.getElementById('dns-section-answer').style.display = 'block';
            pkAnswersBody.innerHTML = details.ansRows.map(row => `
                <tr>
                    <td class="font-monospace">${escapeHtml(row[0])}</td>
                    <td class="font-monospace">${escapeHtml(row[1])}</td>
                    <td class="font-monospace">${escapeHtml(row[2])}</td>
                    <td class="font-monospace fw-bold text-success">${escapeHtml(row[3])}</td>
                </tr>
            `).join('');
        } else {
            document.getElementById('dns-section-answer').style.display = 'none';
        }

        // Authorities
        if (details.auth > 0 && details.authRows.length > 0) {
            document.getElementById('dns-section-authority').style.display = 'block';
            pkAuthBody.innerHTML = details.authRows.map(row => `
                <tr>
                    <td class="font-monospace">${escapeHtml(row[0])}</td>
                    <td class="font-monospace">${escapeHtml(row[1])}</td>
                    <td class="font-monospace">${escapeHtml(row[2])}</td>
                    <td class="font-monospace text-primary">${escapeHtml(row[3])}</td>
                </tr>
            `).join('');
        } else {
            document.getElementById('dns-section-authority').style.display = 'none';
        }

        // Additionals
        if (details.add > 0 && details.addRows.length > 0) {
            document.getElementById('dns-section-additional').style.display = 'block';
            pkAddBody.innerHTML = details.addRows.map(row => `
                <tr>
                    <td class="font-monospace">${escapeHtml(row[0])}</td>
                    <td class="font-monospace">${escapeHtml(row[1])}</td>
                    <td class="font-monospace">${escapeHtml(row[2])}</td>
                    <td class="font-monospace text-secondary">${escapeHtml(row[3])}</td>
                </tr>
            `).join('');
        } else {
            document.getElementById('dns-section-additional').style.display = 'none';
        }
    }

    // Reset simulator UI state
    function reset() {
        clearTimeout(timer);
        isPlaying = false;
        currentStep = 0;

        btnPlay.innerHTML = '▶ Play Auto';
        btnPlay.disabled = false;
        btnNext.disabled = false;

        packet.style.transition = 'none';
        packet.style.opacity = '0';
        packet.style.left = '0px';
        packet.style.top = '0px';

        // Clear highlight classes from nodes
        [clientNode, resolverNode, rootNode, tldNode, authNode].forEach(node => {
            node.classList.remove('active-node', 'highlight-success');
        });

        clientCacheTag.textContent = 'Local Cache: Empty';
        clientCacheTag.classList.remove('cache-active');
        resolverCacheTag.textContent = 'Resolver Cache: Empty';
        resolverCacheTag.classList.remove('cache-active');

        // Regenerate steps
        steps = generateSteps();
        renderLogs();
        updateInspector(null);

        // Update SVG line paths
        updateConnectionPaths();
    }

    // Run a single simulation step
    function runStep() {
        // Clear active classes from nodes
        [clientNode, resolverNode, rootNode, tldNode, authNode].forEach(node => {
            node.classList.remove('active-node');
        });

        if (currentStep >= steps.length) {
            isPlaying = false;
            btnPlay.innerHTML = '▶ Play Auto';
            btnPlay.disabled = true;
            btnNext.disabled = true;
            return;
        }

        const step = steps[currentStep];
        const duration = parseInt(speedControl.value);

        // Update active log highlights
        document.querySelectorAll('.log-entry').forEach(el => el.classList.remove('active'));
        const activeLog = document.getElementById(`log-${currentStep}`);
        if (activeLog) {
            activeLog.classList.add('active');
            logPanel.scrollTop = activeLog.offsetTop - 30;
        }

        // Trigger step modifications on nodes (like setting tags)
        if (typeof step.onStart === 'function') {
            step.onStart();
        }

        // Update Live Packet Details
        updateInspector(step.details);

        // Coordinates calculations
        const coords = updateConnectionPaths();
        const startPoint = coords[step.startNode];
        const endPoint = coords[step.endNode];

        // Animate packet travel
        if (step.startNode !== step.endNode) {
            packet.style.transition = 'none';
            packet.style.left = `${startPoint.x}px`;
            packet.style.top = `${startPoint.y}px`;
            packet.textContent = step.type === 'query' ? 'DNS Query 🔍' : 'DNS Response ✉️';
            packet.className = `dns-packet ${step.type}`;
            packet.style.opacity = '1';

            // Trigger element layout flush to register none-transition coordinates
            void packet.offsetWidth;

            packet.style.transition = `left ${duration}ms cubic-bezier(0.25, 1, 0.5, 1), top ${duration}ms cubic-bezier(0.25, 1, 0.5, 1)`;
            packet.style.left = `${endPoint.x}px`;
            packet.style.top = `${endPoint.y}px`;
        } else {
            // Local check / success has no packet transition, just fade out
            packet.style.opacity = '0';
        }

        currentStep++;

        if (isPlaying) {
            timer = setTimeout(() => {
                packet.style.opacity = '0';
                timer = setTimeout(runStep, 350); // Small gap between steps
            }, duration);
        } else {
            timer = setTimeout(() => {
                packet.style.opacity = '0';
            }, duration);
        }
    }

    // Event listeners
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
        setTimeout(runStep, 50);
    });

    btnReset.addEventListener('click', reset);

    scenarioSelect.addEventListener('change', () => {
        if (scenarioSelect.value === 'custom-domain') {
            customDomainContainer.style.display = 'block';
        } else {
            customDomainContainer.style.display = 'none';
        }
        reset();
    });

    domainInput.addEventListener('input', () => {
        reset();
    });

    // Make paths responsive
    window.addEventListener('resize', updateConnectionPaths);
    window.addEventListener('load', updateConnectionPaths);

    // Initial setup
    reset();
    // Extra timeout to ensure font and DOM bounding rects settle
    setTimeout(updateConnectionPaths, 300);
});
