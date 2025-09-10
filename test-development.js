// Development test file with mocked invoice data - no LLM calls required
import { BrowserManager } from './src/automation/BrowserManager.js';
import { NavigationHandler } from './src/automation/NavigationHandler.js';
import { FormProcessor } from './src/automation/FormProcessor.js';
import { ScreenshotManager } from './src/utils/ScreenshotManager.js';
import { CliInterface } from './src/cli/CliInterface.js';
import config from './src/config/default.js';

// Mock invoice data for testing
const MOCK_INVOICE_DATA = {
  // Medical invoice example 1
  medical1: {
    claimant: "John Smith",
    type_of_claim: "Medical Expenses",
    clinic_provider_name: "Central Medical Clinic",
    receipt_amount: 245.50,
    receipt_date_dd: "15",
    receipt_date_mm: "09",
    receipt_date_yyyy: "2025",
    receipt_number: "INV-2025-0915"
  },

  // Physiotherapy invoice example
  physiotherapy: {
    claimant: "Sarah Johnson",
    type_of_claim: "MSA - Physiotherapy",
    clinic_provider_name: "Active Health Physiotherapy",
    receipt_amount: 125.00,
    receipt_date_dd: "08",
    receipt_date_mm: "09",
    receipt_date_yyyy: "2025",
    receipt_number: "PT-2025-908"
  },

  // Medical invoice with different name format
  medical2: {
    claimant: "Wilson, Michael",
    type_of_claim: "Medical Expenses",
    clinic_provider_name: "Downtown Family Practice",
    receipt_amount: 89.75,
    receipt_date_dd: "12",
    receipt_date_mm: "09",
    receipt_date_yyyy: "2025",
    receipt_number: "MED-09122025"
  },

  // Dental invoice example
  dental: {
    claimant: "Emily Chen",
    type_of_claim: "Dental",
    clinic_provider_name: "Bright Smile Dental Care",
    receipt_amount: 450.00,
    receipt_date_dd: "05",
    receipt_date_mm: "09",
    receipt_date_yyyy: "2025",
    receipt_number: "DENT-2025-905"
  },

  // Vision care example
  vision: {
    claimant: "Robert Davis",
    type_of_claim: "Vision Care",
    clinic_provider_name: "ClearView Optometry",
    receipt_amount: 325.50,
    receipt_date_dd: "28",
    receipt_date_mm: "08",
    receipt_date_yyyy: "2025",
    receipt_number: "OPT-082825"
  }
};

class DevelopmentTestAutomation {
  constructor() {
    this.browserManager = null;
    this.navigationHandler = null;
    this.formProcessor = null;
    this.screenshotManager = null;
    this.cliInterface = new CliInterface();
    this.currentTestData = null;
  }

  async initialize() {
    console.log('🧪 Initializing test automation components...');
    
    // Initialize browser
    this.browserManager = new BrowserManager();
    await this.browserManager.initialize();
    
    // Initialize other components
    this.navigationHandler = new NavigationHandler(this.browserManager);
    this.formProcessor = new FormProcessor(this.browserManager);
    this.screenshotManager = new ScreenshotManager(this.browserManager);
    
    console.log('✅ Test components initialized successfully');
  }

  async selectTestData() {
    console.log('\n📋 Available Test Invoice Data:');
    console.log('1. medical1 - John Smith (Medical Expenses)');
    console.log('2. physiotherapy - Sarah Johnson (MSA - Physiotherapy)');
    console.log('3. medical2 - Wilson, Michael (Medical Expenses - Name Format Test)');
    console.log('4. dental - Emily Chen (Dental)');
    console.log('5. vision - Robert Davis (Vision Care)');
    console.log('6. custom - Enter custom data');

    const choice = await this.cliInterface.promptChoice(
      'Select test invoice data:',
      [
        { name: 'Medical #1 - John Smith', value: 'medical1' },
        { name: 'Physiotherapy - Sarah Johnson', value: 'physiotherapy' },
        { name: 'Medical #2 - Wilson, Michael (Name Format Test)', value: 'medical2' },
        { name: 'Dental - Emily Chen', value: 'dental' },
        { name: 'Vision - Robert Davis', value: 'vision' },
        { name: 'Custom Data Entry', value: 'custom' }
      ]
    );

    if (choice === 'custom') {
      this.currentTestData = await this.createCustomTestData();
    } else {
      this.currentTestData = MOCK_INVOICE_DATA[choice];
    }

    console.log('\n📄 Selected Test Data:');
    console.log(JSON.stringify(this.currentTestData, null, 2));

    return this.currentTestData;
  }

