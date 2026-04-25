const API_BASE = 'http://localhost:3000/api';

const PRESETS = [
    { name: 'Restaurants', query: 'restaurants' },
    { name: 'Dentists', query: 'dentists' },
    { name: 'Lawyers', query: 'lawyers' },
    { name: 'Hair Salons', query: 'hair salons' },
    { name: 'Contractors', query: 'general contractors' },
    { name: 'Real Estate', query: 'real estate agents' },
    { name: 'Auto Repair', query: 'auto repair shops' },
    { name: 'HVAC', query: 'hvac contractors' },
    { name: 'Plumbers', query: 'plumbers' },
    { name: 'Electricians', query: 'electricians' }
];

const DEFAULT_FILTERS = [
    {
        id: 'excludeChains',
        title: 'Exclude Chain Franchises',
        desc: 'Filter out known chains (McDonalds, H&R Block, etc.)',
        enabled: true,
        type: 'checkbox'
    },
    {
        id: 'noWebsite',
        title: 'Only Businesses WITHOUT Website',
        desc: 'Best for web design outreach - these need websites!',
        enabled: false,
        type: 'checkbox'
    },
    {
        id: 'recentlyOpened',
        title: 'Recently Opened Only',
        desc: 'Filter to new businesses (6-12 months)',
        enabled: false,
        type: 'checkbox'
    },
    {
        id: 'acceptingCustomers',
        title: 'Open & Accepting Customers',
        desc: 'Only show businesses accepting new clients',
        enabled: false,
        type: 'checkbox'
    },
    {
        id: 'minRating',
        title: 'Minimum Rating',
        desc: 'Minimum star rating threshold',
        enabled: false,
        type: 'number',
        value: 3,
        min: 1,
        max: 5
    },
    {
        id: 'excludeReviews',
        title: 'Exclude Low Review Count',
        desc: 'Exclude businesses with fewer reviews than:',
        enabled: false,
        type: 'number',
        value: 10,
        min: 0,
        max: 1000
    },
    {
        id: 'priceLevel',
        title: 'Price Level',
        desc: 'Only show businesses at this price level:',
        enabled: false,
        type: 'number',
        value: 2,
        min: 1,
        max: 4
    },
    {
        id: 'hasReviews',
        title: 'Must Have Reviews',
        desc: 'Only show businesses with at least 1 review',
        enabled: false,
        type: 'checkbox'
    }
];

let state = {
    businessTypes: [...PRESETS],
    customBusinessTypes: [],
    selectedBusinessType: null,
    filters: [...DEFAULT_FILTERS],
    location: '',
    leads: [],
    webhookUrl: `${API_BASE}/leads/batch`
};

document.addEventListener('DOMContentLoaded', () => {
    loadState();
    renderPresets();
    renderBusinessList();
    renderFilters();
    setupEventListeners();
    fetchLeads();
    checkServerStatus();
});

function loadState() {
    const savedCustom = localStorage.getItem('customBusinessTypes');
    if (savedCustom) {
        state.customBusinessTypes = JSON.parse(savedCustom);
    }
    const savedFilters = localStorage.getItem('filters');
    if (savedFilters) {
        state.filters = JSON.parse(savedFilters);
    }
    const savedLocation = localStorage.getItem('location');
    if (savedLocation) {
        state.location = savedLocation;
        document.getElementById('location-input').value = savedLocation;
    }
    document.getElementById('webhook-url').textContent = state.webhookUrl;
}

function saveState() {
    localStorage.setItem('customBusinessTypes', JSON.stringify(state.customBusinessTypes));
    localStorage.setItem('filters', JSON.stringify(state.filters));
    localStorage.setItem('location', state.location);
}

function renderPresets() {
    const container = document.getElementById('preset-chips');
    container.innerHTML = state.businessTypes.map((preset, idx) => `
        <button class="preset-chip" data-index="${idx}">${preset.name}</button>
    `).join('');

    container.querySelectorAll('.preset-chip').forEach(chip => {
        chip.addEventListener('click', () => selectPreset(parseInt(chip.dataset.index)));
    });
}

function selectPreset(index) {
    state.selectedBusinessType = state.businessTypes[index];
    updateBusinessList();
    updateLink();
}

function renderBusinessList() {
    const allBusinessTypes = [...state.customBusinessTypes];
    updateBusinessList();
}

