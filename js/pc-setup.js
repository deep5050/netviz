document.addEventListener("DOMContentLoaded", () => {
  const canvas = document.getElementById("network-canvas");
  const pc1 = document.getElementById("pc1");
  const pc2 = document.getElementById("pc2");
  const eventLog = document.getElementById("event-log");
  const btnArp = document.getElementById("btn-arp");
  const arpCachePopup = document.getElementById("arp-cache-popup");
  const btnCloseArp = document.getElementById("btn-close-arp");
  const arpTbody = document.getElementById("arp-tbody");
  
  let routers = [];
  let numRouters = 1;
  const btnSend = document.getElementById("btn-send");
  const btnReset = document.getElementById("btn-reset");
  const btnNew = document.getElementById("btn-new");
  const hintToggle = document.getElementById("hint-toggle");
  
  const transportSelector = document.getElementById("transport-selector");
  const gridTcp = document.getElementById("grid-tcp");
  const gridUdp = document.getElementById("grid-udp");
  const gridNone = document.getElementById("grid-none");

  const editorEmpty = document.getElementById("editor-empty");
  const editorActive = document.getElementById("editor-active");
  const editorLabel = document.getElementById("editor-label");
  const editorInput = document.getElementById("editor-input");
  const btnSaveField = document.getElementById("btn-save-field");

  const SCENARIOS = [
    { name: "Web Server", protocol: "TCP", port: "80", serviceText: "Service: HTTP" },
    { name: "Secure Web Server", protocol: "TCP", port: "443", serviceText: "Service: HTTPS" },
    { name: "SSH Server", protocol: "TCP", port: "22", serviceText: "Service: SSH" },
    { name: "DNS Server", protocol: "UDP", port: "53", serviceText: "Service: DNS" },
    { name: "FTP Server", protocol: "TCP", port: "21", serviceText: "Service: FTP" }
  ];

  // The critical fields that MUST be filled correctly
  const EXPECTED_BASE = {
    srcMac: "AA:AA:AA:AA:AA:AA", // PC1 MAC
    dstMac: "EE:EE:EE:EE:EE:EE", // ROUTER MAC! (because it's on a different subnet)
    srcIp: "192.168.1.10",
    dstIp: "10.0.0.20"
  };

  let currentScenario = null;
  let activeField = null;

  btnArp.addEventListener("click", () => {
    arpCachePopup.classList.toggle("d-none");
  });

  btnCloseArp.addEventListener("click", () => {
    arpCachePopup.classList.add("d-none");
  });

  function logEvent(msg, isError = false) {
    const div = document.createElement("div");
    div.textContent = `> ${msg}`;
    if (isError) {
      div.style.color = "#ff4d4d";
    }
    eventLog.appendChild(div);
    eventLog.scrollTop = eventLog.scrollHeight;
  }

  let scenarioState = {
    numRouters: 0,
    pc2Ip: "",
    arpEntries: [],
    scenario: null
  };

  function randomizeScenario() {
    scenarioState.scenario = SCENARIOS[Math.floor(Math.random() * SCENARIOS.length)];
    scenarioState.numRouters = Math.floor(Math.random() * 3); // 0, 1, or 2

    if (scenarioState.numRouters === 0) {
      scenarioState.pc2Ip = "192.168.1.20";
    } else if (scenarioState.numRouters === 1) {
      scenarioState.pc2Ip = "10.0.0.20";
    } else {
      scenarioState.pc2Ip = "172.16.0.20";
    }

    scenarioState.arpEntries = [
      { ip: "192.168.1.1", mac: "EE:EE:EE:EE:EE:EE" },
      { ip: "192.168.1.15", mac: "DD:DD:DD:DD:DD:DD" }
    ];
    if (scenarioState.numRouters === 0) {
      scenarioState.arpEntries.push({ ip: "192.168.1.20", mac: "BB:BB:BB:BB:BB:BB" });
    }
    scenarioState.arpEntries.sort(() => Math.random() - 0.5);
  }

  function renderScenario() {
    currentScenario = scenarioState.scenario;
    numRouters = scenarioState.numRouters;
    const pc2Ip = scenarioState.pc2Ip;
    
    document.getElementById("pc2-ip-span").textContent = `${pc2Ip}/24`;
    document.getElementById("pc2-title").textContent = `PC2 (${currentScenario.name})`;
    document.getElementById("pc2-service").textContent = currentScenario.serviceText;

    arpTbody.innerHTML = "";
    scenarioState.arpEntries.forEach(entry => {
      const tr = document.createElement("tr");
      tr.innerHTML = `<td>${entry.ip}</td><td>${entry.mac}</td>`;
      arpTbody.appendChild(tr);
    });

    EXPECTED_BASE.dstIp = pc2Ip;
    if (numRouters === 0) {
      EXPECTED_BASE.dstMac = "BB:BB:BB:BB:BB:BB";
    } else {
      EXPECTED_BASE.dstMac = "EE:EE:EE:EE:EE:EE";
    }

    routers.forEach(r => r.remove());
    routers = [];
    if (numRouters > 0) {
      for(let i=1; i<=numRouters; i++) {
        const r = document.createElement("div");
        r.className = "router-node";
        r.id = `router${i}`;
        r.innerHTML = `R${i}`;
        canvas.appendChild(r);
        routers.push(r);
      }
    }
    
    // Reset grids
    transportSelector.value = "";
    gridTcp.classList.add("d-none");
    gridUdp.classList.add("d-none");
    gridNone.classList.remove("d-none");

    // Reset values
    document.querySelectorAll(".fillable").forEach(el => el.classList.remove("active"));
    document.querySelectorAll(".value").forEach(val => {
      val.textContent = "";
    });

    // Reset editor
    editorActive.classList.add("d-none");
    editorEmpty.classList.remove("d-none");
    activeField = null;

    eventLog.innerHTML = "";
    logEvent(`Challenge initialized! Target is running: ${currentScenario.name} at ${pc2Ip}.`);
    logEvent("Assume the gateway is always the first usable IP of the subnet.");
    logEvent("Fill whatever fields you think are necessary in the protocol headers.");
    
    drawLinks();
  }

  function resetChallenge() {
    renderScenario();
  }

  function newChallenge() {
    randomizeScenario();
    renderScenario();
  }

  // Handle Transport Selector
  transportSelector.addEventListener("change", (e) => {
    const val = e.target.value;
    gridTcp.classList.add("d-none");
    gridUdp.classList.add("d-none");
    gridNone.classList.add("d-none");

    if (val === "TCP") gridTcp.classList.remove("d-none");
    if (val === "UDP") gridUdp.classList.remove("d-none");
    
    logEvent(`Transport Header set to ${val}.`);
  });

  // Handle Field Clicks
  document.querySelectorAll(".fillable").forEach(field => {
    field.addEventListener("click", () => {
      document.querySelectorAll(".fillable").forEach(el => el.classList.remove("active"));
      field.classList.add("active");
      
      const fieldId = field.dataset.field;
      activeField = fieldId;
      
      const labelText = field.querySelector(".field-label").textContent;
      editorLabel.textContent = labelText;
      
      const valSpan = field.querySelector(".value");
      editorInput.value = valSpan.textContent;
      
      editorEmpty.classList.add("d-none");
      editorActive.classList.remove("d-none");
      editorInput.focus();
    });
  });

  // Handle Editor Save
  btnSaveField.addEventListener("click", saveField);
  editorInput.addEventListener("keyup", (e) => {
    if (e.key === "Enter") saveField();
  });

  function saveField() {
    if (!activeField) return;
    
    let val = editorInput.value.trim();
    
    const fieldDiv = document.querySelector(`.fillable[data-field="${activeField}"]`);
    const valSpan = fieldDiv.querySelector(".value");
    
    valSpan.textContent = val;
    
    const labelText = fieldDiv.querySelector(".field-label").textContent;
    if (val) {
      logEvent(`Set ${labelText} to ${val}`);
    } else {
      logEvent(`Cleared ${labelText}`);
    }
  }

  // Draw links
  function drawLinks() {
    document.querySelectorAll(".link").forEach(l => l.remove());
    const canvasRect = canvas.getBoundingClientRect();
    
    const nodes = [pc1, ...routers, pc2];
    
    const pc1Rect = pc1.getBoundingClientRect();
    const pc2Rect = pc2.getBoundingClientRect();
    
    // Distribute routers horizontally
    const startX = 30 + pc1Rect.width; // relative to canvas
    const endX = canvasRect.width - 30 - pc2Rect.width; 
    const totalDist = endX - startX;
    
    routers.forEach((r, idx) => {
      const spacing = totalDist / (routers.length + 1);
      const rX = startX + spacing * (idx + 1) - 40; // 40 is half router width
      r.style.left = `${rX}px`;
      r.style.top = `50%`;
      r.style.transform = `translateY(-50%)`;
    });
    
    for(let i = 0; i < nodes.length - 1; i++) {
      const n1 = nodes[i];
      const n2 = nodes[i+1];
      const r1 = n1.getBoundingClientRect();
      const r2 = n2.getBoundingClientRect();
      
      const c1 = { x: r1.left + r1.width/2 - canvasRect.left, y: r1.top + r1.height/2 - canvasRect.top };
      const c2 = { x: r2.left + r2.width/2 - canvasRect.left, y: r2.top + r2.height/2 - canvasRect.top };
      
      const link = document.createElement("div");
      link.className = "link";
      const dx = c2.x - c1.x;
      const dy = c2.y - c1.y;
      const distance = Math.sqrt(dx*dx + dy*dy);
      const angle = Math.atan2(dy, dx) * (180/Math.PI);
      
      link.style.width = `${distance}px`;
      link.style.left = `${c1.x}px`;
      link.style.top = `${c1.y}px`;
      link.style.transform = `rotate(${angle}deg)`;
      canvas.insertBefore(link, canvas.firstChild);
    }
  }

  // Animation Helper
  function animatePacket(fromNode, toNode, text, callback) {
    const packet = document.createElement("div");
    packet.className = "packet";
    packet.textContent = text;
    
    const fromRect = fromNode.getBoundingClientRect();
    const canvasRect = canvas.getBoundingClientRect();
    
    const startX = fromRect.left + fromRect.width / 2 - canvasRect.left;
    const startY = fromRect.top + fromRect.height / 2 - canvasRect.top;
    
    packet.style.left = `${startX}px`;
    packet.style.top = `${startY}px`;
    canvas.appendChild(packet);

    const toRect = toNode.getBoundingClientRect();
    const endX = toRect.left + toRect.width / 2 - canvasRect.left;
    const endY = toRect.top + toRect.height / 2 - canvasRect.top;

    setTimeout(() => {
      packet.style.left = `${endX}px`;
      packet.style.top = `${endY}px`;
    }, 50);

    setTimeout(() => {
      packet.remove();
      if (callback) callback();
    }, 1500);
  }

  btnReset.addEventListener("click", resetChallenge);
  btnNew.addEventListener("click", newChallenge);

  // Send Packet
  btnSend.addEventListener("click", () => {
    btnSend.disabled = true;
    let errors = [];

    // Helper to get value
    const getVal = (id) => {
      const el = document.getElementById(`val-${id}`);
      return el && el.textContent.trim() !== "" ? el.textContent.trim() : null;
    };

    const inputs = {
      dstMac: getVal("dstMac"),
      srcMac: getVal("srcMac"),
      netProto: getVal("netProto"),
      srcIp: getVal("srcIp"),
      dstIp: getVal("dstIp")
    };

    const trans = transportSelector.value;
    if (!trans) {
      errors.push("Transport Protocol layer segment is missing. Please select TCP or UDP.");
    } else if (trans === "TCP") {
      inputs.srcPort = getVal("srcPort");
      inputs.dstPort = getVal("dstPort");
    } else if (trans === "UDP") {
      inputs.srcPort = getVal("srcPortUdp");
      inputs.dstPort = getVal("dstPortUdp");
    }

    // Check if required fields are filled
    const requiredLabels = {
      dstMac: "Destination MAC",
      srcMac: "Source MAC",
      netProto: "IPv4 Protocol",
      srcIp: "Source IP Address",
      dstIp: "Destination IP Address",
      srcPort: "Source Port",
      dstPort: "Destination Port",
      srcPortUdp: "Source Port",
      dstPortUdp: "Destination Port"
    };

    let ttlDrop = false;
    let dropIndex = 0;

    for (const [key, val] of Object.entries(inputs)) {
      if (!val) {
        errors.push(`Missing crucial field: ${requiredLabels[key]}`);
      }
    }

    if (errors.length === 0) {
      // Logic Validation
      const ttl = parseInt(getVal("ipv4-ttl"), 10);
      if (isNaN(ttl) || ttl <= 0) {
        errors.push("Missing or invalid IPv4 TTL.");
      } else if (ttl <= routers.length) {
        ttlDrop = true;
        dropIndex = ttl;
      }

      if (inputs.srcMac.toUpperCase() !== EXPECTED_BASE.srcMac) {
        errors.push("Invalid Source MAC.");
      }
      
      if (inputs.dstMac.toUpperCase() !== EXPECTED_BASE.dstMac) {
        if (inputs.dstMac.toUpperCase() === "BB:BB:BB:BB:BB:BB" && numRouters > 0) {
          errors.push("Invalid Destination MAC! PC2 is on a different subnet. The packet must be sent to the Default Gateway (Router) first!");
        } else if (inputs.dstMac.toUpperCase() === "EE:EE:EE:EE:EE:EE" && numRouters === 0) {
          errors.push("Invalid Destination MAC! PC2 is on the same subnet, no need to send to the Gateway!");
        } else {
          errors.push("Invalid Destination MAC.");
        }
      }
      
      if (inputs.srcIp !== EXPECTED_BASE.srcIp) errors.push("Invalid Source IP.");
      if (inputs.dstIp !== EXPECTED_BASE.dstIp) errors.push("Invalid Destination IP.");

      if (trans !== currentScenario.protocol) {
        errors.push(`Invalid Transport Layer choice. Service expects ${currentScenario.protocol}.`);
      } else {
        const expectedNetProto = trans === "TCP" ? "6" : "17";
        if (inputs.netProto !== expectedNetProto && inputs.netProto.toUpperCase() !== trans) {
          errors.push(`Invalid IPv4 Protocol field. Expected protocol number for ${trans} (e.g. ${expectedNetProto}).`);
        }

        const srcPort = parseInt(inputs.srcPort, 10);
        if (isNaN(srcPort) || srcPort <= 1024 || srcPort > 65535) {
          errors.push("Invalid Source Port. Use an ephemeral port > 1024.");
        }
        if (inputs.dstPort !== currentScenario.port) {
          errors.push(`Invalid Destination Port for ${currentScenario.name}.`);
        }
        if (trans === "TCP") {
          const flags = getVal("tcp-flags");
          if (!flags || (flags.toUpperCase() !== "SYN" && flags !== "1")) {
            errors.push("TCP connection initiation requires the SYN flag to be set!");
          }
        }
      }
    }

    if (errors.length > 0) {
      logEvent("Packet validation failed:", true);
      if (hintToggle.checked) {
        errors.forEach(err => logEvent(` - ${err}`, true));
      } else {
        logEvent(` - ${errors.length} fields are missing or incorrect. Turn on 'Enable Hints' for details.`, true);
      }
      btnSend.disabled = false;
      return;
    }

    logEvent("Headers validated! Sending packet...");
    const packetText = `${currentScenario.protocol} Req`;
    const replyText = `${currentScenario.protocol} Rep`;

    const path = [pc1, ...routers, pc2];
    
    function runAnimation() {
      let currentIdx = 0;
      
      function nextHop() {
        if (currentIdx >= path.length - 1) {
          pc2.classList.add("active");
          setTimeout(() => {
            pc2.classList.remove("active");
            logEvent("Connection accepted! Sending reply...");
            
            const replyPath = [...path].reverse();
            let repIdx = 0;
            
            function repHop() {
              if (repIdx >= replyPath.length - 1) {
                pc1.classList.add("active");
                setTimeout(() => {
                  pc1.classList.remove("active");
                  logEvent("Connection Established successfully! 🎉");
                  btnSend.disabled = false;
                }, 1000);
                return;
              }
              animatePacket(replyPath[repIdx], replyPath[repIdx+1], replyText, () => {
                repIdx++;
                repHop();
              });
            }
            repHop();
          }, 1000);
          return;
        }
        
        animatePacket(path[currentIdx], path[currentIdx+1], packetText, () => {
           currentIdx++;
           if (ttlDrop && currentIdx === dropIndex) {
             logEvent(`Packet dropped at R${currentIdx} (TTL Expired in Transit)`, true);
             path[currentIdx].classList.add("active");
             setTimeout(() => {
               path[currentIdx].classList.remove("active");
               btnSend.disabled = false;
             }, 1000);
             return;
           }
           if (path[currentIdx].id.startsWith("router")) {
             logEvent(`Packet reached R${currentIdx}. Routing to next hop...`);
           }
           nextHop();
        });
      }
      nextHop();
    }
    
    runAnimation();
  });

  newChallenge();
  window.addEventListener("resize", drawLinks);
});
