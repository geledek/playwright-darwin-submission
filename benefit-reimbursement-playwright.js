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
      // Navigate to benefit website - with persistent context, authentication should be automatic
      await this.page.goto(config.benefitWebsite, { 
        waitUntil: 'networkidle',
        timeout: 60000 // Increased timeout for initial navigation
      });
      
      console.log('✅ Successfully navigated to benefit website!');
    } catch (error) {
      console.error('❌ Navigation failed:', error);
      console.log('💡 Please check the BENEFIT_WEBSITE_URL in your .env file');
      throw error;
    }
  }

  async navigateToReimbursementForm() {
    console.log('📍 Navigating to reimbursement form...');
    
    try {
      // Click on reimbursement/claims tab
      // Adjust selectors based on your specific website
      const reimbursementTab = await this.page.locator(
        'a:has-text("Reimbursement"), button:has-text("Claims"), nav >> text="Submit Claim"'
      ).first();
      await reimbursementTab.click();
      
      // Wait for page to load
      await this.page.waitForLoadState('networkidle');
      
      // Click on create new form/claim button
      const newFormButton = await this.page.locator(
        'button:has-text("New Claim"), button:has-text("Submit New"), a:has-text("Create Reimbursement")'
      ).first();
      await newFormButton.click();
      
      // Wait for form to appear
      await this.page.waitForSelector('form', { timeout: 10000 });
      
      console.log('✅ Navigated to reimbursement form!');
    } catch (error) {
      console.error('❌ Navigation failed:', error);
      throw error;
    }
  }

  async extractReceiptData(imagePath) {
    console.log('🤖 Extracting data from receipt using Claude AI...');
    
    try {
      // Read image file and convert to base64
      const imageBuffer = readFileSync(imagePath);
      const base64Image = imageBuffer.toString('base64');
      
      // Determine media type based on file extension
      const extension = imagePath.split('.').pop().toLowerCase();
      const mediaType = extension === 'png' ? 'image/png' : 'image/jpeg';
      
      // Call Claude API with vision capabilities
      const response = await anthropic.messages.create({
        model: "claude-3-5-sonnet-20241022",
        max_tokens: 1024,
        messages: [
          {
            role: "user",
            content: [
              {
                type: "image",
                source: {
                  type: "base64",
                  media_type: mediaType,
                  data: base64Image
                }
              },
              {
                type: "text",
                text: `Please extract the following information from this receipt image and return it as a valid JSON object only, with no additional text or markdown formatting:

{
  "merchant_name": "Name of the store/merchant",
  "date": "Purchase date in YYYY-MM-DD format",
  "total_amount": "Total amount as a number",
  "tax_amount": "Tax amount as a number or null",
  "items": [{"name": "item name", "price": "price as number"}],
  "payment_method": "Credit card, cash, etc. or null",
  "receipt_number": "Receipt/transaction number or null",
  "currency": "Currency code (USD, EUR, etc.)"
}

If any field is not visible or unclear, set it to null. Return ONLY the JSON object, no explanations.`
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
      
      // Fill form fields based on extracted data
      // Adjust selectors based on your specific form
      if (this.extractedData.merchant_name) {
        await this.page.fill('input[name*="merchant"], input[name*="vendor"], input[placeholder*="merchant" i]', 
          this.extractedData.merchant_name);
      }
      
      if (this.extractedData.date) {
        await this.page.fill('input[type="date"], input[name*="date"], input[placeholder*="date" i]', 
          this.extractedData.date);
      }
      
      if (this.extractedData.total_amount) {
        await this.page.fill('input[name*="amount"], input[name*="total"], input[placeholder*="amount" i]', 
          String(this.extractedData.total_amount));
      }
      
      if (this.extractedData.receipt_number) {
        const receiptField = await this.page.locator('input[name*="receipt"], input[name*="transaction"], input[placeholder*="receipt" i]').first();
        if (await receiptField.count() > 0) {
          await receiptField.fill(this.extractedData.receipt_number);
        }
      }
      
      // Handle currency if field exists
      if (this.extractedData.currency) {
        const currencyField = await this.page.locator('select[name*="currency"], input[name*="currency"]').first();
        if (await currencyField.count() > 0) {
          const tagName = await currencyField.evaluate(el => el.tagName);
          if (tagName === 'SELECT') {
            await currencyField.selectOption(this.extractedData.currency);
          } else {
            await currencyField.fill(this.extractedData.currency);
          }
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
          message: 'Enter the path to your receipt image:',
          validate: (input) => {
            if (!input) return 'Please provide a valid path';
            // Check if file exists
            try {
              readFileSync(input);
              return true;
            } catch {
              return 'File not found. Please check the path.';
            }
          }
        }
      ]);
      receiptPath = response.receiptPath;
    } else {
      // Validate command line argument path
      try {
        readFileSync(receiptPath);
        console.log(`📄 Using receipt: ${receiptPath}`);
      } catch (error) {
        console.error(`❌ File not found: ${receiptPath}`);
        console.error('Please provide a valid receipt image path.');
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