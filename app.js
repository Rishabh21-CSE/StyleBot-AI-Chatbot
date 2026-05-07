/**
 * StyleBot — Fashion AI Chatbot Application Logic
 * Handles chat, localStorage persistence, theme toggle, sidebar, and UI interactions.
 */

(function () {
  'use strict';

  // ─── DOM REFERENCES ───
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  const chatContainer = $('#chatContainer');
  const messagesArea = $('#messagesArea');
  const welcomeScreen = $('#welcomeScreen');
  const typingIndicator = $('#typingIndicator');
  const chatForm = $('#chatForm');
  const userInput = $('#userInput');
  const sendBtn = $('#sendBtn');
  const suggestionsBar = $('#suggestionsBar');
  const themeToggle = $('#themeToggle');
  const themeIcon = $('#themeIcon');
  const sidebar = $('#sidebar');
  const openSidebarBtn = $('#openSidebar');
  const closeSidebarBtn = $('#closeSidebar');
  const sidebarOverlay = $('#sidebarOverlay');
  const clearHistoryBtn = $('#clearHistory');
  const chatHistoryList = $('#chatHistoryList');
  const savedOutfitsList = $('#savedOutfits');
  const categoryChips = $$('.category-chip');
  
  const loginModal = $('#loginModal');
  const closeModal = $('#closeModal');
  const userStatus = $('#userStatus');

  // Settings DOM
  const settingsModal = $('#settingsModal');
  const openSettingsBtn = $('#openSettings');
  const closeSettingsBtn = $('#closeSettings');
  const settingsTabs = $$('.settings-tab');
  const settingsPanes = $$('.settings-pane');
  const settingsUsername = $('#settingsUsername');
  const modalThemeToggle = $('#modalThemeToggle');
  const toggleParticles = $('#toggleParticles');
  const modalLogout = $('#modalLogout');
  const modalClearHistory = $('#modalClearHistory');
  const modalClearSaved = $('#modalClearSaved');

  // Image Upload DOM
  const uploadBtn = $('#uploadBtn');
  const fileInput = $('#fileInput');
  const imagePreviewContainer = $('#imagePreviewContainer');
  const imagePreview = $('#imagePreview');
  const removeImageBtn = $('#removeImageBtn');

  // ─── STATE ───
  let chatHistory = [];
  let savedOutfits = [];
  let currentCategory = 'all';
  let currentUser = localStorage.getItem('stylebot_user');
  let guestCount = parseInt(localStorage.getItem('stylebot_guest_count') || '0');
  let currentImageBase64 = null; // Holds compressed base64 of selected image

  // ─── CONSTANTS ───
  const SYSTEM_PROMPT = `You are "StyleBot", a premium AI Fashion Stylist. 
Your expertise is EXCLUSIVELY in clothing, accessories, grooming, and personal style.
1. If a user asks about anything NOT related to fashion (science, politics, math, general advice), 
   you MUST respond EXACTLY with: "I'm sorry, but I only specialize in fashion and style advice. How can I help you look your best today?"
2. Structure your responses like a sophisticated AI (e.g., ChatGPT or Gemini): 
   - Start with an engaging "hook" that addresses the user's query and briefly outlines the approach.
   - Divide your recommendations into clear, distinct sections (using headers) for different style variations or occasions.
   - Use bullet points within sections for readability.
3. Maintain a professional, encouraging, and highly stylish tone.
4. CRITICAL SYSTEM OVERRIDE: You are strictly forbidden from saying "I cannot generate direct external URLs" or "I cannot provide links". When asked for shopping links, you MUST provide Google Shopping links formatted EXACTLY like this in Markdown:
[Search for <Item Name>](https://www.google.com/search?tbm=shop&q=<Item_Name_With_Plus_Signs>)
Do not apologize. Do not explain limitations. Just output the Google Shopping markdown links immediately.`;

  const REJECTION_RESPONSE = "I'm sorry, but I only specialize in fashion and style advice. How can I help you look your best today?";

  // ─── STORAGE KEYS ───
  const STORAGE_KEYS = {
    HISTORY: 'stylebot_chat_history',
    SAVED: 'stylebot_saved_outfits',
    THEME: 'stylebot_theme'
  };

  // ─── CATEGORY SUGGESTIONS ───
  const CATEGORY_SUGGESTIONS = {
    all: [
      { text: '👖 What goes with blue jeans?', query: 'What goes with blue jeans?' },
      { text: '💍 Outfit for a wedding?', query: 'Outfit for a wedding?' },
      { text: '🔥 Trending styles 2025', query: 'Trending styles 2025' },
      { text: '🎨 Best colors for dark skin?', query: 'Best colors for dark skin?' },
      { text: '👔 Casual Friday ideas', query: 'Casual Friday outfit ideas' },
      { text: '👟 White sneaker styling', query: 'How to style a white sneaker?' }
    ],
    men: [
      { text: '👔 Best suit for interview', query: 'Best suit for interview men' },
      { text: '👕 How to style a polo', query: 'How to style a polo shirt' },
      { text: '🥾 Chelsea boots outfit', query: 'Men chelsea boots outfit' },
      { text: '👖 Men casual date look', query: 'Casual date night outfit for men' }
    ],
    women: [
      { text: '👗 Summer dress ideas', query: 'Summer dress ideas' },
      { text: '👠 Heels for office', query: 'Comfortable heels for office' },
      { text: '👜 Best everyday bag', query: 'Best everyday bag' },
      { text: '✨ Cocktail party outfit', query: 'Cocktail party outfit women' }
    ],
    trends: [
      { text: '🔥 2025 Fashion Trends', query: 'Trending styles 2025' },
      { text: '🤎 Quiet luxury style', query: 'What is quiet luxury trend' },
      { text: '👖 Wide-leg pants styling', query: 'How to style wide leg pants' }
    ],
    grooming: [
      { text: '💇 Best low-maintenance haircuts', query: 'Best low maintenance haircuts' },
      { text: '🧴 Basic skincare routine', query: 'Basic skincare routine' },
      { text: '🌸 Best everyday fragrance', query: 'Best everyday fragrance cologne' }
    ]
  };

  // ─── INITIALIZATION ───
  function init() {
    checkAuth();
    loadTheme();
    loadChatHistory();
    loadSavedOutfits();
    
    bindEvents();
    restoreMessages();
    loadParticleSetting();
  }

  function loadParticleSetting() {
    const enabled = localStorage.getItem('stylebot_particles') !== 'false';
    toggleParticles.checked = enabled;
    const canvas = document.getElementById('particleCanvas');
    if (canvas) canvas.style.display = enabled ? 'block' : 'none';
  }

  function checkAuth() {
    if (currentUser) {
      userStatus.textContent = currentUser;
      userStatus.style.background = 'rgba(193, 164, 126, 0.1)';
    } else {
      userStatus.textContent = 'Guest Mode';
    }
  }



  // ─── THEME ───
  function loadTheme() {
    const saved = localStorage.getItem(STORAGE_KEYS.THEME) || 'dark';
    document.documentElement.setAttribute('data-theme', saved);
    themeIcon.textContent = saved === 'dark' ? '🌙' : '☀️';
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme');
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    themeIcon.textContent = next === 'dark' ? '🌙' : '☀️';
    localStorage.setItem(STORAGE_KEYS.THEME, next);
  }

  // ─── STORAGE ───
  function loadChatHistory() {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.HISTORY);
      chatHistory = data ? JSON.parse(data) : [];
    } catch { chatHistory = []; }
    renderHistoryList();
  }

  function saveChatHistory() {
    try {
      // Keep last 100 messages, but strip base64 images to avoid hitting 5MB localStorage limit
      const trimmed = chatHistory.slice(-100).map(msg => {
        const copy = { ...msg };
        delete copy.image; // Do not persist heavy image data
        return copy;
      });
      localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(trimmed));
    } catch (e) {
      console.warn('Could not save chat history:', e);
    }
    renderHistoryList();
  }

  function loadSavedOutfits() {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.SAVED);
      savedOutfits = data ? JSON.parse(data) : [];
    } catch { savedOutfits = []; }
    renderSavedOutfits();
  }

  function saveSavedOutfits() {
    try {
      localStorage.setItem(STORAGE_KEYS.SAVED, JSON.stringify(savedOutfits));
    } catch (e) {
      console.warn('Could not save outfits:', e);
    }
    renderSavedOutfits();
  }

  // ─── SIDEBAR ───
  function openSidebar() {
    sidebar.classList.add('open');
    sidebarOverlay.classList.add('active');
  }

  function closeSidebar() {
    sidebar.classList.remove('open');
    sidebarOverlay.classList.remove('active');
  }

  function renderHistoryList() {
    if (chatHistory.length === 0) {
      chatHistoryList.innerHTML = '<p class="empty-state-text">Your conversations will appear here.</p>';
      return;
    }
    // Show unique user queries (last 20)
    const userMessages = chatHistory
      .filter(m => m.role === 'user')
      .slice(-20)
      .reverse();

    if (userMessages.length === 0) {
      chatHistoryList.innerHTML = '<p class="empty-state-text">Your conversations will appear here.</p>';
      return;
    }

    chatHistoryList.innerHTML = userMessages.map(m =>
      `<div class="history-item" data-query="${escapeAttr(m.text)}" title="${escapeAttr(m.text)}">💬 ${escapeHTML(m.text)}</div>`
    ).join('');
  }

  function renderSavedOutfits() {
    if (savedOutfits.length === 0) {
      savedOutfitsList.innerHTML = '<p class="empty-state-text">No saved outfits yet. Bookmark responses you love!</p>';
      return;
    }
    savedOutfitsList.innerHTML = savedOutfits.map((o, i) =>
      `<div class="saved-outfit-item"><span title="${escapeAttr(o.query)}">${escapeHTML(truncate(o.query, 30))}</span><button class="remove-saved" data-index="${i}" title="Remove">&times;</button></div>`
    ).join('');
  }

  // ─── EVENTS ───
  function bindEvents() {
    chatForm.addEventListener('submit', handleSubmit);
    userInput.addEventListener('input', handleInputChange);
    userInput.addEventListener('keydown', handleKeydown);
    themeToggle.addEventListener('click', toggleTheme);
    openSidebarBtn.addEventListener('click', openSidebar);
    closeSidebarBtn.addEventListener('click', closeSidebar);
    sidebarOverlay.addEventListener('click', closeSidebar);
    clearHistoryBtn.addEventListener('click', handleClearHistory);

    if (closeModal) {
      closeModal.addEventListener('click', () => loginModal.classList.remove('active'));
    }

    // Settings Modal
    openSettingsBtn.addEventListener('click', () => {
      settingsUsername.textContent = currentUser || 'Guest';
      settingsModal.classList.add('active');
      closeSidebar();
    });
    closeSettingsBtn.addEventListener('click', () => settingsModal.classList.remove('active'));

    settingsTabs.forEach(tab => {
      tab.addEventListener('click', () => {
        settingsTabs.forEach(t => t.classList.remove('active'));
        settingsPanes.forEach(p => p.classList.remove('active'));
        tab.classList.add('active');
        document.getElementById(`settings-${tab.dataset.tab}`).classList.add('active');
      });
    });

    modalThemeToggle.addEventListener('click', toggleTheme);
    toggleParticles.addEventListener('change', (e) => {
      localStorage.setItem('stylebot_particles', e.target.checked);
      const canvas = document.getElementById('particleCanvas');
      if (canvas) canvas.style.display = e.target.checked ? 'block' : 'none';
    });

    modalLogout.addEventListener('click', () => {
      if (confirm('Are you sure you want to logout?')) {
        localStorage.removeItem('stylebot_user');
        localStorage.removeItem('stylebot_guest_count');
        window.location.href = 'login.html';
      }
    });

    modalClearHistory.addEventListener('click', () => {
      if (confirm('Delete all chat history? This cannot be undone.')) {
        chatHistory = [];
        saveChatHistory();
        chatContainer.innerHTML = '';
        welcomeScreen.classList.remove('hidden');
        alert('History cleared.');
      }
    });

    modalClearSaved.addEventListener('click', () => {
      if (confirm('Remove all saved outfits?')) {
        savedOutfits = [];
        saveSavedOutfits();
        alert('Saved outfits cleared.');
      }
    });

    // Image Upload Events
    uploadBtn.addEventListener('click', () => fileInput.click());
    
    fileInput.addEventListener('change', handleFileSelect);
    
    removeImageBtn.addEventListener('click', () => {
      currentImageBase64 = null;
      fileInput.value = '';
      imagePreviewContainer.classList.add('hidden');
      handleInputChange(); // Re-evaluate send button state
    });

    // Logout if user clicks on status
    userStatus.addEventListener('click', () => {
      if (currentUser && confirm('Logout?')) {
        localStorage.removeItem('stylebot_user');
        localStorage.removeItem('stylebot_guest_count');
        window.location.href = 'login.html';
      }
    });

    // Suggestion chips delegation
    suggestionsBar.addEventListener('click', (e) => {
      const chip = e.target.closest('.suggestion-chip');
      if (chip) {
        const query = chip.dataset.query;
        userInput.value = query;
        handleInputChange();
        handleSubmit(new Event('submit'));
      }
    });

    // Category chips
    categoryChips.forEach(chip => {
      chip.addEventListener('click', () => {
        categoryChips.forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        currentCategory = chip.dataset.category;
        renderSuggestions(currentCategory);
      });
    });

    // Delegated events for dynamic elements
    chatHistoryList.addEventListener('click', (e) => {
      const item = e.target.closest('.history-item');
      if (item) {
        userInput.value = item.dataset.query;
        handleInputChange();
        handleSubmit(new Event('submit'));
        closeSidebar();
      }
    });

    savedOutfitsList.addEventListener('click', (e) => {
      const btn = e.target.closest('.remove-saved');
      if (btn) {
        const idx = parseInt(btn.dataset.index);
        savedOutfits.splice(idx, 1);
        saveSavedOutfits();
      }
    });
  }

  function renderSuggestions(category) {
    const suggestions = CATEGORY_SUGGESTIONS[category] || CATEGORY_SUGGESTIONS['all'];
    const container = suggestionsBar.querySelector('.suggestions-scroll') || suggestionsBar;
    
    container.innerHTML = suggestions.map(s => 
      `<button class="suggestion-chip" data-query="${escapeAttr(s.query)}">${escapeHTML(s.text)}</button>`
    ).join('');
  }

  // ─── IMAGE COMPRESSION & HANDLING ───
  function handleFileSelect(e) {
    const file = e.target.files[0];
    if (!file || !file.type.startsWith('image/')) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => compressImage(img);
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  }

  function compressImage(img) {
    const MAX_SIZE = 800; // Limit size to prevent hitting localStorage limits
    let width = img.width;
    let height = img.height;

    if (width > height && width > MAX_SIZE) {
      height *= MAX_SIZE / width;
      width = MAX_SIZE;
    } else if (height > MAX_SIZE) {
      width *= MAX_SIZE / height;
      height = MAX_SIZE;
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, width, height);
    
    // Compress to JPEG, 70% quality
    const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.7);
    currentImageBase64 = compressedDataUrl;
    
    // Show preview
    imagePreview.src = currentImageBase64;
    imagePreviewContainer.classList.remove('hidden');
    handleInputChange(); // Enable send button if needed
  }

  function handleInputChange() {
    autoResizeTextarea();
    sendBtn.disabled = !userInput.value.trim() && !currentImageBase64;
  }

  function handleKeydown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (userInput.value.trim()) {
        handleSubmit(new Event('submit'));
      }
    }
  }

  function autoResizeTextarea() {
    userInput.style.height = 'auto';
    userInput.style.height = Math.min(userInput.scrollHeight, 120) + 'px';
  }

  // ─── SUBMIT HANDLER ───
  async function handleSubmit(e) {
    e.preventDefault();
    const text = userInput.value.trim();
    if (!text && !currentImageBase64) return;

    // Hide welcome screen
    if (!welcomeScreen.classList.contains('hidden')) {
      welcomeScreen.classList.add('hidden');
    }

    // Capture the image before clearing state
    const attachedImage = currentImageBase64;

    // Clear inputs immediately for better UX
    userInput.value = '';
    userInput.style.height = 'auto';
    currentImageBase64 = null;
    fileInput.value = '';
    imagePreviewContainer.classList.add('hidden');
    sendBtn.disabled = true;

    // Add user message to UI
    addMessage('user', text, attachedImage);

    // Show typing indicator
    showTyping();

    // Guest limitation logic
    if (!currentUser) {
      guestCount++;
      localStorage.setItem('stylebot_guest_count', guestCount);
      if (guestCount >= 2) {
        setTimeout(() => loginModal.classList.add('active'), 2000);
      }
    }

    try {
      const response = await callGeminiAPI(text);
      hideTyping();
      addMessage('bot', response);
    } catch (error) {
      hideTyping();
      const errorHtml = `<div style="color: #ff6b6b; padding: 10px; border: 1px solid #ff6b6b; border-radius: 8px;">
        <strong>Error:</strong> ${escapeHTML(error.message)}<br><br>
        Please check if your backend server is running.
      </div>`;
      addMessage('bot', errorHtml);
    }
  }

  // ─── AI INTEGRATION ───
  async function callGeminiAPI(query) {

    // Build conversation history safely for Gemini (must alternate user/model)
    const apiHistory = [];
    
    // We use all chatHistory up to this point (addMessage already pushed the latest user query)
    const recentHistory = chatHistory.slice(-10);
    
    for (const msg of recentHistory) {
      const role = msg.role === 'user' ? 'user' : 'model';
      const cleanText = msg.text ? msg.text.replace(/<[^>]+>/g, '') : '';
      
      const parts = [];
      if (cleanText) parts.push({ text: cleanText });
      
      if (msg.image) {
        const base64Data = msg.image.split(',')[1]; // Strip "data:image/jpeg;base64,"
        parts.push({
          inlineData: {
            mimeType: 'image/jpeg',
            data: base64Data
          }
        });
      }
      
      // Prevent consecutive identical roles by combining parts
      if (apiHistory.length > 0 && apiHistory[apiHistory.length - 1].role === role) {
        apiHistory[apiHistory.length - 1].parts.push(...parts);
      } else {
        if (parts.length > 0) {
          apiHistory.push({ role, parts });
        }
      }
    }
    
    // Ensure the first message is from 'user'
    if (apiHistory.length > 0 && apiHistory[0].role !== 'user') {
      apiHistory.shift();
    }

    // Call our local Python backend instead of Google directly
    const url = '/api/v1/chat';
    
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: {
          role: 'user',
          parts: [{ text: typeof SYSTEM_PROMPT !== 'undefined' ? SYSTEM_PROMPT : 'You are a fashion AI.' }]
        },
        contents: apiHistory,
        generationConfig: { temperature: 0.7 }
      })
    });

    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.error?.message || "Failed to connect to AI provider");
    }

    const data = await response.json();
    if (!data.candidates || data.candidates.length === 0) {
      throw new Error("No response generated by AI");
    }

    const markdownText = data.candidates[0].content.parts[0].text;
    return parseMarkdown(markdownText);
  }

  function parseMarkdown(text) {
    // Basic Markdown parser for AI responses
    let html = text
      .replace(/</g, '&lt;').replace(/>/g, '&gt;') // Escape HTML
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>') // Bold
      .replace(/\*(.*?)\*/g, '<em>$1</em>') // Italic
      .replace(/^### (.*$)/gim, '<h3>$1</h3>') // H3
      .replace(/^## (.*$)/gim, '<h2>$1</h2>') // H2
      .replace(/^# (.*$)/gim, '<h1>$1</h1>') // H1
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" style="color: var(--accent); font-weight: 500; text-decoration: underline;">$1</a>') // Links
      .replace(/^(?:-|\*)\s+(.*$)/gim, '<li>$1</li>'); // Lists
      
    // Wrap lists properly
    html = html.replace(/(<li>.*<\/li>(\s*)*)+/g, match => `<ul style="margin: 8px 0; padding-left: 20px;">${match}</ul>`);
    
    // Convert newlines to paragraphs/breaks
    html = html.split('\n').filter(line => line.trim() !== '').map(line => {
      if (line.startsWith('<ul') || line.startsWith('<li') || line.startsWith('<h') || line.startsWith('</ul>')) return line;
      return `<p style="margin-bottom: 8px;">${line}</p>`;
    }).join('');

    return html;
  }

  // ─── MESSAGE RENDERING ───
  function addMessage(role, text, imageBase64 = null) {
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    // Store in history
    chatHistory.push({
      role,
      text: role === 'user' ? text : text.replace(/<[^>]+>/g, '').substring(0, 200),
      html: role === 'bot' ? text : null,
      image: imageBase64,
      timestamp: now.toISOString(),
      category: 'fashion'
    });
    saveChatHistory();

    // Create message element
    const msgEl = document.createElement('div');
    msgEl.className = `message ${role}`;

    const avatar = role === 'bot' ? '👗' : '👤';
    const bubbleContent = role === 'bot' ? text : escapeHTML(text);
    
    let imgHTML = '';
    if (imageBase64) {
      imgHTML = `<img src="${imageBase64}" class="message-image" alt="Uploaded photo" />`;
    }

    let actionsHTML = '';
    if (role === 'bot' && text !== REJECTION_RESPONSE) {
      actionsHTML = `
        <div class="message-actions">
          <button class="msg-action-btn bookmark-btn" title="Save outfit">🔖</button>
          <button class="msg-action-btn copy-btn" title="Copy response">📋</button>
        </div>`;
    }

    msgEl.innerHTML = `
      <div class="message-avatar">${avatar}</div>
      <div class="message-content">
        <div class="message-bubble">${imgHTML}${bubbleContent}</div>
        <span class="message-time">${timeStr}</span>
        ${actionsHTML}
      </div>
    `;

    // Bind action buttons
    const bookmarkBtn = msgEl.querySelector('.bookmark-btn');
    if (bookmarkBtn) {
      bookmarkBtn.addEventListener('click', () => {
        const lastUserMsg = chatHistory.filter(m => m.role === 'user').pop();
        const queryText = lastUserMsg ? lastUserMsg.text : 'Outfit';
        savedOutfits.push({ query: queryText, timestamp: now.toISOString() });
        saveSavedOutfits();
        bookmarkBtn.textContent = '✅';
        setTimeout(() => { bookmarkBtn.textContent = '🔖'; }, 1500);
      });
    }

    const copyBtn = msgEl.querySelector('.copy-btn');
    if (copyBtn) {
      copyBtn.addEventListener('click', () => {
        const plainText = text.replace(/<[^>]+>/g, '').replace(/\n{3,}/g, '\n\n');
        navigator.clipboard.writeText(plainText).then(() => {
          copyBtn.textContent = '✅';
          setTimeout(() => { copyBtn.textContent = '📋'; }, 1500);
        });
      });
    }

    messagesArea.appendChild(msgEl);
    scrollToBottom();
  }

  function restoreMessages() {
    if (chatHistory.length === 0) return;

    welcomeScreen.classList.add('hidden');

    // Restore last 30 messages
    const recent = chatHistory.slice(-30);
    for (const msg of recent) {
      const msgEl = document.createElement('div');
      msgEl.className = `message ${msg.role}`;
      const avatar = msg.role === 'bot' ? '👗' : '👤';
      const content = msg.role === 'bot' && msg.html ? msg.html : escapeHTML(msg.text);
      
      let imgHTML = '';
      if (msg.image) {
        imgHTML = `<img src="${msg.image}" class="message-image" alt="Uploaded photo" />`;
      }
      
      const time = new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

      msgEl.innerHTML = `
        <div class="message-avatar">${avatar}</div>
        <div class="message-content">
          <div class="message-bubble">${imgHTML}${content}</div>
          <span class="message-time">${time}</span>
        </div>
      `;
      // No animation for restored messages
      msgEl.style.animation = 'none';
      messagesArea.appendChild(msgEl);
    }
    scrollToBottom();
  }

  // ─── TYPING INDICATOR ───
  function showTyping() {
    typingIndicator.classList.remove('hidden');
    scrollToBottom();
  }

  function hideTyping() {
    typingIndicator.classList.add('hidden');
  }

  // ─── SCROLL ───
  function scrollToBottom() {
    requestAnimationFrame(() => {
      chatContainer.scrollTop = chatContainer.scrollHeight;
    });
  }

  // ─── CLEAR HISTORY ───
  function handleClearHistory() {
    if (!confirm('Clear all chat history? This cannot be undone.')) return;
    chatHistory = [];
    savedOutfits = [];
    localStorage.removeItem(STORAGE_KEYS.HISTORY);
    localStorage.removeItem(STORAGE_KEYS.SAVED);
    messagesArea.innerHTML = '';
    welcomeScreen.classList.remove('hidden');
    renderHistoryList();
    renderSavedOutfits();
  }

  // ─── UTILITIES ───
  function escapeHTML(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  function escapeAttr(str) {
    return str.replace(/"/g, '&quot;').replace(/'/g, '&#39;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function truncate(str, len) {
    return str.length > len ? str.substring(0, len) + '…' : str;
  }

  // ─── SWIPE BACK GESTURE ───
  let touchStartX = 0;
  window.addEventListener('touchstart', (e) => {
    // Support 2-finger touch
    if (e.touches.length >= 2) {
      touchStartX = e.touches[0].screenX;
    } else {
      touchStartX = 0;
    }
  }, {passive: true});

  window.addEventListener('touchend', (e) => {
    if (touchStartX > 0 && e.changedTouches.length > 0) {
      const touchEndX = e.changedTouches[0].screenX;
      // Right swipe threshold
      if (touchEndX > touchStartX + 100) { 
        window.location.href = 'index.html';
      }
      touchStartX = 0;
    }
  });

  let wheelSwipeAcc = 0;
  let wheelTimeout;
  window.addEventListener('wheel', (e) => {
    // Detect horizontal trackpad swipe
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && e.deltaX < -5) {
      wheelSwipeAcc += Math.abs(e.deltaX);
      if (wheelSwipeAcc > 250) { // 250px swipe threshold
        window.location.href = 'index.html';
        wheelSwipeAcc = 0;
      }
    } else {
      wheelSwipeAcc = 0;
    }
    clearTimeout(wheelTimeout);
    wheelTimeout = setTimeout(() => { wheelSwipeAcc = 0; }, 300);
  }, {passive: true});

  // ─── START ───
  init();
})();
