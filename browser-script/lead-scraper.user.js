// ==UserScript==
// @name         Google Maps Lead Scraper
// @namespace    http://tampermonkey.net/
// @version      1.1
// @description  Extract business leads from Google Maps and send to webhook
// @author       Lead Generation Dashboard
// @match        https://www.google.com/maps/search/*
// @match        https://www.google.com/maps/*
// @grant        GM_xmlhttpRequest
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_addStyle
// @grant        GM_download
// @connect      localhost
// @run-at       document-idle
// ==/UserScript==

(function() {
    'use strict';

    const WEBHOOK_URL = GM_getValue('webhookUrl', 'http://localhost:3000/api/leads/batch');
    const CHAIN_PATTERNS = [
        /McDonald's/i, /Burger King/i, /Wendy's/i, /KFC/i, /Pizza Hut/i,
        /Domino's/i, /Papa John's/i, /Subway/i, /Starbucks/i, /Dunkin'/i,
        /H&R Block/i, /Jackson Hewitt/i, /Liberty Tax/i, /TurboTax/i,
        /Pep Boys/i, /Jiffy Lube/i, /Midas/i, /Firestone/i, /Goodyear/i,
        /CVS Pharmacy/i, /Walgreens/i, /Rite Aid/i,
        /Supercuts/i, /Great Clips/i, /Fantastic Sam's/i, /Smart Style/i,
        /Home Depot/i, /Lowe's/i, /Menards/i,
        /Floyd's 99/i, /Barber King's/i, /Sport Clips/i,
        /Cold Stone/i, /Baskin-Robbins/i, /Carrols/i, /Checkers/i,
        /Chick-fil-A/i, /Chipotle/i, /Five Guys/i, /Shake Shack/i,
        /Panera Bread/i, /Jimmy John's/i, /Bojangles/i,
        /Merry Hill/i, /Westfield/i, /Simon Property/i,
        /Regal Cinemas/i, /AMC Theatres/i, /Cinemark/i,
        /AutoZone/i, /O'Reilly/i, /NAPA/i, /Advance Auto/i,
        /Sears/i, /JCPenney/i, /Macy's/i, /Kohl's/i,
        /Dillard's/i, /Belk/i, /Nordstrom/i, /Bloomingdale's/i,
        /Rent-A-Center/i, /Aaron's/i,
        /Allstate/i, /State Farm/i, /GEICO/i, /Progressive/i, /Farmers/i,
        /Comcast/i, /AT&T/i, /Verizon/i, /T-Mobile/i, /Sprint/i,
        /UPS/i, /FedEx/i, /USPS/i,
        /Dollar General/i, /Dollar Tree/i, /Family Dollar/i,
        /Walmart/i, /Target/i, /Costco/i, /Sam's Club/i,
        /Best Buy/i, /Apple Store/i, /Microsoft Store/i,
        /REI/i, /Dick's Sporting/i, /Sports Authority/i,
        /Petco/i, /PetSmart/i,
        /Joann/i, /Michaels/i, /Hobby Lobby/i,
        /Ace Hardware/i, /True Value/i, /Do it Best/i,
        /Anytime Fitness/i, /Planet Fitness/i, /LA Fitness/i, /Gold's Gym/i,
        /Equinox/i, /SoulCycle/i, /Curves/i,
        /Sonic/i, /Arby's/i, /Dairy Queen/i, /Jack in the Box/i,
        /Culver's/i, /Raising Cane/i, /Zaxby's/i,
        /Whataburger/i, /In-N-Out/i, /Carl's Jr/i, /Hardee's/i,
        /Taco Bell/i, /Taco John's/i, /Del Taco/i,
        /Little Caesars/i, /Round Table/i, /Marco's Pizza/i,
        /Papa Murphy/i, /MOD Pizza/i, /Blaze Pizza/i,
        /Hooters/i, /Buffalo Wild Wings/i, /Wingstop/i,
        /Applebee's/i, /Chili's/i, /TGI Friday/i, /Olive Garden/i,
        /Red Lobster/i, /LongHorn/i, /Outback/i, /Texas Roadhouse/i,
        /Enterprise/i, /Hertz/i, /Avis/i, /Budget/i, /National/i, /Alamo/i,
        /Zipcar/i, /Turo/i,
        /U-Haul/i, /Penske/i, /Budget Truck/i,
        /Maid Pro/i, /Molly Maid/i, /Merry Maids/i, /Cleaning Authority/i,
        /Servpro/i, /Steamatic/i,
        /HVAC/i, /ARS/i, /Rescue Rooter/i, /Benjamin Franklin/i,
        /Mr. Rooter/i, /Roto-Rooter/i, /Mr. Handyman/i, /Handy/i,
        /Angi/i, /HomeAdvisor/i, /Thumbtack/i, /TaskRabbit/i,
        /Fry's/i, /Albertsons/i, /Safeway/i, /Kroger/i, /Publix/i,
        /Whole Foods/i, /Trader Joe/i, /Aldi/i,
        /e-car/i, /Midas/i, /Meineke/i
    ];

    const settings = {
        excludeChains: true,
        noWebsiteOnly: false,
        recentlyOpened: false,
        acceptingCustomers: false,
        minRating: 0,
        autoScroll: true,
        autoSend: true,
        batchSize: 10,
        scrollDelay: 2000,
        webhookUrl: WEBHOOK_URL
    };

    let collectedLeads = [];
    let isScraping = false;
    let autoScrollInterval = null;
    let scrapedNames = new Set();
    let lastListCount = 0;

    function loadSettings() {
        const saved = GM_getValue('settings', {});
        Object.assign(settings, saved);
    }

    function saveSettings() {
        GM_setValue('settings', settings);
    }

    function createUI() {
        GM_addStyle(`
            #lead-scraper-panel {
                position: fixed;
                top: 10px;
                right: 10px;
                width: 320px;
                background: white;
                border-radius: 12px;
                box-shadow: 0 4px 20px rgba(0,0,0,0.2);
                z-index: 9999;
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                font-size: 13px;
                overflow: hidden;
            }
            #lead-scraper-header {
                background: #4285f4;
                color: white;
                padding: 12px 16px;
                display: flex;
                justify-content: space-between;
                align-items: center;
            }
            #lead-scraper-header h3 {
                margin: 0;
                font-size: 14px;
                font-weight: 600;
            }
            #lead-scraper-close {
                background: none;
                border: none;
                color: white;
                font-size: 20px;
                cursor: pointer;
                padding: 0;
                line-height: 1;
            }
            #lead-scraper-body {
                padding: 16px;
                max-height: 70vh;
                overflow-y: auto;
            }
            .scraper-stat {
                display: flex;
                justify-content: space-between;
                padding: 8px 0;
                border-bottom: 1px solid #eee;
            }
            .scraper-stat:last-child {
                border-bottom: none;
            }
            .scraper-stat-label {
                color: #666;
            }
            .scraper-stat-value {
                font-weight: 600;
                color: #4285f4;
            }
            .scraper-section {
                margin: 12px 0;
                padding: 12px;
                background: #f8f9fa;
                border-radius: 8px;
            }
            .scraper-section-title {
                font-weight: 600;
                margin-bottom: 8px;
                font-size: 12px;
                text-transform: uppercase;
                color: #666;
            }
            .scraper-setting {
                display: flex;
                align-items: center;
                gap: 8px;
                margin: 8px 0;
            }
            .scraper-setting label {
                flex: 1;
                cursor: pointer;
            }
            .scraper-setting input[type="number"] {
                width: 60px;
                padding: 4px 8px;
                border: 1px solid #ddd;
                border-radius: 4px;
            }
            .scraper-actions {
                display: flex;
                gap: 8px;
                margin-top: 12px;
            }
            .scraper-btn {
                flex: 1;
                padding: 10px 16px;
                border: none;
                border-radius: 6px;
                font-size: 13px;
                font-weight: 500;
                cursor: pointer;
                transition: all 0.2s;
            }
            .scraper-btn-primary {
                background: #4285f4;
                color: white;
            }
            .scraper-btn-primary:hover {
                background: #3367d6;
            }
            .scraper-btn-danger {
                background: #ea4335;
                color: white;
            }
            .scraper-btn-secondary {
                background: #f8f9fa;
                color: #333;
                border: 1px solid #ddd;
            }
            .scraper-btn:disabled {
                opacity: 0.5;
                cursor: not-allowed;
            }
            .scraper-btn.active {
                background: #34a853;
                color: white;
            }
            .scraper-status {
                text-align: center;
                padding: 8px;
                background: #e8f0fe;
                border-radius: 6px;
                margin-top: 12px;
                font-weight: 500;
            }
            .scraper-status.scraping {
                background: #e6f4ea;
                color: #34a853;
            }
            .scraper-webhook {
                display: flex;
                gap: 8px;
                margin-top: 8px;
            }
            .scraper-webhook input {
                flex: 1;
                padding: 6px 10px;
                border: 1px solid #ddd;
                border-radius: 4px;
                font-size: 12px;
            }
            .scraper-debug {
                margin-top: 8px;
                padding: 8px;
                background: #fff3cd;
                border-radius: 4px;
                font-size: 11px;
                max-height: 100px;
                overflow-y: auto;
            }
        `);

        const panel = document.createElement('div');
        panel.id = 'lead-scraper-panel';
        panel.innerHTML = `
            <div id="lead-scraper-header">
                <h3>Lead Scraper v1.1</h3>
                <button id="lead-scraper-close">&times;</button>
            </div>
            <div id="lead-scraper-body">
                <div class="scraper-stat">
                    <span class="scraper-stat-label">Collected</span>
                    <span class="scraper-stat-value" id="scraper-collected">0</span>
                </div>
                <div class="scraper-stat">
                    <span class="scraper-stat-label">Filtered</span>
                    <span class="scraper-stat-value" id="scraper-filtered">0</span>
                </div>
                <div class="scraper-stat">
                    <span class="scraper-stat-label">Sent</span>
                    <span class="scraper-stat-value" id="scraper-sent">0</span>
                </div>

                <div class="scraper-section">
                    <div class="scraper-section-title">Filters</div>
                    <div class="scraper-setting">
                        <input type="checkbox" id="setting-excludeChains" checked>
                        <label for="setting-excludeChains">Exclude Chains</label>
                    </div>
                    <div class="scraper-setting">
                        <input type="checkbox" id="setting-noWebsiteOnly">
                        <label for="setting-noWebsiteOnly">No Website Only</label>
                    </div>
                    <div class="scraper-setting">
                        <input type="checkbox" id="setting-minRating">
                        <label for="setting-minRating">Min Rating:</label>
                        <input type="number" id="setting-minRatingValue" value="3" min="1" max="5">
                    </div>
                </div>

                <div class="scraper-section">
                    <div class="scraper-section-title">Behavior</div>
                    <div class="scraper-setting">
                        <input type="checkbox" id="setting-autoScroll" checked>
                        <label for="setting-autoScroll">Auto-scroll results</label>
                    </div>
                    <div class="scraper-setting">
                        <input type="checkbox" id="setting-autoSend" checked>
                        <label for="setting-autoSend">Auto-send to webhook</label>
                    </div>
                </div>

                <div class="scraper-section">
                    <div class="scraper-section-title">Webhook URL</div>
                    <div class="scraper-webhook">
                        <input type="text" id="setting-webhookUrl" value="${settings.webhookUrl}">
                        <button class="scraper-btn" id="save-webhook" style="padding:6px 10px;flex:none;">Save</button>
                    </div>
                </div>

                <div class="scraper-actions">
                    <button class="scraper-btn scraper-btn-primary" id="scraper-start">Start</button>
                    <button class="scraper-btn scraper-btn-danger" id="scraper-stop" disabled>Stop</button>
                </div>
                <button class="scraper-btn scraper-btn-secondary" id="scraper-export" style="width:100%;margin-top:8px;">Export JSON</button>
                <button class="scraper-btn scraper-btn-secondary" id="scraper-send-now" style="width:100%;margin-top:4px;">Send to Webhook</button>
                <button class="scraper-btn scraper-btn-secondary" id="scraper-debug" style="width:100%;margin-top:4px;">Debug: Show Elements</button>

                <div class="scraper-status" id="scraper-status">Ready - Click Start to scrape</div>
                <div class="scraper-debug" id="scraper-debug" style="display:none;"></div>
            </div>
        `;

        document.body.appendChild(panel);

        document.getElementById('lead-scraper-close').addEventListener('click', () => {
            panel.style.display = 'none';
            if (isScraping) stopScraping();
        });

        document.getElementById('scraper-start').addEventListener('click', startScraping);
        document.getElementById('scraper-stop').addEventListener('click', stopScraping);
        document.getElementById('scraper-export').addEventListener('click', exportData);
        document.getElementById('scraper-send-now').addEventListener('click', sendToWebhook);
        document.getElementById('save-webhook').addEventListener('click', saveWebhookUrl);
        document.getElementById('scraper-debug').addEventListener('click', debugElements);

        document.getElementById('setting-excludeChains').addEventListener('change', (e) => {
            settings.excludeChains = e.target.checked;
            saveSettings();
        });
        document.getElementById('setting-noWebsiteOnly').addEventListener('change', (e) => {
            settings.noWebsiteOnly = e.target.checked;
            saveSettings();
        });
        document.getElementById('setting-minRating').addEventListener('change', (e) => {
            settings.minRating = e.target.checked ? parseInt(document.getElementById('setting-minRatingValue').value) : 0;
            saveSettings();
        });
        document.getElementById('setting-minRatingValue').addEventListener('change', (e) => {
            if (document.getElementById('setting-minRating').checked) {
                settings.minRating = parseInt(e.target.value);
                saveSettings();
            }
        });
        document.getElementById('setting-autoScroll').addEventListener('change', (e) => {
            settings.autoScroll = e.target.checked;
            saveSettings();
        });
        document.getElementById('setting-autoSend').addEventListener('change', (e) => {
            settings.autoSend = e.target.checked;
            saveSettings();
        });

        loadSettingsToUI();
    }

    function loadSettingsToUI() {
        document.getElementById('setting-excludeChains').checked = settings.excludeChains;
        document.getElementById('setting-noWebsiteOnly').checked = settings.noWebsiteOnly;
        document.getElementById('setting-minRating').checked = settings.minRating > 0;
        document.getElementById('setting-minRatingValue').value = settings.minRating || 3;
        document.getElementById('setting-autoScroll').checked = settings.autoScroll;
        document.getElementById('setting-autoSend').checked = settings.autoSend;
        document.getElementById('setting-webhookUrl').value = settings.webhookUrl;
    }

    function saveWebhookUrl() {
        const url = document.getElementById('setting-webhookUrl').value.trim();
        if (url) {
            settings.webhookUrl = url;
            saveSettings();
            updateStatus('Webhook URL saved');
        }
    }

    function updateStats() {
        document.getElementById('scraper-collected').textContent = collectedLeads.length;
        const filtered = collectedLeads.filter(l => !l.passedFilter).length;
        document.getElementById('scraper-filtered').textContent = filtered;
        const sent = collectedLeads.filter(l => l.sent).length;
        document.getElementById('scraper-sent').textContent = sent;
    }

    function updateStatus(msg) {
        document.getElementById('scraper-status').textContent = msg;
    }

    function debugLog(msg) {
        console.log('[Lead Scraper]', msg);
        const debugEl = document.getElementById('scraper-debug');
        if (debugEl) {
            debugEl.innerHTML = msg + '<br>' + debugEl.innerHTML;
            debugEl.innerHTML = debugEl.innerHTML.substring(0, 500);
        }
    }

    function isChain(name) {
        if (!settings.excludeChains || !name) return false;
        return CHAIN_PATTERNS.some(pattern => pattern.test(name));
    }

    function shouldFilter(lead) {
        if (isChain(lead.name)) {
            lead.filterReason = 'chain';
            return true;
        }
        if (settings.noWebsiteOnly && lead.website && lead.website !== null) {
            lead.filterReason = 'has website';
            return true;
        }
        if (settings.minRating > 0 && lead.rating < settings.minRating) {
            lead.filterReason = 'low rating';
            return true;
        }
        return false;
    }

    function extractFromListView() {
        const leads = [];
        
        const resultCards = document.querySelectorAll('div[role="article"]');
        
        resultCards.forEach(card => {
            const classes = card.className || '';
            if (!classes.includes('Nv2PK')) return;
            
            try {
                const nameEl = card.querySelector('.qBF1Pd');
                if (!nameEl) return;
                
                const name = nameEl.textContent.trim();
                if (!name || scrapedNames.has(name)) return;
                scrapedNames.add(name);

                let address = null;
                let phone = null;
                const infoSpans = card.querySelectorAll('.W4Efsd span');
                infoSpans.forEach(span => {
                    const text = span.textContent.trim();
                    if (text.includes('Open') || text.includes('Closed') || text.includes('·')) return;
                    if (!address && text.length > 5 && !text.match(/^\d+\.?\d*$/)) {
                        if (!text.match(/^\(\d+\)/)) {
                            address = text;
                        }
                    }
                    if (!phone && text.match(/^[\d\s\-\+\(\)]+$/)) {
                        phone = text;
                    }
                });

                const phoneEl = card.querySelector('.UsdlK');
                if (phoneEl) {
                    phone = phoneEl.textContent.trim();
                }

                let rating = 0;
                let reviewCount = 0;
                const ratingEl = card.querySelector('.ZkP5Je');
                if (ratingEl) {
                    const ariaLabel = ratingEl.getAttribute('aria-label') || '';
                    const ratingMatch = ariaLabel.match(/([\d.]+)/);
                    if (ratingMatch) rating = parseFloat(ratingMatch[1]);
                    const reviewMatch = ariaLabel.match(/\((\d+)\)/);
                    if (reviewMatch) reviewCount = parseInt(reviewMatch[1]);
                }

                const mapsLink = card.querySelector('a.hfpxzc');
                const mapsUrl = mapsLink ? mapsLink.href : window.location.href;

                let category = null;
                const categoryMatch = name.match(/\(([^)]+)\)/);
                if (categoryMatch) {
                    category = categoryMatch[1];
                }

                let website = null;
                const websiteLink = card.querySelector('.Rwjeuc a[aria-label^="Visit"]');
                if (websiteLink) {
                    website = websiteLink.href;
                }

                const lead = {
                    name,
                    address,
                    phone,
                    website,
                    rating,
                    reviewCount,
                    category,
                    googleMapsUrl: mapsUrl,
                    scrapedAt: new Date().toISOString(),
                    searchQuery: extractSearchQuery(),
                    source: 'list'
                };

                lead.passedFilter = !shouldFilter(lead);
                if (!lead.passedFilter) {
                    lead.filterReason = lead.filterReason || 'unknown';
                }

                leads.push(lead);
            } catch (e) {
                console.error('Error extracting list lead:', e);
            }
        });

        return leads;
    }

    function extractFromDetailView() {
        const leads = [];
        
        const detailPanel = document.querySelector('.m6QErb.WNBkOb[role="main"]');
        if (!detailPanel) return leads;

        try {
            const nameEl = detailPanel.querySelector('.DUwDvf');
            if (!nameEl) return leads;
            
            const name = nameEl.textContent.trim();
            if (!name || scrapedNames.has(name)) return leads;
            scrapedNames.add(name);

            let address = null;
            const addressBtn = detailPanel.querySelector('button[data-item-id="address"]');
            if (addressBtn) {
                address = addressBtn.getAttribute('aria-label') || '';
                address = address.replace(/^Address:\s*/i, '');
            }

            let phone = null;

            // Primary: try aria-label first
            const phoneByAriaLabel = detailPanel.querySelector('button[aria-label^="Phone:"]');
            if (phoneByAriaLabel) {
                phone = phoneByAriaLabel.getAttribute('aria-label').replace(/^Phone:\s*/, '').trim();
            }

            // Fallback 1: try data-item-id
            if (!phone) {
                const phoneByDataId = detailPanel.querySelector('button[data-item-id^="phone"]');
                if (phoneByDataId) {
                    const dataId = phoneByDataId.getAttribute('data-item-id') || '';
                    const telMatch = dataId.match(/tel:(\d+)/);
                    if (telMatch) {
                        phone = telMatch[1];
                    }
                }
            }

            // Fallback 2: try text content inside button
            if (!phone) {
                const phoneByText = detailPanel.querySelector('button[data-item-id^="phone"]');
                if (phoneByText) {
                    const phoneEl = phoneByText.querySelector('.Io6YTe');
                    if (phoneEl) {
                        phone = phoneEl.textContent.trim();
                    }
                }
            }

            let website = null;
            const websiteLink = detailPanel.querySelector('a[data-item-id="authority"]');
            if (websiteLink) {
                website = websiteLink.href;
            } else {
                const websiteBtn = detailPanel.querySelector('a[data-item-id^="action:"]');
                if (websiteBtn) {
                    website = websiteBtn.href;
                }
            }

            let rating = 0;
            let reviewCount = 0;
            const ratingContainer = detailPanel.querySelector('.F7nice');
            if (ratingContainer) {
                const ariaLabel = ratingContainer.getAttribute('aria-label') || '';
                const ratingMatch = ariaLabel.match(/([\d.]+)/);
                if (ratingMatch) rating = parseFloat(ratingMatch[1]);
                const reviewMatch = ariaLabel.match(/\(([\d,]+)\)/);
                if (reviewMatch) reviewCount = parseInt(reviewMatch[1].replace(/,/g, ''));
            }

            let category = null;
            const categoryBtn = detailPanel.querySelector('button.DkEaL');
            if (categoryBtn) {
                category = categoryBtn.textContent.trim();
            }

            let openStatus = null;
            const hoursSection = detailPanel.querySelector('.OqCZI');
            if (hoursSection) {
                const openText = hoursSection.textContent;
                if (openText.includes('Open')) {
                    openStatus = 'Open';
                } else if (openText.includes('Closed')) {
                    openStatus = 'Closed';
                }
            }

            const mapsUrl = window.location.href;

            const lead = {
                name,
                address,
                phone,
                website,
                rating,
                reviewCount,
                category,
                googleMapsUrl: mapsUrl,
                openStatus,
                scrapedAt: new Date().toISOString(),
                searchQuery: extractSearchQuery(),
                source: 'detail'
            };

            lead.passedFilter = !shouldFilter(lead);
            if (!lead.passedFilter) {
                lead.filterReason = lead.filterReason || 'unknown';
            }

            leads.push(lead);
        } catch (e) {
            console.error('Error extracting detail lead:', e);
        }

        return leads;
    }

    function extractSearchQuery() {
        const match = window.location.href.match(/\/search\/([^\/\?]+)/);
        if (match) {
            return decodeURIComponent(match[1].replace(/\+/g, ' '));
        }
        return document.title.replace(' - Google Maps', '').trim();
    }

    function debugElements() {
        const debugEl = document.getElementById('scraper-debug');
        debugEl.style.display = debugEl.style.display === 'none' ? 'block' : 'none';
        
        let debugInfo = '';
        
        const listCards = document.querySelectorAll('div[role="article"]');
        debugInfo += `List cards found: ${listCards.length}<br>`;
        
        const nameEls = document.querySelectorAll('.qBF1Pd');
        debugInfo += `Name elements (.qBF1Pd): ${nameEls.length}<br>`;
        
        const detailPanel = document.querySelector('.m6QErb.WNBkOb[role="main"]');
        debugInfo += `Detail panel: ${detailPanel ? 'Found' : 'Not found'}<br>`;
        
        const detailName = document.querySelector('.DUwDvf');
        debugInfo += `Detail name (.DUwDvf): ${detailName ? detailName.textContent : 'Not found'}<br>`;
        
        const feedContainer = document.querySelector('[role="feed"]');
        debugInfo += `Feed container: ${feedContainer ? 'Found' : 'Not found'}<br>`;
        
        debugEl.innerHTML = debugInfo;
    }

    function startScraping() {
        if (isScraping) return;

        isScraping = true;
        scrapedNames = new Set();
        lastListCount = 0;

        document.getElementById('scraper-start').disabled = true;
        document.getElementById('scraper-start').classList.add('active');
        document.getElementById('scraper-stop').disabled = false;

        updateStatus('Scraping...');
        
        scrapeAll();
        updateStats();

        if (settings.autoScroll) {
            autoScrollInterval = setInterval(autoScrollAndScrape, settings.scrollDelay);
        }
    }

    function stopScraping() {
        isScraping = false;

        if (autoScrollInterval) {
            clearInterval(autoScrollInterval);
            autoScrollInterval = null;
        }

        document.getElementById('scraper-start').disabled = false;
        document.getElementById('scraper-start').classList.remove('active');
        document.getElementById('scraper-stop').disabled = true;

        const passed = collectedLeads.filter(l => l.passedFilter).length;
        updateStatus(`Stopped - ${passed} leads collected`);

        if (settings.autoSend && passed > 0) {
            setTimeout(() => sendToWebhook(), 500);
        }
    }

    function scrapeAll() {
        const listLeads = extractFromListView();
        const detailLeads = extractFromDetailView();

        let newCount = 0;
        
        listLeads.forEach(lead => {
            if (!collectedLeads.find(l => l.name === lead.name)) {
                collectedLeads.push(lead);
                newCount++;
            }
        });
        
        detailLeads.forEach(lead => {
            if (!collectedLeads.find(l => l.name === lead.name)) {
                collectedLeads.push(lead);
                newCount++;
            }
        });

        if (newCount > 0) {
            updateStatus(`Found ${newCount} new leads`);
        }

        updateStats();
        return newCount;
    }

    function autoScrollAndScrape() {
        if (!isScraping) return;

        const feedContainer = document.querySelector('[role="feed"]');
        if (feedContainer) {
            const beforeScroll = feedContainer.scrollHeight;
            feedContainer.scrollTop += 1000;

            setTimeout(() => {
                const newCount = scrapeAll();
                if (feedContainer.scrollHeight > beforeScroll) {
                    updateStatus(`Loading more... (${collectedLeads.length} leads)`);
                } else {
                    updateStatus(`All loaded - ${collectedLeads.length} leads`);
                }
            }, 1500);
        } else {
            scrapeAll();
        }
    }

    function sendToWebhook() {
        const leadsToSend = collectedLeads.filter(l => l.passedFilter && !l.sent);

        if (leadsToSend.length === 0) {
            updateStatus('No new leads to send');
            return;
        }

        GM_xmlhttpRequest({
            method: 'POST',
            url: settings.webhookUrl,
            headers: {
                'Content-Type': 'application/json'
            },
            data: JSON.stringify({ leads: leadsToSend }),
            onload: function(response) {
                if (response.status === 200) {
                    leadsToSend.forEach(l => l.sent = true);
                    updateStats();
                    updateStatus(`Sent ${leadsToSend.length} leads to webhook`);
                } else {
                    updateStatus('Error: ' + response.status);
                }
            },
            onerror: function(error) {
                updateStatus('Webhook error');
            }
        });
    }

    function exportData() {
        const data = {
            exportedAt: new Date().toISOString(),
            totalCollected: collectedLeads.length,
            totalPassed: collectedLeads.filter(l => l.passedFilter).length,
            leads: collectedLeads
        };

        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `google-maps-leads-${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        updateStatus('Exported ' + collectedLeads.length + ' leads');
    }

    function init() {
        loadSettings();
        createUI();
        
        setTimeout(() => {
            const initialLeads = extractFromListView();
            if (initialLeads.length > 0) {
                collectedLeads.push(...initialLeads);
                updateStats();
                updateStatus(`${initialLeads.length} leads found - Click Start`);
            } else {
                updateStatus('No results - scroll to load');
            }
        }, 3000);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();