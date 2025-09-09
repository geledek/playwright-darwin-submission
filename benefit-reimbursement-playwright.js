// playwright-reimbursement.js
import { chromium } from 'playwright';
import { readFileSync } from 'fs';
import Anthropic from '@anthropic-ai/sdk';
import inquirer from 'inquirer';
import dotenv from 'dotenv';

dotenv.config();

// Configuration
const config = {
  benefitWebsite: process.env.BENEFIT_WEBSITE_URL || 'https://benefits.example.com',
  anthropicApiKey: process.env.ANTHROPIC_API_KEY,
  claudeModel: process.env.CLAUDE_MODEL || 'claude-3-5-sonnet-20241022',
  headless: false, // Set to true for production
  slowMo: 100, // Slow down actions for debugging
};

// Initialize Anthropic client
const anthropic = new Anthropic({
  apiKey: config.anthropicApiKey,
});

class BenefitReimbursementAutomation {
  constructor() {
    this.browser = null;
    this.page = null;
    this.extractedData = null;
  }

  // Helper method for fuzzy string matching
  fuzzyMatch(target, candidates, threshold = 0.5) {
    if (!target || !candidates || candidates.length === 0) return null;
    
    // Normalize target string
    const normalizedTarget = target.toLowerCase().trim();
    const targetWords = normalizedTarget.split(/\s+/);
    
    let bestMatch = null;
    let bestScore = 0;
    
    for (const candidate of candidates) {
      if (!candidate) continue;
      
      const normalizedCandidate = candidate.toLowerCase().trim();
      const candidateWords = normalizedCandidate.split(/\s+/);
      
      // Calculate various similarity scores
      let score = 0;
      
      // 1. Exact match gets highest score
      if (normalizedTarget === normalizedCandidate) {
        return candidate;
      }
      
      // 2. Check if target is contained in candidate or vice versa
      if (normalizedCandidate.includes(normalizedTarget) || normalizedTarget.includes(normalizedCandidate)) {
        score += 0.8;
      }
      
      // 3. Word-by-word matching (handles first/last name order differences)
      let wordMatches = 0;
      for (const targetWord of targetWords) {
        for (const candidateWord of candidateWords) {
          if (targetWord === candidateWord) {
            wordMatches++;
            break;
          }
          // Also check partial matches for names
          if (targetWord.length > 2 && candidateWord.includes(targetWord)) {
            wordMatches += 0.7;
            break;
          }
          if (candidateWord.length > 2 && targetWord.includes(candidateWord)) {
            wordMatches += 0.7;
            break;
          }
        }
      }
      score += (wordMatches / Math.max(targetWords.length, candidateWords.length)) * 0.7;
      
      // 4. Levenshtein distance for similar strings
      const distance = this.levenshteinDistance(normalizedTarget, normalizedCandidate);
      const maxLength = Math.max(normalizedTarget.length, normalizedCandidate.length);
      if (maxLength > 0) {
        score += (1 - distance / maxLength) * 0.3;
      }
      
      if (score > bestScore && score >= threshold) {
        bestScore = score;
        bestMatch = candidate;
      }
    }
    
    return bestMatch;
  }
  
  // Simple Levenshtein distance implementation
  levenshteinDistance(str1, str2) {
    const matrix = [];
    
    for (let i = 0; i <= str2.length; i++) {
      matrix[i] = [i];
    }
    
    for (let j = 0; j <= str1.length; j++) {
      matrix[0][j] = j;
    }
    
    for (let i = 1; i <= str2.length; i++) {
      for (let j = 1; j <= str1.length; j++) {
        if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
          matrix[i][j] = matrix[i - 1][j - 1];
        } else {
          matrix[i][j] = Math.min(
            matrix[i - 1][j - 1] + 1,
            matrix[i][j - 1] + 1,
            matrix[i - 1][j] + 1
          );
        }
      }
    }
    
