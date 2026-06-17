// App State
let allReleases = [];
let filteredReleases = [];
let selectedNote = null;
let currentSearch = '';
let currentType = 'all';

// DOM Elements
const refreshBtn = document.getElementById('refresh-btn');
const refreshIcon = document.getElementById('refresh-icon');
const searchInput = document.getElementById('search-input');
const typeFilter = document.getElementById('type-filter');
const releasesList = document.getElementById('releases-list');
const loadingState = document.getElementById('loading-state');
const errorState = document.getElementById('error-state');
const errorMessage = document.getElementById('error-message');
const emptyState = document.getElementById('empty-state');
const retryBtn = document.getElementById('retry-btn');

// Stats Counters
const statTotal = document.getElementById('stat-total');
const statFeature = document.getElementById('stat-feature');
const statAnnouncement = document.getElementById('stat-announcement');
const statIssue = document.getElementById('stat-issue');
const statCards = document.querySelectorAll('.stat-card');

// Twitter Drawer Elements
const twitterDrawer = document.getElementById('twitter-drawer');
const closeDrawer = document.getElementById('close-drawer');
const previewBadge = document.getElementById('preview-badge');
const previewDate = document.getElementById('preview-date');
const previewContent = document.getElementById('preview-content');
const tweetTextarea = document.getElementById('tweet-text');
const charCount = document.getElementById('char-count');
const shareTwitterBtn = document.getElementById('share-twitter-btn');
const resetTweetBtn = document.getElementById('reset-tweet-btn');

// Toast Elements
const toast = document.getElementById('toast');
const toastMessage = document.getElementById('toast-message');

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
    fetchReleases();
    setupEventListeners();
});

// Event Listeners
function setupEventListeners() {
    refreshBtn.addEventListener('click', fetchReleases);
    retryBtn.addEventListener('click', fetchReleases);
    
    searchInput.addEventListener('input', (e) => {
        currentSearch = e.target.value.toLowerCase().trim();
        applyFilters();
    });
    
    typeFilter.addEventListener('change', (e) => {
        currentType = e.target.value;
        applyFilters();
    });
    
    // Quick Stat Filter Clicks
    statCards.forEach(card => {
        card.addEventListener('click', () => {
            const filterValue = card.getAttribute('data-filter');
            typeFilter.value = filterValue;
            currentType = filterValue;
            applyFilters();
            
            // Visual feedback
            statCards.forEach(c => c.style.borderColor = '');
            card.style.borderColor = 'var(--primary)';
        });
    });

    // Twitter Drawer Close
    closeDrawer.addEventListener('click', closeTwitterDrawer);
    
    // Live Char Counter for Twitter Drawer
    tweetTextarea.addEventListener('input', updateCharCounter);
    
    // Tweet Share Button Click
    shareTwitterBtn.addEventListener('click', shareOnTwitter);
    
    // Reset Tweet
    resetTweetBtn.addEventListener('click', () => {
        if (selectedNote) {
            prefillTweet(selectedNote.item, selectedNote.date, selectedNote.link);
        }
    });

    // Close drawer if clicking outside
    document.addEventListener('click', (e) => {
        if (!twitterDrawer.contains(e.target) && 
            !e.target.closest('.note-card') && 
            !e.target.closest('.btn-card-tweet') && 
            twitterDrawer.classList.contains('open')) {
            closeTwitterDrawer();
        }
    });
}

// Fetch Data from Server Feed API
async function fetchReleases() {
    showLoading(true);
    closeTwitterDrawer();
    
    try {
        const response = await fetch('/api/releases');
        const data = await response.json();
        
        if (data.success) {
            allReleases = data.releases;
            applyFilters();
            showToast('Release notes loaded successfully!');
        } else {
            showError(data.error || 'Server failed to process RSS Feed.');
        }
    } catch (err) {
        showError(err.message || 'Network error connecting to Flask API.');
    } finally {
        showLoading(false);
    }
}

// Toggle States
function showLoading(isLoading) {
    if (isLoading) {
        loadingState.classList.remove('hidden');
        releasesList.classList.add('hidden');
        errorState.classList.add('hidden');
        emptyState.classList.add('hidden');
        refreshIcon.classList.add('spinning');
        refreshBtn.disabled = true;
    } else {
        loadingState.classList.add('hidden');
        refreshIcon.classList.remove('spinning');
        refreshBtn.disabled = false;
    }
}

function showError(msg) {
    errorMessage.textContent = msg;
    errorState.classList.remove('hidden');
    releasesList.classList.add('hidden');
    loadingState.classList.add('hidden');
    emptyState.classList.add('hidden');
}

