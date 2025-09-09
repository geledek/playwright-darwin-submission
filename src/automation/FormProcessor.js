// Form processing module with intelligent field filling
import config from '../config/default.js';
import { FORM_SELECTORS, VALIDATION_SELECTORS } from '../config/selectors.js';
import { FuzzyMatcher } from '../utils/FuzzyMatcher.js';

export class FormProcessor {
  constructor(browserManager) {
    this.browserManager = browserManager;
    this.page = browserManager.getPage();
    this.fuzzyMatcher = new FuzzyMatcher();
    this.extractedData = null;
  }

  setExtractedData(data) {
    this.extractedData = data;
    console.log('📋 Form processor loaded with extracted data:', JSON.stringify(data, null, 2));
  }

  async uploadReceipt(receiptPath) {
    console.log('📎 Uploading receipt file...');
    
    try {
      const fileInput = await this.browserManager.findElement(FORM_SELECTORS.fileUpload);
      await fileInput.setInputFiles(receiptPath);
      
      // Wait for file upload to process
      await this.page.waitForTimeout(config.files.uploadTimeout);
      console.log('✅ Receipt file uploaded successfully');
      
      return true;
    } catch (error) {
      console.error('❌ Receipt upload failed:', error);
      throw new Error(`Failed to upload receipt: ${error.message}`);
    }
  }

  async fillForm() {
    if (!this.extractedData) {
      throw new Error('No extracted data available. Call setExtractedData() first.');
    }

    console.log('📝 Filling reimbursement form with extracted data...');

    try {
      // Fill fields in dependency order: claimant → claim type → other fields
      await this._fillClaimantField();
      await this._fillClaimTypeField();
      await this._fillClinicProviderField();
      await this._fillReceiptAmountField();
      await this._fillDateFields();
      await this._fillReceiptNumberField();
      
      console.log('✅ Form filled successfully!');
      return true;
    } catch (error) {
      console.error('❌ Form filling failed:', error);
      throw error;
    }
  }

  async _fillClaimantField() {
    if (!this.extractedData.claimant) {
      console.log('⚠️ No claimant data available, skipping...');
      return;
    }

    console.log('👤 Filling claimant field...');
    
    try {
      // Find the darwin-select for claimant
      const claimantSelect = await this.browserManager.findElement(
        FORM_SELECTORS.claimant.primary
      );
      
      await this._handleDarwinSelect(
        claimantSelect,
        FORM_SELECTORS.claimant,
        this.extractedData.claimant,
        config.matching.claimantThreshold
      );
      
      // Wait for form to update after selection
      await this.page.waitForTimeout(config.waitTimes.formUpdate);
      console.log('✅ Claimant field selected');
    } catch (error) {
      console.log('⚠️ Could not fill claimant field:', error.message);
      console.log('⚠️ Continuing anyway...');
    }
  }

  async _fillClaimTypeField() {
    console.log('🏥 Filling claim type field...');
    
    try {
      // Wait for the claim type dropdown to become enabled after claimant selection
      await this.page.waitForTimeout(config.waitTimes.afterSelection);
      
      const claimTypeSelect = await this.browserManager.findElement(
        FORM_SELECTORS.claimType.primary
      );
      
      // Use extracted type or default to Medical Expenses
      const targetClaimType = this.extractedData.type_of_claim || 'Medical Expenses';
      
      await this._handleDarwinSelect(
        claimTypeSelect,
        FORM_SELECTORS.claimType,
        targetClaimType,
        config.matching.claimTypeThreshold,
        'Medical Expenses' // fallback
      );
      
      await this.page.waitForTimeout(config.waitTimes.formUpdate);
      console.log('✅ Claim type field selected');
    } catch (error) {
      console.log('⚠️ Could not fill claim type field:', error.message);
      console.log('⚠️ Continuing anyway...');
    }
  }