  async createCustomTestData() {
    console.log('\n📝 Creating custom test data...');

    const customData = {};
    customData.claimant = await this.cliInterface.promptText('Patient/Claimant name:');
    
    customData.type_of_claim = await this.cliInterface.promptChoice(
      'Type of claim:',
      ['Medical Expenses', 'MSA - Physiotherapy', 'Dental', 'Vision Care']
    );

    customData.clinic_provider_name = await this.cliInterface.promptText('Clinic/Provider name:');
    customData.receipt_amount = await this.cliInterface.promptNumber('Receipt amount:', 0.01, 10000);
    
    customData.receipt_date_dd = String(await this.cliInterface.promptNumber('Day (1-31):', 1, 31)).padStart(2, '0');
    customData.receipt_date_mm = String(await this.cliInterface.promptNumber('Month (1-12):', 1, 12)).padStart(2, '0');
    customData.receipt_date_yyyy = String(await this.cliInterface.promptNumber('Year:', 2020, 2030));
    
    customData.receipt_number = await this.cliInterface.promptText('Receipt number (optional):', null, null) || null;

    return customData;
  }

  async navigateAndOpenForm() {
    console.log('🌐 Navigating to benefit portal...');
    
    // Navigate to benefit website
    await this.navigationHandler.navigateToSite(config.website.benefitUrl);
    
    // Navigate to reimbursement form
    await this.navigationHandler.navigateToReimbursementForm();
    
    console.log('✅ Successfully opened reimbursement form');
  }

  async fillFormWithMockData() {
    console.log('📝 Filling form with mock data...');
    
    if (!this.currentTestData) {
      throw new Error('No test data selected. Call selectTestData() first.');
    }

    // Set mock data in form processor
    this.formProcessor.setExtractedData(this.currentTestData);
    
    // Fill form fields (skip file upload in test mode)
    await this.formProcessor.fillForm();
    
    // Validate form
    const isValid = await this.formProcessor.validateForm();
    if (!isValid) {
      console.log('⚠️ Form validation issues detected');
    }
    
    console.log('✅ Form filled with mock data successfully');
  }

  async reviewAndTest() {
    console.log('👀 Test review process...');
    
    // Take screenshot for review
    await this.screenshotManager.captureWithName('test-form-filled.png');
    
    console.log('\n=== MOCK DATA FILLED IN FORM ===');
    console.log(JSON.stringify(this.currentTestData, null, 2));
    console.log('================================\n');

    const shouldContinue = await this.cliInterface.promptChoice(
      'What would you like to do next?',
      [
        { name: 'Take screenshot and continue', value: 'screenshot' },
        { name: 'Test form validation', value: 'validate' },
        { name: 'Try different test data', value: 'newdata' },
        { name: 'Exit test', value: 'exit' }
      ]
    );

    switch (shouldContinue) {
      case 'screenshot':
        await this.screenshotManager.captureWithName(`test-${Date.now()}.png`);
        console.log('📸 Additional screenshot taken');
        return 'continue';
      
      case 'validate':
        const isValid = await this.formProcessor.validateForm();
        console.log(`📋 Form validation result: ${isValid ? '✅ Valid' : '❌ Invalid'}`);
        return 'continue';
      
      case 'newdata':
        return 'newdata';
      
      case 'exit':
        return 'exit';
      
      default:
        return 'continue';
    }
  }