// Filter and Render Logic
function applyFilters() {
    filteredReleases = [];
    
    let totalItems = 0;
    let featCount = 0;
    let announceCount = 0;
    let issueCount = 0;
    
    allReleases.forEach(release => {
        // Filter items in this entry
        const matchedItems = release.items.filter(item => {
            // Count for raw statistics
            if (item.type === 'Feature') featCount++;
            if (item.type === 'Announcement') announceCount++;
            if (item.type === 'Issue') issueCount++;
            totalItems++;
            
            const matchesSearch = item.text.toLowerCase().includes(currentSearch) || 
                                  item.type.toLowerCase().includes(currentSearch) ||
                                  release.date.toLowerCase().includes(currentSearch);
            const matchesType = currentType === 'all' || item.type === currentType;
            
            return matchesSearch && matchesType;
        });
        
        if (matchedItems.length > 0) {
            filteredReleases.push({
                ...release,
                items: matchedItems
            });
        }
    });
    
    // Update Stats counters
    statTotal.textContent = totalItems;
    statFeature.textContent = featCount;
    statAnnouncement.textContent = announceCount;
    statIssue.textContent = issueCount;
    
    renderReleases();
}

// Render release entries to DOM
function renderReleases() {
    releasesList.innerHTML = '';
    
    if (filteredReleases.length === 0) {
        emptyState.classList.remove('hidden');
        releasesList.classList.add('hidden');
        return;
    }
    
    emptyState.classList.add('hidden');
    releasesList.classList.remove('hidden');
    
    filteredReleases.forEach((release, index) => {
        const groupEl = document.createElement('div');
        groupEl.className = 'daily-group';
        groupEl.style.animationDelay = `${index * 0.05}s`;
        
        // Header Date row
        const headerEl = document.createElement('div');
        headerEl.className = 'daily-header';
        
        const dateEl = document.createElement('h3');
        dateEl.className = 'daily-date';
        dateEl.textContent = release.date;
        
        const lineEl = document.createElement('div');
        lineEl.className = 'daily-line';
        
        headerEl.appendChild(dateEl);
        headerEl.appendChild(lineEl);
        groupEl.appendChild(headerEl);
        
        // Grid of note items
        const gridEl = document.createElement('div');
        gridEl.className = 'note-items-grid';
        
        release.items.forEach(item => {
            const cardEl = document.createElement('div');
            cardEl.className = 'note-card';
            
            // Color theme details for categories
            const categoryClass = `badge-${item.type.toLowerCase()}`;
            const themeColor = getThemeColorForType(item.type);
            cardEl.style.setProperty('--card-border-color', themeColor);
            cardEl.style.setProperty('--type-hover-border', adjustColorOpacity(themeColor, 0.4));
            cardEl.style.setProperty('--type-selected-border', themeColor);
            cardEl.style.setProperty('--type-glow-shadow', adjustColorOpacity(themeColor, 0.15));
            
            // Mark selected visual state if active
            if (selectedNote && selectedNote.item.content === item.content && selectedNote.date === release.date) {
                cardEl.classList.add('selected');
            }
            
            // Hover mouse radial glow script
            cardEl.addEventListener('mousemove', (e) => {
                const rect = cardEl.getBoundingClientRect();
                const x = e.clientX - rect.left;
                const y = e.clientY - rect.top;
                cardEl.style.setProperty('--mouse-x', `${x}px`);
                cardEl.style.setProperty('--mouse-y', `${y}px`);
            });
            
            cardEl.innerHTML = `
                <div class="note-header">
                    <span class="badge ${categoryClass}">
                        ${getBadgeIcon(item.type)} ${item.type}
                    </span>
                    <div class="note-actions">
                        <button class="btn-icon btn-card-tweet" title="Share Update on Twitter">
                            <i class="fa-brands fa-x-twitter"></i>
                        </button>
                    </div>
                </div>
                <div class="note-body">
                    ${item.content}
                </div>
                <div class="note-footer">
                    <div class="select-indicator">
                        <i class="fa-solid fa-check"></i>
                    </div>
                </div>
            `;
            
            // Handle Selection Action (Select Card / Compose Tweet)
            const handleSelect = (e) => {
                // Prevent duplicate trigger if clicking inside links or action icons specifically
                if (e.target.tagName === 'A' || e.target.closest('a')) return;
                
                const isTweetBtn = e.target.closest('.btn-card-tweet');
                
                selectNoteItem(item, release.date, release.link, cardEl);
                
                if (isTweetBtn) {
                    e.stopPropagation();
                    // Open Twitter drawer and scroll to it if on mobile
                    openTwitterDrawer();
                } else {
                    // Clicking the card toggles the drawer
                    toggleTwitterDrawer();
                }
            };
            
            cardEl.addEventListener('click', handleSelect);
            gridEl.appendChild(cardEl);
        });
        
        groupEl.appendChild(gridEl);
        releasesList.appendChild(groupEl);
    });
}