    return matrix[str2.length][str1.length];
  }

  async initialize() {
    console.log('🚀 Initializing Chrome browser...');
    this.browser = await chromium.launchPersistentContext('/Users/I311008/Library/Application Support/Google/Chrome-Automation', {
      headless: config.headless,
      slowMo: config.slowMo,
      channel: 'chrome', // Use Chrome instead of Chromium
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage'
      ]
    });
    this.page = this.browser.pages()[0] || await this.browser.newPage();
    
    // Set viewport for consistent behavior
    await this.page.setViewportSize({ width: 1280, height: 720 });
    
    // Set user agent to Chrome
    await this.page.setExtraHTTPHeaders({
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
    });
  }

  async navigateToSite() {
    console.log('🔐 Navigating to benefit website...');
    
    try {
      // Navigate to benefit website - use domcontentloaded instead of networkidle
      await this.page.goto(config.benefitWebsite, { 
        waitUntil: 'domcontentloaded', // More reliable than networkidle
        timeout: 60000
      });
      
      // Wait a bit for the page to settle
      await this.page.waitForTimeout(2000);
      
      // Verify page loaded by checking for common elements or URL pattern
      await this.page.waitForFunction(() => {
        return document.readyState === 'complete' || 
               window.location.href.includes('RewardCentre') ||
               document.body.innerHTML.length > 1000;
      }, { timeout: 30000 });
      
      console.log('✅ Successfully navigated to benefit website!');
      console.log(`📍 Final URL: ${this.page.url()}`);
    } catch (error) {
      console.error('❌ Navigation failed:', error);
      console.log('💡 Please check the BENEFIT_WEBSITE_URL in your .env file');
      throw error;
    }
  }

  async navigateToReimbursementForm() {
    console.log('📍 Navigating to SpendingAccount...');
    
    try {
      // Navigate to SpendingAccount by replacing "Home" with "SpendingAccount" in URL
      const currentUrl = this.page.url();
      console.log(`📍 Current URL before navigation: ${currentUrl}`);
      
      // Try multiple URL replacement patterns
      let spendingAccountUrl = currentUrl.replace(/\/Home$/i, '/SpendingAccount');
      
      // If that didn't work, try other patterns
      if (spendingAccountUrl === currentUrl) {
        spendingAccountUrl = currentUrl.replace(/Home/i, 'SpendingAccount');
      }
      
      // If still no change, try with hash
      if (spendingAccountUrl === currentUrl) {
        spendingAccountUrl = currentUrl.replace(/#\/Home/i, '#/SpendingAccount');
      }
      
      console.log(`📍 Target URL: ${spendingAccountUrl}`);
      
      // Navigate with more flexible wait condition
      try {
        await this.page.goto(spendingAccountUrl, { 
          waitUntil: 'domcontentloaded',
          timeout: 30000 
        });
        
        // Wait for page to settle
        await this.page.waitForTimeout(2000);
        
        console.log('✅ Navigated to SpendingAccount!');
        console.log(`📍 Final URL: ${this.page.url()}`);
      } catch (navError) {
        console.log(`⚠️ Navigation failed: ${navError.message}`);
        console.log('🔄 Trying alternative navigation method...');
        
        // Try clicking on SpendingAccount link instead
        try {
          const spendingLink = this.page.locator('a:has-text("SpendingAccount"), [href*="SpendingAccount"]').first();
          await spendingLink.click();
          await this.page.waitForTimeout(3000);
          console.log('✅ Navigated via link click!');
        } catch (clickError) {
          console.log(`⚠️ Link click also failed: ${clickError.message}`);
          console.log('📍 Continuing with current page...');
        }
      }
      
      console.log('🔍 Looking for Make a Claim button...');
      
      // First, let's debug what's on the page
      console.log('🔍 Debugging: Checking page content...');
      const pageContent = await this.page.content();
      console.log(`📄 Page contains "add-claim-button": ${pageContent.includes('add-claim-button')}`);
      console.log(`📄 Page contains "Make a Claim": ${pageContent.includes('Make a Claim')}`);
      
      // Wait for the page to fully settle
      await this.page.waitForTimeout(5000);
      console.log('⏳ Waited 5 seconds for page to settle...');
      
      // Try to find the button with multiple approaches
      let makeClaimButton = null;
      let buttonFound = false;
      
      // Approach 1: Direct ID selector
      try {
        console.log('🔍 Trying direct ID selector: #add-claim-button');
        makeClaimButton = this.page.locator('#add-claim-button');
        await makeClaimButton.waitFor({ timeout: 5000, state: 'visible' });
        buttonFound = true;
        console.log('✅ Found button with ID selector!');
      } catch (error) {
        console.log('⚠️ ID selector failed:', error.message);
      }
      
      // Approach 2: Button with class and text
      if (!buttonFound) {
        try {
          console.log('🔍 Trying button with class and text...');
          makeClaimButton = this.page.locator('button.btn.btn-primary').filter({ hasText: /make.*claim/i });
          await makeClaimButton.waitFor({ timeout: 5000, state: 'visible' });
          buttonFound = true;
          console.log('✅ Found button with class and text!');
        } catch (error) {
          console.log('⚠️ Class and text selector failed:', error.message);
        }
      }
      
      // Approach 3: Any button containing the text
      if (!buttonFound) {
        try {
          console.log('🔍 Trying any button with Make a Claim text...');
          makeClaimButton = this.page.locator('button').filter({ hasText: 'Make a Claim' });
          await makeClaimButton.waitFor({ timeout: 5000, state: 'visible' });
          buttonFound = true;
          console.log('✅ Found button with text filter!');
        } catch (error) {
          console.log('⚠️ Text filter selector failed:', error.message);
        }
      }
      
      if (!buttonFound) {
        console.log('❌ No Make a Claim button found. Listing all buttons on page:');
        const allButtons = await this.page.locator('button').all();
        for (let i = 0; i < Math.min(allButtons.length, 10); i++) {
          const buttonText = await allButtons[i].textContent();
          const buttonId = await allButtons[i].getAttribute('id');
          const buttonClass = await allButtons[i].getAttribute('class');
          console.log(`Button ${i}: id="${buttonId}", class="${buttonClass}", text="${buttonText}"`);
        }
        throw new Error('Make a Claim button not found after trying multiple approaches');
      }
      
      console.log('✅ Found Make a Claim button!');
      
      // Ensure button is ready for interaction
      await makeClaimButton.scrollIntoViewIfNeeded();
      await this.page.waitForTimeout(1000); // Brief pause
      
      // Try multiple click methods to ensure success
      let clickSuccessful = false;
      
      // Method 1: Standard click
      try {
        console.log('🖱️ Attempting standard click...');
        await makeClaimButton.click({ timeout: 5000 });
        clickSuccessful = true;
        console.log('✅ Standard click completed!');
      } catch (error) {
        console.log('⚠️ Standard click failed:', error.message);
      }
      
      // Method 2: Force click if standard failed
      if (!clickSuccessful) {
        try {
          console.log('🖱️ Attempting force click...');
          await makeClaimButton.click({ force: true, timeout: 5000 });
          clickSuccessful = true;
          console.log('✅ Force click completed!');
        } catch (error) {
          console.log('⚠️ Force click failed:', error.message);
        }
      }
      
      // Method 3: JavaScript click if others failed
      if (!clickSuccessful) {
        try {
          console.log('🖱️ Attempting JavaScript click...');
          await makeClaimButton.evaluate(button => button.click());
          clickSuccessful = true;
          console.log('✅ JavaScript click completed!');
        } catch (error) {
          console.log('⚠️ JavaScript click failed:', error.message);
        }
      }
      
      if (!clickSuccessful) {
        throw new Error('All click methods failed');
      }
      
      console.log('⏳ Waiting for overlay to appear after click...');
      
      // Wait for the Make a Claim overlay to appear with more comprehensive checks
      let overlayFound = false;
      
      // Check 1: Look for overlay-content
      try {
        console.log('🔍 Checking for .overlay-content...');
        await this.page.waitForSelector('.overlay-content', { timeout: 8000, state: 'visible' });
        overlayFound = true;
        console.log('✅ Make a Claim overlay appeared!');
        
        // Verify the overlay title
        try {
          const overlayTitle = await this.page.locator('.overlay-title').textContent({ timeout: 3000 });
          if (overlayTitle && overlayTitle.includes('Make a Claim')) {
            console.log('✅ Confirmed: Make a Claim form is open!');
          }
        } catch {
          console.log('⚠️ Could not verify overlay title, but overlay is present');
        }
      } catch (error) {
        console.log('⚠️ .overlay-content not found:', error.message);
      }
      
      // Check 2: Look for claim-edit-overlay if first check failed
      if (!overlayFound) {
        try {
          console.log('🔍 Checking for claim-edit-overlay...');
          await this.page.waitForSelector('claim-edit-overlay', { timeout: 8000, state: 'visible' });
          overlayFound = true;
          console.log('✅ Claim edit overlay found!');
        } catch (error) {
          console.log('⚠️ claim-edit-overlay not found:', error.message);
        }
      }
      
      // Check 3: Look for any form-like content that might have appeared
      if (!overlayFound) {
        try {
          console.log('🔍 Checking for any form elements...');
          await this.page.waitForSelector('input[id*="receipt-amount"], select[id*="claimant"], .claim-form-container', { timeout: 5000 });
          overlayFound = true;
          console.log('✅ Form elements detected - overlay likely opened!');
        } catch (error) {
          console.log('⚠️ No form elements found:', error.message);
        }
      }
      
      // Final check: Compare page content before/after
      if (!overlayFound) {
        console.log('⚠️ No overlay detected. Checking if page content changed...');
        const newPageContent = await this.page.content();
        if (newPageContent.includes('Make a Claim') && newPageContent.includes('overlay')) {
          console.log('✅ Page content suggests overlay opened (content-based detection)');
          overlayFound = true;
        } else {
          console.log('❌ No indication that overlay opened');
          // Take screenshot for debugging
          await this.page.screenshot({ path: 'debug-after-click.png' });
          console.log('📸 Debug screenshot saved as debug-after-click.png');
        }
      }
      
      if (!overlayFound) {
        throw new Error('Make a Claim overlay did not appear after clicking button');
      }
    } catch (error) {
      console.error('❌ Navigation failed:', error);
      throw error;
    }
  }

  async extractReceiptData(imagePath) {
    console.log('🤖 Extracting data from receipt using Claude AI...');
    
    try {
      // Read file and convert to base64
      const fileBuffer = readFileSync(imagePath);
      const base64Data = fileBuffer.toString('base64');
      
      // Determine media type and content type based on file extension
      const extension = imagePath.split('.').pop().toLowerCase();
      let mediaType, contentType;
      
      if (extension === 'pdf') {
        mediaType = 'application/pdf';
        contentType = 'document';
      } else if (extension === 'png') {
        mediaType = 'image/png';
        contentType = 'image';
      } else {
        mediaType = 'image/jpeg';
        contentType = 'image';
      }
      
      console.log(`📄 Processing ${contentType} file: ${extension} (${mediaType})`);
      
      // Prepare content for Claude API
      const contentItem = contentType === 'document' ? {
        type: "document",
        source: {
          type: "base64",
          media_type: mediaType,
          data: base64Data
        }
      } : {
        type: "image",
        source: {
          type: "base64",
          media_type: mediaType,
          data: base64Data
        }
      };
      
      // Call Claude API with vision/document capabilities
      const response = await anthropic.messages.create({
        model: config.claudeModel,
        max_tokens: 1024,
        messages: [
          {
            role: "user",
            content: [
              contentItem,
              {
                type: "text",
                text: `Please extract the following information from this medical receipt/invoice and return it as a valid JSON object only, with no additional text or markdown formatting:

{
  "claimant": "Name of the patient (usually in upper portion, before address)",
  "type_of_claim": "Medical Expense" (or "MSA - Physiotherapy" if it's physiotherapy-related),
  "clinic_provider_name": "Name of the clinic/medical provider/merchant (usually in header)",
  "receipt_date_dd": "Day as 2-digit string (e.g., '15')",
  "receipt_date_mm": "Month as 2-digit string (e.g., '03')",
  "receipt_date_yyyy": "Year as 4-digit string (e.g., '2025')",
  "receipt_amount": "Total amount including tax/GST as a number",
  "receipt_number": "Invoice or receipt number"
}

Rules:
- For claimant: Look for patient name usually in upper portion before address
- For type_of_claim: Default to "Medical Expenses", use "MSA - Physiotherapy" only if clearly physiotherapy
- For clinic_provider_name: Look for business/clinic name in header/letterhead
- For date: Split into separate DD, MM, YYYY fields as 2-digit/4-digit strings
- For amount: Include total with taxes/GST
- If any field is not visible or unclear, set it to null
- Return ONLY the JSON object, no explanations or markdown`
              }
            ]
          }
        ]
      });
      
      // Extract JSON from Claude's response
      const responseText = response.content[0].text;
      
      // Try to parse the JSON, handling cases where Claude might include markdown
      let jsonStr = responseText;
      
      // Remove markdown code blocks if present
      if (responseText.includes('```json')) {
        jsonStr = responseText.split('```json')[1].split('```')[0].trim();
      } else if (responseText.includes('```')) {
        jsonStr = responseText.split('```')[1].split('```')[0].trim();
      }
      
      this.extractedData = JSON.parse(jsonStr);
      
      console.log('✅ Data extracted successfully!');
      console.log('📄 Extracted data:', JSON.stringify(this.extractedData, null, 2));
      
      return this.extractedData;
    } catch (error) {
      console.error('❌ Data extraction failed:', error);
      
      // Fallback to manual entry if extraction fails
      console.log('📝 Falling back to manual data entry...');
      this.extractedData = await this.manualDataEntry();
      return this.extractedData;
    }
  }

  async manualDataEntry() {
    const answers = await inquirer.prompt([
      {
        type: 'input',
        name: 'merchant_name',
        message: 'Enter merchant name:',
        validate: input => input.length > 0 || 'Merchant name is required'
      },
      {
        type: 'input',
        name: 'date',
        message: 'Enter date (YYYY-MM-DD):',
        validate: input => /^\d{4}-\d{2}-\d{2}$/.test(input) || 'Please use YYYY-MM-DD format'
      },
      {
        type: 'number',
        name: 'total_amount',
        message: 'Enter total amount:',
        validate: input => !isNaN(input) && input > 0 || 'Please enter a valid amount'
      },
      {
        type: 'number',
        name: 'tax_amount',
        message: 'Enter tax amount (or 0 if none):',
        default: 0
      },
      {
        type: 'input',
        name: 'receipt_number',
        message: 'Enter receipt number (optional):',
        default: null
      },
      {
        type: 'list',
        name: 'currency',
        message: 'Select currency:',
        choices: ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'SGD', 'Other'],
        default: 'USD'
      }
    ]);
    
    return {
      ...answers,
      items: [],
      payment_method: null
    };
  }

  async fillReimbursementForm(receiptImagePath) {
    console.log('📝 Filling reimbursement form...');
    
    try {
      // First, extract data from the receipt
      await this.extractReceiptData(receiptImagePath);
      
      // Upload the receipt image
      const fileInput = await this.page.locator('input[type="file"]').first();
      await fileInput.setInputFiles(receiptImagePath);
      
      // Wait a moment for file upload to process
      await this.page.waitForTimeout(1000);
      
      // Fill form fields based on extracted data with semantic matching
      console.log('📋 Filling form with extracted data:', this.extractedData);
      
      // STEP 1: Fill Claimant field FIRST (required to unlock other fields)
      console.log('👤 Filling claimant field...');
      try {
        // Find the darwin-select for claimant
        const claimantDarwinSelect = this.page.locator('darwin-select#claimant-0');
        await claimantDarwinSelect.waitFor({ timeout: 5000 });
        
        // Click on the darwin-select container to open dropdown
        const claimantContainer = claimantDarwinSelect.locator('.darwin-select-container');
        await claimantContainer.click();
        await this.page.waitForTimeout(1000);
        
        // Wait for dropdown options to appear - they should be in the animated-drop-down
        const dropdownContainer = claimantDarwinSelect.locator('.animated-drop-down');
        await dropdownContainer.waitFor({ state: 'visible', timeout: 5000 });
        
        // Debug: Check what's actually in the dropdown
        const dropdownHTML = await dropdownContainer.innerHTML();
        console.log('🔍 Dropdown HTML:', dropdownHTML.substring(0, 500));
        
        // Try multiple option selectors - be more flexible
        let options = null;
        const possibleSelectors = [
          '[role="option"]',
          '.option', 
          '.select-option',
          'div[tabindex="0"]',
          'div[role="button"]',
          'div.option-item',
          'li',
          'div:has-text("")' // Any div with text content
        ];
        
        for (const selector of possibleSelectors) {
          try {
            const testOptions = dropdownContainer.locator(selector);
            const count = await testOptions.count();
            if (count > 0) {
              console.log(`✅ Found ${count} options using selector: ${selector}`);
              options = testOptions;
              break;
            }
          } catch (e) {
            // Continue trying other selectors
          }
        }
        
        if (!options) {
          console.log('⚠️ No options found, trying to get all child elements...');
          options = dropdownContainer.locator('> *');
        }
        
        await options.first().waitFor({ timeout: 3000 });
        
        // Get all option texts for fuzzy matching
        const optionElements = await options.all();
        const optionTexts = [];
        for (const option of optionElements) {
          const text = await option.textContent();
          if (text && text.trim()) {
            optionTexts.push(text.trim());
          }
        }
        
        console.log('📋 Available claimant options:', optionTexts);
        
        // Use fuzzy matching to find the best claimant match
        let selectedOption = null;
        if (this.extractedData.claimant && optionTexts.length > 0) {
          const bestMatch = this.fuzzyMatch(this.extractedData.claimant, optionTexts, 0.4);
          if (bestMatch) {
            console.log(`🎯 Fuzzy match found: "${this.extractedData.claimant}" → "${bestMatch}"`);
            selectedOption = options.filter({ hasText: bestMatch }).first();
          } else {
            console.log(`⚠️ No good match found for "${this.extractedData.claimant}", using first option`);
            selectedOption = options.first();
          }
        } else {
          selectedOption = options.first();
        }
        
        await selectedOption.click();
        
        await this.page.waitForTimeout(2000); // Wait for form to update
        console.log('✅ Claimant field selected');
      } catch (error) {
        console.log('⚠️ Could not fill claimant field:', error.message);
        console.log('⚠️ Continuing anyway...');
      }
      
      // STEP 2: Fill Type of Claim SECOND (required to unlock other fields)
      console.log('🏥 Filling claim type field...');
      try {
        // Wait a moment for the claim type dropdown to become enabled after claimant selection
        await this.page.waitForTimeout(3000);
        
        // Find the darwin-select for claim type
        const claimTypeDarwinSelect = this.page.locator('darwin-select#claimType-0');
        await claimTypeDarwinSelect.waitFor({ timeout: 5000 });
        
        // Click on the darwin-select container to open dropdown
        const claimTypeContainer = claimTypeDarwinSelect.locator('.darwin-select-container');
        await claimTypeContainer.click();
        await this.page.waitForTimeout(1000);
        
        // Wait for dropdown options to appear
        const claimTypeDropdownContainer = claimTypeDarwinSelect.locator('.animated-drop-down');
        await claimTypeDropdownContainer.waitFor({ state: 'visible', timeout: 5000 });
        
        // Debug: Check what's actually in the claim type dropdown
        const claimTypeDropdownHTML = await claimTypeDropdownContainer.innerHTML();
        console.log('🔍 Claim type dropdown HTML:', claimTypeDropdownHTML.substring(0, 500));
        
        // Try multiple option selectors - be more flexible for claim type
        let claimTypeOptions = null;
        const possibleClaimTypeSelectors = [
          '[role="option"]',
          '.option', 
          '.select-option',
          'div[tabindex="0"]',
          'div[role="button"]',
          'div.option-item',
          'li',
          'div:has-text("")' // Any div with text content
        ];
        
        for (const selector of possibleClaimTypeSelectors) {
          try {
            const testOptions = claimTypeDropdownContainer.locator(selector);
            const count = await testOptions.count();
            if (count > 0) {
              console.log(`✅ Found ${count} claim type options using selector: ${selector}`);
              claimTypeOptions = testOptions;
              break;
            }
          } catch (e) {
            // Continue trying other selectors
          }
        }
        
        if (!claimTypeOptions) {
          console.log('⚠️ No claim type options found, trying to get all child elements...');
          claimTypeOptions = claimTypeDropdownContainer.locator('> *');
        }
        
        await claimTypeOptions.first().waitFor({ timeout: 3000 });
        
        // Get all option texts for fuzzy matching
        const claimTypeElements = await claimTypeOptions.all();
        const claimTypeTexts = [];
        for (const option of claimTypeElements) {
          const text = await option.textContent();
          if (text && text.trim()) {
            claimTypeTexts.push(text.trim());
          }
        }
        
        console.log('📋 Available claim type options:', claimTypeTexts);
        
        // Use fuzzy matching to find the best claim type match
        let selectedClaimType = null;
        if (this.extractedData.type_of_claim && claimTypeTexts.length > 0) {
          const bestMatch = this.fuzzyMatch(this.extractedData.type_of_claim, claimTypeTexts, 0.3);
          if (bestMatch) {
            console.log(`🎯 Fuzzy match found: "${this.extractedData.type_of_claim}" → "${bestMatch}"`);
            selectedClaimType = claimTypeOptions.filter({ hasText: bestMatch }).first();
          } else {
            // Try to find Medical Expense option with fuzzy matching
            const medicalMatch = this.fuzzyMatch('Medical Expense', claimTypeTexts, 0.3);
            if (medicalMatch) {
              console.log(`🏥 Using Medical Expense fallback: "${medicalMatch}"`);
              selectedClaimType = claimTypeOptions.filter({ hasText: medicalMatch }).first();
            } else {
              console.log('⚠️ No Medical Expense match found, using first option');
              selectedClaimType = claimTypeOptions.first();
            }
          }
        } else {
          // Default to Medical Expense option using fuzzy matching
          const medicalMatch = this.fuzzyMatch('Medical Expense', claimTypeTexts, 0.3);
          if (medicalMatch) {
            console.log(`🏥 Using default Medical Expense: "${medicalMatch}"`);
            selectedClaimType = claimTypeOptions.filter({ hasText: medicalMatch }).first();
          } else {
            console.log('⚠️ No Medical Expense found, using first option');
            selectedClaimType = claimTypeOptions.first();
          }
        }
        
        await selectedClaimType.click();
        
        await this.page.waitForTimeout(3000); // Wait for form to update after selection
        console.log('✅ Claim type field selected');
      } catch (error) {
        console.log('⚠️ Could not fill claim type field:', error.message);
        console.log('⚠️ Continuing anyway...');
      }
      
      // 3. Fill Clinic/Provider Name
      if (this.extractedData.clinic_provider_name) {
        console.log('🏥 Filling clinic/provider name...');
        try {
          // Look for input field near "Clinic/Provider Name" text
          const clinicField = this.page.locator(
            'input[name*="clinic"], ' +
            'input[name*="provider"], ' +
            'input[placeholder*="clinic" i], ' +
            'input[placeholder*="provider" i], ' +
            'darwin-input:near(:text("Clinic/Provider Name")) input, ' +
            ':text("Clinic/Provider Name") + * input, ' +
            ':text("Clinic/Provider Name") ~ input'
          ).first();
          
          if (await clinicField.count() > 0) {
            await clinicField.fill(this.extractedData.clinic_provider_name);
            console.log('✅ Clinic/Provider name filled');
          } else {
            console.log('⚠️ Clinic/Provider name field not found');
          }
        } catch (error) {
          console.log('⚠️ Could not fill clinic/provider name:', error.message);
        }
      }
      
      // 4. Fill Receipt Amount
      if (this.extractedData.receipt_amount) {
        console.log('💰 Filling receipt amount...');
        try {
          const amountField = this.page.locator('#receipt-amount-0 input, input[id*="receipt-amount"], darwin-input[id*="receipt-amount"] input');
          await amountField.fill(String(this.extractedData.receipt_amount));
          console.log('✅ Receipt amount filled');
        } catch (error) {
          console.log('⚠️ Could not fill receipt amount:', error.message);
        }
      }
      
      // 5. Handle date fields (DD, MM, YYYY)
      if (this.extractedData.receipt_date_dd || this.extractedData.receipt_date_mm || this.extractedData.receipt_date_yyyy) {
        console.log('📅 Filling date fields...');
        try {
          // Look for date input fields - may need to be customized based on actual form structure
          if (this.extractedData.receipt_date_dd) {
            const dayField = this.page.locator('input[name*="day"], input[placeholder*="DD"], select[name*="day"]').first();
            if (await dayField.count() > 0) {
              await dayField.fill(this.extractedData.receipt_date_dd);
            }
          }
          
          if (this.extractedData.receipt_date_mm) {
            const monthField = this.page.locator('input[name*="month"], input[placeholder*="MM"], select[name*="month"]').first();
            if (await monthField.count() > 0) {
              await monthField.fill(this.extractedData.receipt_date_mm);
            }
          }
          
          if (this.extractedData.receipt_date_yyyy) {
            const yearField = this.page.locator('input[name*="year"], input[placeholder*="YYYY"], select[name*="year"]').first();
            if (await yearField.count() > 0) {
              await yearField.fill(this.extractedData.receipt_date_yyyy);
            }
          }
          
          console.log('✅ Date fields filled');
        } catch (error) {
          console.log('⚠️ Could not fill date fields:', error.message);
        }
      }
      
      // 6. Fill Receipt Number (using darwin-input#receipt-number-0)
      if (this.extractedData.receipt_number) {
        console.log('🧾 Filling receipt number...');
        try {
          // Target the specific darwin-input element for receipt number
          const receiptNumberField = this.page.locator('darwin-input#receipt-number-0 input');
          
          // Fallback selectors if the specific ID doesn't work
          if (await receiptNumberField.count() === 0) {
            console.log('⚠️ Primary receipt number field not found, trying alternatives...');
            const alternativeField = this.page.locator(
              'darwin-input[id*="receipt-number"] input, ' +
              'input[name*="receipt"]:not([name*="amount"]), ' +
              'input[placeholder*="receipt" i]:not([placeholder*="amount" i])'
            ).first();
            
            if (await alternativeField.count() > 0) {
              await alternativeField.fill(String(this.extractedData.receipt_number));
              console.log('✅ Receipt number filled (using alternative selector)');
            } else {
              console.log('⚠️ Receipt number field not found - may not exist in this form');
            }
          } else {
            await receiptNumberField.fill(String(this.extractedData.receipt_number));
            console.log('✅ Receipt number filled (using darwin-input#receipt-number-0)');
          }
        } catch (error) {
          console.log('⚠️ Could not fill receipt number:', error.message);
        }
      }
      
      // 7. Add clinic/provider info in description or notes field if available
      if (this.extractedData.clinic_provider_name) {
        console.log('🏥 Filling provider information...');
        try {
          const descriptionField = this.page.locator('textarea[name*="description"], textarea[name*="notes"], input[name*="provider"]').first();
          if (await descriptionField.count() > 0) {
            await descriptionField.fill(`Provider: ${this.extractedData.clinic_provider_name}`);
            console.log('✅ Provider information filled');
          }
        } catch (error) {
          console.log('⚠️ Could not fill provider information:', error.message);
        }
      }
      
      // Select expense category if dropdown exists
      const categoryDropdown = await this.page.locator('select[name*="category"], select[name*="type"]').first();
      if (await categoryDropdown.count() > 0) {
        // Try to select a relevant category based on merchant name
        const options = await categoryDropdown.locator('option').allTextContents();
        let selectedOption = options[1]; // Default to first real option
        
        // Simple category matching logic
        const merchantLower = this.extractedData.merchant_name?.toLowerCase() || '';
        if (merchantLower.includes('uber') || merchantLower.includes('taxi') || merchantLower.includes('lyft')) {
          selectedOption = options.find(opt => opt.toLowerCase().includes('transport')) || selectedOption;
        } else if (merchantLower.includes('restaurant') || merchantLower.includes('cafe')) {
          selectedOption = options.find(opt => opt.toLowerCase().includes('meal') || opt.toLowerCase().includes('food')) || selectedOption;
        }
        
        await categoryDropdown.selectOption({ label: selectedOption });
      }
      
      // Add description/notes if field exists
      const notesField = await this.page.locator('textarea[name*="description"], textarea[name*="notes"], textarea[name*="comment"]').first();
      if (await notesField.count() > 0) {
        const itemsList = this.extractedData.items?.map(item => `- ${item.name}: $${item.price}`).join('\n') || '';
        const notes = `Purchase from ${this.extractedData.merchant_name} on ${this.extractedData.date}\n${itemsList}`.trim();
        await notesField.fill(notes);
      }
      
      console.log('✅ Form filled successfully!');
    } catch (error) {
      console.error('❌ Form filling failed:', error);
      throw error;
    }
  }

  async reviewBeforeSubmission() {
    console.log('👀 Review form before submission...');
    
    // Take a screenshot for review
    const screenshotPath = `form-review-${Date.now()}.png`;
    await this.page.screenshot({ path: screenshotPath, fullPage: true });
    console.log(`📸 Screenshot saved: ${screenshotPath}`);
    
    // Display extracted data for review
    console.log('\n=== EXTRACTED DATA FOR REVIEW ===');
    console.log(JSON.stringify(this.extractedData, null, 2));
    console.log('==================================\n');
    
    // Interactive review prompt
    const { shouldSubmit, corrections } = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'shouldSubmit',
        message: 'Do you want to proceed with submission?',
        default: false
      },
      {
        type: 'input',
        name: 'corrections',
        message: 'Any corrections needed? (JSON format, or press Enter to skip):',
        when: (answers) => !answers.shouldSubmit,
        validate: (input) => {
          if (!input) return true;
          try {
            JSON.parse(input);
            return true;
          } catch {
            return 'Please provide valid JSON';
          }
        }
      }
    ]);
    
    // Apply corrections if provided
    if (corrections) {
      const correctionData = JSON.parse(corrections);
      await this.applyCorrections(correctionData);
      
      // Ask again after corrections
      const { confirmSubmit } = await inquirer.prompt([
        {
          type: 'confirm',
          name: 'confirmSubmit',
          message: 'Corrections applied. Submit now?',
          default: true
        }
      ]);
      
      return confirmSubmit;
    }
    
    return shouldSubmit;
  }

  async applyCorrections(corrections) {
    console.log('🔧 Applying corrections...');
    
    for (const [field, value] of Object.entries(corrections)) {
      try {
        // Map field names to selectors
        const fieldMap = {
          'merchant_name': 'input[name*="merchant"], input[name*="vendor"]',
          'date': 'input[type="date"], input[name*="date"]',
          'total_amount': 'input[name*="amount"], input[name*="total"]',
          'receipt_number': 'input[name*="receipt"], input[name*="transaction"]',
          'currency': 'select[name*="currency"], input[name*="currency"]'
        };
        
        if (fieldMap[field]) {
          await this.page.fill(fieldMap[field], String(value));
          console.log(`✅ Updated ${field}: ${value}`);
        }
      } catch (error) {
        console.error(`❌ Failed to update ${field}:`, error);
      }
    }
  }

  async submitForm() {
    console.log('📤 Submitting form...');
    
    try {
      // Find and click submit button
      const submitButton = await this.page.locator(
        'button[type="submit"]:not([disabled]), button:has-text("Submit"):not([disabled]), button:has-text("Send"):not([disabled]), button:has-text("Create"):not([disabled])'
      ).first();
      
      // Check if button is enabled
      const isDisabled = await submitButton.isDisabled();
      if (isDisabled) {
        console.log('⚠️  Submit button is disabled. Please check all required fields.');
        return false;
      }
      
      await submitButton.click();
      
      // Wait for submission confirmation
      await this.page.waitForSelector(
        'text=/submitted|success|confirmed|received/i',
        { timeout: 15000 }
      );
      
      // Take screenshot of confirmation
      const confirmationPath = `confirmation-${Date.now()}.png`;
      await this.page.screenshot({ path: confirmationPath });
      console.log(`📸 Confirmation screenshot saved: ${confirmationPath}`);
      
      console.log('✅ Form submitted successfully!');
      return true;
    } catch (error) {
      console.error('❌ Submission failed:', error);
      
      // Check for error messages on the page
      const errorMessage = await this.page.locator('.error, .alert-danger, [role="alert"]').first();
      if (await errorMessage.count() > 0) {
        const errorText = await errorMessage.textContent();
        console.error('Error message from form:', errorText);
      }
      
      throw error;
    }
  }

  async close() {
    if (this.browser) {
      await this.browser.close();
      console.log('🔚 Browser closed');
    }
  }
}

