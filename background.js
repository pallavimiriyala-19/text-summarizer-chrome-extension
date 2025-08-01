// Store selected text temporarily
let selectedText = '';

// Add a keep-alive mechanism to prevent the service worker from being terminated
let keepAliveInterval = null;

function startKeepAlive() {
  // Send a message to ourselves every 25 seconds to keep the service worker active
  if (keepAliveInterval) {
    clearInterval(keepAliveInterval);
  }
  
  keepAliveInterval = setInterval(() => {
    console.log('Background service worker keep-alive ping');
    self.registration.update(); // Force update to keep active
  }, 25000);
}

// Start the keep-alive when the service worker activates
self.addEventListener('activate', () => {
  startKeepAlive();
});

// Also respond to any fetch events to keep alive
self.addEventListener('fetch', (event) => {
  // Just log and let it pass through
  if (event.request.url.includes('keep-alive')) {
    console.log('Keep-alive fetch received');
  }
});

// Force an immediate service worker registration
// This is needed to address the "No SW" error
try {
  // Log initialization to confirm service worker setup
  console.log("Background service worker initializing...");
  
  // Improved service worker registration
  self.addEventListener('install', (event) => {
    console.log('Service worker installed');
    // Skip waiting to ensure the service worker activates immediately
    event.waitUntil(self.skipWaiting());
  });
  
  self.addEventListener('activate', (event) => {
    console.log('Service worker activated');
    // Claim all clients to ensure the service worker is controlling everything
    event.waitUntil(clients.claim());
  });
} catch (e) {
  console.error('Service worker registration error:', e);
}

// We'll start with the full popup by default
chrome.action.setPopup({ popup: 'popup.html' })
  .then(() => {
    console.log('Initial popup set to full version');
  })
  .catch((error) => {
    console.error('Error setting popup:', error);
  });

// Listen for messages from popup
chrome.runtime.onMessage.addListener(function(request, sender, sendResponse) {
  console.log('Background received message:', request.action);
  
  // Reset keep-alive timer on any message received
  startKeepAlive();
  
  // Handle ping
  if (request.action === 'ping') {
    console.log('Ping received, sending response');
    sendResponse({ status: 'background_active' });
    return true;
  }
  
  // Handle get selected text
  if (request.action === 'getSelectedText') {
    console.log('Returning selected text:', selectedText ? `Yes (${selectedText.length} chars)` : 'No');
    sendResponse({ selectedText: selectedText });
    return true;
  }
  
  // Handle selection activation
  if (request.action === 'activateSelection') {
    console.log('Handling activateSelection request');
    
    // Execute content script directly when needed
    chrome.tabs.query({ active: true, currentWindow: true }, function(tabs) {
      if (!tabs || tabs.length === 0) {
        console.error('No active tab found');
        sendResponse({ error: 'No active tab found' });
        return;
      }
      
      const tab = tabs[0];
      const url = tab.url;
      console.log('Activating selection on tab:', tab.id, 'URL:', url);
      
      // Check if URL is supported
      if (url.startsWith('chrome://') || 
          url.startsWith('chrome-extension://') ||
          url.startsWith('edge://') ||
          url.startsWith('about:') ||
          url.startsWith('file://')) {
        console.error('Cannot run on protected page:', url);
        sendResponse({ error: 'Cannot run on browser system pages. Please try on a regular website.' });
        return;
      }
      
      console.log('Injecting script into tab:', tab.id);
      
      // Execute the selection script directly
      chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: activateTextSelection
      })
      .then(() => {
        console.log('Script injection successful');
        sendResponse({ status: 'Selection mode activated. Please select text and click to capture it.' });
      })
      .catch((error) => {
        console.error('Script injection failed:', error);
        sendResponse({ error: error.message || 'Error activating selection mode' });
      });
    });
    
    // Return true to indicate we'll respond asynchronously
    return true;
  }
  
  // Handle when text is selected
  if (request.action === 'selectionComplete') {
    // Use the correct property name based on what the injected script sends
    selectedText = request.text || request.selectedText || '';
    console.log('Selection received, length:', selectedText.length);
    
    // Store selected text to make sure it persists
    chrome.storage.local.set({ 'lastSelectedText': selectedText }, function() {
      console.log('Text saved in storage for retrieval');
      
      // Try to open the popup after a delay
      setTimeout(function() {
        try {
          chrome.action.openPopup();
          console.log('Popup opened');
        } catch (error) {
          console.error('Could not open popup:', error);
          // Create notification as fallback
          try {
            chrome.notifications.create({
              type: 'basic',
              iconUrl: 'icons/icon48.png',
              title: 'Text Selected',
              message: 'Text selected successfully. Click the extension icon to view the summary.'
            });
            console.log('Notification created');
          } catch (notifyError) {
            console.error('Failed to create notification:', notifyError);
          }
        }
      }, 300);
      
      sendResponse({ status: 'success' });
    });
    
    return true;
  }
  
  // Default response for unknown actions
  console.log('Unknown action:', request.action);
  sendResponse({ error: 'Unknown action: ' + request.action });
  return true;
});

