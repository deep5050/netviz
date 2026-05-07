document.addEventListener("DOMContentLoaded", () => {
  const btnSend = document.getElementById("btn-send");
  const btnNew = document.getElementById("btn-new");
  const btnAddFrag = document.getElementById("btn-add-frag");
  const fragmentsContainer = document.getElementById("fragments-container");
  const eventLog = document.getElementById("event-log");
  const canvas = document.getElementById("network-canvas");

  const pc1 = document.getElementById("pc1");
  const router = document.getElementById("router");
  const pc2 = document.getElementById("pc2");

  const MTU = 1500;
  const IP_HEADER_SIZE = 20;
  const ICMP_HEADER_SIZE = 8;
  const MAX_PAYLOAD = MTU - IP_HEADER_SIZE; // 1480

  let puzzleData = {
    dataSize: 0,
    totalIpSize: 0,
    fragmentsExpected: []
  };

  let fragmentCount = 0;

  function logEvent(msg, isError = false) {
    const div = document.createElement("div");
    div.textContent = `> ${msg}`;
    if (isError) div.style.color = "#ff4d4d";
    eventLog.appendChild(div);
    eventLog.scrollTop = eventLog.scrollHeight;
  }

  function drawLinks() {
    document.querySelectorAll(".link").forEach(l => l.remove());
    const canvasRect = canvas.getBoundingClientRect();
    
    const nodes = [pc1, router, pc2];
    for(let i=0; i<nodes.length - 1; i++) {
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

  function createFragmentUI() {
    fragmentCount++;
    const id = fragmentCount;
    const div = document.createElement("div");
    div.className = "fragment-card";
    div.id = `frag-${id}`;
    
    div.innerHTML = `
      <h6 class="fw-bold mb-3 text-primary">Fragment ${id}</h6>
      <button class="btn btn-sm btn-outline-danger btn-remove-frag" data-id="${id}">Remove</button>
      <div class="row g-3">
        <div class="col-md-4">
          <label class="form-label small fw-semibold text-muted mb-1">Total Length (bytes)</label>
          <input type="number" class="form-control frag-len" placeholder="e.g. 1500" min="20">
        </div>
        <div class="col-md-4">
          <label class="form-label small fw-semibold text-muted mb-1">Fragment Offset (blocks)</label>
          <input type="number" class="form-control frag-off" placeholder="e.g. 0, 185, 370">
        </div>
        <div class="col-md-4">
          <label class="form-label small fw-semibold text-muted mb-1">MF Flag</label>
          <select class="form-select frag-mf">
            <option value="1">1 (More Fragments)</option>
            <option value="0">0 (Last Fragment)</option>
          </select>
        </div>
      </div>
    `;
    
    div.querySelector('.btn-remove-frag').addEventListener('click', () => {
      div.remove();
      updateFragmentLabels();
    });

    fragmentsContainer.appendChild(div);
  }

  function updateFragmentLabels() {
    const cards = fragmentsContainer.querySelectorAll('.fragment-card');
    cards.forEach((card, index) => {
      card.querySelector('h6').textContent = `Fragment ${index + 1}`;
    });
  }

  function calculateExpected() {
    let expected = [];
    let remainingPayload = puzzleData.totalIpSize - IP_HEADER_SIZE;
    let offsetBytes = 0;

    while (remainingPayload > 0) {
      let payloadForThisFrag = Math.min(MAX_PAYLOAD, remainingPayload);
      
      if (payloadForThisFrag < remainingPayload) {
        payloadForThisFrag = Math.floor(payloadForThisFrag / 8) * 8;
      }

      expected.push({
        length: payloadForThisFrag + IP_HEADER_SIZE,
        offset: offsetBytes / 8,
        mf: (payloadForThisFrag < remainingPayload) ? 1 : 0
      });

      offsetBytes += payloadForThisFrag;
      remainingPayload -= payloadForThisFrag;
    }

    puzzleData.fragmentsExpected = expected;
  }

  function initChallenge() {
    const minD = 3000;
    const maxD = 6000;
    let d = Math.floor(Math.random() * (maxD - minD + 1)) + minD;
    
    // Add randomness to ICMP size so it's not a round number usually
    puzzleData.dataSize = d;
    puzzleData.totalIpSize = IP_HEADER_SIZE + ICMP_HEADER_SIZE + d;

    document.getElementById("val-data-size").textContent = `${d} bytes`;
    document.getElementById("val-total-size").textContent = `${puzzleData.totalIpSize} bytes`;

    calculateExpected();

    fragmentsContainer.innerHTML = '';
    fragmentCount = 0;
    
    // Auto-create two fragments to guide the user
    createFragmentUI();
    createFragmentUI();

    eventLog.innerHTML = '';
    logEvent(`New Challenge! IP packet is ${puzzleData.totalIpSize} bytes. Construct the fragments.`);
    logEvent(`Calculate Total Length, Offset, and MF Flag for each fragment. Add more if needed.`);
  }

  function animatePacket(fromNode, toNode, text, callback, fragmentIdx = 0) {
    const packet = document.createElement("div");
    packet.className = "packet-anim";
    packet.textContent = text;
    
    const fromRect = fromNode.getBoundingClientRect();
    const canvasRect = canvas.getBoundingClientRect();
    
    const startX = fromRect.left + fromRect.width / 2 - canvasRect.left;
    const startY = fromRect.top + fromRect.height / 2 - canvasRect.top;
    
    packet.style.left = `${startX}px`;
    packet.style.top = `${startY + (fragmentIdx * 25) - 30}px`;
    canvas.appendChild(packet);

    const toRect = toNode.getBoundingClientRect();
    const endX = toRect.left + toRect.width / 2 - canvasRect.left;
    const endY = toRect.top + toRect.height / 2 - canvasRect.top;

    setTimeout(() => {
      packet.style.left = `${endX}px`;
      packet.style.top = `${endY + (fragmentIdx * 25) - 30}px`;
    }, 50);

    setTimeout(() => {
      packet.remove();
      if (callback) callback();
    }, 1500);
  }

  btnNew.addEventListener("click", initChallenge);
  btnAddFrag.addEventListener("click", createFragmentUI);

  btnSend.addEventListener("click", () => {
    const cards = fragmentsContainer.querySelectorAll('.fragment-card');
    if (cards.length === 0) {
      logEvent("You need at least one fragment!", true);
      return;
    }

    const userFrags = Array.from(cards).map(card => {
      return {
        length: parseInt(card.querySelector('.frag-len').value, 10),
        offset: parseInt(card.querySelector('.frag-off').value, 10),
        mf: parseInt(card.querySelector('.frag-mf').value, 10)
      };
    });

    let errors = [];
    const expected = puzzleData.fragmentsExpected;

    if (userFrags.length !== expected.length) {
      errors.push(`Incorrect number of fragments. Expected ${expected.length}, but you created ${userFrags.length}.`);
    } else {
      userFrags.forEach((uf, i) => {
        const ef = expected[i];
        if (isNaN(uf.length) || isNaN(uf.offset) || isNaN(uf.mf)) {
          errors.push(`Fragment ${i+1}: Missing fields. You must fill all inputs.`);
          return;
        }
        if (uf.length !== ef.length) errors.push(`Fragment ${i+1}: Length should be ${ef.length}, got ${uf.length}.`);
        if (uf.offset !== ef.offset) errors.push(`Fragment ${i+1}: Offset should be ${ef.offset}, got ${uf.offset}.`);
        if (uf.mf !== ef.mf) errors.push(`Fragment ${i+1}: MF Flag should be ${ef.mf}, got ${uf.mf}.`);
      });
    }

    if (errors.length > 0) {
      logEvent("Validation Failed:", true);
      errors.forEach(e => logEvent(`- ${e}`, true));
      return;
    }

    logEvent("All fragments validated successfully! Transmitting...");
    btnSend.disabled = true;

    let routerReached = 0;
    userFrags.forEach((frag, idx) => {
      animatePacket(pc1, router, `Frag ${idx+1}`, () => {
        routerReached++;
        if (routerReached === userFrags.length) {
          logEvent("All fragments routed successfully. Forwarding to PC2...");
          let pc2Reached = 0;
          userFrags.forEach((f, i) => {
            animatePacket(router, pc2, `Frag ${i+1}`, () => {
              pc2Reached++;
              if (pc2Reached === userFrags.length) {
                logEvent("All fragments received by PC2! Reassembly successful. 🎉");
                btnSend.disabled = false;
              }
            }, i);
          });
        }
      }, idx);
    });

  });

  initChallenge();
  window.addEventListener("resize", drawLinks);
});