function updateBusinessList() {
    const allBusinessTypes = [
        ...state.customBusinessTypes.map((b, i) => ({ ...b, custom: true, index: i })),
        ...state.businessTypes.map((b, i) => ({ ...b, custom: false, index: i }))
    ];

    document.getElementById('business-list').innerHTML = allBusinessTypes.map(b => `
        <div class="business-item ${state.selectedBusinessType?.name === b.name ? 'selected' : ''}" data-name="${b.name}" data-query="${b.query}" data-custom="${b.custom}" data-index="${b.index}">
            <span>${b.name}</span>
            ${b.custom ? '<button class="remove-btn" data-action="remove">&times;</button>' : ''}
        </div>
    `).join('');

    document.querySelectorAll('.business-item').forEach(item => {
        item.addEventListener('click', (e) => {
            if (e.target.dataset.action === 'remove') {
                removeBusinessType(item.dataset.custom === 'true', parseInt(item.dataset.index));
            } else {
                selectBusinessType(item.dataset.name, item.dataset.query);
            }
        });
    });
}

function selectBusinessType(name, query) {
    state.selectedBusinessType = { name, query };
    updateBusinessList();
    updateLink();
}

function removeBusinessType(isCustom, index) {
    if (isCustom) {
        state.customBusinessTypes.splice(index, 1);
        saveState();
        updateBusinessList();
    }
}

function renderFilters() {
    const container = document.getElementById('filters-grid');
    container.innerHTML = state.filters.map(filter => {
        if (filter.type === 'checkbox') {
            return `
                <div class="filter-item">
                    <input type="checkbox" id="${filter.id}" ${filter.enabled ? 'checked' : ''}>
                    <div class="filter-content">
                        <div class="filter-title">${filter.title}</div>
                        <div class="filter-desc">${filter.desc}</div>
                    </div>
                </div>
            `;
        } else {
            return `
                <div class="filter-item">
                    <input type="checkbox" id="${filter.id}-check" ${filter.enabled ? 'checked' : ''}>
                    <div class="filter-content">
                        <div class="filter-title">${filter.title}</div>
                        <div class="filter-desc">${filter.desc}</div>
                        <input type="number" id="${filter.id}" value="${filter.value}" min="${filter.min}" max="${filter.max}" ${!filter.enabled ? 'disabled' : ''}>
                    </div>
                </div>
            `;
        }
    }).join('');

    state.filters.forEach(filter => {
        const checkEl = document.getElementById(filter.type === 'checkbox' ? filter.id : `${filter.id}-check`);
        const inputEl = document.getElementById(filter.id);

        if (checkEl) {
            checkEl.addEventListener('change', (e) => {
                filter.enabled = e.target.checked;
                if (inputEl && filter.type === 'number') {
                    inputEl.disabled = !e.target.checked;
                }
                saveState();
                updateLink();
            });
        }

        if (inputEl && filter.type === 'number') {
            inputEl.addEventListener('change', (e) => {
                filter.value = parseInt(e.target.value);
                saveState();
                updateLink();
            });
        }
    });
}

function generateGoogleMapsUrl() {
    if (!state.selectedBusinessType || !state.location) {
        return null;
    }

    const searchQuery = state.selectedBusinessType.query;
    const location = state.location;

    const combined = `${searchQuery} in ${location}`;
    const encodedQuery = encodeURIComponent(combined);

    return `https://www.google.com/maps/search/${encodedQuery}`;
}

function updateLink() {
    const linkDisplay = document.getElementById('link-display');
    const openBtn = document.getElementById('open-link-btn');
    const copyBtn = document.getElementById('copy-link-btn');

    const url = generateGoogleMapsUrl();

    if (url) {
        linkDisplay.innerHTML = `<a href="${url}" target="_blank">${url}</a>`;
        openBtn.disabled = false;
        copyBtn.disabled = false;
    } else {
        linkDisplay.innerHTML = '<span class="placeholder">Select a business type and enter a location to generate link</span>';
        openBtn.disabled = true;
        copyBtn.disabled = true;
    }
}