// This function will be injected into the page to handle text selection
function activateTextSelection() {
  console.log("Text selection function injected into page");
  
  // Create a notification element
  const notificationContainer = document.createElement('div');
  notificationContainer.id = 'text-summarizer-notification';
  notificationContainer.style.position = 'fixed';
  notificationContainer.style.top = '20px';
  notificationContainer.style.left = '50%';
  notificationContainer.style.transform = 'translateX(-50%)';
  notificationContainer.style.backgroundColor = '#3498db';
  notificationContainer.style.color = 'white';
  notificationContainer.style.padding = '10px 20px';
  notificationContainer.style.borderRadius = '5px';
  notificationContainer.style.zIndex = '2147483647';
  notificationContainer.style.fontFamily = 'Arial, sans-serif';
  notificationContainer.style.boxShadow = '0 2px 10px rgba(0,0,0,0.2)';
  notificationContainer.style.fontSize = '16px';
  notificationContainer.textContent = 'Select text on the page, then click anywhere to capture it';
  document.body.appendChild(notificationContainer);
  console.log("Notification displayed to user");
  
  // Handler function to capture selection
  function captureSelection() {
    console.log("Capture selection handler triggered");
    // Get the selected text
    const selectedText = window.getSelection().toString().trim();
    
    // Remove notification and event listener
    if (notificationContainer.parentNode) {
      notificationContainer.parentNode.removeChild(notificationContainer);
    }
    document.removeEventListener('click', captureSelection);
    
    // Show result notification
    const resultNotification = document.createElement('div');
    resultNotification.style.position = 'fixed';
    resultNotification.style.top = '20px';
    resultNotification.style.left = '50%';
    resultNotification.style.transform = 'translateX(-50%)';
    resultNotification.style.padding = '10px 20px';
    resultNotification.style.borderRadius = '5px';
    resultNotification.style.zIndex = '2147483647';
    resultNotification.style.fontFamily = 'Arial, sans-serif';
    resultNotification.style.boxShadow = '0 2px 10px rgba(0,0,0,0.2)';
    resultNotification.style.fontSize = '16px';
    
    if (selectedText) {
      console.log("Text selected, length:", selectedText.length);
      resultNotification.textContent = 'Text selected! Opening summary...';
      resultNotification.style.backgroundColor = '#4caf50';
      resultNotification.style.color = 'white';
      
      // Send the selected text back to the extension
      try {
        chrome.runtime.sendMessage({ 
          action: 'selectionComplete', 
          text: selectedText
        });
        console.log("Selection sent to extension");
      } catch (e) {
        console.error("Error sending selection to extension:", e);
        resultNotification.textContent = 'Error: ' + e.message;
        resultNotification.style.backgroundColor = '#f44336';
      }
    } else {
      console.log("No text was selected");
      resultNotification.textContent = 'No text was selected. Please try again.';
      resultNotification.style.backgroundColor = '#f44336';
      resultNotification.style.color = 'white';
    }
    
    document.body.appendChild(resultNotification);
    
    // Remove result notification after 2 seconds
    setTimeout(() => {
      if (resultNotification.parentNode) {
        resultNotification.parentNode.removeChild(resultNotification);
      }
    }, 2000);
  }
  
  // Add the click listener with a slight delay to avoid immediate triggering
  setTimeout(() => {
    console.log("Adding click handler for text selection");
    document.addEventListener('click', captureSelection);
  }, 100);
  
  // Return something to indicate success
  return { status: 'Selection mode activated' };
} 