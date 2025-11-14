function toggleDarkMode() {
  document.body.classList.toggle('dark');
  localStorage.setItem('darkMode', document.body.classList.contains('dark'));
  
  // Update button text based on mode
  const btn = document.querySelector('.navbar-right button');
  if (btn && btn.textContent.includes('Mode')) {
      btn.textContent = document.body.classList.contains('dark') ? 'Light Mode' : 'Dark Mode';
  }
}

// Set initial button text and mode
if (localStorage.getItem('darkMode') === 'true') {
    document.body.classList.add('dark');
}
document.addEventListener('DOMContentLoaded', () => {
    const btn = document.querySelector('.navbar-right button');
    if (btn && btn.textContent.includes('Mode')) {
        btn.textContent = document.body.classList.contains('dark') ? 'Light Mode' : 'Dark Mode';
    }
});


function openChatPopup(){
  const w = document.getElementById('chat-window');
  if (!w) return;
  w.style.display = w.style.display === 'block' ? 'none' : 'block';
}
function closeChatPopup(){ const w = document.getElementById('chat-window'); if(w) w.style.display='none'; }