function setupEventListeners() {
    document.getElementById('add-business-type-btn').addEventListener('click', () => {
        document.getElementById('add-business-modal').classList.add('active');
        document.getElementById('new-business-name').value = '';
        document.getElementById('new-business-query').value = '';
        document.getElementById('new-business-name').focus();
    });

    document.getElementById('modal-close-btn').addEventListener('click', () => {
        document.getElementById('add-business-modal').classList.remove('active');
    });

    document.getElementById('cancel-business-btn').addEventListener('click', () => {
        document.getElementById('add-business-modal').classList.remove('active');
    });

    document.getElementById('save-business-btn').addEventListener('click', () => {
        const name = document.getElementById('new-business-name').value.trim();
        const query = document.getElementById('new-business-query').value.trim() || name.toLowerCase();

        if (name) {
            state.customBusinessTypes.push({ name, query });
            saveState();
            updateBusinessList();
            document.getElementById('add-business-modal').classList.remove('active');
            showToast(`Added: ${name}`);
        }
    });

    document.getElementById('location-input').addEventListener('input', (e) => {
        state.location = e.target.value.trim();
        saveState();
        updateLink();
    });

    document.getElementById('open-link-btn').addEventListener('click', () => {
        const url = generateGoogleMapsUrl();
        if (url) {
            window.open(url, '_blank');
        }
    });

    document.getElementById('copy-link-btn').addEventListener('click', () => {
        const url = generateGoogleMapsUrl();
        if (url) {
            navigator.clipboard.writeText(url);
            showToast('Link copied to clipboard!');
        }
    });

    document.getElementById('copy-webhook-btn').addEventListener('click', () => {
        navigator.clipboard.writeText(state.webhookUrl);
        showToast('Webhook URL copied!');
    });

    document.getElementById('refresh-leads-btn').addEventListener('click', fetchLeads);

    document.getElementById('export-json-btn').addEventListener('click', exportLeads);

    document.getElementById('clear-leads-btn').addEventListener('click', async () => {
        if (confirm('Are you sure you want to clear all leads?')) {
            try {
                await fetch(`${API_BASE}/leads`, { method: 'DELETE' });
                state.leads = [];
                renderLeads();
                showToast('All leads cleared');
            } catch (err) {
                showToast('Failed to clear leads');
            }
        }
    });

    document.getElementById('add-business-modal').addEventListener('click', (e) => {
        if (e.target.id === 'add-business-modal') {
            document.getElementById('add-business-modal').classList.remove('active');
        }
    });
}

async function checkServerStatus() {
    const indicator = document.getElementById('server-status');
    const statusText = document.getElementById('server-status-text');

    try {
        await fetch(`${API_BASE}/stats`);
        indicator.className = 'status-indicator online';
        statusText.textContent = 'Server online';
    } catch (err) {
        indicator.className = 'status-indicator offline';
        statusText.textContent = 'Server offline - Run: npm start';
    }
}

async function fetchLeads() {
    try {
        const res = await fetch(`${API_BASE}/leads`);
        const data = await res.json();
        state.leads = data.leads || [];
        renderLeads();
        renderStats();
    } catch (err) {
        console.error('Failed to fetch leads:', err);
    }
}

function renderStats() {
    const total = state.leads.length;
    const withWebsite = state.leads.filter(l => l.website && l.website !== null).length;
    const withoutWebsite = total - withWebsite;

    document.getElementById('total-leads').textContent = total;
    document.getElementById('with-website').textContent = withWebsite;
    document.getElementById('without-website').textContent = withoutWebsite;
}

function renderLeads() {
    const tbody = document.getElementById('leads-tbody');
    const empty = document.getElementById('leads-empty');
    const table = document.getElementById('leads-table');

    if (state.leads.length === 0) {
        table.style.display = 'none';
        empty.style.display = 'block';
        return;
    }

    table.style.display = 'table';
    empty.style.display = 'none';

    tbody.innerHTML = state.leads.map(lead => `
        <tr>
            <td>${escapeHtml(lead.name || 'Unknown')}</td>
            <td>${escapeHtml(lead.category || 'N/A')}</td>
            <td>${escapeHtml(lead.address || 'N/A')}</td>
            <td>${escapeHtml(lead.phone || 'N/A')}</td>
            <td>${lead.website && lead.website !== null
                ? `<a href="${lead.website}" target="_blank">Visit</a>`
                : '<span class="no-website">-</span>'}</td>
            <td>${lead.rating ? '★'.repeat(Math.round(lead.rating)) : 'N/A'}</td>
            <td><button class="delete-btn" data-id="${lead.id}">&times;</button></td>
        </tr>
    `).join('');

    tbody.querySelectorAll('.delete-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
            try {
                await fetch(`${API_BASE}/leads/${btn.dataset.id}`, { method: 'DELETE' });
                fetchLeads();
                showToast('Lead deleted');
            } catch (err) {
                showToast('Failed to delete lead');
            }
        });
    });
}

function exportLeads() {
    const data = {
        exportedAt: new Date().toISOString(),
        totalLeads: state.leads.length,
        leads: state.leads
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `leads-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    showToast(`Exported ${state.leads.length} leads`);
}

function showToast(message) {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3000);
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}