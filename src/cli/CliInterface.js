// CLI interface module for user interaction and prompts
import inquirer from 'inquirer';
import { readFileSync } from 'fs';
import { FileValidator } from '../utils/FileValidator.js';
import config from '../config/default.js';

export class CliInterface {
  constructor() {
    this.fileValidator = new FileValidator();
  }

  // Main prompt for receipt path input
  async promptForReceiptPath() {
    const response = await inquirer.prompt([
      {
        type: 'input',
        name: 'receiptPath',
        message: 'Enter the path to your receipt image or PDF:',
        validate: (input) => this._validateReceiptPath(input)
      }
    ]);

    return response.receiptPath;
  }

  // Validation for receipt path input
  _validateReceiptPath(input) {
    if (!input || input.trim() === '') {
      return 'Please provide a valid path';
    }

    const validation = this.fileValidator.validateQuick(input.trim());
    
    if (!validation.isValid) {
      return validation.error;
    }

    return true;
  }

  // Review extracted data and get user confirmation
  async reviewExtractedData(extractedData) {
    console.log('\n=== EXTRACTED DATA FOR REVIEW ===');
    console.log(JSON.stringify(extractedData, null, 2));
    console.log('==================================\n');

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
        validate: (input) => this._validateJsonInput(input)
      }
    ]);

    return { shouldSubmit, corrections };
  }

  // Apply corrections to extracted data
  async applyCorrections(corrections) {
    if (!corrections || corrections.trim() === '') {
      return null;
    }

    try {
      const correctionData = JSON.parse(corrections);
      console.log('🔧 Applying corrections:', correctionData);
      return correctionData;
    } catch (error) {
      console.error('❌ Invalid correction data:', error.message);
      return null;
    }
  }

  // Validate JSON input
  _validateJsonInput(input) {
    if (!input || input.trim() === '') {
      return true; // Empty input is valid (skip corrections)
    }

    try {
      JSON.parse(input);
      return true;
    } catch (error) {
      return 'Please provide valid JSON format';
    }
  }

  // Confirmation prompt after corrections
  async confirmAfterCorrections() {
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

  // Generic prompt wrapper for inquirer
  async prompt(questions) {
    return await inquirer.prompt(questions);
  }

  // Display error message
  displayError(message, details = null) {
    console.error(`❌ ${message}`);
    
    if (details) {
      console.error('Details:', details);
    }
  }

  // Display success message
  displaySuccess(message) {
    console.log(`✅ ${message}`);
  }

  // Display warning message
  displayWarning(message) {
    console.log(`⚠️ ${message}`);
  }

  // Display info message
  displayInfo(message) {
    console.log(`ℹ️ ${message}`);
  }

  // Display process step
  displayStep(stepNumber, totalSteps, description) {
    console.log(`[${stepNumber}/${totalSteps}] ${description}`);
  }

  // Display progress indicator
  displayProgress(message, isComplete = false) {
    const indicator = isComplete ? '✅' : '⏳';
    console.log(`${indicator} ${message}`);
  }

  // Advanced file path prompt with validation and suggestions
  async promptForFilePathAdvanced() {
    let receiptPath = null;
    let attempts = 0;
    const maxAttempts = 3;

    while (!receiptPath && attempts < maxAttempts) {
      attempts++;
      
      try {
        const response = await inquirer.prompt([
          {
            type: 'input',
            name: 'path',
            message: attempts === 1 
              ? 'Enter the path to your receipt (image or PDF):'
              : `Enter the path (attempt ${attempts}/${maxAttempts}):`,
            validate: (input) => this._validateReceiptPathDetailed(input)
          }
        ]);

        receiptPath = response.path.trim();
        
        // Additional confirmation for large files
        const validation = this.fileValidator.validateFile(receiptPath);
        if (validation.warnings.length > 0) {
          console.log('\n⚠️ File warnings:');
          validation.warnings.forEach(warning => console.log(`  - ${warning}`));
          
          const { continueWithFile } = await inquirer.prompt([
            {
              type: 'confirm',
              name: 'continueWithFile',
              message: 'Continue with this file?',
              default: true
            }
          ]);

          if (!continueWithFile) {
            receiptPath = null;
            continue;
          }
        }

        break;
      } catch (error) {
        this.displayError(`Input error: ${error.message}`);
        if (attempts >= maxAttempts) {
          throw new Error('Maximum input attempts exceeded');
        }
      }
    }

    if (!receiptPath) {
      throw new Error('No valid receipt path provided');
    }

    return receiptPath;
  }

  // Detailed path validation with helpful error messages
  _validateReceiptPathDetailed(input) {
    if (!input || input.trim() === '') {
      return 'Please provide a file path';
    }

    const validation = this.fileValidator.validateFile(input.trim());
    
    if (!validation.isValid) {
      // Return the first error with helpful context
      const error = validation.errors[0];
      if (error.includes('does not exist')) {
        return `File not found: "${input.trim()}". Please check the path and try again.`;
      }
      if (error.includes('Unsupported file type')) {
        const supportedTypes = this.fileValidator.getSupportedTypes()
          .map(t => t.toUpperCase()).join(', ');
        return `${error}. Supported formats: ${supportedTypes}`;
      }
      return error;
    }

    return true;
  }

  // Configuration prompts for first-time setup
  async promptForConfiguration() {
    console.log('\n🔧 Configuration Setup');
    console.log('Please provide the following information:\n');

    const config = await inquirer.prompt([
      {
        type: 'input',
        name: 'benefitWebsiteUrl',
        message: 'Benefit website URL:',
        validate: (input) => {
          if (!input) return 'URL is required';
          try {
            new URL(input);
            return true;
          } catch {
            return 'Please enter a valid URL';
          }
        }
      },
      {
        type: 'password',
        name: 'anthropicApiKey',
        message: 'Anthropic API Key:',
        validate: (input) => {
          if (!input) return 'API key is required';
          if (!input.startsWith('sk-ant-')) {
            return 'API key should start with "sk-ant-"';
          }
          return true;
        },
        mask: '*'
      },
      {
        type: 'confirm',
        name: 'headlessMode',
        message: 'Enable headless mode (background execution)?',
        default: false
      }
    ]);

    return config;
  }

  // Display application header
  displayHeader() {
    console.log('\n🤖💰 Benefit Reimbursement Automation Tool');
    console.log('=========================================\n');
  }

  // Display application footer/summary
  displayFooter(success = true, details = null) {
    console.log('\n=========================================');
    if (success) {
      console.log('🎉 Process completed successfully!');
    } else {
      console.log('❌ Process completed with errors');
    }
    
    if (details) {
      console.log(`Details: ${details}`);
    }
    console.log('=========================================\n');
  }

  // Choice selection prompt
  async promptChoice(message, choices, defaultChoice = null) {
    const response = await inquirer.prompt([
      {
        type: 'list',
        name: 'choice',
        message: message,
        choices: choices,
        default: defaultChoice
      }
    ]);

    return response.choice;
  }

  // Multiple choice selection
  async promptMultipleChoice(message, choices) {
    const response = await inquirer.prompt([
      {
        type: 'checkbox',
        name: 'choices',
        message: message,
        choices: choices
      }
    ]);

    return response.choices;
  }

  // Number input with validation
  async promptNumber(message, min = null, max = null, defaultValue = null) {
    const response = await inquirer.prompt([
      {
        type: 'number',
        name: 'number',
        message: message,
        default: defaultValue,
        validate: (input) => {
          if (isNaN(input)) return 'Please enter a valid number';
          if (min !== null && input < min) return `Number must be at least ${min}`;
          if (max !== null && input > max) return `Number must be at most ${max}`;
          return true;
        }
      }
    ]);

    return response.number;
  }

  // Text input with validation
  async promptText(message, validation = null, defaultValue = null) {
    const response = await inquirer.prompt([
      {
        type: 'input',
        name: 'text',
        message: message,
        default: defaultValue,
        validate: validation || ((input) => input.length > 0 || 'Input is required')
      }
    ]);

    return response.text;
  }

  // Display table of data
  displayTable(data, headers = null) {
    if (!Array.isArray(data) || data.length === 0) {
      console.log('No data to display');
      return;
    }

    // Simple table display (could be enhanced with a table library)
    if (headers) {
      console.log(headers.join('\t'));
      console.log('-'.repeat(headers.join('\t').length));
    }

    data.forEach(row => {
      if (Array.isArray(row)) {
        console.log(row.join('\t'));
      } else if (typeof row === 'object') {
        console.log(Object.values(row).join('\t'));
      } else {
        console.log(row);
      }
    });
  }

  // Wait for user input (press any key to continue)
  async waitForUser(message = 'Press Enter to continue...') {
    await inquirer.prompt([
      {
        type: 'input',
        name: 'continue',
        message: message
      }
    ]);
  }
}

export default CliInterface;