// Main execution
async function main() {
  const automation = new BenefitReimbursementAutomation();
  
  try {
    // Check for required environment variables
    if (!config.anthropicApiKey) {
      console.error('❌ ANTHROPIC_API_KEY is not set in .env file');
      console.log('Please add your Anthropic API key to the .env file:');
      console.log('ANTHROPIC_API_KEY=sk-ant-api...');
      process.exit(1);
    }
    
    // Get receipt image path from command line argument or prompt
    let receiptPath = process.argv[2]; // Get from command line argument
    
    if (!receiptPath) {
      // If no command line argument, prompt the user
      const response = await inquirer.prompt([
        {
          type: 'input',
          name: 'receiptPath',
          message: 'Enter the path to your receipt image or PDF:',
          validate: (input) => {
            if (!input) return 'Please provide a valid path';
            
            // Check if file exists
            try {
              readFileSync(input);
            } catch {
              return 'File not found. Please check the path.';
            }
            
            // Check file extension
            const extension = input.split('.').pop()?.toLowerCase();
            const supportedTypes = ['jpg', 'jpeg', 'png', 'pdf'];
            if (!supportedTypes.includes(extension)) {
              return 'Supported file types: JPG, JPEG, PNG, PDF';
            }
            
            return true;
          }
        }
      ]);
      receiptPath = response.receiptPath;
    } else {
      // Validate command line argument path
      try {
        readFileSync(receiptPath);
        
        // Check file extension
        const extension = receiptPath.split('.').pop()?.toLowerCase();
        const supportedTypes = ['jpg', 'jpeg', 'png', 'pdf'];
        if (!supportedTypes.includes(extension)) {
          console.error(`❌ Unsupported file type: ${extension}`);
          console.error('Supported file types: JPG, JPEG, PNG, PDF');
          process.exit(1);
        }
        
        console.log(`📄 Using receipt: ${receiptPath} (${extension.toUpperCase()})`);
      } catch (error) {
        console.error(`❌ File not found: ${receiptPath}`);
        console.error('Please provide a valid receipt image or PDF path.');
        process.exit(1);
      }
    }
    
    // Run automation workflow
    await automation.initialize();
    await automation.navigateToSite();
    await automation.navigateToReimbursementForm();
    await automation.fillReimbursementForm(receiptPath);
    
    // Review and submit
    const shouldSubmit = await automation.reviewBeforeSubmission();
    
    if (shouldSubmit) {
      const submitted = await automation.submitForm();
      if (submitted) {
        console.log('🎉 Reimbursement request completed successfully!');
      }
    } else {
      console.log('❌ Submission cancelled by user');
    }
    
  } catch (error) {
    console.error('💥 Automation failed:', error);
  } finally {
    await automation.close();
  }
}

// Run the script
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(console.error);
}

export { BenefitReimbursementAutomation };