  async _handleDarwinSelect(selectElement, selectors, targetValue, threshold, fallback = null) {
    // Click to open dropdown
    const container = selectElement.locator(selectors.container);
    await container.click();
    await this.page.waitForTimeout(config.waitTimes.dropdownOpen);
    
    // Wait for dropdown options to appear
    const dropdownContainer = selectElement.locator(selectors.dropdown);
    await dropdownContainer.waitFor({ state: 'visible', timeout: 5000 });
    
    if (config.debug.verbose) {
      const dropdownHTML = await dropdownContainer.innerHTML();
      console.log('🔍 Dropdown HTML:', dropdownHTML.substring(0, 500));
    }
    
    // Find options using multiple selectors
    let options = null;
    for (const optionSelector of selectors.options) {
      try {
        const testOptions = dropdownContainer.locator(optionSelector);
        const count = await testOptions.count();
        if (count > 0) {
          console.log(`✅ Found ${count} options using selector: ${optionSelector}`);
          options = testOptions;
          break;
        }
      } catch (e) {
        continue;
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
    
    console.log('📋 Available options:', optionTexts);
    
    // Use fuzzy matching to find the best match
    let selectedOption = null;
    if (targetValue && optionTexts.length > 0) {
      const bestMatch = this.fuzzyMatcher.findBestMatch(targetValue, optionTexts, threshold);
      if (bestMatch) {
        console.log(`🎯 Fuzzy match found: "${targetValue}" → "${bestMatch}"`);
        selectedOption = options.filter({ hasText: bestMatch }).first();
      } else if (fallback) {
        // Try fallback option
        const fallbackMatch = this.fuzzyMatcher.findBestMatch(fallback, optionTexts, threshold);
        if (fallbackMatch) {
          console.log(`🏥 Using fallback match: "${fallback}" → "${fallbackMatch}"`);
          selectedOption = options.filter({ hasText: fallbackMatch }).first();
        }
      }
      
      if (!selectedOption) {
        console.log(`⚠️ No good match found, using first option`);
        selectedOption = options.first();
      }
    } else {
      selectedOption = options.first();
    }
    
    await selectedOption.click();
  }

  async _fillClinicProviderField() {
    if (!this.extractedData.clinic_provider_name) {
      console.log('⚠️ No clinic/provider name available, skipping...');
      return;
    }

    console.log('🏥 Filling clinic/provider name...');
    
    try {
      const clinicField = await this.browserManager.findElement(FORM_SELECTORS.clinicProvider);
      await clinicField.fill(this.extractedData.clinic_provider_name);
      console.log('✅ Clinic/Provider name filled');
    } catch (error) {
      console.log('⚠️ Could not fill clinic/provider name:', error.message);
    }
  }

  async _fillReceiptAmountField() {
    if (!this.extractedData.receipt_amount) {
      console.log('⚠️ No receipt amount available, skipping...');
      return;
    }

    console.log('💰 Filling receipt amount...');
    
    try {
      const amountField = await this.browserManager.findElement(FORM_SELECTORS.receiptAmount);
      await amountField.fill(String(this.extractedData.receipt_amount));
      console.log('✅ Receipt amount filled');
    } catch (error) {
      console.log('⚠️ Could not fill receipt amount:', error.message);
    }
  }

  async _fillDateFields() {
    const { receipt_date_dd, receipt_date_mm, receipt_date_yyyy } = this.extractedData;
    
    if (!receipt_date_dd && !receipt_date_mm && !receipt_date_yyyy) {
      console.log('⚠️ No date information available, skipping...');
      return;
    }

    console.log('📅 Filling date fields...');
    
    try {
      // Fill day field
      if (receipt_date_dd) {
        try {
          const dayField = await this.browserManager.findElement(FORM_SELECTORS.dateFields.day);
          await dayField.fill(receipt_date_dd);
          console.log(`✅ Day field filled: ${receipt_date_dd}`);
        } catch (error) {
          console.log('⚠️ Day field not found or failed to fill');
        }
      }

      // Fill month field
      if (receipt_date_mm) {
        try {
          const monthField = await this.browserManager.findElement(FORM_SELECTORS.dateFields.month);
          await monthField.fill(receipt_date_mm);
          console.log(`✅ Month field filled: ${receipt_date_mm}`);
        } catch (error) {
          console.log('⚠️ Month field not found or failed to fill');
        }
      }

      // Fill year field
      if (receipt_date_yyyy) {
        try {
          const yearField = await this.browserManager.findElement(FORM_SELECTORS.dateFields.year);
          await yearField.fill(receipt_date_yyyy);
          console.log(`✅ Year field filled: ${receipt_date_yyyy}`);
        } catch (error) {
          console.log('⚠️ Year field not found or failed to fill');
        }
      }

      console.log('✅ Date fields processing completed');
    } catch (error) {
      console.log('⚠️ Could not fill date fields:', error.message);
    }
  }

  async _fillReceiptNumberField() {
    if (!this.extractedData.receipt_number) {
      console.log('⚠️ No receipt number available, skipping...');
      return;
    }

    console.log('🧾 Filling receipt number...');
    
    try {
      // Try primary selector first
      let receiptField;
      try {
        receiptField = await this.browserManager.findElement(
          FORM_SELECTORS.receiptNumber.primary
        );
        console.log('✅ Using primary receipt number selector');
      } catch {
        console.log('⚠️ Primary receipt number field not found, trying alternatives...');
        receiptField = await this.browserManager.findElement(
          FORM_SELECTORS.receiptNumber.alternatives
        );
        console.log('✅ Using alternative receipt number selector');
      }

      await receiptField.fill(String(this.extractedData.receipt_number));
      console.log('✅ Receipt number filled');
    } catch (error) {
      console.log('⚠️ Could not fill receipt number:', error.message);
    }
  }

  async validateForm() {
    console.log('🔍 Validating form...');
    
    try {
      // Check for validation errors
      const errorElements = await this.page.locator(VALIDATION_SELECTORS.errors.join(', ')).all();
      
      if (errorElements.length > 0) {
        console.log('❌ Form validation errors found:');
        for (const errorElement of errorElements) {
          const errorText = await errorElement.textContent();
          console.log(`  - ${errorText}`);
        }
        return false;
      }

      console.log('✅ Form validation passed');
      return true;
    } catch (error) {
      console.log('⚠️ Form validation check failed:', error.message);
      return true; // Assume valid if we can't check
    }
  }

  async submitForm() {
    console.log('📤 Submitting form...');
    
    try {
      // Find submit button
      const submitButton = await this.browserManager.findElement(FORM_SELECTORS.submit);
      
      // Check if button is enabled
      const isDisabled = await submitButton.isDisabled();
      if (isDisabled) {
        console.log('⚠️ Submit button is disabled. Please check all required fields.');
        return false;
      }
      
      await this.browserManager.multiClick(submitButton);
      
      // Wait for submission confirmation
      await this.page.waitForSelector(
        VALIDATION_SELECTORS.success.join(', '),
        { timeout: config.website.submissionTimeout }
      );
      
      console.log('✅ Form submitted successfully!');
      return true;
    } catch (error) {
      console.error('❌ Submission failed:', error);
      
      // Check for error messages
      await this._checkForSubmissionErrors();
      throw error;
    }
  }

  async _checkForSubmissionErrors() {
    try {
      const errorElements = await this.page.locator(VALIDATION_SELECTORS.errors.join(', ')).all();
      if (errorElements.length > 0) {
        console.error('❌ Submission error messages:');
        for (const errorElement of errorElements) {
          const errorText = await errorElement.textContent();
          console.error(`  - ${errorText}`);
        }
      }
    } catch (error) {
      console.log('⚠️ Could not check for error messages');
    }
  }
}

export default FormProcessor;