document.addEventListener('DOMContentLoaded', () => {
    const tabs = document.querySelectorAll('#headerTabs .nav-link');
    const grids = {
        'eth': document.getElementById('grid-eth'),
        'vlan': document.getElementById('grid-vlan'),
        'ipv4': document.getElementById('grid-ipv4'),
        'tcp': document.getElementById('grid-tcp'),
        'udp': document.getElementById('grid-udp'),
        'app': document.getElementById('grid-app')
    };
    
    const gridTitle = document.getElementById('grid-title');
    const gridBadge = document.getElementById('grid-badge');
    const encapBar = document.getElementById('encap-bar');
    
    const infoTitle = document.getElementById('info-title');
    const infoSize = document.getElementById('info-size');
    const infoDesc = document.getElementById('info-desc');
    let fields = document.querySelectorAll('.ip-field');

    const protocolMeta = {
        'eth': { title: 'Ethernet II Frame Header', badge: 'Header Size: 14 Bytes' },
        'vlan': { title: 'VLAN (802.1Q) Frame Header', badge: 'Header Size: 18 Bytes' },
        'ipv4': { title: 'IPv4 Header Layout (32-bit Words)', badge: 'Min Size: 20 Bytes' },
        'tcp': { title: 'TCP Header Layout (32-bit Words)', badge: 'Min Size: 20 Bytes' },
        'udp': { title: 'UDP Header Layout (32-bit Words)', badge: 'Fixed Size: 8 Bytes' },
        'app': { title: 'HTTP Application Data (Example)', badge: 'Variable Size' }
    };

    const encapViews = {
        'eth': `
          <div class="bg-primary text-white position-relative border-end border-light" style="width: 20%; z-index: 1; box-shadow: 0 0 10px rgba(13, 110, 253, 0.4);" title="Data Link Header">Data Link</div>
          <div class="bg-secondary text-white border-end border-light" style="width: 25%; opacity: 0.6;" title="Network Header">IP Header</div>
          <div class="bg-secondary text-white border-end border-light" style="width: 20%; opacity: 0.6;" title="Transport Header">TCP/UDP</div>
          <div class="bg-secondary text-white" style="width: 35%; opacity: 0.6;" title="Application Data">Payload</div>
        `,
        'vlan': `
          <div class="bg-primary text-white position-relative border-end border-light" style="width: 20%; z-index: 1; box-shadow: 0 0 10px rgba(13, 110, 253, 0.4);" title="Data Link Header with VLAN Tag">Data Link (VLAN)</div>
          <div class="bg-secondary text-white border-end border-light" style="width: 25%; opacity: 0.6;" title="Network Header">IP Header</div>
          <div class="bg-secondary text-white border-end border-light" style="width: 20%; opacity: 0.6;" title="Transport Header">TCP/UDP</div>
          <div class="bg-secondary text-white" style="width: 35%; opacity: 0.6;" title="Application Data">Payload</div>
        `,
        'ipv4': `
          <div class="bg-secondary text-white border-end border-light" style="width: 20%; opacity: 0.6;" title="Data Link Header (e.g. Ethernet)">Data Link</div>
          <div class="bg-primary text-white position-relative" style="width: 25%; z-index: 1; box-shadow: 0 0 10px rgba(13, 110, 253, 0.4);" title="Network Header">IPv4 Header</div>
          <div class="bg-secondary text-white border-start border-end border-light" style="width: 20%; opacity: 0.6;" title="Transport Header">TCP/UDP</div>
          <div class="bg-secondary text-white border-end border-light" style="width: 35%; opacity: 0.6;" title="Application Data">Payload</div>
        `,
        'tcp': `
          <div class="bg-secondary text-white border-end border-light" style="width: 20%; opacity: 0.6;" title="Data Link Header">Data Link</div>
          <div class="bg-secondary text-white border-end border-light" style="width: 25%; opacity: 0.6;" title="Network Header">IP Header</div>
          <div class="bg-primary text-white position-relative" style="width: 20%; z-index: 1; box-shadow: 0 0 10px rgba(13, 110, 253, 0.4);" title="Transport Header">TCP Header</div>
          <div class="bg-secondary text-white border-start border-light" style="width: 35%; opacity: 0.6;" title="Application Data">Payload</div>
        `,
        'udp': `
          <div class="bg-secondary text-white border-end border-light" style="width: 20%; opacity: 0.6;" title="Data Link Header">Data Link</div>
          <div class="bg-secondary text-white border-end border-light" style="width: 25%; opacity: 0.6;" title="Network Header">IP Header</div>
          <div class="bg-primary text-white position-relative" style="width: 20%; z-index: 1; box-shadow: 0 0 10px rgba(13, 110, 253, 0.4);" title="Transport Header">UDP Header</div>
          <div class="bg-secondary text-white border-start border-light" style="width: 35%; opacity: 0.6;" title="Application Data">Payload</div>
        `,
        'app': `
          <div class="bg-secondary text-white border-end border-light" style="width: 20%; opacity: 0.6;" title="Data Link Header">Data Link</div>
          <div class="bg-secondary text-white border-end border-light" style="width: 25%; opacity: 0.6;" title="Network Header">IP Header</div>
          <div class="bg-secondary text-white border-end border-light" style="width: 20%; opacity: 0.6;" title="Transport Header">TCP/UDP</div>
          <div class="bg-primary text-white position-relative" style="width: 35%; z-index: 1; box-shadow: 0 0 10px rgba(13, 110, 253, 0.4);" title="Application Data">Payload</div>
        `
    };

    const fieldData = {
        // Ethernet Fields
        'eth-dest1': { title: 'Destination MAC (Bytes 0-3)', size: '32 bits', desc: '<p>The first 4 bytes of the destination physical address (MAC). Used by switches to forward the frame to the correct port.</p>' },
        'eth-dest2': { title: 'Destination MAC (Bytes 4-5)', size: '16 bits', desc: '<p>The final 2 bytes of the destination MAC address.</p>' },
        'eth-src1': { title: 'Source MAC (Bytes 0-1)', size: '16 bits', desc: '<p>The first 2 bytes of the source physical address (MAC).</p>' },
        'eth-src2': { title: 'Source MAC (Bytes 2-5)', size: '32 bits', desc: '<p>The final 4 bytes of the source MAC address. Identifies the NIC of the sender.</p>' },
        'eth-type': { title: 'EtherType', size: '16 bits', desc: '<p>Indicates the protocol encapsulated in the payload. E.g., <code>0x0800</code> for IPv4, <code>0x86DD</code> for IPv6, <code>0x0806</code> for ARP.</p>' },
        'eth-payload': { title: 'Payload', size: '46 to 1500 Bytes', desc: '<p>The encapsulated data, which includes the IP header, Transport header, and Application data. If less than 46 bytes, padding is added.</p>' },

        // VLAN Fields
        'vlan-dest1': { title: 'Destination MAC (Bytes 0-3)', size: '32 bits', desc: '<p>The first 4 bytes of the destination physical address (MAC).</p>' },
        'vlan-dest2': { title: 'Destination MAC (Bytes 4-5)', size: '16 bits', desc: '<p>The final 2 bytes of the destination MAC address.</p>' },
        'vlan-src1': { title: 'Source MAC (Bytes 0-1)', size: '16 bits', desc: '<p>The first 2 bytes of the source physical address (MAC).</p>' },
        'vlan-src2': { title: 'Source MAC (Bytes 2-5)', size: '32 bits', desc: '<p>The final 4 bytes of the source MAC address.</p>' },
        'vlan-tpid': { title: 'Tag Protocol Identifier (TPID)', size: '16 bits', desc: '<p>Set to <code>0x8100</code> to identify the frame as an IEEE 802.1Q-tagged frame. This takes the place of the original EtherType field.</p>' },
        'vlan-pcp': { title: 'Priority Code Point (PCP)', size: '3 bits', desc: '<p>Refers to IEEE 802.1p class of service and maps to the frame priority level (0-7). Used for Quality of Service (QoS).</p>' },
        'vlan-dei': { title: 'Drop Eligible Indicator (DEI)', size: '1 bit', desc: '<p>May be used separately or in conjunction with PCP to indicate frames eligible to be dropped in the presence of congestion.</p>' },
        'vlan-vid': { title: 'VLAN Identifier (VID)', size: '12 bits', desc: '<p>Specifies the VLAN to which the frame belongs. A 12-bit field means up to 4,094 VLANs are supported (0 and 4095 are reserved).</p>' },
        'vlan-type': { title: 'Original EtherType', size: '16 bits', desc: '<p>The original EtherType from the untagged frame (e.g., <code>0x0800</code> for IPv4), shifted by 4 bytes to make room for the 802.1Q tag.</p>' },
        'vlan-payload': { title: 'Payload', size: '42 to 1500 Bytes', desc: '<p>The encapsulated data. Note that adding the 4-byte VLAN tag increases the maximum frame size to 1522 bytes.</p>' },

        // IPv4 Fields
        'ipv4-version': { title: 'Version', size: '4 bits', desc: '<p>Indicates the version of the Internet Protocol. For IPv4, this is always 4 (0100).</p>' },
        'ipv4-ihl': { title: 'Internet Header Length (IHL)', size: '4 bits', desc: '<p>Specifies header length in 32-bit words. Minimum is 5 (20 bytes), max is 15 (60 bytes).</p>' },
        'ipv4-tos': { title: 'Type of Service (DSCP/ECN)', size: '8 bits', desc: '<p>Quality of Service (QoS) bits. DSCP is used for prioritizing traffic, ECN for congestion notification.</p>' },
        'ipv4-length': { title: 'Total Length', size: '16 bits', desc: '<p>Total packet size (header + payload). Max 65,535 bytes.</p>' },
        'ipv4-id': { title: 'Identification', size: '16 bits', desc: '<p>Used for uniquely identifying fragments of an original IP datagram.</p>' },
        'ipv4-flags': { title: 'Flags', size: '3 bits', desc: '<p>Bit 0: Reserved. Bit 1: Don\'t Fragment (DF). Bit 2: More Fragments (MF).</p>' },
        'ipv4-offset': { title: 'Fragment Offset', size: '13 bits', desc: '<p>Indicates where in the original datagram this fragment belongs.</p>' },
        'ipv4-ttl': { title: 'Time to Live (TTL)', size: '8 bits', desc: '<p>Decremented by routers to prevent routing loops. If it hits 0, packet is dropped.</p>' },
        'ipv4-protocol': { title: 'Protocol', size: '8 bits', desc: '<p>Identifies the transport protocol: 6 for TCP, 17 for UDP, 1 for ICMP.</p>' },
        'ipv4-checksum': { title: 'Header Checksum', size: '16 bits', desc: '<p>Error checking for the IPv4 header only (recalculated each hop).</p>' },
        'ipv4-src': { title: 'Source IP Address', size: '32 bits', desc: '<p>The sender\'s IP address.</p>' },
        'ipv4-dst': { title: 'Destination IP Address', size: '32 bits', desc: '<p>The recipient\'s IP address.</p>' },
        'ipv4-options': { title: 'Options & Padding', size: 'Variable', desc: '<p>Rarely used extensions, padded with zeros to align to 32-bits.</p>' },

        // TCP Fields
        'tcp-src': { title: 'Source Port', size: '16 bits', desc: '<p>Identifies the sending port on the local machine.</p>' },
        'tcp-dst': { title: 'Destination Port', size: '16 bits', desc: '<p>Identifies the receiving port on the remote machine.</p>' },
        'tcp-seq': { title: 'Sequence Number', size: '32 bits', desc: '<p>If SYN is set, this is the initial sequence number. If SYN is clear, this is the accumulated sequence number of the first data byte of this segment.</p>' },
        'tcp-ack': { title: 'Acknowledgment Number', size: '32 bits', desc: '<p>If the ACK flag is set, this field contains the value of the next sequence number the sender is expecting to receive.</p>' },
        'tcp-offset': { title: 'Data Offset', size: '4 bits', desc: '<p>Specifies the size of the TCP header in 32-bit words. Min is 5 (20 bytes), max is 15 (60 bytes).</p>' },
        'tcp-reserved': { title: 'Reserved', size: '3 bits', desc: '<p>For future use and should be set to zero.</p>' },
        'tcp-flags': { title: 'Flags (Control Bits)', size: '9 bits', desc: '<p>Contains 9 1-bit flags:<br><b>NS</b> (ECN-nonce)<br><b>CWR</b> (Congestion Window Reduced)<br><b>ECE</b> (ECN-Echo)<br><b>URG</b> (Urgent)<br><b>ACK</b> (Acknowledgment)<br><b>PSH</b> (Push)<br><b>RST</b> (Reset)<br><b>SYN</b> (Synchronize)<br><b>FIN</b> (Finish)</p>' },
        'tcp-window': { title: 'Window Size', size: '16 bits', desc: '<p>The size of the receive window, specifying the number of window size units the sender is currently willing to receive.</p>' },
        'tcp-checksum': { title: 'Checksum', size: '16 bits', desc: '<p>Used for error-checking of the header, payload, and a pseudo-header.</p>' },
        'tcp-urgent': { title: 'Urgent Pointer', size: '16 bits', desc: '<p>If the URG flag is set, this indicates the offset from the sequence number where urgent data ends.</p>' },
        'tcp-options': { title: 'Options & Padding', size: 'Variable', desc: '<p>Used for features like Maximum Segment Size (MSS) and Window Scaling. Padded to a multiple of 32 bits.</p>' },

        // UDP Fields
        'udp-src': { title: 'Source Port', size: '16 bits', desc: '<p>Identifies the sending port. Optional in IPv4 (defaults to 0 if unused).</p>' },
        'udp-dst': { title: 'Destination Port', size: '16 bits', desc: '<p>Identifies the receiving port.</p>' },
        'udp-length': { title: 'Length', size: '16 bits', desc: '<p>Specifies the length in bytes of the UDP header and UDP payload. Minimum is 8 bytes (just the header).</p>' },
        'udp-checksum': { title: 'Checksum', size: '16 bits', desc: '<p>Used for error-checking the header and data. Optional in IPv4, mandatory in IPv6.</p>' },

        // App Fields (HTTP)
        'http-method': { title: 'HTTP Method', size: 'Variable Text', desc: '<p>Specifies the requested action to be performed (e.g., <code>GET</code>, <code>POST</code>, <code>PUT</code>, <code>DELETE</code>).</p>' },
        'http-uri': { title: 'Request URI', size: 'Variable Text', desc: '<p>The uniform resource identifier that identifies the resource being requested (e.g., <code>/index.html</code>).</p>' },
        'http-version': { title: 'HTTP Version', size: 'Variable Text', desc: '<p>The HTTP protocol version being used (e.g., <code>HTTP/1.1</code> or <code>HTTP/2.0</code>).</p>' },
        'http-headers': { title: 'HTTP Headers', size: 'Variable Text', desc: '<p>Metadata passed between client and server, consisting of key-value pairs separated by a colon. Common headers include <code>Host</code>, <code>User-Agent</code>, <code>Content-Type</code>, and <code>Accept</code>.</p>' },
        'http-blank': { title: 'Blank Line (CRLF)', size: '2 Bytes', desc: '<p>A carriage return and line feed indicating the end of the HTTP headers and the beginning of the message body.</p>' },
        'http-body': { title: 'Message Body', size: 'Variable', desc: '<p>The actual payload being transmitted, such as HTML, JSON, images, or form data. In a typical GET request, this is often empty.</p>' }
    };

    function switchProtocol(protocol) {
        // Update Tabs
        tabs.forEach(t => t.classList.remove('active'));
        document.querySelector(`[data-protocol="${protocol}"]`).classList.add('active');

        // Update Grids
        Object.values(grids).forEach(g => g.classList.add('d-none'));
        grids[protocol].classList.remove('d-none');

        // Update Text & Encap
        gridTitle.textContent = protocolMeta[protocol].title;
        gridBadge.textContent = protocolMeta[protocol].badge;
        encapBar.innerHTML = encapViews[protocol];

        // Reset Info Panel
        resetInfoPanel();
    }

    function resetInfoPanel() {
        fields.forEach(f => f.classList.remove('active'));
        infoTitle.textContent = 'Select a Field';
        infoSize.textContent = '-';
        infoDesc.innerHTML = 'Click on any field in the header diagram to see its detailed explanation, purpose, and usage in networking.';
    }

    // Event Listeners for Tabs
    tabs.forEach(tab => {
        tab.addEventListener('click', (e) => {
            e.preventDefault();
            switchProtocol(tab.getAttribute('data-protocol'));
        });
    });

    // Re-select fields since HTML might have been dynamically replaced
    fields = document.querySelectorAll('.ip-field');
    
    // Event Listeners for Grid Fields
    fields.forEach(field => {
        field.addEventListener('click', () => {
            fields.forEach(f => f.classList.remove('active'));
            field.classList.add('active');

            const id = field.getAttribute('data-field');
            if (fieldData[id]) {
                infoTitle.textContent = fieldData[id].title;
                infoSize.textContent = fieldData[id].size;
                infoDesc.innerHTML = fieldData[id].desc;
            }
        });
    });

    // Initialize
    switchProtocol('ipv4');
});
