console.log('Renderer is running with Multi-Tab Support!')

const NEWS_API_KEY = '7177a39b9cf64fa980c885ee3723e782'
// Wrapped in a reliable CORS proxy to bypass NewsAPI client-side restrictions
const NEWS_URL     = `https://api.allorigins.win/raw?url=${encodeURIComponent(`https://newsapi.org/v2/top-headlines?country=us&pageSize=10&apiKey=${NEWS_API_KEY}`)}`

window.addEventListener('DOMContentLoaded', () => {

  // ── elements ───────────────────────────────────────────

  const contextMenu = document.getElementById('context-menu')
  const cmOpenTab = document.getElementById('cm-open-tab')
  const cmDownload = document.getElementById('cm-download')


  const webviewContainer = document.getElementById('webview-container')
  const tabsContainer   = document.getElementById('tabs-container')
  const newTabButton    = document.getElementById('new-tab-btn')
  
  const urlInput        = document.getElementById('url-bar')
  const goButton        = document.getElementById('go-btn')
  const backButton      = document.getElementById('back-btn')
  const forwardButton   = document.getElementById('forward-btn')
  const reloadButton    = document.getElementById('reload-btn')

  const themeToggleBtn  = document.getElementById('theme-toggle-btn')

  const loadingBar      = document.getElementById('loading-bar')
  const errorBar        = document.getElementById('error-bar')
  const errorText       = document.getElementById('error-text')
  const homeScreen      = document.getElementById('home')
  const statusBar       = document.getElementById('status-bar')

  const newsToggleBtn   = document.getElementById('news-toggle-btn')
  const newsFeed        = document.getElementById('news-feed')
  const newsLoading     = document.getElementById('news-loading')
  const newsError       = document.getElementById('news-error')


  // ── Create Autocomplete Container Dynamically ─────────
  const autocompleteList = document.createElement('div')
  autocompleteList.className = 'url-autocomplete-list'
  if (urlInput && urlInput.parentNode) {
    urlInput.parentNode.style.position = 'relative'
    urlInput.parentNode.appendChild(autocompleteList)
  }

  // ── tab management state ───────────────────────────────
  let tabs = []
  let activeTabId = null


  

  // ── create a new tab ───────────────────────────────────
  function createTab(url = '') {
    const tabId = 'tab-' + Date.now() + Math.random().toString(36).substr(2, 5)
    
    // 1. Create Tab UI Element
    const tabElement = document.createElement('div')
    tabElement.className = 'tab'
    tabElement.id = `ui-${tabId}`
    tabElement.style.cssText = `
      padding: 6px 12px;
      background: #2a2a3d;
      color: #a0a0c0;
      border-radius: 4px 4px 0 0;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 13px;
      user-select: none;
    `
    

    // INSERT THIS NEW BLOCK RIGHT HERE:
    const faviconImg = document.createElement('img')
    faviconImg.className = 'tab-favicon'
    // A clean SVG globe string as a default fallback icon
    faviconImg.src = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="%23a0a0c0" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg>`
    faviconImg.style.cssText = `
      width: 14px;
      height: 14px;
      object-fit: contain;
      flex-shrink: 0;
    `

    const titleSpan = document.createElement('span')
    titleSpan.textContent = url ? 'Loading...' : 'New Tab'
    titleSpan.className = 'tab-title'
    
    const closeBtn = document.createElement('span')
    closeBtn.innerHTML = '&times;'
    closeBtn.style.cssText = 'cursor: pointer; font-weight: bold; font-size: 14px;'
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation()
      closeTab(tabId)
    })

    tabElement.appendChild(faviconImg) 
    tabElement.appendChild(titleSpan)
    tabElement.appendChild(closeBtn)
    tabElement.addEventListener('click', () => switchTab(tabId))

    // Listen for a double-click anywhere on the tab pill to close it
    tabElement.addEventListener('dblclick', (e) => {
    // Prevent any weird side effects or double-firing if they clicked near an edge
    e.preventDefault() 
    closeTab(tabId)
})
    
    if (tabsContainer) tabsContainer.appendChild(tabElement)

    // 2. Create corresponding Webview Element
    const webview = document.createElement('webview')
    webview.id = tabId
    webview.style.cssText = 'position: absolute; top:0; left:0; width:100%; height:100%; visibility: hidden;'
    // Enable plugins / node integration if your app configuration needs it
    webview.setAttribute('allowpopups', '') 
    webview.setAttribute('preload', 'webview-preload.js')

    if (webviewContainer) webviewContainer.appendChild(webview)

    const tabData = {
      id: tabId,
      tabElement: tabElement,
      webview: webview,
      titleElement: titleSpan,
      faviconElement: faviconImg // Store the reference here!
    }

    tabs.push(tabData)
    
    // Wire up webview infrastructure listeners to this new instance
    attachWebviewEvents(tabData)

    // Navigate if an initial URL is passed, else keep home screen active
    if (url) {
      if (homeScreen) homeScreen.style.display = 'none'
      webview.style.visibility = 'visible'
      webview.src = ensureValidURL(url)
    } else {
      if (homeScreen) homeScreen.style.display = 'block'
    }

    switchTab(tabId)
  }

  // ── switch active tab ──────────────────────────────────
  function switchTab(tabId) {
    activeTabId = tabId

    tabs.forEach(tab => {
      if (tab.id === tabId) {
        // Activate via class instead of harsh inline styles
        tab.tabElement.classList.add('active-state')
        // Strip out the old inline color overrides so the CSS class can take over
        tab.tabElement.style.background = ''
        tab.tabElement.style.color = ''
        
      if (tab.webview.src) {
        tab.webview.style.visibility = 'visible'
        if (homeScreen) homeScreen.style.display = 'none'
        if (urlInput) urlInput.value = tab.webview.getURL() || tab.webview.src
      } else {
        // ── This runs when switching to an empty/new tab ──
      tab.webview.style.visibility = 'hidden'
      if (homeScreen) homeScreen.style.display = 'block'
  
        // ADD THIS LINE HERE: Reset the icon back to the default globe SVG
      if (tab.faviconElement) {
        tab.faviconElement.src = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="%23a0a0c0" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg>`
      }
  
      if (urlInput) {
        urlInput.value = '' 
        setTimeout(() => urlInput.focus(), 50) 
      }
    }


      } else {
        // Deactivate others
        tab.tabElement.classList.remove('active-state')
        tab.tabElement.style.background = ''
        tab.tabElement.style.color = ''
        tab.webview.style.visibility = 'hidden'
      }
    })

    updateNavButtons()
  }

  
 // ── close a tab ────────────────────────────────────────
  function closeTab(tabId) {
    const tabIndex = tabs.findIndex(t => t.id === tabId)
    if (tabIndex === -1) return

    const tabToRemove = tabs[tabIndex]
    
    // Clean DOM elements
    if (tabToRemove.tabElement) tabToRemove.tabElement.remove()
    if (tabToRemove.webview) tabToRemove.webview.remove()

    tabs.splice(tabIndex, 1)

    // Handle active focus reallocation
    if (activeTabId === tabId) {
      if (tabs.length > 0) {
        // Target adjacent tab
        const nextActiveIndex = Math.min(tabIndex, tabs.length - 1)
        switchTab(tabs[nextActiveIndex].id)
      } else {
        // Auto-spawn a fresh new tab if all tabs were closed
        activeTabId = null
        createTab()
      }
    }

    saveSession()
  }

  // ── get active tab instance helper ─────────────────────
  function getActiveTab() {
    return tabs.find(t => t.id === activeTabId)
  }

  // ── navigate contextually ──────────────────────────────
  function navigate(rawURL) {
    try {
      const validURL = ensureValidURL(rawURL)
      const activeTab = getActiveTab()
      
      if (!activeTab) {
        // Fallback fallback: auto-spawn a tab if somehow navigating into nothing
        createTab(rawURL)
        return
      }

      if (homeScreen) homeScreen.style.display = 'none'
      activeTab.webview.style.visibility = 'visible'
      activeTab.webview.src = validURL
      if (urlInput) urlInput.blur()
    } catch (e) {
      showError('Please enter a valid URL — try something like google.com')
    }
  }
  
