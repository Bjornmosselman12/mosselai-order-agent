document.addEventListener('DOMContentLoaded', () => {
    
    const API_BASE = window.location.origin;

    // --- Menu Wisselen ---
    const navItems = document.querySelectorAll('.nav-item');
    const tabPanes = document.querySelectorAll('.tab-pane');

    navItems.forEach(item => {
        item.addEventListener('click', () => {
            navItems.forEach(nav => nav.classList.remove('active'));
            item.classList.add('active');
            
            const targetId = item.getAttribute('data-tab');
            tabPanes.forEach(pane => {
                pane.classList.remove('active');
                if (pane.id === targetId) {
                    pane.classList.add('active');
                }
            });

            // Update gegevens
            if (targetId === 'tab-mapping') {
                loadMappings();
                loadCatalog();
            } else if (targetId === 'tab-overview') {
                loadROIMetrics();
                loadOrdersTable();
            }
        });
    });

    // --- Tab 1: Startpagina Metrics ---
    async function loadROIMetrics() {
        try {
            const res = await fetch(`${API_BASE}/roi_metrics`);
            const data = await res.json();
            
            document.getElementById('roi-orders').innerText = data.verwerkte_orders;
            document.getElementById('roi-hours').innerText = data.bespaarde_uren;
        } catch (e) {
            console.error('Kon cijfers niet laden', e);
        }
    }

    async function loadOrdersTable() {
        try {
            const res = await fetch(`${API_BASE}/orders`);
            const data = await res.json();
            const list = document.getElementById('recent-orders-list');
            if(!list) return;
            list.innerHTML = '';
            
            for (let i = data.length - 1; i >= 0; i--) {
                const o = data[i];
                const li = document.createElement('li');
                li.innerHTML = `
                    <div>
                        <strong style="color:var(--primary-color)">Bestelling #${o.order_id.split('-')[1]}</strong> <br>
                        <span style="color:var(--text-muted); font-size: 1rem;">Bedrag: €${o.totaal_order_bedrag.toFixed(2)}</span>
                    </div>
                    <div><span class="badge success">Automatisch in SnelStart</span></div>
                `;
                list.appendChild(li);
            }
        } catch (e) {
            console.error('Kon orders niet laden', e);
        }
    }

    // --- Tab 3: Woordenboek ---
    async function loadMappings() {
        try {
            const res = await fetch(`${API_BASE}/mappings`);
            const data = await res.json();
            const getCatalogRes = await fetch(`${API_BASE}/catalogus`);
            const catalog = await getCatalogRes.json();

            const list = document.getElementById('mapping-list');
            if(!list) return;
            list.innerHTML = '';
            
            for (const [syn, sku] of Object.entries(data)) {
                const catName = catalog[sku] ? catalog[sku].naam : 'Onbekend product';
                const li = document.createElement('li');
                li.innerHTML = `
                    <span>Als een klant zegt: <strong>"${syn}"</strong></span>
                    <span>Dan bedoelen ze: <strong style="color:var(--primary-color)">${catName}</strong></span>
                `;
                list.appendChild(li);
            }
        } catch (e) {
            console.error('Kon woordenboek niet laden', e);
        }
    }

    async function loadCatalog() {
        try {
            const res = await fetch(`${API_BASE}/catalogus`);
            const data = await res.json();
            const select = document.getElementById('map-sku');
            if(!select) return;
            select.innerHTML = '<option value="">-- Kies een product uit de lijst --</option>';
            
            for (const [sku, details] of Object.entries(data)) {
                const opt = document.createElement('option');
                opt.value = sku;
                opt.textContent = `${details.naam} (Artikel: ${sku})`;
                select.appendChild(opt);
            }
        } catch (e) {
            console.error('Kon catalogus niet laden', e);
        }
    }

    const mapForm = document.getElementById('mapping-form');
    if(mapForm) {
        mapForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const syn = document.getElementById('map-synonym').value;
            const sku = document.getElementById('map-sku').value;
            const status = document.getElementById('mapping-status');

            try {
                const res = await fetch(`${API_BASE}/mappings`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ synonym: syn, sku: sku })
                });
                const data = await res.json();
                
                if (res.ok) {
                    status.style.color = 'var(--success-color)';
                    status.innerText = "Super! We hebben het onthouden.";
                    document.getElementById('map-synonym').value = '';
                    loadMappings();
                } else {
                    status.style.color = 'var(--danger-color)';
                    status.innerText = "Er ging iets mis: " + data.detail;
                }
            } catch (e) {
                status.style.color = 'var(--danger-color)';
                status.innerText = 'Geen internetverbinding';
            }
        });
    }

    // --- Pitch Demo Flow (Automatisch / Cinematic) ---
    const btnCinematic = document.getElementById('btn-cinematic-demo');
    const ordersInbox = document.getElementById('orders-inbox');

    if(btnCinematic && ordersInbox) {
        btnCinematic.addEventListener('click', async () => {
            // 1. Schakel over naar de Inbox
            document.querySelector('[data-tab="tab-orders"]').click();
            
            // 2. Toon 'Wachten' scherm
            const newCard = document.createElement('div');
            newCard.className = 'card';
            newCard.style.display = 'flex';
            newCard.style.flexDirection = 'column';
            newCard.style.gap = '1.5rem';
            newCard.style.animation = 'fadeIn 0.5s ease forwards';
            newCard.style.background = '#EDF2F7';
            
            newCard.innerHTML = `
                <div style="display:flex; align-items:center; gap: 15px; padding: 2rem; justify-content: center;">
                    <div style="width: 30px; height: 30px; border-radius: 50%; border: 4px solid var(--primary-color); border-top-color: transparent; animation: spin 1s linear infinite;"></div>
                    <h2 style="margin:0;">Ik ben een e-mail aan het lezen...</h2>
                </div>
            `;
            
            if(!document.getElementById('spin-style')) {
                const style = document.createElement('style');
                style.id = 'spin-style';
                style.innerHTML = `@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`;
                document.head.appendChild(style);
            }

            ordersInbox.prepend(newCard);

            // Even wachten alsof we lezen
            await new Promise(r => setTimeout(r, 2000));

            const rawText = "Hé Mossel Hulp, we hebben voor morgen even snel 100 witte bolletjes nodig. Dankje!";
            
            try {
                // 1. Data uitlezen
                const resExt = await fetch(`${API_BASE}/simulate_extraction`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ raw_text: rawText })
                });
                const extracted = await resExt.json();
                
                // 2. Controleren en opslaan
                const processRes = await fetch(`${API_BASE}/webhook/process_order`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(extracted)
                });
                const processData = await processRes.json();
                
                if (!processRes.ok) {
                    newCard.style.background = '#FFFFFF';
                    newCard.style.borderColor = 'var(--danger-color)';
                    newCard.style.flexDirection = 'row';
                    newCard.innerHTML = `
                        <div style="flex: 1; min-width: 300px; border-right: 1px solid var(--border-color); padding-right: 2rem;">
                            <span style="font-size: 1.1rem; color: var(--text-muted);">Mailtje van:</span>
                            <h3 style="margin-bottom: 1rem;">Een Klant</h3>
                            <div style="background: #F8FAFC; padding: 1.5rem; border-radius: 12px; font-size: 1.2rem; font-style: italic;">"${rawText}"</div>
                        </div>
                        <div style="flex: 1; min-width: 300px; padding-left: 1rem;">
                            <div style="display: flex; justify-content: space-between; margin-bottom: 1rem;">
                                <h3>Let op! Zelf meekijken:</h3>
                                <span class="badge danger">Gepauzeerd door Systeem</span>
                            </div>
                            <p style="font-size: 1.2rem; color: var(--danger-color); padding: 1rem; background: var(--danger-bg); border-radius: 8px;">
                                We hebben dit tegengehouden. Reden: ${processData.detail || 'Onbekende fout'}
                            </p>
                        </div>
                    `;
                } else {
                    const itemsHtml = processData.data.items.map(i => `<li><strong>${i.aantal} stuks</strong><span>${i.naam}</span></li>`).join('');
                        
                    newCard.style.background = '#FFFFFF';
                    newCard.style.flexDirection = 'row';
                    newCard.style.flexWrap = 'wrap';
                    newCard.innerHTML = `
                        <div style="flex: 1; min-width: 300px; border-right: 1px solid var(--border-color); padding-right: 2rem;">
                            <span style="font-size: 1.1rem; color: var(--text-muted);">Mailtje van:</span>
                            <h3 style="margin-bottom: 1rem;">Een Klant</h3>
                            <div style="background: #F8FAFC; padding: 1.5rem; border-radius: 12px; font-size: 1.2rem; font-style: italic;">"${rawText}"</div>
                        </div>
                        <div style="flex: 1; min-width: 300px; padding-left: 1rem;">
                            <div style="display: flex; justify-content: space-between; margin-bottom: 1rem;">
                                <h3>Dit staat nu in jouw systeem:</h3>
                                <span class="badge success">Gelukt!</span>
                            </div>
                            <ul class="friendly-list">
                                ${itemsHtml}
                            </ul>
                        </div>
                    `;

                    // Lees tijd
                    await new Promise(r => setTimeout(r, 4500));

                    // Terug naar Startpagina
                    document.querySelector('[data-tab="tab-overview"]').click();
                    
                    const roiCards = document.querySelectorAll('.roi-card');
                    roiCards.forEach(c => {
                        c.style.transform = 'scale(1.05)';
                        c.style.borderColor = 'var(--primary-color)';
                        setTimeout(() => {
                            c.style.transform = '';
                            c.style.borderColor = '';
                        }, 1000);
                    });
                }

            } catch(e) {
                newCard.innerHTML = `<h3 style="color:red; text-align:center;">Fout: ${e.message}</h3>`;
            }
        });
    }

    // Direct laden
    loadROIMetrics();
    loadOrdersTable();
});
