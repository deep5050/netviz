document.addEventListener('DOMContentLoaded', () => {
    const fields = document.querySelectorAll('.ip-field');
    const infoTitle = document.getElementById('info-title');
    const infoSize = document.getElementById('info-size');
    const infoDesc = document.getElementById('info-desc');

    const fieldData = {
        'version': {
            title: 'Version',
            size: '4 bits',
            desc: '<p>Indicates the version of the Internet Protocol. For IPv4, this value is always <strong>4</strong> (binary <code>0100</code>).</p><p>If a router reads a different version (like 6 for IPv6), it handles the packet using different parsing logic entirely.</p>'
        },
        'ihl': {
            title: 'Internet Header Length (IHL)',
            size: '4 bits',
            desc: '<p>Specifies the length of the IPv4 header in 32-bit words. Because it is 4 bits, the maximum value is 15. Thus, the maximum header length is 15 × 4 = <strong>60 bytes</strong>.</p><p>A standard IPv4 header with no options has an IHL of <strong>5</strong> (5 × 4 = 20 bytes).</p>'
        },
        'tos': {
            title: 'Type of Service (ToS) / DSCP / ECN',
            size: '8 bits',
            desc: '<p>Originally defined as Type of Service, it is now commonly split into Differentiated Services Code Point (DSCP) and Explicit Congestion Notification (ECN).</p><ul class="mb-0"><li><strong>DSCP (6 bits):</strong> Used for Quality of Service (QoS) to prioritize traffic (e.g., voice vs. bulk data).</li><li><strong>ECN (2 bits):</strong> Allows end-to-end notification of network congestion without dropping packets.</li></ul>'
        },
        'length': {
            title: 'Total Length',
            size: '16 bits',
            desc: '<p>Defines the entire packet size in bytes, including both the IPv4 header and the payload (data).</p><p>Since it is 16 bits, the maximum size of an IPv4 packet is <strong>65,535 bytes</strong>.</p>'
        },
        'id': {
            title: 'Identification',
            size: '16 bits',
            desc: '<p>Used primarily for uniquely identifying a group of fragments of a single IP datagram. If a packet is fragmented because it exceeds the MTU (Maximum Transmission Unit), all fragments of that original packet retain the same Identification value.</p>'
        },
        'flags': {
            title: 'Flags',
            size: '3 bits',
            desc: '<p>Used to control and identify fragmentation.</p><ul class="mb-0"><li><strong>Bit 0:</strong> Reserved, must be zero.</li><li><strong>Bit 1 (DF - Don\'t Fragment):</strong> If set to 1, the router must not fragment the packet. If it cannot forward it without fragmentation, it drops it.</li><li><strong>Bit 2 (MF - More Fragments):</strong> If set to 1, indicates there are more fragments following. The last fragment sets this to 0.</li></ul>'
        },
        'offset': {
            title: 'Fragment Offset',
            size: '13 bits',
            desc: '<p>Specifies where in the original datagram this fragment belongs. It is measured in units of 8 bytes (64 bits). The first fragment has an offset of 0.</p>'
        },
        'ttl': {
            title: 'Time to Live (TTL)',
            size: '8 bits',
            desc: '<p>Prevents packets from looping endlessly in the network. The TTL is decremented by 1 every time the packet passes through a router (hop).</p><p>If TTL reaches 0, the packet is discarded and an ICMP "Time Exceeded" message is sent back to the sender.</p>'
        },
        'protocol': {
            title: 'Protocol',
            size: '8 bits',
            desc: '<p>Defines the protocol used in the data portion of the IP datagram. It tells the receiving network layer which transport layer protocol to pass the payload to.</p><p>Common values:<br><strong>1</strong> - ICMP<br><strong>6</strong> - TCP<br><strong>17</strong> - UDP</p>'
        },
        'checksum': {
            title: 'Header Checksum',
            size: '16 bits',
            desc: '<p>Used for error-checking the header. If the calculated checksum does not match the value in this field, the packet is corrupted and typically dropped.</p><p>Note: The checksum applies <strong>only</strong> to the IPv4 header, not the payload. It must be recalculated at every router because the TTL field changes.</p>'
        },
        'src-ip': {
            title: 'Source IP Address',
            size: '32 bits',
            desc: '<p>The 32-bit IPv4 address of the sender of the packet.</p>'
        },
        'dst-ip': {
            title: 'Destination IP Address',
            size: '32 bits',
            desc: '<p>The 32-bit IPv4 address of the intended recipient of the packet.</p>'
        },
        'options': {
            title: 'Options & Padding',
            size: 'Variable (0 to 40 bytes)',
            desc: '<p>Rarely used. Allows for security, source routing, route recording, and timestamping. If used, padding (zeros) is added to ensure the header ends on a 32-bit boundary.</p>'
        }
    };

    fields.forEach(field => {
        field.addEventListener('click', () => {
            // Remove active class from all fields
            fields.forEach(f => f.classList.remove('active'));
            // Add active class to clicked field
            field.classList.add('active');

            const id = field.getAttribute('data-field');
            if (fieldData[id]) {
                infoTitle.textContent = fieldData[id].title;
                infoSize.textContent = fieldData[id].size;
                infoDesc.innerHTML = fieldData[id].desc;
            }
        });
    });
});