// Selected Item state updates
function selectNoteItem(item, date, link, cardElement) {
    selectedNote = { item, date, link };
    
    // Toggle active classes on DOM
    document.querySelectorAll('.note-card').forEach(card => card.classList.remove('selected'));
    cardElement.classList.add('selected');
    
    // Fill Preview Drawer details
    previewBadge.className = `preview-badge badge-${item.type.toLowerCase()}`;
    previewBadge.textContent = item.type;
    previewDate.textContent = date;
    previewContent.textContent = item.text;
    
    prefillTweet(item, date, link);
}

// Prefill Tweet Composer
function prefillTweet(item, date, link) {
    const typeLabel = item.type.toUpperCase();
    
    // Base template
    // "📢 BigQuery FEATURE (June 15, 2026):..."
    const prefix = `📢 BigQuery ${typeLabel} (${date}): `;
    const hashtags = `\n\n#BigQuery #GCP`;
    const linkStr = link ? `\n🔗 ${link}` : '';
    
    // Available length for description
    const totalTemplateLen = prefix.length + hashtags.length + linkStr.length;
    const maxDescLen = 280 - totalTemplateLen;
    
    let cleanText = item.text;
    if (cleanText.length > maxDescLen) {
        cleanText = cleanText.substring(0, maxDescLen - 3) + '...';
    }
    
    const fullTweetText = `${prefix}${cleanText}${linkStr}${hashtags}`;
    
    tweetTextarea.value = fullTweetText;
    updateCharCounter();
}

// Update Char Counter live
function updateCharCounter() {
    const textLen = tweetTextarea.value.length;
    charCount.textContent = textLen;
    
    charCount.className = 'char-count';
    if (textLen >= 260 && textLen < 280) {
        charCount.classList.add('warning');
        shareTwitterBtn.disabled = false;
    } else if (textLen >= 280) {
        charCount.classList.add('danger');
        shareTwitterBtn.disabled = true;
    } else {
        shareTwitterBtn.disabled = false;
    }
}

// Open/Close Drawers
function toggleTwitterDrawer() {
    if (selectedNote) {
        twitterDrawer.classList.toggle('open');
    }
}

function openTwitterDrawer() {
    if (selectedNote) {
        twitterDrawer.classList.add('open');
    }
}

function closeTwitterDrawer() {
    twitterDrawer.classList.remove('open');
}

// Share on Twitter Action
function shareOnTwitter() {
    const text = tweetTextarea.value;
    const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(twitterUrl, '_blank', 'width=550,height=420,referrerpolicy=no-referrer');
    showToast('Redirected to Twitter Compose!');
}

// Toast System
function showToast(message) {
    toastMessage.textContent = message;
    toast.classList.remove('hidden');
    
    setTimeout(() => {
        toast.classList.add('hidden');
    }, 3500);
}

// Helper Color Coding Functions
function getThemeColorForType(type) {
    switch(type) {
        case 'Feature': return 'var(--color-feature)';
        case 'Announcement': return 'var(--color-announcement)';
        case 'Issue': return 'var(--color-issue)';
        case 'Change': return 'var(--color-change)';
        case 'Deprecation': return 'var(--color-deprecation)';
        default: return 'var(--color-update)';
    }
}

function getBadgeIcon(type) {
    switch(type) {
        case 'Feature': return '<i class="fa-solid fa-wand-magic-sparkles"></i>';
        case 'Announcement': return '<i class="fa-solid fa-bullhorn"></i>';
        case 'Issue': return '<i class="fa-solid fa-triangle-exclamation"></i>';
        case 'Change': return '<i class="fa-solid fa-shuffle"></i>';
        case 'Deprecation': return '<i class="fa-solid fa-ban"></i>';
        default: return '<i class="fa-solid fa-rotate"></i>';
    }
}

// RGB Opacity modifier for glow shadow custom css properties
function adjustColorOpacity(cssVar, opacity) {
    // Return CSS color modification
    if (cssVar.includes('feature')) return `rgba(16, 185, 129, ${opacity})`;
    if (cssVar.includes('announcement')) return `rgba(59, 130, 246, ${opacity})`;
    if (cssVar.includes('issue')) return `rgba(245, 158, 11, ${opacity})`;
    if (cssVar.includes('change')) return `rgba(139, 92, 246, ${opacity})`;
    if (cssVar.includes('deprecation')) return `rgba(239, 68, 68, ${opacity})`;
    return `rgba(100, 116, 139, ${opacity})`;
}
