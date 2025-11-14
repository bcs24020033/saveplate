/* ------------- storage helpers ------------- */
function readStorage(key, def){ try{ const raw=localStorage.getItem(key); return raw?JSON.parse(raw):def; }catch{ return def; } }
function writeStorage(key, val){ localStorage.setItem(key, JSON.stringify(val)); }

/* ------------- session + redirects ------------- */
function login(){
  const username = document.getElementById('username').value?.trim();
  const role = document.getElementById('role').value;
  if(!username){ alert('Enter name'); return; }
  const u = { username, role };
  writeStorage('user', u);
  window.location.href = role==='buyer' ? 'buyer.html' : 'seller.html';
}
function logout(){ localStorage.removeItem('user'); window.location.href='index.html'; }

/* ensure seed data */
if(!readStorage('listings',null)){
  writeStorage('listings', [
    { id: idGen(), name:"Fresh Salad Bowl", expiry:"Tomorrow", discount:"50%", location:"Sibu", img:null },
    { id: idGen(), name:"Bakery Bread Set", expiry:"Today", discount:"60%", location:"Bintulu", img:null },
    { id: idGen(), name:"Chicken Rice", expiry:"Tomorrow", discount:"40%", location:"Sarikei", img:null }
  ]);
}
if(!readStorage('reservations',null)) writeStorage('reservations', []);
if(!readStorage('chatMessages',null)) writeStorage('chatMessages', []);
if(!readStorage('notifications',null)) writeStorage('notifications', []);

/* small id generator */
function idGen(){ return 'id_'+Math.random().toString(36).slice(2,9); }

/* ------------- Listings rendering (both pages) ------------- */
function renderListings(){
  filterListings(); // Use filterListings to handle the rendering logic now
}

/* Filter and render listings (Buyer search element) */
function filterListings(){
  const gridEls = document.querySelectorAll('#listing-grid');
  let listings = readStorage('listings',[]);
  const searchInput = document.getElementById('listingSearch')?.value?.toLowerCase() || '';

  // Filter logic based on search input (name or location)
  if (searchInput) {
      listings = listings.filter(item => 
          item.name.toLowerCase().includes(searchInput) || 
          item.location.toLowerCase().includes(searchInput)
      );
  }

  gridEls.forEach(grid=>{
    grid.innerHTML = '';
    if(listings.length === 0){
        grid.innerHTML = `<p class="muted" style="grid-column: 1 / -1; text-align: center; padding: 30px;">${searchInput ? 'No listings found matching your search.' : 'No listings available.'}</p>`;
        return;
    }

    listings.forEach(item=>{
      const card = document.createElement('div');
      card.className = 'listing-card card';
      
      // Enhanced content for listing cards
      card.innerHTML = `
        ${item.img?`<img src="${item.img}">`:'<div style="height:220px;background:#f7f9fa;border-radius:0;display:flex;align-items:center;justify-content:center;color:var(--text-muted);border-bottom:1px solid var(--border-color);">No Image</div>'}
        <div class="listing-content">
          <h3>${escapeHtml(item.name)}</h3>
          <div style="display:flex; justify-content:space-between; align-items:center; margin-top:5px;">
            <div class="muted" style="font-weight: 700; color: var(--color-danger);">${escapeHtml(item.discount)} Off</div>
            <div class="muted"><i class="fas fa-map-marker-alt"></i> ${escapeHtml(item.location)}</div>
          </div>
          <div class="muted" style="margin-top: 5px; font-size: 0.8em;"><i class="fas fa-clock"></i> Expires: ${escapeHtml(item.expiry)}</div>
        </div>
      `;
      // add actions for buyer or seller
      const user = readStorage('user',null);
      if(user && user.role === 'buyer'){
        const btn = document.createElement('button');
        btn.textContent='Reserve';
        btn.className = 'primary';
        btn.onclick = ()=> doReserve(item.id);
        const contentDiv = card.querySelector('.listing-content');
        if (contentDiv) contentDiv.appendChild(btn);
      } else if(user && user.role === 'seller'){
        const del = document.createElement('button');
        del.textContent='Delete';
        del.className = 'danger';
        del.style.marginTop = '15px'; // Increased margin for spacing
        del.onclick = ()=> { if(confirm('Remove listing?')) { removeListing(item.id); } };
        const contentDiv = card.querySelector('.listing-content');
        if (contentDiv) contentDiv.appendChild(del);
      }
      grid.appendChild(card);
    });
  });
}


