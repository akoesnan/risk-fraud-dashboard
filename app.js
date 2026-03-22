/**
 * Indonesia Power Plants — Interactive Map Application
 * Builds a Leaflet.js map with all power plants, color-coded by fuel type,
 * with filtering, search, stats, and clustering.
 */

(function () {
    'use strict';

    // ===================== CONFIG =====================
    const FUEL_COLORS = {
        coal: '#ef4444',
        gas: '#f59e0b',
        hydro: '#3b82f6',
        geothermal: '#10b981',
        solar: '#facc15',
        wind: '#06b6d4',
        diesel: '#f97316',
        oil: '#d97706',
        biomass: '#a855f7',
        biogas: '#c084fc',
        waste: '#6b7280',
        waste_heat: '#9ca3af',
        nuclear: '#dc2626',
        'diesel and gas': '#fb923c',
        unknown: '#475569',
    };

    const FUEL_LABELS = {
        coal: 'Coal',
        gas: 'Gas',
        hydro: 'Hydro',
        geothermal: 'Geothermal',
        solar: 'Solar',
        wind: 'Wind',
        diesel: 'Diesel',
        oil: 'Oil',
        biomass: 'Biomass',
        biogas: 'Biogas',
        waste: 'Waste',
        waste_heat: 'Waste Heat',
        nuclear: 'Nuclear',
        'diesel and gas': 'Diesel & Gas',
        unknown: 'Unknown',
    };

    const INDONESIA_CENTER = [-2.5, 118];
    const INDONESIA_ZOOM = 5;

    // ===================== STATE =====================
    let allPlants = [];
    let filteredPlants = [];
    let activeFilters = new Set();
    let map, markerClusterGroup;
    let markers = [];

    // ===================== INIT =====================
    document.addEventListener('DOMContentLoaded', init);

    async function init() {
        showLoading();
        initMap();
        initSidebarToggle();
        initSearch();
        initFilterActions();

        try {
            const resp = await fetch('power_plants.json');
            if (!resp.ok) throw new Error('Failed to load data');
            const data = await resp.json();
            allPlants = data.plants || [];

            // Initialize all filters as active
            const fuelTypes = [...new Set(allPlants.map(p => p.fuel))];
            fuelTypes.forEach(f => activeFilters.add(f));

            buildFilters(fuelTypes);
            buildLegend(fuelTypes);
            buildStats(data.metadata);
            updateHeaderStats(data.metadata);
            applyFilters();
        } catch (err) {
            console.error('Error loading data:', err);
        }

        hideLoading();
    }

    // ===================== MAP =====================
    function initMap() {
        map = L.map('map', {
            center: INDONESIA_CENTER,
            zoom: INDONESIA_ZOOM,
            zoomControl: true,
            attributionControl: true,
            maxBounds: [[-15, 90], [10, 145]],
            minZoom: 4,
        });

        // CartoDB Dark Matter tile layer
        L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> | <a href="https://carto.com/">CARTO</a>',
            subdomains: 'abcd',
            maxZoom: 18,
        }).addTo(map);

        markerClusterGroup = L.markerClusterGroup({
            maxClusterRadius: 45,
            spiderfyOnMaxZoom: true,
            showCoverageOnHover: false,
            zoomToBoundsOnClick: true,
            iconCreateFunction: function (cluster) {
                const children = cluster.getAllChildMarkers();
                const count = children.length;

                // Count fuel types to find the dominant one
                const fuelCounts = {};
                children.forEach(m => {
                    if (m._plantData) {
                        const fuel = m._plantData.fuel || 'unknown';
                        fuelCounts[fuel] = (fuelCounts[fuel] || 0) + 1;
                    }
                });

                // Find the dominant fuel type
                let dominantFuel = 'unknown';
                let maxCount = 0;
                for (const [fuel, c] of Object.entries(fuelCounts)) {
                    if (c > maxCount) {
                        maxCount = c;
                        dominantFuel = fuel;
                    }
                }

                const color = FUEL_COLORS[dominantFuel] || FUEL_COLORS.unknown;

                // Scale icon size by count
                let iconSize = 36;
                if (count >= 50) iconSize = 44;
                else if (count >= 20) iconSize = 40;

                const innerSize = iconSize - 8;

                return L.divIcon({
                    html: `<div style="
                        width:${innerSize}px;
                        height:${innerSize}px;
                        line-height:${innerSize}px;
                        text-align:center;
                        border-radius:50%;
                        background:${color};
                        color:#fff;
                        font-family:'Inter',sans-serif;
                        font-weight:700;
                        font-size:${count >= 100 ? 11 : 12}px;
                        box-shadow: 0 0 8px ${color}80;
                    ">${count}</div>`,
                    className: 'marker-cluster-dynamic',
                    iconSize: L.point(iconSize, iconSize),
                });
            },
        });
        map.addLayer(markerClusterGroup);
    }

    function createMarker(plant) {
        const color = FUEL_COLORS[plant.fuel] || FUEL_COLORS.unknown;
        const radius = getMarkerRadius(plant.output_mw);

        const marker = L.circleMarker([plant.lat, plant.lng], {
            radius: radius,
            fillColor: color,
            color: color,
            weight: 1.5,
            opacity: 0.9,
            fillOpacity: 0.7,
        });

        marker.bindPopup(createPopupContent(plant), {
            maxWidth: 280,
            className: 'dark-popup',
        });

        marker._plantData = plant;
        return marker;
    }

    function getMarkerRadius(mw) {
        if (!mw || mw <= 0) return 5;
        if (mw < 10) return 5;
        if (mw < 50) return 6;
        if (mw < 100) return 7;
        if (mw < 500) return 9;
        if (mw < 1000) return 11;
        if (mw < 2000) return 13;
        return 15;
    }

    function createPopupContent(plant) {
        const color = FUEL_COLORS[plant.fuel] || FUEL_COLORS.unknown;
        const fuelLabel = FUEL_LABELS[plant.fuel] || plant.fuel || 'Unknown';
        const mwDisplay = plant.output_mw ? `${formatNumber(plant.output_mw)} MW` : 'N/A';

        let linksHtml = '';
        if (plant.osm_id) {
            const osmUrl = `https://www.openstreetmap.org/${plant.osm_type}/${Math.abs(plant.osm_id)}`;
            linksHtml += `<a href="${osmUrl}" target="_blank" class="popup-link">View on OSM ↗</a>`;
        }
        if (plant.wikidata) {
            linksHtml += `<a href="https://www.wikidata.org/wiki/${plant.wikidata}" target="_blank" class="popup-link">Wikidata ↗</a>`;
        }

        return `
            <div class="popup-content">
                <div class="popup-header">
                    <span class="popup-dot" style="background:${color}"></span>
                    <span class="popup-name">${escapeHtml(plant.name)}</span>
                </div>
                <div class="popup-details">
                    <div class="popup-row">
                        <span class="popup-row-label">Capacity</span>
                        <span class="popup-mw">${mwDisplay}</span>
                    </div>
                    <div class="popup-row">
                        <span class="popup-row-label">Fuel Type</span>
                        <span class="popup-row-value">${fuelLabel}</span>
                    </div>
                    ${plant.operator ? `
                    <div class="popup-row">
                        <span class="popup-row-label">Operator</span>
                        <span class="popup-row-value" style="text-transform:none">${escapeHtml(plant.operator)}</span>
                    </div>` : ''}
                    <div class="popup-row">
                        <span class="popup-row-label">Location</span>
                        <span class="popup-row-value" style="text-transform:none; font-size:11px">${plant.lat.toFixed(4)}, ${plant.lng.toFixed(4)}</span>
                    </div>
                </div>
                ${linksHtml ? `<div class="popup-links">${linksHtml}</div>` : ''}
            </div>
        `;
    }

    // ===================== FILTERS =====================
    function buildFilters(fuelTypes) {
        const container = document.getElementById('filter-list');
        container.innerHTML = '';

        // Sort fuelTypes by total MW descending
        const fuelMW = {};
        const fuelCounts = {};
        allPlants.forEach(p => {
            fuelCounts[p.fuel] = (fuelCounts[p.fuel] || 0) + 1;
            fuelMW[p.fuel] = (fuelMW[p.fuel] || 0) + (p.output_mw || 0);
        });

        fuelTypes.sort((a, b) => (fuelMW[b] || 0) - (fuelMW[a] || 0));

        fuelTypes.forEach(fuel => {
            const color = FUEL_COLORS[fuel] || FUEL_COLORS.unknown;
            const label = FUEL_LABELS[fuel] || fuel;
            const count = fuelCounts[fuel] || 0;
            const mw = fuelMW[fuel] || 0;
            const isActive = activeFilters.has(fuel);

            const item = document.createElement('div');
            item.className = `filter-item${isActive ? ' active' : ''}`;
            item.dataset.fuel = fuel;
            item.innerHTML = `
                <div class="filter-checkbox" style="background:${isActive ? color : 'transparent'}"></div>
                <span class="filter-color" style="background:${color}"></span>
                <span class="filter-label">${label}</span>
                <span class="filter-count">${count}</span>
                <span class="filter-mw">${formatNumber(Math.round(mw))} MW</span>
            `;

            item.addEventListener('click', () => {
                if (activeFilters.has(fuel)) {
                    activeFilters.delete(fuel);
                    item.classList.remove('active');
                    item.querySelector('.filter-checkbox').style.background = 'transparent';
                } else {
                    activeFilters.add(fuel);
                    item.classList.add('active');
                    item.querySelector('.filter-checkbox').style.background = color;
                }
                applyFilters();
            });

            container.appendChild(item);
        });
    }

    function initFilterActions() {
        document.getElementById('filter-all').addEventListener('click', () => {
            allPlants.forEach(p => activeFilters.add(p.fuel));
            document.querySelectorAll('.filter-item').forEach(el => {
                el.classList.add('active');
                const fuel = el.dataset.fuel;
                const color = FUEL_COLORS[fuel] || FUEL_COLORS.unknown;
                el.querySelector('.filter-checkbox').style.background = color;
            });
            applyFilters();
        });

        document.getElementById('filter-none').addEventListener('click', () => {
            activeFilters.clear();
            document.querySelectorAll('.filter-item').forEach(el => {
                el.classList.remove('active');
                el.querySelector('.filter-checkbox').style.background = 'transparent';
            });
            applyFilters();
        });
    }

    function applyFilters() {
        const searchTerm = (document.getElementById('search-input').value || '').toLowerCase().trim();

        filteredPlants = allPlants.filter(p => {
            if (!activeFilters.has(p.fuel)) return false;
            if (searchTerm) {
                const nameMatch = (p.name || '').toLowerCase().includes(searchTerm);
                const operatorMatch = (p.operator || '').toLowerCase().includes(searchTerm);
                const fuelMatch = (p.fuel || '').toLowerCase().includes(searchTerm);
                if (!nameMatch && !operatorMatch && !fuelMatch) return false;
            }
            return true;
        });

        renderMarkers();
        renderPlantList();
        updateListCount();
    }

    // ===================== MARKERS =====================
    function renderMarkers() {
        markerClusterGroup.clearLayers();
        markers = [];

        filteredPlants.forEach(plant => {
            const marker = createMarker(plant);
            markers.push(marker);
            markerClusterGroup.addLayer(marker);
        });
    }

    // ===================== SEARCH =====================
    function initSearch() {
        const input = document.getElementById('search-input');
        const clearBtn = document.getElementById('search-clear');

        let debounceTimer;
        input.addEventListener('input', () => {
            clearTimeout(debounceTimer);
            debounceTimer = setTimeout(() => {
                clearBtn.classList.toggle('hidden', !input.value);
                applyFilters();
            }, 200);
        });

        clearBtn.addEventListener('click', () => {
            input.value = '';
            clearBtn.classList.add('hidden');
            applyFilters();
        });
    }

    // ===================== PLANT LIST =====================
    function renderPlantList() {
        const container = document.getElementById('plant-list');
        container.innerHTML = '';

        // Show top 200 for performance
        const plantsToShow = filteredPlants.slice(0, 200);

        plantsToShow.forEach(plant => {
            const color = FUEL_COLORS[plant.fuel] || FUEL_COLORS.unknown;
            const fuelLabel = FUEL_LABELS[plant.fuel] || plant.fuel;
            const mw = plant.output_mw ? `${formatNumber(plant.output_mw)} MW` : '';

            const item = document.createElement('div');
            item.className = 'plant-item';
            item.innerHTML = `
                <span class="plant-dot" style="background:${color}"></span>
                <div class="plant-info">
                    <div class="plant-name">${escapeHtml(plant.name)}</div>
                    <div class="plant-meta">${fuelLabel}${plant.operator ? ` · ${escapeHtml(plant.operator)}` : ''}</div>
                </div>
                ${mw ? `<span class="plant-mw">${mw}</span>` : ''}
            `;

            item.addEventListener('click', () => {
                // Close sidebar on mobile so user can see the map
                if (isMobile()) {
                    closeMobileSidebar();
                }
                map.setView([plant.lat, plant.lng], 14, { animate: true });
                // Find matching marker and open popup
                markers.forEach(m => {
                    if (m._plantData === plant) {
                        markerClusterGroup.zoomToShowLayer(m, () => {
                            m.openPopup();
                        });
                    }
                });
            });

            container.appendChild(item);
        });

        if (filteredPlants.length > 200) {
            const more = document.createElement('div');
            more.className = 'plant-item';
            more.style.justifyContent = 'center';
            more.style.color = 'var(--text-muted)';
            more.style.fontSize = '11px';
            more.style.cursor = 'default';
            more.textContent = `... and ${filteredPlants.length - 200} more plants`;
            container.appendChild(more);
        }
    }

    function updateListCount() {
        document.getElementById('list-count').textContent = filteredPlants.length;
    }

    // ===================== STATS =====================
    function buildStats(metadata) {
        const container = document.getElementById('stats-content');

        // Get fuel type breakdown
        const fuelMW = {};
        const fuelCounts = {};
        allPlants.forEach(p => {
            fuelCounts[p.fuel] = (fuelCounts[p.fuel] || 0) + 1;
            fuelMW[p.fuel] = (fuelMW[p.fuel] || 0) + (p.output_mw || 0);
        });

        const totalMW = metadata.total_mw || Object.values(fuelMW).reduce((a, b) => a + b, 0);
        const withCapacity = allPlants.filter(p => p.output_mw).length;
        const avgMW = withCapacity > 0 ? totalMW / withCapacity : 0;

        container.innerHTML = `
            <div class="stat-card">
                <span class="stat-value">${formatNumber(allPlants.length)}</span>
                <span class="stat-label">Total Plants</span>
            </div>
            <div class="stat-card">
                <span class="stat-value">${formatNumber(Math.round(totalMW))}</span>
                <span class="stat-label">Total MW</span>
            </div>
            <div class="stat-card">
                <span class="stat-value">${Object.keys(fuelCounts).length}</span>
                <span class="stat-label">Fuel Types</span>
            </div>
            <div class="stat-card">
                <span class="stat-value">${formatNumber(Math.round(avgMW))}</span>
                <span class="stat-label">Avg MW / Plant</span>
            </div>
            <div class="capacity-bar-container">
                <div class="capacity-bar-title">Capacity Mix</div>
                <div class="capacity-bar">
                    ${Object.entries(fuelMW)
                .sort((a, b) => b[1] - a[1])
                .map(([fuel, mw]) => {
                    const pct = ((mw / totalMW) * 100).toFixed(1);
                    if (pct < 0.5) return '';
                    const color = FUEL_COLORS[fuel] || FUEL_COLORS.unknown;
                    const label = FUEL_LABELS[fuel] || fuel;
                    return `<div class="capacity-segment" style="width:${pct}%;background:${color}" title="${label}: ${formatNumber(Math.round(mw))} MW (${pct}%)"></div>`;
                })
                .join('')}
                </div>
            </div>
        `;
    }

    function updateHeaderStats(metadata) {
        const totalMW = metadata.total_mw || 0;
        document.querySelector('#header-total-plants .stat-value').textContent = formatNumber(allPlants.length);
        document.querySelector('#header-total-mw .stat-value').textContent = formatNumber(Math.round(totalMW));
    }

    // ===================== LEGEND =====================
    function buildLegend(fuelTypes) {
        const container = document.getElementById('legend-items');
        container.innerHTML = '';

        const fuelMW = {};
        allPlants.forEach(p => {
            fuelMW[p.fuel] = (fuelMW[p.fuel] || 0) + (p.output_mw || 0);
        });

        fuelTypes.sort((a, b) => (fuelMW[b] || 0) - (fuelMW[a] || 0));

        fuelTypes.forEach(fuel => {
            const color = FUEL_COLORS[fuel] || FUEL_COLORS.unknown;
            const label = FUEL_LABELS[fuel] || fuel;
            const item = document.createElement('div');
            item.className = 'legend-item';
            item.innerHTML = `
                <span class="legend-dot" style="background:${color}"></span>
                <span class="legend-label">${label}</span>
            `;
            container.appendChild(item);
        });
    }

    // ===================== SIDEBAR TOGGLE =====================
    function isMobile() {
        return window.innerWidth <= 768;
    }

    function initSidebarToggle() {
        const toggleBtn = document.getElementById('toggle-sidebar');
        const sidebar = document.getElementById('sidebar');
        const backdrop = document.getElementById('sidebar-backdrop');
        const fab = document.getElementById('mobile-fab');

        // Desktop toggle
        toggleBtn.addEventListener('click', () => {
            if (isMobile()) {
                toggleMobileSidebar();
            } else {
                sidebar.classList.toggle('collapsed');
                sidebar.classList.toggle('open');
                setTimeout(() => map.invalidateSize(), 350);
            }
        });

        // Mobile FAB opens sidebar
        if (fab) {
            fab.addEventListener('click', () => {
                openMobileSidebar();
            });
        }

        // Backdrop closes sidebar
        if (backdrop) {
            backdrop.addEventListener('click', () => {
                closeMobileSidebar();
            });
        }

        // Swipe handle: touch swipe down to close
        const handle = document.getElementById('sidebar-handle');
        if (handle) {
            let startY = 0;
            let currentY = 0;
            let isDragging = false;

            handle.addEventListener('touchstart', (e) => {
                startY = e.touches[0].clientY;
                isDragging = true;
                sidebar.style.transition = 'none';
            }, { passive: true });

            handle.addEventListener('touchmove', (e) => {
                if (!isDragging) return;
                currentY = e.touches[0].clientY;
                const deltaY = currentY - startY;
                if (deltaY > 0) {
                    sidebar.style.transform = `translateY(${deltaY}px)`;
                }
            }, { passive: true });

            handle.addEventListener('touchend', () => {
                if (!isDragging) return;
                isDragging = false;
                sidebar.style.transition = '';
                const deltaY = currentY - startY;
                if (deltaY > 80) {
                    closeMobileSidebar();
                } else {
                    sidebar.style.transform = '';
                    if (sidebar.classList.contains('open')) {
                        sidebar.style.transform = 'translateY(0)';
                    }
                }
                startY = 0;
                currentY = 0;
            });
        }

        // Auto-collapse sidebar on mobile on first load
        if (isMobile()) {
            sidebar.classList.remove('open');
            sidebar.classList.add('collapsed');
        } else {
            sidebar.classList.add('open');
            sidebar.classList.remove('collapsed');
        }

        // Handle window resize
        let resizeTimer;
        window.addEventListener('resize', () => {
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(() => {
                if (isMobile()) {
                    if (sidebar.classList.contains('open')) {
                        // keep open
                    } else {
                        sidebar.classList.add('collapsed');
                    }
                } else {
                    sidebar.classList.remove('collapsed');
                    sidebar.classList.add('open');
                    backdrop.classList.remove('visible');
                    fab.classList.remove('hidden');
                }
                map.invalidateSize();
            }, 200);
        });
    }

    function openMobileSidebar() {
        const sidebar = document.getElementById('sidebar');
        const backdrop = document.getElementById('sidebar-backdrop');
        const fab = document.getElementById('mobile-fab');

        sidebar.classList.add('open');
        sidebar.classList.remove('collapsed');
        sidebar.style.transform = 'translateY(0)';
        backdrop.classList.add('visible');
        if (fab) fab.classList.add('hidden');
    }

    function closeMobileSidebar() {
        const sidebar = document.getElementById('sidebar');
        const backdrop = document.getElementById('sidebar-backdrop');
        const fab = document.getElementById('mobile-fab');

        sidebar.classList.remove('open');
        sidebar.classList.add('collapsed');
        sidebar.style.transform = '';
        backdrop.classList.remove('visible');
        if (fab) fab.classList.remove('hidden');
        setTimeout(() => map.invalidateSize(), 350);
    }

    function toggleMobileSidebar() {
        const sidebar = document.getElementById('sidebar');
        if (sidebar.classList.contains('open')) {
            closeMobileSidebar();
        } else {
            openMobileSidebar();
        }
    }

    // ===================== LOADING =====================
    function showLoading() {
        const overlay = document.createElement('div');
        overlay.className = 'loading-overlay';
        overlay.id = 'loading-overlay';
        overlay.innerHTML = `
            <div class="loading-spinner"></div>
            <div class="loading-text">Loading power plant data...</div>
        `;
        document.body.appendChild(overlay);
    }

    function hideLoading() {
        const overlay = document.getElementById('loading-overlay');
        if (overlay) {
            overlay.classList.add('fade-out');
            setTimeout(() => overlay.remove(), 600);
        }
    }

    // ===================== UTILS =====================
    function formatNumber(num) {
        if (num === null || num === undefined) return 'N/A';
        return num.toLocaleString('en-US');
    }

    function escapeHtml(str) {
        if (!str) return '';
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }
})();
