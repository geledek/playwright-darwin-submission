// Data extraction coordinator and fallback handler
import ReceiptProcessor from './ReceiptProcessor.js';
import { CliInterface } from '../cli/CliInterface.js';

export class DataExtractor {
  constructor() {
    this.receiptProcessor = new ReceiptProcessor();
    this.cliInterface = new CliInterface();
  }

  async extractReceiptData(filePath, receiptType = 'medical') {
    console.log('🔍 Starting receipt data extraction...');
    
    try {
      // Validate API configuration
      if (!this.receiptProcessor.isConfigured()) {
        throw new Error('Anthropic API key not configured');
      }

      // Process receipt with AI
      const extractedData = await this.receiptProcessor.processWithRetry(filePath, receiptType);
      
      // Clean and normalize the data
      const normalizedData = this._normalizeExtractedData(extractedData, receiptType);
      
      console.log('✅ Data extraction completed successfully');
      return normalizedData;
    } catch (error) {
      console.error('❌ AI data extraction failed:', error.message);
      
      // Fallback to manual entry
      console.log('📝 Falling back to manual data entry...');
      return await this._manualDataEntry(receiptType);
    }
  }

  _normalizeExtractedData(data, receiptType) {
    console.log('🔧 Normalizing extracted data...');
    
    if (receiptType === 'medical') {
      return this._normalizeMedicalData(data);
    } else {
      return this._normalizeGeneralData(data);
    }
  }

  _normalizeMedicalData(data) {
    const normalized = {
      // Core medical fields
      claimant: this._cleanString(data.claimant),
      type_of_claim: this._normalizeClaimType(data.type_of_claim),
      clinic_provider_name: this._cleanString(data.clinic_provider_name),
      
      // Amount fields
      receipt_amount: this._normalizeAmount(data.receipt_amount),
      
      // Date fields (already split or need splitting)
      receipt_date_dd: this._normalizeDay(data.receipt_date_dd || this._extractDay(data.date)),
      receipt_date_mm: this._normalizeMonth(data.receipt_date_mm || this._extractMonth(data.date)),
      receipt_date_yyyy: this._normalizeYear(data.receipt_date_yyyy || this._extractYear(data.date)),
      
      // Additional fields
      receipt_number: this._cleanString(data.receipt_number),
      
      // Preserve any additional fields that might be useful
      ...data
    };

    // Remove null/undefined values
    return this._removeEmptyFields(normalized);
  }

  _normalizeGeneralData(data) {
    const normalized = {
      merchant_name: this._cleanString(data.merchant_name),
      date: this._normalizeDate(data.date),
      total_amount: this._normalizeAmount(data.total_amount),
      tax_amount: this._normalizeAmount(data.tax_amount),
      receipt_number: this._cleanString(data.receipt_number),
      currency: this._cleanString(data.currency),
      items: Array.isArray(data.items) ? data.items : [],
      payment_method: this._cleanString(data.payment_method),
      
      // Map to medical format for consistency
      claimant: null, // Will need to be selected manually
      type_of_claim: 'Medical Expenses', // Default
      clinic_provider_name: this._cleanString(data.merchant_name),
      receipt_amount: this._normalizeAmount(data.total_amount),
      receipt_date_dd: this._extractDay(data.date),
      receipt_date_mm: this._extractMonth(data.date),
      receipt_date_yyyy: this._extractYear(data.date),
      
      // Preserve original data
      ...data
    };

    return this._removeEmptyFields(normalized);
  }

  _cleanString(value) {
    if (!value || typeof value !== 'string') return null;
    return value.trim().replace(/\s+/g, ' ') || null;
  }

  _normalizeAmount(value) {
    if (value === null || value === undefined) return null;
    
    // Handle string amounts
    if (typeof value === 'string') {
      // Remove currency symbols and spaces
      const cleanValue = value.replace(/[$£€¥₹,\s]/g, '');
      const parsed = parseFloat(cleanValue);
      return isNaN(parsed) ? null : parsed;
    }
    
    // Handle numeric values
    if (typeof value === 'number') {
      return isNaN(value) ? null : value;
    }
    
    return null;
  }

  _normalizeClaimType(value) {
    if (!value) return 'Medical Expenses'; // Default
    
    const normalized = this._cleanString(value);
    if (!normalized) return 'Medical Expenses';
    
    // Map common variations
    const lowerValue = normalized.toLowerCase();
    if (lowerValue.includes('physiotherapy') || lowerValue.includes('physio')) {
      return 'MSA - Physiotherapy';
    }
    
    return normalized;
  }

