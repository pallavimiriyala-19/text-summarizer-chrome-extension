# Text Summarizer Chrome Extension

This Chrome extension allows you to select text on any webpage and generate summaries using Google's Gemini AI.

## Features

- Easily select text from any webpage
- Generate summaries with customizable length and temperature
- Ask follow-up questions about the summarized content
- Saves your API key securely in Chrome storage

## Setup Instructions

1. **Get a Gemini API Key**
   - Go to [Google AI Studio](https://makersuite.google.com/app/apikey)
   - Create an API key (should start with "AI")

2. **Load the Extension**
   - Open Chrome and go to `chrome://extensions/`
   - Enable "Developer mode" in the top-right corner
   - Click "Load unpacked" and select this folder
   - The extension should appear in your toolbar

3. **Enter Your API Key**
   - Click the extension icon
   - Enter your Gemini API key and click "Save"

## Usage Instructions

1. **Navigate to any webpage** (note: extension does not work on Chrome system pages like chrome://)

2. **Click the extension icon** to open the popup

3. **Click the "Select Text" button**

4. **Select text on the webpage** - a notification will appear when selection is successful

5. **Generate Summary**
   - The extension will automatically generate a summary
   - Adjust "Length" and "Temperature" sliders as needed
   - Click "Regenerate" for new summaries with different settings

6. **Ask Follow-up Questions**
   - Type questions in the text input below the summary
   - Click "Submit" to get AI-generated answers

## Troubleshooting

- If the "Select Text" button doesn't work, try reloading the page
- Make sure your API key is correctly entered (starts with "AI")
- Check the console for error messages (right-click extension > Inspect > Console)
- The extension won't work on Chrome system pages (chrome://, extensions, etc.)

## Files

- `popup.html` - Full UI with all features
- `simple_popup.html` - Simplified UI that focuses only on the text selection button
- `background.js` - Background script that handles text selection
- `debug.html` - Diagnostic tools for troubleshooting

## License

This project is licensed under the MIT License. 