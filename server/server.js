const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;
const DATA_FILE = path.join(__dirname, '..', 'data', 'leads.json');

app.use(cors());
app.use(express.json());

if (!fs.existsSync(path.dirname(DATA_FILE))) {
    fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
}

if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify({ leads: [], lastUpdated: null }, null, 2));
}

app.get('/api/leads', (req, res) => {
    try {
        const data = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
        res.json(data);
    } catch (error) {
        res.json({ leads: [], lastUpdated: null });
    }
});

app.post('/api/leads', (req, res) => {
    try {
        const newLead = {
            id: Date.now().toString(),
            timestamp: new Date().toISOString(),
            ...req.body
        };

        let data = { leads: [], lastUpdated: null };
        if (fs.existsSync(DATA_FILE)) {
            data = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
        }

        const existingIndex = data.leads.findIndex(l => l.googleMapsUrl === newLead.googleMapsUrl);
        if (existingIndex >= 0) {
            data.leads[existingIndex] = { ...data.leads[existingIndex], ...newLead };
        } else {
            data.leads.push(newLead);
        }

        data.lastUpdated = new Date().toISOString();

        fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));

        res.json({ success: true, lead: newLead });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

app.post('/api/leads/batch', (req, res) => {
    try {
        const { leads } = req.body;
        if (!Array.isArray(leads)) {
            return res.status(400).json({ success: false, error: 'leads must be an array' });
        }

        let data = { leads: [], lastUpdated: null };
        if (fs.existsSync(DATA_FILE)) {
            data = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
        }

        leads.forEach(newLead => {
            const leadWithMeta = {
                id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
                timestamp: new Date().toISOString(),
                ...newLead
            };

            const existingIndex = data.leads.findIndex(l => l.googleMapsUrl === newLead.googleMapsUrl);
            if (existingIndex >= 0) {
                data.leads[existingIndex] = { ...data.leads[existingIndex], ...leadWithMeta };
            } else {
                data.leads.push(leadWithMeta);
            }
        });

        data.lastUpdated = new Date().toISOString();
        fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));

        res.json({ success: true, count: leads.length });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

app.delete('/api/leads/:id', (req, res) => {
    try {
        const { id } = req.params;
        let data = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
        data.leads = data.leads.filter(l => l.id !== id);
        data.lastUpdated = new Date().toISOString();
        fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

app.delete('/api/leads', (req, res) => {
    try {
        fs.writeFileSync(DATA_FILE, JSON.stringify({ leads: [], lastUpdated: new Date().toISOString() }, null, 2));
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

app.get('/api/stats', (req, res) => {
    try {
        const data = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
        const stats = {
            total: data.leads.length,
            withWebsite: data.leads.filter(l => l.website && l.website !== 'NO WEBSITE').length,
            withoutWebsite: data.leads.filter(l => !l.website || l.website === 'NO WEBSITE').length,
            byCategory: {},
            lastUpdated: data.lastUpdated
        };

        data.leads.forEach(lead => {
            const cat = lead.category || 'Uncategorized';
            stats.byCategory[cat] = (stats.byCategory[cat] || 0) + 1;
        });

        res.json(stats);
    } catch (error) {
        res.json({ total: 0, withWebsite: 0, withoutWebsite: 0, byCategory: {}, lastUpdated: null });
    }
});

app.use(express.static(path.join(__dirname, '..', 'dashboard')));

app.listen(PORT, () => {
    console.log(`
╔══════════════════════════════════════════════════════════════╗
║                    LEADS DASHBOARD                           ║
║                    ─────────────────                          ║
║  Server running at: http://localhost:${PORT}                    ║
║  Dashboard:         http://localhost:${PORT}                     ║
║  API Endpoint:     http://localhost:${PORT}/api/leads            ║
║                                                              ║
║  Configure your browser script webhook to:                    ║
║  http://localhost:${PORT}/api/leads/batch                        ║
╚══════════════════════════════════════════════════════════════╝
    `);
});