// ── attach webview events reactively ───────────────────
  function attachWebviewEvents(tab) {
    const wv = tab.webview

    // Combined UI Loader + Context Menu reset into one listener
    wv.addEventListener('did-start-loading', () => {
      if (contextMenu) contextMenu.style.display = 'none'
      if (tab.id !== activeTabId) return
      startLoading(); startSpinner()
    })
    
    wv.addEventListener('did-stop-loading',  () => {
      tab.titleElement.textContent = wv.getTitle() || 'Browse Page'
      if (tab.id !== activeTabId) return
      stopLoading(); stopSpinner(); updateNavButtons()
    })

    wv.addEventListener('page-title-updated', (e) => {
      tab.titleElement.textContent = e.title || 'Browse Page'
    })

   wv.addEventListener('did-navigate', (e) => {
      if (tab.id !== activeTabId) return
      if (urlInput) urlInput.value = e.url
      saveToHistory(e.url) // <-- SAVE TO HISTORY HERE
      saveSession() // <-- ADD THIS LINE HERE
      updateNavButtons()
    })

    wv.addEventListener('did-navigate-in-page', (e) => {
      if (tab.id !== activeTabId) return
      if (urlInput) urlInput.value = e.url
      updateNavButtons()
    })

    wv.addEventListener('update-target-url', (e) => {
      if (tab.id !== activeTabId || !statusBar) return
      if (e.url) { statusBar.textContent = e.url; statusBar.classList.add('visible') }
      else       { statusBar.classList.remove('visible') }
    })

   // Intercept links that want to open in a new tab/window (including aggressive popups)
    wv.addEventListener('new-window', (e) => {
      e.preventDefault() 
      e.stopPropagation()
      const targetUrl = e.url
      if (targetUrl && targetUrl !== 'about:blank' && !targetUrl.startsWith('javascript:')) {
        createTab(targetUrl)
      }
    })

    // Intercept right-clicks inside the webview
    wv.addEventListener('context-menu', (e) => {
      e.preventDefault()
      const params = e.params
      
      if (params.linkURL && params.linkURL !== 'about:blank') {
        if (!contextMenu) return
        
        contextMenu.style.left = `${params.x}px`
        contextMenu.style.top = `${params.y}px`
        contextMenu.style.display = 'block'
        contextMenu.style.pointerEvents = 'auto' 
        
        const currentOpenTab = document.getElementById('cm-open-tab')
        const currentDownload = document.getElementById('cm-download')

        if (currentOpenTab && currentOpenTab.parentNode) {
          const newCmOpenTab = currentOpenTab.cloneNode(true)
          currentOpenTab.parentNode.replaceChild(newCmOpenTab, currentOpenTab)
          
          newCmOpenTab.addEventListener('click', (ev) => {
            ev.stopPropagation()
            createTab(params.linkURL)
            contextMenu.style.display = 'none'
          })
        }
        
        if (currentDownload && currentDownload.parentNode) {
          const newCmDownload = currentDownload.cloneNode(true)
          currentDownload.parentNode.replaceChild(newCmDownload, currentDownload)
          
          newCmDownload.addEventListener('click', (ev) => {
            ev.stopPropagation()
            wv.downloadURL(params.linkURL)
            contextMenu.style.display = 'none'
          })
        }
        
      } else {
        if (contextMenu) {
          contextMenu.style.display = 'none'
        }
      }
    })

    // FIXED: Listen for the click broadcast sent through the host channel from webview-preload.js
    wv.addEventListener('ipc-message', (e) => {
      if (e.channel === 'webview-left-click') {
        if (contextMenu) contextMenu.style.display = 'none'
      }
    })

    // Listen for the webview discovering a favicon
    wv.addEventListener('page-favicon-updated', (e) => {
      if (e.favicons && e.favicons.length > 0) {
        const faviconUrl = e.favicons[0]
        tab.faviconElement.src = faviconUrl
      }
    })

    // Secure fallback handler: if the webview site fails to load the image, revert to the fallback globe safely
    tab.faviconElement.onerror = () => {
      tab.faviconElement.src = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="%23a0a0c0" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg>`
    }
  }


  // ── Theme Management ──────────────────────────────────
  function initTheme() {
    const savedTheme = localStorage.getItem('browser_theme') || 'dark'
    if (savedTheme === 'light') {
      document.body.classList.add('light-theme')
    }
  }

  function toggleTheme() {
    document.body.classList.toggle('light-theme')
    const isLight = document.body.classList.contains('light-theme')
    localStorage.setItem('browser_theme', isLight ? 'light' : 'dark')
  }

  // ── Session Storage Helpers ─────────────────────────────
  function saveSession() {
    const activeUrls = tabs
      .map(t => t.webview ? (t.webview.getURL() || t.webview.src) : '')
      .filter(url => url && !url.startsWith('about:'))
    
    localStorage.setItem('saved_session_tabs', JSON.stringify(activeUrls))
  }

  function restoreSession() {
    const saved = localStorage.getItem('saved_session_tabs')
    if (!saved) return false

    try {
      const urls = JSON.parse(saved)
      if (Array.isArray(urls) && urls.length > 0) {
        urls.forEach(url => createTab(url))
        return true
      }
    } catch (e) {
      console.error('Failed to restore session:', e)
    }
    return false
  }



  // ── error bar ────────────────────────────────────────────
  let errorTimer = null
  function showError(message) {
    if (!errorText || !errorBar) return
    errorText.textContent  = message
    errorBar.style.display = 'flex'
    clearTimeout(errorTimer)
    errorTimer = setTimeout(() => { errorBar.style.display = 'none' }, 3000)
  }

  // ── loading bar ──────────────────────────────────────────
  let loadTimer = null
  function startLoading() {
    if (!loadingBar) return
    clearTimeout(loadTimer)
    loadingBar.style.transition = 'none'
    loadingBar.style.width      = '0%'
    loadingBar.style.opacity    = '1'
    loadTimer = setTimeout(() => {
      loadingBar.style.transition = 'width 0.6s cubic-bezier(0.4, 0, 0.2, 1)'
      loadingBar.style.width      = '75%'
    }, 32)
  }

  function stopLoading() {
    if (!loadingBar) return
    clearTimeout(loadTimer)
    loadingBar.style.transition = 'width 0.2s ease'
    loadingBar.style.width      = '100%'
    loadTimer = setTimeout(() => {
      loadingBar.style.transition = 'opacity 0.3s ease'
      loadingBar.style.opacity    = '0'
      loadTimer = setTimeout(() => {
        loadingBar.style.transition = 'none'
        loadingBar.style.width      = '0%'
      }, 320)
    }, 220)
  }

  // ── spinner ──────────────────────────────────────────────
  function startSpinner() {
    if (!reloadButton) return
    reloadButton.classList.remove('is-spinning')
    void reloadButton.offsetWidth
    reloadButton.classList.add('is-spinning')
  }

  function stopSpinner() {
    if (reloadButton) reloadButton.classList.remove('is-spinning')
  }

  // ── nav button state ─────────────────────────────────────
  function updateNavButtons() {
    const activeTab = getActiveTab()
    if (!activeTab || !activeTab.webview) {
      if (backButton) backButton.disabled = true
      if (forwardButton) forwardButton.disabled = true
      return
    }
    try {
      if (backButton) backButton.disabled    = !activeTab.webview.canGoBack()
      if (forwardButton) forwardButton.disabled = !activeTab.webview.canGoForward()
    } catch(e) {
      // safe fallback if elements are initializing
    }
  }

  // ── wire up navigation control handlers ────────────────
  if (goButton && urlInput) {
    goButton.addEventListener('click', () => navigate(urlInput.value))
  }

  if (urlInput) {
    // 1. Show suggestions when typing
    urlInput.addEventListener('input', () => {
      const matches = getHistoryMatches(urlInput.value)
      renderAutocomplete(matches)
    })

    // 2. Hide dropdown on Enter press and navigate
    urlInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault()
        autocompleteList.style.display = 'none'
        navigate(urlInput.value)
      }
    })

    urlInput.addEventListener('focus', () => urlInput.select())
    
    // 3. Hide dropdown when clicking outside the search bar
    document.addEventListener('click', (e) => {
      if (!urlInput.contains(e.target) && !autocompleteList.contains(e.target)) {
        autocompleteList.style.display = 'none'
      }
    })
  }

  if (backButton) {
    backButton.addEventListener('click', () => {
      const activeTab = getActiveTab()
      if (activeTab) activeTab.webview.goBack()
      setTimeout(updateNavButtons, 100)
    })
  }

  if (forwardButton) {
    forwardButton.addEventListener('click', () => {
      const activeTab = getActiveTab()
      if (activeTab) activeTab.webview.goForward()
      setTimeout(updateNavButtons, 100)
    })
  }

  if (reloadButton) {
    reloadButton.addEventListener('click', () => {
      const activeTab = getActiveTab()
      if (activeTab) activeTab.webview.reload()
    })
  }

  // 📍 ADD THIS BLOCK HERE:
  if (themeToggleBtn) {
    themeToggleBtn.addEventListener('click', () => {
      toggleTheme()
    })
  }

  if (newTabButton) {
    newTabButton.addEventListener('click', () => createTab())
  }

  if (newTabButton) {
    newTabButton.addEventListener('click', () => createTab())
  }

  document.querySelectorAll('.shortcut').forEach(btn => {
    btn.addEventListener('click', () => {
      const url = btn.getAttribute('data-url')
      if (urlInput) urlInput.value = url
      navigate(url)
    })
  })

  // ════════════════════════════════════════════════════════
  // NEWS FEATURE
  // ════════════════════════════════════════════════════════
  let newsFetched = false
  let newsOpen    = false

  if (newsToggleBtn) {
    newsToggleBtn.addEventListener('click', () => {
      if (newsOpen) closeNews() 
      else openNews()
    })
  }

  function openNews() {
    newsOpen = true
    if (newsFeed) newsFeed.classList.add('is-open')
    if (newsToggleBtn) {
      newsToggleBtn.innerHTML = `
        <svg viewBox="0 0 24 24" style="width:13px;height:13px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;">
          <line x1="18" y1="6" x2="6" y2="18"/>
          <line x1="6" y1="6" x2="18" y2="18"/>
        </svg>
        Hide News
      `
    }
    if (!newsFetched) fetchNews()
  }

  function closeNews() {
    newsOpen = false
    if (newsFeed) newsFeed.classList.remove('is-open')
    if (newsToggleBtn) {
      newsToggleBtn.innerHTML = `
        <svg viewBox="0 0 24 24" style="width:13px;height:13px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;">
          <path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2"/>
          <path d="M18 14h-8"/><path d="M15 18h-5"/><path d="M10 6h8v4h-8V6z"/>
        </svg>
        Show News
      `
    }
  }

 async function fetchNews() {
    if (newsLoading) newsLoading.classList.add('visible')
    if (newsError) newsError.classList.remove('visible')
    
    if (newsFeed) {
      const existingCards = newsFeed.querySelectorAll('.news-card')
      existingCards.forEach(card => card.remove())
    }

    try {
      // Bypassing browser restrictions safely by requesting through the Node main process
      if (!window.electronAPI || !window.electronAPI.fetchNewsNative) {
        throw new Error('Electron API channel missing.')
      }
      
      const result = await window.electronAPI.fetchNewsNative()
      
      if (!result.success) {
        throw new Error(result.error || 'Failed to fetch news from backend')
      }

      const data = result.data
      if (data.status !== 'ok') throw new Error(data.message || 'API error')

      if (newsLoading) newsLoading.classList.remove('visible')
      newsFetched = true
      renderArticles(data.articles)

    } catch (error) {
      if (newsLoading) newsLoading.classList.remove('visible')
      if (newsError) newsError.classList.add('visible')
      console.error('News fetch failed:', error.message)
      console.error('Actual News Fetch Error Details:', error)
    }
  }

  function renderArticles(articles) {
    if (!newsFeed || !articles) return
    const clean = articles.filter(a => a.title && a.title !== '[Removed]')

    clean.forEach(article => {
      const card = document.createElement('div')
      card.className = 'news-card'

      // Cleaned up the inner string concatenation to prevent broken HTML tags
      const imageHTML = article.urlToImage
        ? `<img class="news-card-image" src="${article.urlToImage}" alt="" onerror="this.style.display='none'">`
        : placeholderIcon()

      card.innerHTML = `
        ${imageHTML}
        <div class="news-card-body">
          <div class="news-card-source">${article.source.name || 'News'}</div>
          <div class="news-card-title">${article.title}</div>
          <div class="news-card-desc">${article.description || ''}</div>
        </div>
      `

      card.addEventListener('click', () => {
        if (urlInput) urlInput.value = article.url
        navigate(article.url)
      })

      newsFeed.appendChild(card)
    })
  }

  function placeholderIcon() {
    return `
      <div class="news-card-image no-img">
        <svg viewBox="0 0 24 24">
          <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
          <circle cx="8.5" cy="8.5" r="1.5"/>
          <polyline points="21 15 16 10 5 21"/>
        </svg>
      </div>
    `
  }


  // Listen for the main process telling us to open a new tab from an aggressive popup
  if (window.electronAPI && typeof window.electronAPI.onOpenNewTab === 'function') {
    window.electronAPI.onOpenNewTab((url) => {
      if (url && url !== 'about:blank') {
        createTab(url) // Runs your custom UI tab generator!
      }
    })
  }


  // Listen for file download progress updates from the main process
  if (window.electronAPI && typeof window.electronAPI.onDownloadStatus === 'function') {
    window.electronAPI.onDownloadStatus((data) => {
      if (!statusBar) return;

      statusBar.classList.add('visible');

      if (data.state === 'progressing') {
        statusBar.textContent = `Downloading ${data.fileName}: ${data.progress}%`;
      } else if (data.state === 'completed') {
        statusBar.textContent = `✅ ${data.fileName} downloaded successfully!`;
        // Hide the message automatically after 4 seconds
        setTimeout(() => statusBar.classList.remove('visible'), 4000);
      } else if (data.state === 'failed' || data.state === 'interrupted') {
        statusBar.textContent = `❌ Download failed: ${data.fileName}`;
        setTimeout(() => statusBar.classList.remove('visible'), 4000);
      }
    });
  }

 // Close the context menu if the user left-clicks anywhere OUTSIDE of it
  document.addEventListener('click', (e) => {
    if (contextMenu && !contextMenu.contains(e.target)) {
      contextMenu.style.display = 'none'
    }
  })


  // ── History Helper Functions ───────────────────────────
  function saveToHistory(url) {
    if (!url || url.startsWith('about:') || url.startsWith('data:')) return
    let history = JSON.parse(localStorage.getItem('browser_history') || '[]')
    
    // Prevent duplicate adjacent entries and keep the last 100 unique URLs
    history = history.filter(item => item !== url)
    history.unshift(url)
    if (history.length > 100) history.pop()
    
    localStorage.setItem('browser_history', JSON.stringify(history))
  }

  function getHistoryMatches(query) {
    if (!query) return []
    const history = JSON.parse(localStorage.getItem('browser_history') || '[]')
    const q = query.toLowerCase().trim()
    return history.filter(url => url.toLowerCase().includes(q)).slice(0, 5)
  }

  function renderAutocomplete(matches) {
    autocompleteList.innerHTML = ''
    if (matches.length === 0) {
      autocompleteList.style.display = 'none'
      return
    }

    matches.forEach(url => {
      const item = document.createElement('div')
      item.className = 'autocomplete-item'
      item.textContent = url
      item.addEventListener('click', () => {
        if (urlInput) urlInput.value = url
        autocompleteList.style.display = 'none'
        navigate(url)
      })
      autocompleteList.appendChild(item)
    })

    autocompleteList.style.display = 'block'
  }


  // ── Initialize App Theme & Saved Session ──────────────
    initTheme()

    const restored = restoreSession()
    if (!restored) {
      createTab()
    }
})

// ── url utilities ──────────────────────────────────────────
function validateURL(url) {
  try {
    const parsed = new URL(url)
    if (!parsed.hostname.includes('.')) return false
    return true
  } catch (e) { return false }
}

function ensureValidURL(url) {
  url = url.trim()
  if (!url) throw new Error('Empty URL')

  if (url.startsWith('http://') || url.startsWith('https://')) {
    if (validateURL(url)) return url
    throw new Error('Invalid URL')
  }

  const withProtocol = `https://${url}`
  if (validateURL(withProtocol)) return withProtocol

  return `https://www.google.com/search?q=${encodeURIComponent(url)}`
}