  _normalizeDate(dateStr) {
    if (!dateStr) return null;
    
    try {
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return null;
      
      return date.toISOString().split('T')[0]; // YYYY-MM-DD format
    } catch {
      return null;
    }
  }

  _extractDay(dateStr) {
    if (!dateStr) return null;
    try {
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return null;
      return String(date.getDate()).padStart(2, '0');
    } catch {
      return null;
    }
  }

  _extractMonth(dateStr) {
    if (!dateStr) return null;
    try {
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return null;
      return String(date.getMonth() + 1).padStart(2, '0'); // Month is 0-indexed
    } catch {
      return null;
    }
  }

  _extractYear(dateStr) {
    if (!dateStr) return null;
    try {
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return null;
      return String(date.getFullYear());
    } catch {
      return null;
    }
  }

  _normalizeDay(value) {
    if (!value) return null;
    const day = parseInt(value, 10);
    if (isNaN(day) || day < 1 || day > 31) return null;
    return String(day).padStart(2, '0');
  }

  _normalizeMonth(value) {
    if (!value) return null;
    const month = parseInt(value, 10);
    if (isNaN(month) || month < 1 || month > 12) return null;
    return String(month).padStart(2, '0');
  }

  _normalizeYear(value) {
    if (!value) return null;
    const year = parseInt(value, 10);
    if (isNaN(year) || year < 1900 || year > 2100) return null;
    return String(year);
  }

  _removeEmptyFields(obj) {
    const cleaned = {};
    for (const [key, value] of Object.entries(obj)) {
      if (value !== null && value !== undefined && value !== '') {
        cleaned[key] = value;
      }
    }
    return cleaned;
  }

  async _manualDataEntry(receiptType) {
    console.log('📝 Starting manual data entry...');
    
    if (receiptType === 'medical') {
      return await this._manualMedicalEntry();
    } else {
      return await this._manualGeneralEntry();
    }
  }

  async _manualMedicalEntry() {
    const prompts = [
      {
        type: 'input',
        name: 'claimant',
        message: 'Enter patient/claimant name:',
        validate: input => input.length > 0 || 'Claimant name is required'
      },
      {
        type: 'list',
        name: 'type_of_claim',
        message: 'Select type of claim:',
        choices: ['Medical Expenses', 'MSA - Physiotherapy', 'Dental', 'Vision'],
        default: 'Medical Expenses'
      },
      {
        type: 'input',
        name: 'clinic_provider_name',
        message: 'Enter clinic/provider name:',
        validate: input => input.length > 0 || 'Clinic/provider name is required'
      },
      {
        type: 'number',
        name: 'receipt_amount',
        message: 'Enter receipt amount:',
        validate: input => !isNaN(input) && input > 0 || 'Please enter a valid amount'
      },
      {
        type: 'input',
        name: 'receipt_date_dd',
        message: 'Enter day (DD):',
        validate: input => /^\d{1,2}$/.test(input) && input >= 1 && input <= 31 || 'Please enter a valid day (1-31)'
      },
      {
        type: 'input',
        name: 'receipt_date_mm',
        message: 'Enter month (MM):',
        validate: input => /^\d{1,2}$/.test(input) && input >= 1 && input <= 12 || 'Please enter a valid month (1-12)'
      },
      {
        type: 'input',
        name: 'receipt_date_yyyy',
        message: 'Enter year (YYYY):',
        validate: input => /^\d{4}$/.test(input) && input >= 1900 && input <= 2100 || 'Please enter a valid year'
      },
      {
        type: 'input',
        name: 'receipt_number',
        message: 'Enter receipt number (optional):',
        default: null
      }
    ];

    const answers = await this.cliInterface.prompt(prompts);
    
    // Normalize the manually entered data
    return {
      ...answers,
      receipt_date_dd: String(answers.receipt_date_dd).padStart(2, '0'),
      receipt_date_mm: String(answers.receipt_date_mm).padStart(2, '0'),
      receipt_date_yyyy: String(answers.receipt_date_yyyy)
    };
  }

  async _manualGeneralEntry() {
    const prompts = [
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
      }
    ];

    const answers = await this.cliInterface.prompt(prompts);
    
    // Convert to medical format
    return this._normalizeGeneralData({
      ...answers,
      currency: 'USD', // Default
      items: [],
      payment_method: null
    });
  }
}

export default DataExtractor;