document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const reviewsGrid = document.getElementById('reviews-grid');
    const loadingState = document.getElementById('loading-state');
    const errorState = document.getElementById('error-state');
    const emptyState = document.getElementById('empty-state');
    const retryBtn = document.getElementById('retry-btn');
    const refreshBtn = document.getElementById('refresh-btn');
    const storeFilter = document.getElementById('store-filter');
    const ratingFilter = document.getElementById('rating-filter');
    const countryFilter = document.getElementById('country-filter');
    const appIdInput = document.getElementById('app-id-input');
    const searchSuggestions = document.getElementById('search-suggestions');
    const sortOrder = document.getElementById('sort-order');
    const exportBtn = document.getElementById('export-btn');
    
    const totalCountEl = document.getElementById('total-count');
    const averageRatingEl = document.getElementById('average-rating');
    const viewCountEl = document.getElementById('view-count');

    // State
    let allReviews = [];
    let currentFilteredReviews = [];

    // Initialize
    fetchReviews();

    // Event Listeners
    retryBtn.addEventListener('click', fetchReviews);
    refreshBtn.addEventListener('click', fetchReviews);
    
    // Store Filter Logic
    storeFilter.addEventListener('change', () => {
        if (storeFilter.value === 'google') {
            appIdInput.value = 'WhatsApp';
            appIdInput.dataset.appId = 'com.whatsapp';
        } else {
            appIdInput.value = 'WhatsApp';
            appIdInput.dataset.appId = '310633997'; // default iOS whatsapp id
        }
        fetchReviews();
    });
    
    ratingFilter.addEventListener('change', renderReviews);
    sortOrder.addEventListener('change', renderReviews);
    countryFilter.addEventListener('change', fetchReviews);

    // Search Autocomplete Logic
    let searchTimeout;
    appIdInput.addEventListener('input', (e) => {
        clearTimeout(searchTimeout);
        const term = e.target.value.trim();
        
        if (term.length < 2) {
            searchSuggestions.classList.add('hidden');
            return;
        }
        
        // Clear stored ID when user starts typing a new query
        delete appIdInput.dataset.appId;
        
        searchTimeout = setTimeout(() => {
            fetchSearchSuggestions(term, storeFilter.value);
        }, 400); // 400ms debounce
    });

    // Hide suggestions when clicking outside
    document.addEventListener('click', (e) => {
        if (!appIdInput.contains(e.target) && !searchSuggestions.contains(e.target)) {
            searchSuggestions.classList.add('hidden');
        }
    });

    async function fetchSearchSuggestions(term, store) {
        try {
            const response = await fetch(`/api/search?store=${store}&term=${encodeURIComponent(term)}`);
            const data = await response.json();
            
            if (data.success && data.results.length > 0) {
                renderSuggestions(data.results);
            } else {
                searchSuggestions.classList.add('hidden');
            }
        } catch (error) {
            console.error("Search failed:", error);
            searchSuggestions.classList.add('hidden');
        }
    }

    function renderSuggestions(results) {
        searchSuggestions.innerHTML = '';
        results.forEach(app => {
            const item = document.createElement('div');
            item.className = 'suggestion-item';
            
            // Adding referrerPolicy="no-referrer" works around Google CDN blocking our search images
            item.innerHTML = `
                <img src="${app.icon || 'default-icon.png'}" class="suggestion-icon" alt="${escapeHtml(app.title)}" referrerpolicy="no-referrer">
                <span class="suggestion-title">${escapeHtml(app.title)}</span>
            `;
            
            item.addEventListener('click', () => {
                appIdInput.value = app.title; // Show title visually
                appIdInput.dataset.appId = app.id; // Store ID for fetching
                searchSuggestions.classList.add('hidden');
                fetchReviews(); // Trigger review fetch
            });
            
            searchSuggestions.appendChild(item);
        });
        searchSuggestions.classList.remove('hidden');
    }
    exportBtn.addEventListener('click', exportToCSV);
    appIdInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') fetchReviews();
    });

    // Fetch Data
    async function fetchReviews() {
        showLoading();
        try {
            const store = storeFilter ? storeFilter.value : 'apple';
            const country = countryFilter ? countryFilter.value : 'all';
            
            // Use stored ID if available, fallback to input value
            let appId = '6499510249';
            if (appIdInput) {
                appId = appIdInput.dataset.appId || appIdInput.value.trim();
            }
            
            const response = await fetch(`/api/reviews?store=${store}&country=${country}&appId=${appId}`);
            const data = await response.json();
            
            if (data.success) {
                allReviews = data.reviews;
                updateStats();
                renderReviews();
            } else {
                showError();
            }
        } catch (err) {
            console.error('Failed to fetch:', err);
            showError();
        }
    }

    // Render Reviews
    function renderReviews() {
        if (!allReviews.length) {
            showEmpty();
            return;
        }

        // 1. Filter
        const filterVal = ratingFilter.value;
        let filtered = allReviews;
        
        if (filterVal !== 'all') {
            const ratingNum = parseInt(filterVal, 10);
            filtered = allReviews.filter(r => r.rating === ratingNum);
        }

        // 2. Sort
        const sortVal = sortOrder.value;
        filtered.sort((a, b) => {
            const dateA = new Date(a.updated).getTime();
            const dateB = new Date(b.updated).getTime();
            
            // "soonest to oldest" -> Newest first -> Descending date
            if (sortVal === 'newest') {
                return dateB - dateA;
            } else {
                return dateA - dateB;
            }
        });

        // 3. Update view count
        viewCountEl.textContent = filtered.length;
        currentFilteredReviews = filtered;

        // 4. Render DOM
        if (filtered.length === 0) {
            showEmpty();
            return;
        }

        reviewsGrid.innerHTML = '';
        const fragment = document.createDocumentFragment();

        filtered.forEach((review, index) => {
            const card = document.createElement('div');
            card.className = 'review-card';
            // Stagger animation delay slightly
            card.style.animationDelay = `${(index % 10) * 0.05}s`;

            // Format date
            const dateStr = new Date(review.updated).toLocaleDateString(undefined, {
                year: 'numeric', month: 'short', day: 'numeric'
            });

            // Stars HTML
            let starsHtml = '';
            for (let i = 1; i <= 5; i++) {
                starsHtml += `<span class="star ${i <= review.rating ? 'filled' : ''}">★</span>`;
            }

            card.innerHTML = `
                <div class="review-header">
                    <div class="stars">${starsHtml}</div>
                    <span class="review-date">${dateStr}</span>
                </div>
                ${review.title ? `<h3 class="review-title">${escapeHtml(review.title)}</h3>` : ''}
                <div class="review-content">${escapeHtml(review.content)}</div>
                <div class="review-footer">
                    <span class="review-author">${escapeHtml(review.author)}</span>
                    <span class="review-version">v${escapeHtml(review.version)} • ${escapeHtml(review.country)}</span>
                </div>
            `;
            fragment.appendChild(card);
        });

        reviewsGrid.appendChild(fragment);
        showGrid();
    }

    function updateStats() {
        totalCountEl.textContent = allReviews.length;
        
        if (allReviews.length > 0) {
            const sum = allReviews.reduce((acc, curr) => acc + curr.rating, 0);
            const avg = (sum / allReviews.length).toFixed(1);
            averageRatingEl.textContent = `${avg} ★`;
        } else {
            averageRatingEl.textContent = '-';
        }
    }

    // UI State Management
    function showLoading() {
        loadingState.classList.remove('hidden');
        errorState.classList.add('hidden');
        emptyState.classList.add('hidden');
        reviewsGrid.classList.add('hidden');
        
        totalCountEl.textContent = '...';
        averageRatingEl.textContent = '...';
        viewCountEl.textContent = '...';
    }

    function showGrid() {
        loadingState.classList.add('hidden');
        errorState.classList.add('hidden');
        emptyState.classList.add('hidden');
        reviewsGrid.classList.remove('hidden');
    }

    function showError() {
        loadingState.classList.add('hidden');
        errorState.classList.remove('hidden');
        emptyState.classList.add('hidden');
        reviewsGrid.classList.add('hidden');
    }

    function showEmpty() {
        loadingState.classList.add('hidden');
        errorState.classList.add('hidden');
        emptyState.classList.remove('hidden');
        reviewsGrid.classList.add('hidden');
    }

    // Export CSV
    function exportToCSV() {
        if (!currentFilteredReviews || currentFilteredReviews.length === 0) return;

        const csvRows = [];
        // Headers according to requested spec
        csvRows.push(['Description', 'Stars', 'Date', 'Version']);

        currentFilteredReviews.forEach(review => {
            const content = review.content.replace(/"/g, '""');
            const stars = review.rating;
            const dateStr = new Date(review.updated).toLocaleDateString(undefined, {
                year: 'numeric', month: '2-digit', day: '2-digit'
            });
            const version = review.version;
            
            csvRows.push([`"${content}"`, stars, `"${dateStr}"`, `"${version}"`]);
        });

        const csvString = csvRows.map(row => row.join(',')).join('\n');
        const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        const appId = appIdInput ? appIdInput.value.trim() : 'reviews';
        link.setAttribute('download', `itunes-reviews-${appId}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }

    // Utils
    function escapeHtml(unsafe) {
        if (!unsafe) return '';
        return unsafe
             .replace(/&/g, "&amp;")
             .replace(/</g, "&lt;")
             .replace(/>/g, "&gt;")
             .replace(/"/g, "&quot;")
             .replace(/'/g, "&#039;");
    }
});
