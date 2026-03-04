const express = require('express');
const cors = require('cors');
const path = require('path');
const https = require('https');
const rateLimit = require('express-rate-limit');
const { LRUCache } = require('lru-cache');
const gplay = require('google-play-scraper').default || require('google-play-scraper');

const app = express();
const PORT = process.env.PORT || 3000;

// Rate limiting: 50 requests per 15 minutes per IP
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 50,
    message: { success: false, error: 'Too many requests, please try again later.' }
});

// Serve frontend and apply general middleware
app.use(cors());
app.use(express.static(path.join(__dirname, 'public')));
app.use('/api/', limiter);

// LRU Cache: Store up to 100 queries for 1 hour
const cache = new LRUCache({
    max: 100,
    ttl: 1000 * 60 * 60
});

// Fetch JSON data via HTTPS
const fetchJson = (url) => {
    return new Promise((resolve, reject) => {
        https.get(url, (res) => {
            let data = '';
            res.on('data', chunk => {
                data += chunk;
            });
            res.on('end', () => {
                try {
                    resolve(JSON.parse(data));
                } catch (e) {
                    reject(e);
                }
            });
        }).on('error', err => reject(err));
    });
};

const popularCountries = [
    'us', 'ca', 'nl', 'gb', 'au', 'de', 'fr', 'es', 'it', 'se', 
    'no', 'dk', 'jp', 'cn', 'kr', 'br', 'mx', 'in', 'ru', 'za', 
    'ar', 'ch', 'sg', 'ae', 'nz'
];

app.get('/api/reviews', async (req, res) => {
    try {
        const store = req.query.store || 'apple';
        const requestedCountry = req.query.country || 'us';
        const appId = req.query.appId || (store === 'apple' ? '6499510249' : 'com.whatsapp');

        const cacheKey = `${store}-${appId}-${requestedCountry}`;
        if (cache.has(cacheKey)) {
            console.log(`Serving from cache for ${cacheKey}`);
            return res.json(cache.get(cacheKey));
        }

        const countriesToFetch = requestedCountry === 'all' 
            ? popularCountries 
            : [requestedCountry];

        let allReviews = [];

        if (store === 'google') {
            const fetchPromises = [];
            for (const countryCode of countriesToFetch) {
                // Fetch up to 500 reviews per country from Google
                fetchPromises.push(
                    gplay.reviews({
                        appId: appId,
                        lang: 'en', // default language
                        country: countryCode,
                        sort: 2, // 2 = NEWEST
                        num: 500
                    }).then(result => ({ data: result.data || result, country: countryCode })).catch(err => {
                         console.error(`Error fetching Google Play for ${countryCode}:`, err);
                         return null;
                    })
                );
            }

            const results = await Promise.all(fetchPromises);

            results.forEach(result => {
                if (result && result.data && Array.isArray(result.data)) {
                    result.data.forEach(entry => {
                        allReviews.push({
                            id: entry.id || Math.random().toString(),
                            author: entry.userName || 'Anonymous',
                            rating: parseInt(entry.score || 0, 10),
                            title: entry.title || '', // Play store lacks titles
                            content: entry.text || '',
                            updated: entry.date || new Date().toISOString(),
                            version: entry.version || 'Unknown',
                            country: result.country.toUpperCase()
                        });
                    });
                }
            });
        } else {
            // Apple App Store Logic
            const fetchPromises = [];
            for (const countryCode of countriesToFetch) {
                for (let page = 1; page <= 10; page++) {
                    const url = `https://itunes.apple.com/${countryCode}/rss/customerreviews/page=${page}/id=${appId}/sortby=mostRecent/json`;
                    fetchPromises.push(
                        fetchJson(url).then(data => ({ data, country: countryCode })).catch(err => {
                            console.error(`Error fetching ${countryCode} page ${page}:`, err);
                            return null;
                        })
                    );
                }
            }

            const results = await Promise.all(fetchPromises);
            
            results.forEach(result => {
                if (result && result.data && result.data.feed && result.data.feed.entry) {
                    const countryCode = result.country;
                    const entries = Array.isArray(result.data.feed.entry) ? result.data.feed.entry : [result.data.feed.entry];
                    
                    entries.forEach(entry => {
                        if (entry.author && entry.author.name && entry.author.name.label !== "iTunes Store") {
                            allReviews.push({
                                id: entry.id ? entry.id.label : Math.random().toString(),
                                author: entry.author.name.label,
                                rating: parseInt(entry['im:rating'] ? entry['im:rating'].label : '0', 10),
                                title: entry.title ? entry.title.label : 'No Title',
                                content: entry.content && entry.content.label ? entry.content.label : '',
                                updated: entry.updated ? entry.updated.label : null,
                                version: entry['im:version'] ? entry['im:version'].label : 'Unknown',
                                country: countryCode.toUpperCase()
                            });
                        }
                    });
                }
            });
        }

        // Optional: Remove any duplicates based on ID just in case pagination overlaps
        const uniqueReviewsMap = new Map();
        allReviews.forEach(r => uniqueReviewsMap.set(r.id, r));
        const uniqueReviews = Array.from(uniqueReviewsMap.values());

        const responseData = { success: true, count: uniqueReviews.length, reviews: uniqueReviews };
        cache.set(cacheKey, responseData);
        
        res.json(responseData);
    } catch (err) {
        console.error("Error aggregating reviews:", err);
        res.status(500).json({ success: false, error: 'Failed to fetch reviews' });
    }
});

// Search App Names API
app.get('/api/search', async (req, res) => {
    try {
        const store = req.query.store || 'apple';
        const term = req.query.term || '';
        if (!term || term.length < 2) {
            return res.json({ success: true, results: [] });
        }

        const cacheKey = `search-${store}-${term}`;
        if (cache.has(cacheKey)) {
            return res.json(cache.get(cacheKey));
        }

        let searchResults = [];

        if (store === 'google') {
            const googleResults = await gplay.search({
                term: term,
                num: 10,
                country: 'us',
                lang: 'en'
            });
            
            searchResults = googleResults.map(app => ({
                id: app.appId,
                title: app.title,
                icon: app.icon,
                developer: app.developer
            }));
        } else {
            const appleUrl = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&entity=software&limit=10`;
            const appleData = await fetchJson(appleUrl);
            
            if (appleData && appleData.results) {
                searchResults = appleData.results.map(app => ({
                    id: app.trackId.toString(),
                    title: app.trackName,
                    icon: app.artworkUrl60,
                    developer: app.artistName
                }));
            }
        }

        const responseData = { success: true, term: term, results: searchResults };
        cache.set(cacheKey, responseData);
        res.json(responseData);
    } catch (err) {
        console.error("Error searching apps:", err);
        res.status(500).json({ success: false, error: 'Failed to search apps' });
    }
});

// For local development
if (process.env.NODE_ENV !== 'production') {
    app.listen(PORT, () => {
        console.log(`Server is running beautifully on http://localhost:${PORT}`);
    });
}

// Export for Vercel
module.exports = app;