/* add listing (seller) with optional image base64 */
function addListing(){
  const name = document.getElementById('foodName')?.value?.trim();
  const expiry = document.getElementById('expiry')?.value?.trim();
  const discount = document.getElementById('discount')?.value?.trim();
  const location = document.getElementById('location')?.value?.trim();
  const fileInput = document.getElementById('imgUpload');
  if(!name || !expiry || !discount || !location) return alert('Fill all fields');
  const listings = readStorage('listings',[]);
  const newItem = { id:idGen(), name, expiry, discount, location, img:null };
  
  const finishAdd = () => {
    listings.push(newItem);
    writeStorage('listings', listings);
    renderListings();
    updateAnalytics();
    clearSellerForm();
    alert('Listing added successfully!'); // Added user feedback
    // Add notification for self (seller)
    const notifs = readStorage('notifications',[]);
    notifs.push({ id:idGen(), type:'listing', listingId: newItem.id, text:`New listing added: ${newItem.name}`, time:new Date().toISOString(), read:false, role:'seller' });
    writeStorage('notifications', notifs);
  };

  if(fileInput && fileInput.files && fileInput.files[0]){
    const reader = new FileReader();
    reader.onload = function(e){
      newItem.img = e.target.result;
      finishAdd();
    };
    reader.readAsDataURL(fileInput.files[0]);
  } else {
    finishAdd();
  }
}
function clearSellerForm(){
  ['foodName','expiry','discount','location','imgUpload'].forEach(id=>{ const e=document.getElementById(id); if(e) e.value=''; });
}

/* ------------- Reservations + timeline ------------- */
function doReserve(listingId){
  const listings = readStorage('listings',[]);
  const item = listings.find(l=>l.id===listingId);
  if(!item) return alert('Listing not found');
  const reservations = readStorage('reservations',[]);
  const currentUser = readStorage('user');
  // store object with timestamp
  reservations.push({ id:idGen(), listingId, name:item.name, time:new Date().toISOString(), by: currentUser.username });
  writeStorage('reservations', reservations);
  // add notification for seller (should be visible to both, but seller needs to act)
  const notifs = readStorage('notifications',[]);
  notifs.push({ id:idGen(), type:'reservation', listingId, text:`${currentUser.username} reserved ${item.name}`, time:new Date().toISOString(), read:false, role:'seller' });
  // Add a confirmation notification for the buyer
  notifs.push({ id:idGen(), type:'confirmation', listingId, text:`Reservation confirmed for ${item.name}. Pick up details in chat!`, time:new Date().toISOString(), read:false, role:'buyer' });

  writeStorage('notifications', notifs);
  alert('Reserved! Seller will be notified.');
  renderTimeline();
  updateNotifBadge();
  updateAnalytics();
  renderNotifications();
}

/* render buyer timeline */
function renderTimeline(){
  const el = document.getElementById('timeline-list');
  if(!el) return;
  const reservations = readStorage('reservations',[]).sort((a,b) => new Date(b.time) - new Date(a.time)); // sort by newest first
  if(!reservations.length){ el.innerHTML = '<p class="muted">No reservations yet.</p>'; return; }
  el.innerHTML = reservations.map(r=>{
    const t = new Date(r.time);
    return `<div class="card" style="margin-bottom:12px; padding: 15px;"><strong>${escapeHtml(r.name)}</strong><div class="muted">${t.toLocaleString()} • by ${escapeHtml(r.by)}</div></div>`;
  }).join('');
}

/* ------------- Chat system (shared) ------------- */
function sendChat(){
  const item = document.getElementById('chatItem')?.value?.trim() || '';
  const text = document.getElementById('chatMessage')?.value?.trim();
  if(!text) return alert('Enter message');
  const user = readStorage('user', null);
  if(!user) return alert('Login required');
  const messages = readStorage('chatMessages', []);
  messages.push({ id:idGen(), user:user.username, role:user.role, item, text, time:new Date().toISOString() });
  writeStorage('chatMessages', messages);
  document.getElementById('chatMessage').value = '';
  loadChat();
  updateNotifBadge();
}

/* load chat with bubbles */
function loadChat(){
  const box = document.getElementById('chat-messages');
  if(!box) return;
  const all = readStorage('chatMessages',[]);
  box.innerHTML = '';
  // Wrap all bubbles in a flex container for alignment control
  const flexContainer = document.createElement('div');
  flexContainer.style.display = 'flex';
  flexContainer.style.flexDirection = 'column';
  
  all.forEach(m=>{
    const div = document.createElement('div');
    const isSeller = m.role==='seller';
    
    // Using CSS classes for better styling consistency with ui.css
    div.className = `chat-bubble ${isSeller ? 'seller' : 'buyer'} fade-in`; // added fade-in for effect

    const time = new Date(m.time);
    div.innerHTML = `
      <div class="muted" style="margin-bottom: 4px; font-weight: 600; font-size: 0.8em;">${escapeHtml(m.user)} (${escapeHtml(m.role)})</div>
      <strong>${escapeHtml(m.text)}</strong>
      <div class="muted" style="font-size:0.7em;margin-top:4px;">${escapeHtml(m.item ? `[${m.item}]` : '')} ${time.toLocaleTimeString()}</div>
    `;
    flexContainer.appendChild(div);
  });
  box.appendChild(flexContainer);
  box.scrollTop = box.scrollHeight;
}

