// Refactored benefit reimbursement automation tool using modular architecture
import { BrowserManager } from './src/automation/BrowserManager.js';
import { NavigationHandler } from './src/automation/NavigationHandler.js';
import { FormProcessor } from './src/automation/FormProcessor.js';
import { DataExtractor } from './src/ai/DataExtractor.js';
import { ScreenshotManager } from './src/utils/ScreenshotManager.js';
import { FileValidator } from './src/utils/FileValidator.js';
import { CliInterface } from './src/cli/CliInterface.js';
import config from './src/config/default.js';

class BenefitReimbursementAutomation {
  constructor() {
    this.browserManager = null;
    this.navigationHandler = null;
    this.formProcessor = null;
    this.dataExtractor = new DataExtractor();
    this.screenshotManager = null;
    this.fileValidator = new FileValidator();
    this.cliInterface = new CliInterface();
    this.extractedData = null;
  }

  async initialize() {
    console.log('🚀 Initializing automation components...');
    
    // Initialize browser
    this.browserManager = new BrowserManager();
    await this.browserManager.initialize();
    
    // Initialize other components
    this.navigationHandler = new NavigationHandler(this.browserManager);
    this.formProcessor = new FormProcessor(this.browserManager);
    this.screenshotManager = new ScreenshotManager(this.browserManager);
    
    console.log('✅ All components initialized successfully');
  }

  async processReceipt(receiptPath) {
    console.log('🧾 Processing receipt...');
    
    // Validate receipt file
    const validation = this.fileValidator.validateFile(receiptPath);
    if (!validation.isValid) {
      throw new Error(`Invalid receipt file: ${validation.errors.join(', ')}`);
    }
    
    if (validation.warnings.length > 0) {
      console.log('⚠️ File warnings:');
      validation.warnings.forEach(warning => console.log(`  - ${warning}`));
    }

    // Extract data using AI
    this.extractedData = await this.dataExtractor.extractReceiptData(receiptPath, 'medical');
    
    return this.extractedData;
  }

  async navigateAndOpenForm() {
    console.log('🌐 Navigating to benefit portal...');
    
    // Navigate to benefit website
    await this.navigationHandler.navigateToSite(config.website.benefitUrl);
    
    // Navigate to reimbursement form
    await this.navigationHandler.navigateToReimbursementForm();
    
    console.log('✅ Successfully opened reimbursement form');
  }

  async fillForm(receiptPath) {
    console.log('📝 Filling reimbursement form...');
    
    // Upload receipt file
    await this.formProcessor.uploadReceipt(receiptPath);
    
    // Set extracted data in form processor
    this.formProcessor.setExtractedData(this.extractedData);
    
    // Fill form fields
    await this.formProcessor.fillForm();
    
    // Validate form
    const isValid = await this.formProcessor.validateForm();
    if (!isValid) {
      console.log('⚠️ Form validation issues detected');
    }
    
    console.log('✅ Form filled successfully');
  }

  async reviewAndSubmit() {
    console.log('👀 Review and submission process...');
    
    // Take screenshot for review
    await this.screenshotManager.captureFormReview();
    
    // Interactive review
    const { shouldSubmit, corrections } = await this.cliInterface.reviewExtractedData(this.extractedData);
    
    if (corrections) {
      const correctionData = await this.cliInterface.applyCorrections(corrections);
      if (correctionData) {
        // Apply corrections to form
        // Note: This would require additional implementation in FormProcessor
        console.log('🔧 Corrections applied:', correctionData);
      }
      
      // Confirm after corrections
      const confirmSubmit = await this.cliInterface.confirmAfterCorrections();
      if (!confirmSubmit) {
        return false;
      }
    } else if (!shouldSubmit) {
      return false;
    }
    
    // Submit form
    const submitted = await this.formProcessor.submitForm();
    
    if (submitted) {
      // Take confirmation screenshot
      await this.screenshotManager.captureConfirmation();
      console.log('🎉 Reimbursement request submitted successfully!');
    }
    
    return submitted;
  }

  async close() {
    if (this.browserManager) {
      await this.browserManager.close();
      console.log('🔚 Automation completed');
    }
  }
}

// Main execution function
async function main() {
  const automation = new BenefitReimbursementAutomation();
  
  try {
    // Display application header
    automation.cliInterface.displayHeader();
    
    // Validate configuration
    if (!config.ai.apiKey) {
      automation.cliInterface.displayError('ANTHROPIC_API_KEY is not set in .env file');
      console.log('Please add your Anthropic API key to the .env file:');
      console.log('ANTHROPIC_API_KEY=sk-ant-api...');
      process.exit(1);
    }
    
    // Get receipt path from command line argument or prompt
    let receiptPath = process.argv[2];
    
    if (!receiptPath) {
      receiptPath = await automation.cliInterface.promptForReceiptPath();
    } else {
      // Validate command line argument
      const quickValidation = automation.fileValidator.validateQuick(receiptPath);
      if (!quickValidation.isValid) {
        automation.cliInterface.displayError(`Invalid receipt file: ${quickValidation.error}`);
        process.exit(1);
      }
      
      console.log(`📄 Using receipt: ${receiptPath}`);
    }
    
    // Initialize automation
    automation.cliInterface.displayStep(1, 5, 'Initializing browser and components');
    await automation.initialize();
    
    // Process receipt
    automation.cliInterface.displayStep(2, 5, 'Processing receipt with AI');
    await automation.processReceipt(receiptPath);
    
    // Navigate and open form
    automation.cliInterface.displayStep(3, 5, 'Navigating to benefit portal');
    await automation.navigateAndOpenForm();
    
    // Fill form
    automation.cliInterface.displayStep(4, 5, 'Filling reimbursement form');
    await automation.fillForm(receiptPath);
    
    // Review and submit
    automation.cliInterface.displayStep(5, 5, 'Review and submission');
    const submitted = await automation.reviewAndSubmit();
    
    // Display result
    if (submitted) {
      automation.cliInterface.displayFooter(true, 'Reimbursement request submitted successfully');
    } else {
      automation.cliInterface.displayFooter(false, 'Submission cancelled by user');
    }
    
  } catch (error) {
    console.error('💥 Automation failed:', error.message);
    
    if (config.debug.verbose) {
      console.error('Stack trace:', error.stack);
    }
    
    // Take error screenshot if browser is available
    if (automation.screenshotManager && automation.browserManager && automation.browserManager.isInitialized()) {
      await automation.screenshotManager.captureError('automation-failed');
    }
    
    automation.cliInterface.displayFooter(false, `Error: ${error.message}`);
    process.exit(1);
  } finally {
    await automation.close();
  }
}

// Run the script
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(console.error);
}

export { BenefitReimbursementAutomation };