  async runDevelopmentTest() {
    console.log('🧪 Starting Development Test Mode');
    console.log('==================================\n');
    
    try {
      // Initialize components
      await this.initialize();
      
      let continueTest = true;
      while (continueTest) {
        // Select test data
        await this.selectTestData();
        
        // Navigate and open form
        await this.navigateAndOpenForm();
        
        // Fill form with mock data
        await this.fillFormWithMockData();
        
        // Review and test
        const result = await this.reviewAndTest();
        
        if (result === 'exit') {
          continueTest = false;
        } else if (result === 'newdata') {
          console.log('\n🔄 Switching to new test data...\n');
          // Continue loop with new data
        } else {
          // Ask if user wants to continue testing
          const continueChoice = await this.cliInterface.promptChoice(
            'Continue testing?',
            [
              { name: 'Yes, test with different data', value: 'yes' },
              { name: 'No, exit test', value: 'no' }
            ]
          );
          continueTest = continueChoice === 'yes';
        }
      }
      
      console.log('🎯 Development test completed successfully!');
      
    } catch (error) {
      console.error('❌ Development test failed:', error.message);
      
      if (config.debug.verbose) {
        console.error('Stack trace:', error.stack);
      }
      
      // Take error screenshot
      if (this.screenshotManager && this.browserManager && this.browserManager.isInitialized()) {
        await this.screenshotManager.captureError('test-failed');
      }
      
      throw error;
    } finally {
      await this.close();
    }
  }

  async close() {
    if (this.browserManager) {
      await this.browserManager.close();
      console.log('🔚 Test automation closed');
    }
  }

  // Quick test method for specific scenarios
  async quickTest(testDataKey = 'medical1') {
    console.log(`🚀 Quick Test: ${testDataKey}`);
    
    if (!MOCK_INVOICE_DATA[testDataKey]) {
      throw new Error(`Test data '${testDataKey}' not found`);
    }

    this.currentTestData = MOCK_INVOICE_DATA[testDataKey];
    
    await this.initialize();
    await this.navigateAndOpenForm();
    await this.fillFormWithMockData();
    await this.screenshotManager.captureWithName(`quick-test-${testDataKey}.png`);
    
    console.log(`✅ Quick test completed for ${testDataKey}`);
    await this.close();
  }

  // Batch test all mock data
  async batchTest() {
    console.log('🔄 Running batch test with all mock data...');
    
    await this.initialize();
    
    for (const [key, testData] of Object.entries(MOCK_INVOICE_DATA)) {
      try {
        console.log(`\n📋 Testing: ${key} - ${testData.claimant}`);
        
        this.currentTestData = testData;
        await this.navigateAndOpenForm();
        await this.fillFormWithMockData();
        await this.screenshotManager.captureWithName(`batch-test-${key}.png`);
        
        console.log(`✅ ${key} test completed successfully`);
      } catch (error) {
        console.error(`❌ ${key} test failed:`, error.message);
        await this.screenshotManager.captureError(`batch-test-${key}-failed`);
      }
    }
    
    console.log('🎯 Batch testing completed');
    await this.close();
  }
}

// Main execution
async function main() {
  const testAutomation = new DevelopmentTestAutomation();
  
  // Get command line arguments
  const args = process.argv.slice(2);
  const mode = args[0] || 'interactive';
  
  try {
    switch (mode) {
      case 'quick':
        const testKey = args[1] || 'medical1';
        await testAutomation.quickTest(testKey);
        break;
      
      case 'batch':
        await testAutomation.batchTest();
        break;
      
      case 'interactive':
      default:
        await testAutomation.runDevelopmentTest();
        break;
    }
  } catch (error) {
    console.error('💥 Test execution failed:', error.message);
    process.exit(1);
  }
}

// Usage examples in comments:
/*
# Interactive mode (default)
node test-development.js

# Quick test with specific data
node test-development.js quick medical1
node test-development.js quick physiotherapy

# Batch test all mock data
node test-development.js batch
*/

// Run the script
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(console.error);
}

export { DevelopmentTestAutomation, MOCK_INVOICE_DATA };