/* ------------- notifications (NEW ELEMENT) ------------- */
function updateNotifBadge(){
  const user = readStorage('user', null);
  if (!user) return;
  const notifs = readStorage('notifications',[]);
  const unread = notifs.filter(n=>!n.read && (n.role === user.role)).length; // Filter by role
  const badge = document.getElementById('badge-notif');
  if(badge) {
    if(unread>0){ badge.style.display='inline-block'; badge.innerText = unread; } else { badge.style.display='none'; }
  }
}

function renderNotifications(){
  const listEl = document.getElementById('notification-list');
  if (!listEl) return;
  const user = readStorage('user', null);
  if (!user) return;
  
  // Filter notifications relevant to the current user's role and sort by newest
  const relevantNotifs = readStorage('notifications',[])
      .filter(n => n.role === user.role)
      .sort((a,b) => new Date(b.time) - new Date(a.time));

  if (!relevantNotifs.length) {
      listEl.innerHTML = '<p class="muted" style="text-align:center; padding: 20px;">No new activity.</p>';
      return;
  }
  
  listEl.innerHTML = relevantNotifs.map(n => {
      const isUnread = !n.read;
      const time = new Date(n.time);
      let icon = '';
      if(n.type === 'reservation') icon = '<i class="fas fa-shopping-cart" style="color:var(--color-primary);"></i>';
      else if(n.type === 'confirmation') icon = '<i class="fas fa-check-circle" style="color:var(--color-primary);"></i>';
      else icon = '<i class="fas fa-info-circle"></i>';
      
      return `
          <div class="notification-item ${isUnread ? 'unread' : ''}" data-id="${n.id}">
              <div class="notification-item-text">
                  ${icon}
                  &nbsp;${escapeHtml(n.text)}
              </div>
              <div class="notification-item-time">${time.toLocaleString()}</div>
          </div>
      `;
  }).join('');
  
  // Add event listeners to mark as read
  listEl.querySelectorAll('.notification-item').forEach(item => {
      item.addEventListener('click', () => markNotificationAsRead(item.dataset.id));
  });
}

function markNotificationAsRead(id){
    let notifs = readStorage('notifications',[]);
    const index = notifs.findIndex(n => n.id === id);
    if(index !== -1){
        notifs[index].read = true;
        writeStorage('notifications', notifs);
        renderNotifications();
        updateNotifBadge();
    }
}


/* ------------- analytics (seller) ------------- */
let chartInstance = null;
function updateAnalytics(){
  const listings = readStorage('listings',[]);
  const reservations = readStorage('reservations',[]);
  const chats = readStorage('chatMessages',[]);
  // counts
  document.getElementById('countListings') && (document.getElementById('countListings').innerText = listings.length);
  document.getElementById('countReservations') && (document.getElementById('countReservations').innerText = reservations.length);
  document.getElementById('countMessages') && (document.getElementById('countMessages').innerText = chats.length);

  // prepare chart data: reservations per listing name
  const map = {};
  listings.forEach(l=> map[l.name]=0);
  reservations.forEach(r=>{
    const l = listings.find(x=>x.id===r.listingId);
    if(l) map[l.name] = (map[l.name]||0)+1;
  });
  const labels = Object.keys(map);
  const data = labels.map(k=>map[k]);

  // create/update chart
  const ctx = document.getElementById('chartSales');
  if(!ctx) return;
  const chartData = {
    labels, 
    datasets:[{ 
      label:'Reservations', 
      data, 
      // UPDATED CHART COLORS FOR MODERN LOOK (#00A96B equivalent)
      backgroundColor: labels.map(()=> 'rgba(0, 169, 107, 0.8)'),
      borderColor: labels.map(()=> 'rgba(0, 169, 107, 1)'),
      borderWidth: 1 
    }] 
  };
  
  if(chartInstance){
      chartInstance.data = chartData;
      chartInstance.options.scales.y.beginAtZero = true; // Ensure this is set for updates
  }
  else {
      chartInstance = new Chart(ctx, { 
          type:'bar', 
          data: chartData, 
          options:{ 
              responsive:true,
              scales: {
                y: { beginAtZero: true }
              },
              plugins: {
                legend: { display: false }
              }
          }
      });
  }
  chartInstance.update();
}

/* ------------- utility ------------- */
function escapeHtml(s){ if(!s) return ''; return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,"&#039;"); }

/* ------------- listing removal and helper inits used earlier ------------- */
function removeListing(id){ 
  const arr = readStorage('listings',[]).filter(x=>x.id!==id); 
  writeStorage('listings',arr); 
  renderListings(); 
  updateAnalytics(); 
}

/* ------------- init calls (safe) ------------- */
document.addEventListener('DOMContentLoaded', ()=>{
  // only run page-specific renders when markup is present
  renderListings();
  loadChat();
  renderTimeline();
  updateAnalytics();
  updateNotifBadge();
  renderNotifications(); // NEW
  // interval refresh
  setInterval(()=>{ 
      renderListings(); 
      loadChat(); 
      updateAnalytics(); 
      updateNotifBadge(); 
      renderNotifications(); // NEW
  }, 2500);
});