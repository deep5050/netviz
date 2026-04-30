document.addEventListener('DOMContentLoaded', () => {
    const inputMode = document.getElementById('input-mode');
    const cidrInputGroup = document.getElementById('cidr-input-group');
    const maskInputGroup = document.getElementById('mask-input-group');
    
    const cidrInput = document.getElementById('cidr-address');
    const ipInput = document.getElementById('ip-address');
    const maskInput = document.getElementById('subnet-mask');
    const calculateBtn = document.getElementById('calculate-btn');

    inputMode.addEventListener('change', (e) => {
        if (e.target.value === 'cidr') {
            cidrInputGroup.classList.remove('d-none');
            maskInputGroup.classList.add('d-none');
        } else {
            cidrInputGroup.classList.add('d-none');
            maskInputGroup.classList.remove('d-none');
        }
    });

    function ip2long(ip) {
        return ip.split('.').reduce((acc, octet) => (acc << 8) + parseInt(octet, 10), 0) >>> 0;
    }

    function long2ip(long) {
        return [
            (long >>> 24) & 255,
            (long >>> 16) & 255,
            (long >>> 8) & 255,
            long & 255
        ].join('.');
    }

    function calculateCIDR() {
        let ipStr, prefixLen;

        if (inputMode.value === 'cidr') {
            const parts = cidrInput.value.split('/');
            if (parts.length !== 2) {
                alert('Invalid CIDR format. Use IP/Prefix (e.g. 192.168.1.0/24)');
                return;
            }
            ipStr = parts[0];
            prefixLen = parseInt(parts[1], 10);
        } else {
            ipStr = ipInput.value;
            const maskStr = maskInput.value;
            const maskLong = ip2long(maskStr);
            prefixLen = 0;
            let tempMask = maskLong;
            while (tempMask > 0) {
                prefixLen += tempMask & 1;
                tempMask >>>= 1;
            }
        }

        if (!ipStr || isNaN(prefixLen) || prefixLen < 0 || prefixLen > 32) {
            alert('Invalid input');
            return;
        }

        const ipLong = ip2long(ipStr);
        const maskLong = prefixLen === 0 ? 0 : (~0 << (32 - prefixLen)) >>> 0;
        const wildcardLong = ~maskLong >>> 0;

        const networkLong = (ipLong & maskLong) >>> 0;
        const broadcastLong = (networkLong | wildcardLong) >>> 0;

        const firstHostLong = prefixLen < 31 ? networkLong + 1 : networkLong;
        const lastHostLong = prefixLen < 31 ? broadcastLong - 1 : broadcastLong;

        const totalHosts = prefixLen === 32 ? 1 : Math.pow(2, 32 - prefixLen);
        const usableHosts = prefixLen < 31 ? totalHosts - 2 : (prefixLen === 32 ? 1 : 2);

        // Update UI
        document.getElementById('res-network').textContent = `${long2ip(networkLong)}/${prefixLen}`;
        document.getElementById('res-broadcast').textContent = long2ip(broadcastLong);
        document.getElementById('res-mask').textContent = long2ip(maskLong);
        document.getElementById('res-wildcard').textContent = long2ip(wildcardLong);
        document.getElementById('res-total-hosts').textContent = totalHosts.toLocaleString();
        document.getElementById('res-usable-hosts').textContent = usableHosts.toLocaleString();
        document.getElementById('res-first-host').textContent = usableHosts > 0 ? long2ip(firstHostLong) : 'N/A';
        document.getElementById('res-last-host').textContent = usableHosts > 0 ? long2ip(lastHostLong) : 'N/A';

        // Populate Hosts table (limit to 1000)
        const hostListTable = document.getElementById('host-list-table');
        hostListTable.innerHTML = '';

        if (usableHosts > 0) {
            const limit = Math.min(usableHosts, 1000);
            const fragment = document.createDocumentFragment();
            for (let i = 0; i < limit; i++) {
                const tr = document.createElement('tr');
                
                const tdIndex = document.createElement('td');
                tdIndex.className = 'ps-4 text-muted small';
                tdIndex.textContent = i + 1;
                
                const tdIp = document.createElement('td');
                tdIp.className = 'font-monospace';
                tdIp.textContent = long2ip(firstHostLong + i);
                
                tr.appendChild(tdIndex);
                tr.appendChild(tdIp);
                fragment.appendChild(tr);
            }
            hostListTable.appendChild(fragment);
        } else {
            const tr = document.createElement('tr');
            const td = document.createElement('td');
            td.colSpan = 2;
            td.className = 'text-center text-muted py-4';
            td.textContent = 'No usable hosts available in this subnet range.';
            tr.appendChild(td);
            hostListTable.appendChild(tr);
        }
    }

    calculateBtn.addEventListener('click', calculateCIDR);
    
    // Add enter key support
    cidrInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') calculateCIDR();
    });
    ipInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') calculateCIDR();
    });
    maskInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') calculateCIDR();
    });

    // Initial calculation
    calculateCIDR();
});
