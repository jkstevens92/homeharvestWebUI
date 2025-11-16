// HomeHarvest Web UI JavaScript

document.addEventListener('DOMContentLoaded', function() {
    const searchForm = document.getElementById('searchForm');
    const searchBtn = document.getElementById('searchBtn');
    const resultsContainer = document.getElementById('resultsContainer');
    const propertiesList = document.getElementById('propertiesList');
    const resultsCount = document.getElementById('resultsCount');
    const resultsTitle = document.getElementById('resultsTitle');
    const errorMessage = document.getElementById('errorMessage');

    // Handle search type toggle
    const searchTypeRadios = document.querySelectorAll('input[name="searchType"]');
    const zipCodeGroup = document.getElementById('zipCodeGroup');
    const stateGroup = document.getElementById('stateGroup');
    const zipCodeInput = document.getElementById('zipCode');
    const stateSelect = document.getElementById('state');

    searchTypeRadios.forEach(radio => {
        radio.addEventListener('change', function() {
            if (this.value === 'zip') {
                zipCodeGroup.style.display = 'block';
                stateGroup.style.display = 'none';
                zipCodeInput.required = true;
                stateSelect.required = false;
            } else {
                zipCodeGroup.style.display = 'none';
                stateGroup.style.display = 'block';
                zipCodeInput.required = false;
                stateSelect.required = true;
            }
        });
    });

    searchForm.addEventListener('submit', async function(e) {
        e.preventDefault();
        
        const searchType = document.querySelector('input[name="searchType"]:checked').value;
        const zipCode = document.getElementById('zipCode').value.trim();
        const state = document.getElementById('state').value;
        const listingTypeCheckboxes = document.querySelectorAll('input[name="listingType"]:checked');
        const pastDays = parseInt(document.getElementById('pastDays').value);

        // Validate based on search type
        if (searchType === 'zip') {
            if (!zipCode || zipCode.length < 5) {
                showError('Please enter a valid ZIP code');
                return;
            }
        } else {
            if (!state) {
                showError('Please select a state');
                return;
            }
        }

        // Validate at least one listing type is selected
        if (listingTypeCheckboxes.length === 0) {
            showError('Please select at least one listing type');
            return;
        }

        const listingTypes = Array.from(listingTypeCheckboxes).map(cb => cb.value);

        // Show loading state
        setLoading(true, searchType === 'state');
        hideError();
        hideResults();

        try {
            const response = await fetch('/api/search', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    zip_code: searchType === 'zip' ? zipCode : null,
                    state: searchType === 'state' ? state : null,
                    listing_types: listingTypes,
                    past_days: pastDays
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.detail || 'An error occurred while searching');
            }

            if (data.success) {
                displayResults(data);
            } else {
                showError(data.message || 'No results found');
            }
        } catch (error) {
            console.error('Search error:', error);
            showError(error.message || 'Failed to search properties. Please try again.');
        } finally {
            setLoading(false);
        }
    });

    function setLoading(loading, isStateSearch = false) {
        const btnText = searchBtn.querySelector('.btn-text');
        const btnLoader = searchBtn.querySelector('.btn-loader');
        
        if (loading) {
            btnText.style.display = 'none';
            btnLoader.style.display = 'flex';
            searchBtn.disabled = true;
            // Update loader text for state searches
            if (isStateSearch) {
                const loaderTextSpan = btnLoader.querySelector('.loader-text');
                if (loaderTextSpan) {
                    loaderTextSpan.textContent = 'Searching all ZIP codes... This may take several minutes.';
                }
            }
        } else {
            btnText.style.display = 'block';
            btnLoader.style.display = 'none';
            searchBtn.disabled = false;
            // Reset loader text
            const loaderTextSpan = btnLoader.querySelector('.loader-text');
            if (loaderTextSpan) {
                loaderTextSpan.textContent = 'Searching...';
            }
        }
    }

    function showError(message) {
        errorMessage.textContent = message;
        errorMessage.style.display = 'block';
        resultsContainer.style.display = 'block';
    }

    function hideError() {
        errorMessage.style.display = 'none';
    }

    function hideResults() {
        resultsContainer.style.display = 'none';
    }

    function displayResults(data) {
        resultsCount.textContent = data.total_count;
        
        // Build title based on listing types
        const typeNames = data.results.map(r => {
            return r.listing_type === 'sold' ? 'Recently Purchased' : 'For Sale';
        });
        resultsTitle.textContent = typeNames.length > 1 
            ? 'Property Search Results' 
            : typeNames[0] + ' Properties';
        
        // Display stats
        displayStats(data.results);
        
        // Display properties
        if (data.total_count === 0) {
            propertiesList.innerHTML = `
                <div class="empty-state">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <p>No properties found matching your criteria.</p>
                </div>
            `;
        } else {
            // Group properties by listing type
            let allProperties = [];
            data.results.forEach(result => {
                result.properties.forEach(property => {
                    property._listingType = result.listing_type;
                    allProperties.push(property);
                });
            });
            propertiesList.innerHTML = allProperties.map(property => createPropertyCard(property)).join('');
        }
        
        resultsContainer.style.display = 'block';
        
        // Scroll to results
        resultsContainer.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    function displayStats(results) {
        const statsContainer = document.getElementById('statsContainer');
        
        if (results.length === 0) {
            statsContainer.innerHTML = '';
            return;
        }

        // If we have both types, show comparison
        if (results.length === 2) {
            statsContainer.innerHTML = createComparisonStats(results);
        } else {
            // Show single stats
            statsContainer.innerHTML = createSingleStats(results[0]);
        }
    }

    function createSingleStats(result) {
        const stats = result.stats;
        const typeName = result.listing_type === 'sold' ? 'Recently Purchased' : 'For Sale';
        
        if (stats.count === 0) {
            return `<div class="stats-section">
                <h3>${typeName} Statistics</h3>
                <p class="no-stats">No properties with pricing data available.</p>
            </div>`;
        }

        return `
            <div class="stats-section">
                <h3>${typeName} Statistics</h3>
                <div class="stats-grid">
                    <div class="stat-card">
                        <div class="stat-label">Average Price</div>
                        <div class="stat-value">${formatPrice(stats.average_price)}</div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-label">Median Price</div>
                        <div class="stat-value">${formatPrice(stats.median_price)}</div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-label">Total Value</div>
                        <div class="stat-value">${formatPrice(stats.total_value)}</div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-label">Properties</div>
                        <div class="stat-value">${stats.count}</div>
                    </div>
                </div>
            </div>
        `;
    }

    function createComparisonStats(results) {
        const forSaleResult = results.find(r => r.listing_type === 'for_sale');
        const soldResult = results.find(r => r.listing_type === 'sold');
        
        const forSaleStats = forSaleResult ? forSaleResult.stats : null;
        const soldStats = soldResult ? soldResult.stats : null;

        let comparisonHTML = '<div class="stats-section comparison-stats">';
        comparisonHTML += '<h3>Market Comparison</h3>';
        comparisonHTML += '<div class="comparison-grid">';

        // For Sale column
        comparisonHTML += '<div class="comparison-column">';
        comparisonHTML += '<h4 class="comparison-title for-sale">For Sale</h4>';
        if (forSaleStats && forSaleStats.count > 0) {
            comparisonHTML += `
                <div class="stat-item">
                    <span class="stat-label-small">Average:</span>
                    <span class="stat-value-small">${formatPrice(forSaleStats.average_price)}</span>
                </div>
                <div class="stat-item">
                    <span class="stat-label-small">Median:</span>
                    <span class="stat-value-small">${formatPrice(forSaleStats.median_price)}</span>
                </div>
                <div class="stat-item">
                    <span class="stat-label-small">Total Value:</span>
                    <span class="stat-value-small">${formatPrice(forSaleStats.total_value)}</span>
                </div>
                <div class="stat-item">
                    <span class="stat-label-small">Properties:</span>
                    <span class="stat-value-small">${forSaleStats.count}</span>
                </div>
            `;
        } else {
            comparisonHTML += '<p class="no-stats-small">No data available</p>';
        }
        comparisonHTML += '</div>';

        // Recently Purchased column
        comparisonHTML += '<div class="comparison-column">';
        comparisonHTML += '<h4 class="comparison-title sold">Recently Purchased</h4>';
        if (soldStats && soldStats.count > 0) {
            comparisonHTML += `
                <div class="stat-item">
                    <span class="stat-label-small">Average:</span>
                    <span class="stat-value-small">${formatPrice(soldStats.average_price)}</span>
                </div>
                <div class="stat-item">
                    <span class="stat-label-small">Median:</span>
                    <span class="stat-value-small">${formatPrice(soldStats.median_price)}</span>
                </div>
                <div class="stat-item">
                    <span class="stat-label-small">Total Value:</span>
                    <span class="stat-value-small">${formatPrice(soldStats.total_value)}</span>
                </div>
                <div class="stat-item">
                    <span class="stat-label-small">Properties:</span>
                    <span class="stat-value-small">${soldStats.count}</span>
                </div>
            `;
        } else {
            comparisonHTML += '<p class="no-stats-small">No data available</p>';
        }
        comparisonHTML += '</div>';

        // Difference column (if both have data)
        if (forSaleStats && soldStats && forSaleStats.count > 0 && soldStats.count > 0) {
            comparisonHTML += '<div class="comparison-column">';
            comparisonHTML += '<h4 class="comparison-title difference">Difference</h4>';
            
            const avgDiff = forSaleStats.average_price - soldStats.average_price;
            const medianDiff = forSaleStats.median_price - soldStats.median_price;
            const totalDiff = forSaleStats.total_value - soldStats.total_value;
            
            comparisonHTML += `
                <div class="stat-item">
                    <span class="stat-label-small">Avg Diff:</span>
                    <span class="stat-value-small ${avgDiff >= 0 ? 'positive' : 'negative'}">
                        ${formatPrice(Math.abs(avgDiff))} ${avgDiff >= 0 ? '↑' : '↓'}
                    </span>
                </div>
                <div class="stat-item">
                    <span class="stat-label-small">Median Diff:</span>
                    <span class="stat-value-small ${medianDiff >= 0 ? 'positive' : 'negative'}">
                        ${formatPrice(Math.abs(medianDiff))} ${medianDiff >= 0 ? '↑' : '↓'}
                    </span>
                </div>
                <div class="stat-item">
                    <span class="stat-label-small">Total Diff:</span>
                    <span class="stat-value-small ${totalDiff >= 0 ? 'positive' : 'negative'}">
                        ${formatPrice(Math.abs(totalDiff))} ${totalDiff >= 0 ? '↑' : '↓'}
                    </span>
                </div>
            `;
            comparisonHTML += '</div>';
        }

        comparisonHTML += '</div></div>';
        return comparisonHTML;
    }

    function createPropertyCard(property) {
        const address = property.formatted_address || 
                       `${property.street || ''} ${property.city || ''}, ${property.state || ''} ${property.zip_code || ''}`.trim() ||
                       'Address not available';
        
        const price = property.list_price || property.sold_price || 'Price not available';
        const priceFormatted = typeof price === 'number' ? formatPrice(price) : price;
        
        const beds = property.beds !== null && property.beds !== undefined ? property.beds : 'N/A';
        const baths = property.full_baths !== null && property.full_baths !== undefined ? property.full_baths : 'N/A';
        const sqft = property.sqft !== null && property.sqft !== undefined ? formatNumber(property.sqft) : 'N/A';
        const lotSqft = property.lot_sqft !== null && property.lot_sqft !== undefined ? formatNumber(property.lot_sqft) : 'N/A';
        
        const listDate = property.list_date ? formatDate(property.list_date) : null;
        const soldDate = property.last_sold_date ? formatDate(property.last_sold_date) : null;
        const status = property.status || 'Unknown';
        
        return `
            <div class="property-card">
                <div class="property-header">
                    <div class="property-address">${escapeHtml(address)}</div>
                    <div class="property-city">${escapeHtml(property.city || '')}, ${escapeHtml(property.state || '')} ${escapeHtml(property.zip_code || '')}</div>
                </div>
                
                <div class="property-price">${priceFormatted}</div>
                
                <div class="property-details">
                    <div class="property-detail">
                        <strong>Beds:</strong> ${beds}
                    </div>
                    <div class="property-detail">
                        <strong>Baths:</strong> ${baths}
                    </div>
                    <div class="property-detail">
                        <strong>Sqft:</strong> ${sqft}
                    </div>
                    <div class="property-detail">
                        <strong>Lot:</strong> ${lotSqft} sqft
                    </div>
                </div>
                
                <div class="property-meta">
                    ${property.style ? `<span>${escapeHtml(property.style)}</span>` : ''}
                    ${property.year_built ? `<span>Built ${property.year_built}</span>` : ''}
                    ${listDate ? `<span>Listed: ${listDate}</span>` : ''}
                    ${soldDate ? `<span>Sold: ${soldDate}</span>` : ''}
                    ${property.county ? `<span>${escapeHtml(property.county)}</span>` : ''}
                </div>
                
                ${property.property_url ? `<a href="${escapeHtml(property.property_url)}" target="_blank" class="property-link">View on Realtor.com →</a>` : ''}
            </div>
        `;
    }

    function formatPrice(price) {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD',
            maximumFractionDigits: 0
        }).format(price);
    }

    function formatNumber(num) {
        return new Intl.NumberFormat('en-US').format(num);
    }

    function formatDate(dateString) {
        if (!dateString) return null;
        
        try {
            // Handle different date formats
            let date;
            if (typeof dateString === 'string') {
                // Try parsing ISO format or "YYYY-MM-DD HH:MM:SS" format
                if (dateString.includes('T')) {
                    date = new Date(dateString);
                } else if (dateString.includes(' ')) {
                    date = new Date(dateString.replace(' ', 'T'));
                } else {
                    date = new Date(dateString);
                }
            } else {
                date = dateString;
            }
            
            return new Intl.DateTimeFormat('en-US', {
                year: 'numeric',
                month: 'short',
                day: 'numeric'
            }).format(date);
        } catch (e) {
            return dateString;
        }
    }

    function escapeHtml(text) {
        if (text === null || text === undefined) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
});


