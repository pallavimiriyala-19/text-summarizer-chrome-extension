document.addEventListener('DOMContentLoaded', function() {
  console.log('Popup loaded');
  
  // DOM Elements
  const apiKeyInput = document.getElementById('api-key');
  const saveApiKeyBtn = document.getElementById('save-api-key');
  const activateSelectionBtn = document.getElementById('activate-selection');
  const summarySection = document.getElementById('summary-section');
  const controlsSection = document.getElementById('controls-section');
  const contentSection = document.getElementById('content-section');
  const summaryContent = document.getElementById('summary-content');
  const copyBtn = document.getElementById('copy-summary');
  const lengthSlider = document.getElementById('length-slider');
  const lengthValue = document.getElementById('length-value');
  const temperatureSlider = document.getElementById('temperature-slider');
  const temperatureValue = document.getElementById('temperature-value');
  const qaSection = document.getElementById('qa-section');
  const questionInput = document.getElementById('question-input');
  const submitQuestionBtn = document.getElementById('submit-question');
  const answerContent = document.getElementById('answer-content');
  const selectionInstructions = document.getElementById('selection-instructions');
  const selectionLoading = document.getElementById('selection-loading');
  const testApiBtn = document.getElementById('test-api-connection');
  const apiTestResult = document.getElementById('api-test-result');
  const debugInfo = document.getElementById('debug-info');
  const debugSection = document.querySelector('.debug-section');
  const clearChatBtn = document.getElementById('clear-chat');
  const chatMessages = document.getElementById('chat-messages');
  
  let selectedText = '';
  let currentSummary = '';
  let selectionTimeout = null;
  
  // Add a conversation history array to store all interactions
  let conversationHistory = [];
  
  console.log('Button status check:');
  console.log('- activateSelectionBtn exists:', !!activateSelectionBtn);
  console.log('- selectionInstructions exists:', !!selectionInstructions);
  
  // Check if URL is protected/unsupported
  function isProtectedUrl(url) {
    return url && (
      url.startsWith('chrome://') || 
      url.startsWith('chrome-extension://') ||
      url.startsWith('about:') ||
      url.startsWith('edge://') ||
      url.startsWith('file://')
    );
  }
  
  // Initialize popup UI
  initializePopup();
  
  // Add a background service worker checker
  checkServiceWorkerStatus();
  
  // Add clear chat functionality
  if (clearChatBtn) {
    clearChatBtn.addEventListener('click', function() {
      if (chatMessages) {
        chatMessages.innerHTML = '';
        conversationHistory = [];
        showNotification('Conversation cleared');
      }
    });
  }
  
  function initializePopup() {
    console.log('Initializing popup');
    
    // Check the current tab
    chrome.tabs.query({ active: true, currentWindow: true }, function(tabs) {
      if (tabs && tabs.length > 0) {
        const currentUrl = tabs[0].url;
        console.log('Current URL:', currentUrl);
        
        // Check if URL is supported
        if (isProtectedUrl(currentUrl)) {
          console.log('Protected URL detected, disabling button');
          // Show warning for unsupported URLs
          if (activateSelectionBtn) {
            activateSelectionBtn.disabled = true;
            activateSelectionBtn.title = 'Not available on browser system pages';
          }
          
          if (selectionInstructions) {
            selectionInstructions.innerHTML = '<p><b>⚠️ Warning:</b> Text selection is not available on browser system pages. Please navigate to a regular website.</p>';
          }
          
          // Show in debug info too
          if (debugInfo) {
            debugInfo.textContent = 'This extension cannot run on protected browser pages. Please try on a regular website.';
            debugInfo.style.display = 'block';
          }
        } else {
          console.log('Regular URL detected, enabling button');
          // Regular website - enable normally
          if (activateSelectionBtn) {
            activateSelectionBtn.disabled = false;
            activateSelectionBtn.title = 'Select text on the page';
          }
        }
      }
    });
    
    // Check for stored selected text
    checkForStoredText();
    
    // Initialize UI
    initializeUI();
  }
  
  function initializeUI() {
    // Show debug section by default on initial load
    if (debugSection) {
      debugSection.classList.remove('hidden');
    }
    
    // Check for stored selected text
    checkForStoredText();
  }
  
  function checkServiceWorkerStatus() {
    // Ping the background script to check if it's alive
    try {
      chrome.runtime.sendMessage({action: 'ping'}, function(response) {
        if (chrome.runtime.lastError) {
          console.warn('Service worker status check failed:', chrome.runtime.lastError);
          // Don't show error in the UI if everything else seems to be working
          return;
        }
        
        if (response && response.status === 'background_active') {
          console.log('Background service worker is active');
        } else {
          console.warn('Background service worker returned unexpected response:', response);
        }
      });
    } catch (e) {
      console.error('Error checking service worker status:', e);
    }
    
    // Try to keep the service worker alive by sending periodic pings
    setInterval(() => {
      try {
        chrome.runtime.sendMessage({action: 'ping'}, () => {
          // Ignore errors here, just trying to keep the SW alive
          if (chrome.runtime.lastError) {
            // Suppress the error from the console
          }
        });
      } catch (e) {
        // Suppress errors
      }
    }, 20000);
  }
  
  // Check for stored selected text on popup initialization
  function checkForStoredText() {
    console.log('Checking for stored text');
    chrome.storage.local.get(['lastSelectedText'], function(result) {
      if (result.lastSelectedText) {
        console.log(`Found stored text (${result.lastSelectedText.length} chars)`);
        selectedText = result.lastSelectedText;
        generateSummary(selectedText);
        
        // Clear the stored text to avoid showing it again on next popup open
        chrome.storage.local.remove(['lastSelectedText']);
      }
    });
  }
  
  // Load saved API key
  chrome.storage.sync.get(['apiKey'], function(result) {
    if (result.apiKey) {
      apiKeyInput.value = result.apiKey;
      validateApiKeyFormat(result.apiKey); // Validate on load
    }
  });
  
  // Add real-time validation for API key format
  if (apiKeyInput) {
    apiKeyInput.addEventListener('input', function() {
      const apiKey = apiKeyInput.value;
      if (apiKey && !apiKey.startsWith('AI')) {
        apiKeyInput.style.border = '1px solid #f44336';
        
        if (debugInfo) {
          debugInfo.textContent = 'Warning: Google Gemini API keys should start with "AI". Check that you\'re using a key from Google AI Studio, not Google Cloud.';
          debugInfo.style.display = 'block';
        }
      } else {
        apiKeyInput.style.border = '';
        
        if (debugInfo) {
          debugInfo.style.display = 'none';
        }
      }
    });
  }
  
  // Function to validate API key format
  function validateApiKeyFormat(apiKey) {
    const isValid = apiKey && apiKey.trim().startsWith('AI');
    
    if (apiKeyInput) {
      if (!isValid && apiKey.trim() !== '') {
        apiKeyInput.style.border = '2px solid #f44336';
        if (debugInfo) {
          debugInfo.textContent = 'Warning: API key format appears invalid. Google Gemini API keys should start with "AI".';
          debugInfo.style.display = 'block';
        }
      } else {
        apiKeyInput.style.border = '';
        if (debugInfo && debugInfo.textContent.includes('Warning: API key format')) {
          debugInfo.style.display = 'none';
        }
      }
    }
    
    return isValid;
  }
  
  // Save API key
  if (saveApiKeyBtn) {
    saveApiKeyBtn.addEventListener('click', function() {
      const apiKey = apiKeyInput.value.trim();
      if (apiKey) {
        // Validate format before saving
        if (!validateApiKeyFormat(apiKey)) {
          showNotification('Warning: API key format appears invalid. Gemini keys should start with "AI"', 'error');
        }
        
        chrome.storage.sync.set({apiKey: apiKey}, function() {
          showNotification('API key saved successfully!');
          
          // Test the connection automatically
          if (testApiBtn) {
            testApiBtn.click();
          }
        });
      } else {
        showNotification('Please enter a valid API key', 'error');
      }
    });
  }
  
  // Update slider values
  if (lengthSlider && lengthValue) {
    lengthSlider.addEventListener('input', function() {
      lengthValue.textContent = lengthSlider.value;
    });
    
    // Add change event to regenerate summary when slider is released
    lengthSlider.addEventListener('change', function() {
      if (selectedText) {
        // Show loading state
        if (summaryContent) {
          summaryContent.textContent = 'Regenerating summary...';
        }
        generateSummary(selectedText);
      }
    });
  }
  
  if (temperatureSlider && temperatureValue) {
    temperatureSlider.addEventListener('input', function() {
      temperatureValue.textContent = temperatureSlider.value;
    });
    
    // Add change event to regenerate summary when slider is released
    temperatureSlider.addEventListener('change', function() {
      if (selectedText) {
        // Show loading state
        if (summaryContent) {
          summaryContent.textContent = 'Regenerating summary...';
        }
        generateSummary(selectedText);
      }
    });
  }
  
  // Activate text selection
  if (activateSelectionBtn) {
    console.log('Adding event listener to selection button');
    // Make sure the button is visible
    activateSelectionBtn.style.display = 'inline-block';
    activateSelectionBtn.addEventListener('click', handleSelectionButtonClick);
  } else {
    console.error('SELECT BUTTON NOT FOUND IN THE DOM!');
    if (debugInfo) {
      debugInfo.textContent = 'Error: Selection button not found in the DOM. Please reload the extension.';
      debugInfo.style.display = 'block';
    }
  }
  
  function handleSelectionButtonClick() {
    console.log('Select button clicked');
      
    // Show loading state
    if (activateSelectionBtn) {
      activateSelectionBtn.style.display = 'none';
    }
    if (selectionLoading) {
      selectionLoading.style.display = 'block';
    }
    
    // Set a timeout to restore the button if no response is received
    if (selectionTimeout) {
      clearTimeout(selectionTimeout);
    }
    
    selectionTimeout = setTimeout(() => {
      // Restore button after 5 seconds if no response
      console.log('Selection timeout - restoring button');
      if (activateSelectionBtn) {
        activateSelectionBtn.style.display = 'inline-block';
      }
      if (selectionLoading) {
        selectionLoading.style.display = 'none';
      }
      showNotification('No response from page. Try reloading the page.', 'error');
    }, 5000);
    
    // Send message to background script
    try {
      chrome.runtime.sendMessage({action: 'activateSelection'}, function(response) {
        console.log('Activate selection response:', response);
        
        // Clear the timeout since we got a response
        if (selectionTimeout) {
          clearTimeout(selectionTimeout);
          selectionTimeout = null;
        }
        
        if (chrome.runtime.lastError) {
          console.error('Error activating selection:', chrome.runtime.lastError);
          if (activateSelectionBtn) {
            activateSelectionBtn.style.display = 'inline-block';
          }
          if (selectionLoading) {
            selectionLoading.style.display = 'none';
          }
          showNotification('Error: ' + chrome.runtime.lastError.message, 'error');
          return;
        }
        
        if (response && response.error) {
          showNotification(response.error, 'error');
          // Return to normal state
          if (activateSelectionBtn) {
            activateSelectionBtn.style.display = 'inline-block';
          }
          if (selectionLoading) {
            selectionLoading.style.display = 'none';
          }
        } else {
          // Close the popup to allow text selection
          window.close();
        }
      });
    } catch (e) {
      console.error('Failed to send activation message:', e);
      if (activateSelectionBtn) {
        activateSelectionBtn.style.display = 'inline-block';
      }
      if (selectionLoading) {
        selectionLoading.style.display = 'none';
      }
      showNotification('Error: ' + e.message, 'error');
    }
  }
  
  // Copy summary to clipboard
  if (copyBtn) {
    copyBtn.addEventListener('click', function() {
      if (currentSummary) {
        navigator.clipboard.writeText(currentSummary).then(function() {
          showNotification('Summary copied to clipboard!');
        }, function() {
          showNotification('Failed to copy to clipboard', 'error');
        });
      }
    });
  }
  
  // Regenerate summary with current settings
  const regenerateBtn = document.getElementById('regenerate-summary');
  if (regenerateBtn) {
    regenerateBtn.addEventListener('click', function() {
      if (selectedText) {
        // Show loading state
        if (summaryContent) {
          summaryContent.textContent = 'Regenerating summary...';
        }
        generateSummary(selectedText);
      } else {
        showNotification('No text available for summarization', 'error');
      }
    });
  }
  
  // Submit follow-up question
  if (submitQuestionBtn) {
    submitQuestionBtn.addEventListener('click', submitQuestion);
  }
  
  // Also allow submitting with Enter key
  if (questionInput) {
    questionInput.addEventListener('keydown', function(event) {
      if (event.key === 'Enter') {
        event.preventDefault();
        submitQuestion();
      }
    });
  }
  
  // Function to handle question submission
  function submitQuestion() {
    const question = questionInput.value.trim();
    if (question && currentSummary) {
      // Add the user's question to the chat
      addMessageToChat(question, 'user');
      
      // Clear the input field 
      questionInput.value = '';
      
      // Then fetch the answer
      answerQuestion(question, currentSummary);
    } else {
      showNotification('Please enter a question and make sure you have a summary', 'error');
    }
  }
  
  // Add message to chat
  function addMessageToChat(text, sender) {
    const chatMessages = document.getElementById('chat-messages');
    
    if (!chatMessages) {
      console.error('Chat messages container not found');
      return;
    }
    
    // Create message container
    const messageContainer = document.createElement('div');
    messageContainer.className = 'chat-message';
    
    // Create message element
    const messageDiv = document.createElement('div');
    messageDiv.className = sender === 'user' ? 'user-question' : 'ai-answer';
    messageDiv.textContent = text;
    
    // Add message to container
    messageContainer.appendChild(messageDiv);
    
    // Add copy button for AI answers outside the message bubble
    if (sender === 'ai') {
      const copyBtn = document.createElement('button');
      copyBtn.className = 'copy-btn-outside';
      copyBtn.title = 'Copy to clipboard';
      copyBtn.innerHTML = `
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
        </svg>
      `;
      
      copyBtn.addEventListener('click', function() {
        navigator.clipboard.writeText(text).then(function() {
          showNotification('Copied to clipboard');
        }, function() {
          showNotification('Failed to copy', 'error');
        });
      });
      
      // Add copy button outside the message
      messageContainer.appendChild(copyBtn);
    }
    
    // Add to chat
    chatMessages.appendChild(messageContainer);
    
    // Scroll to the bottom to show the newest message
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }
  
  // Answer follow-up question
  function answerQuestion(question, summary) {
    chrome.storage.sync.get(['apiKey'], function(result) {
      if (!result.apiKey) {
        showNotification('Please save your API key first', 'error');
        return;
      }
      
      const apiKey = result.apiKey;
      const temperature = temperatureSlider ? temperatureSlider.value : 0.2;
      
      // Add user question to conversation history
      conversationHistory.push({role: "user", content: question});
      
      // Show loading message
      const loadingId = 'loading-' + Date.now();
      const loadingMessage = document.createElement('div');
      loadingMessage.className = 'chat-message';
      loadingMessage.id = loadingId;
      
      const loadingContent = document.createElement('div');
      loadingContent.className = 'ai-answer';
      loadingContent.textContent = 'Thinking...';
      
      loadingMessage.appendChild(loadingContent);
      document.getElementById('chat-messages').appendChild(loadingMessage);
      document.getElementById('chat-messages').scrollTop = document.getElementById('chat-messages').scrollHeight;
      
      try {
        // API endpoint for Gemini
        const apiEndpoint = `https://generativelanguage.googleapis.com/v1/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
        
        console.log('Using question API endpoint:', apiEndpoint.replace(apiKey, '***API_KEY***'));
        
        // Simplify the conversation format for Gemini
        let prompt = `Based on this summary: "${summary}"\n\n`;
        
        // Add past conversation context
        for (let i = 0; i < conversationHistory.length; i++) {
          const message = conversationHistory[i];
          if (i === conversationHistory.length - 1) {
            // This is the current question, add it last
            prompt += `Question: ${message.content}`;
          } else {
            // Add previous exchanges
            if (message.role === "user") {
              prompt += `Previous question: ${message.content}\n`;
            } else {
              prompt += `Previous answer: ${message.content}\n\n`;
            }
          }
        }
        
        console.log('Prompt:', prompt);
        
        // Call Google API for question answering with simplified format
        fetch(apiEndpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  { text: prompt }
                ]
              }
            ],
            generationConfig: {
              temperature: parseFloat(temperature),
              maxOutputTokens: 800
            }
          })
        })
        .then(response => {
          if (!response.ok) {
            if (response.status === 404) {
              throw new Error(`API endpoint not found. Please check your API key and try again.`);
            } else if (response.status === 400) {
              throw new Error(`Bad request. The API may be having issues with the input.`);
            } else if (response.status === 403) {
              throw new Error(`API key unauthorized. Please check your API key.`);
            } else {
              throw new Error(`HTTP error! Status: ${response.status}`);
            }
          }
          return response.json();
        })
        .then(data => {
          console.log('Question API Response received:', data);
          
          // Remove the loading message
          const loadingElement = document.getElementById(loadingId);
          if (loadingElement) {
            loadingElement.remove();
          }
          
          if (data.candidates && data.candidates[0] && data.candidates[0].content) {
            const answer = data.candidates[0].content.parts[0].text;
            
            // Add the AI response to conversation history
            conversationHistory.push({role: "assistant", content: answer});
            
            // Add the AI response to the chat
            addMessageToChat(answer, 'ai');
          } else if (data.error) {
            console.error('API returned error:', data.error);
            addMessageToChat(`Error: ${data.error.message || 'API error'}`, 'ai');
          } else {
            console.error('Unexpected API response format:', data);
            addMessageToChat('Failed to generate answer: Invalid response format', 'ai');
          }
        })
        .catch(error => {
          console.error('Error in API call:', error);
          
          // Remove the loading message
          const loadingElement = document.getElementById(loadingId);
          if (loadingElement) {
            loadingElement.remove();
          }
          
          // Add error message to chat
          addMessageToChat(`Error: ${error.message}`, 'ai');
          
          // Add additional debugging to the debug section
          if (debugInfo) {
            debugInfo.textContent = 'API Error: ' + error.message + '. Check that your key starts with "AI" and is from Google AI Studio, not Google Cloud.';
            debugInfo.style.display = 'block';
          }
        });
      } catch (error) {
        console.error('Error preparing API call:', error);
        
        // Remove the loading message
        const loadingElement = document.getElementById(loadingId);
        if (loadingElement) {
          loadingElement.remove();
        }
        
        // Add error message to chat
        addMessageToChat(`Error: ${error.message}`, 'ai');
      }
    });
  }
  
  // Generate summary from selected text
  function generateSummary(text) {
    if (!text || text.trim() === '') {
      showNotification('No text selected or empty text', 'error');
      return;
    }
    
    // Get the API key
    chrome.storage.sync.get(['apiKey'], function(result) {
      const apiKey = result.apiKey;
      
      if (!apiKey) {
        console.error('No API key found');
        if (summaryContent) {
          summaryContent.textContent = 'Please set your API key in the Options tab.';
        }
        if (debugInfo) {
          debugInfo.textContent = 'Error: API key not found. Please set it in the Options tab.';
          debugInfo.style.display = 'block';
        }
        return;
      }
      
      // Validate API key format for Gemini
      if (!apiKey.startsWith('AI')) {
        console.error('Invalid API key format');
        if (summaryContent) {
          summaryContent.textContent = 'Your API key appears to be in an incorrect format. Google Gemini API keys should start with "AI".';
        }
        if (debugInfo) {
          debugInfo.textContent = 'Error: Invalid API key format. Google Gemini API keys should start with "AI".';
          debugInfo.style.display = 'block';
        }
        return;
      }
      
      const maxLength = lengthSlider ? lengthSlider.value : 100;
      const temperature = temperatureSlider ? temperatureSlider.value : 0.2;
      
      // Show loading state and summary section
      if (summaryContent) {
        summaryContent.textContent = 'Generating summary...';
      }
      if (controlsSection) {
        controlsSection.style.display = 'block';
      }
      if (contentSection) {
        contentSection.style.display = 'block';
      }
      
      // Hide debug info when generating a summary
      if (debugInfo) {
        debugInfo.style.display = 'none';
      }
      
      // Hide debug section when summary is displayed
      if (debugSection) {
        debugSection.classList.add('hidden');
      }
      
      // Log sanitized version of the API key for debugging
      console.log(`Using API key: ${apiKey.substring(0, 4)}...${apiKey.substring(apiKey.length - 4)}`);
      
      try {
        // Limit text size if too large
        const maxInputSize = 30000; // Characters
        const truncatedText = text.length > maxInputSize ? text.substring(0, maxInputSize) + '...' : text;
        
        // API endpoint for Gemini - use v1 and the latest model name
        const apiEndpoint = `https://generativelanguage.googleapis.com/v1/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
        
        console.log('Using API endpoint:', apiEndpoint.replace(apiKey, '***API_KEY***'));
        
        // Call Google API for summarization with proper error handling
        fetch(apiEndpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: `Please summarize the following text in about ${maxLength} words. The text is: ${truncatedText}`
                  }
                ]
              }
            ],
            generationConfig: {
              temperature: parseFloat(temperature),
              maxOutputTokens: 800
            }
          })
        })
        .then(response => {
          console.log('API response status:', response.status);
          if (!response.ok) {
            if (response.status === 404) {
              throw new Error(`API endpoint not found. Please check your API key format (should start with "AI").`);
            } else if (response.status === 400) {
              throw new Error(`Bad request. The text might be too long or contain invalid characters.`);
            } else if (response.status === 403) {
              throw new Error(`API key unauthorized. Please check your API key.`);
            } else {
              throw new Error(`HTTP error! Status: ${response.status}`);
            }
          }
          return response.json();
        })
        .then(data => {
          console.log('API Response received:', data);
          if (data.candidates && data.candidates[0] && data.candidates[0].content) {
            currentSummary = data.candidates[0].content.parts[0].text;
            if (summaryContent) {
              summaryContent.textContent = currentSummary;
            }
            if (qaSection) {
              qaSection.style.display = 'block';
            }
          } else if (data.error) {
            console.error('API returned error:', data.error);
            throw new Error(data.error.message || 'API error');
          } else {
            console.error('Unexpected API response format:', data);
            throw new Error('Failed to generate summary: Invalid response format');
          }
        })
        .catch(error => {
          console.error('Error in API call:', error);
          if (summaryContent) {
            summaryContent.textContent = 'Failed to generate summary: ' + error.message;
          }
          // Add additional debugging to the debug section
          if (debugInfo) {
            debugInfo.textContent = 'API Error: ' + error.message + '. Check that your key starts with "AI" and is from Google AI Studio, not Google Cloud.';
            debugInfo.style.display = 'block';
          }
        });
      } catch (error) {
        console.error('Error preparing API call:', error);
        if (summaryContent) {
          summaryContent.textContent = 'Failed to prepare API request: ' + error.message;
        }
      }
    });
  }
  
  // Test API connection
  if (testApiBtn) {
    testApiBtn.addEventListener('click', function() {
      const apiKey = apiKeyInput.value.trim();
      if (!apiKey) {
        apiTestResult.textContent = 'Please enter an API key first';
        apiTestResult.style.color = 'red';
        return;
      }
      
      apiTestResult.textContent = 'Testing connection...';
      apiTestResult.style.color = '';
      
      // Use the v1 endpoint for testing the model
      const testEndpoint = `https://generativelanguage.googleapis.com/v1/models/gemini-2.0-flash?key=${encodeURIComponent(apiKey)}`;
      console.log('Testing endpoint:', testEndpoint.replace(apiKey, '***API_KEY***'));
      
      // Make a simple request to test the API connection
      fetch(testEndpoint)
        .then(response => {
          if (!response.ok) {
            throw new Error(`HTTP error: ${response.status} - ${response.statusText}`);
          }
          return response.json();
        })
        .then(data => {
          console.log('Test API response:', data);
          apiTestResult.textContent = 'Connection successful! API key is working with Gemini model.';
          apiTestResult.style.color = 'green';
        })
        .catch(error => {
          console.error('Test API error:', error);
          apiTestResult.textContent = 'Error: ' + error.message;
          apiTestResult.style.color = 'red';
        });
    });
  }
  
  // Show an API error that requires troubleshooting
  function showApiError(errorMessage) {
    console.error('API Error:', errorMessage);
    
    // Show the debug section when there's an API error
    if (debugSection) {
      debugSection.classList.remove('hidden');
    }
    
    if (debugInfo) {
      debugInfo.textContent = errorMessage;
      debugInfo.style.display = 'block';
    }
  }
  
  // Helper function to show notification messages
  function showNotification(message, type = 'info') {
    console.log(`Notification (${type}): ${message}`);
    
    // Create notification element
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.textContent = message;
    
    // Add to document
    document.body.appendChild(notification);
    
    // Remove after 3 seconds
    setTimeout(() => {
      notification.classList.add('fade-out');
      setTimeout(() => {
        document.body.removeChild(notification);
      }, 500);
    }, 3000);
  }
});