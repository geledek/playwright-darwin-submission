// Default configuration for the benefit reimbursement automation tool
import dotenv from 'dotenv';

dotenv.config();

export const config = {
  // Browser settings
  browser: {
    headless: false,              // Set to true for production/background execution
    slowMo: 100,                 // Milliseconds delay between actions for debugging
    timeout: 30000,              // Default timeout for operations
    retryAttempts: 3,            // Number of retry attempts for failed operations
    viewport: {
      width: 1280,
      height: 720
    },
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    chromeProfilePath: '/Users/I311008/Library/Application Support/Google/Chrome-Automation'
  },

  // Website and API settings
  website: {
    benefitUrl: process.env.BENEFIT_WEBSITE_URL || 'https://benefits.example.com',
    navigationTimeout: 60000,
    formTimeout: 30000,
    submissionTimeout: 15000
  },

  // Claude AI settings
  ai: {
    apiKey: process.env.ANTHROPIC_API_KEY,
    model: process.env.CLAUDE_MODEL || 'claude-sonnet-4-20250514',
    maxTokens: 1024,
    timeout: 30000
  },

  // Fuzzy matching settings
  matching: {
    defaultThreshold: 0.5,
    claimantThreshold: 0.4,
    claimTypeThreshold: 0.3,
    strictThreshold: 0.8
  },

  // File processing settings
  files: {
    supportedTypes: ['jpg', 'jpeg', 'png', 'pdf'],
    maxSize: 10 * 1024 * 1024, // 10MB
    uploadTimeout: 15000
  },

  // Screenshot settings
  screenshots: {
    enabled: true,
    directory: '.',
    fullPage: true,
    quality: 90
  },

  // Wait times for various operations (in milliseconds)
  waitTimes: {
    afterClick: 1000,
    afterSelection: 2000,
    afterNavigation: 3000,
    pageSettle: 5000,
    dropdownOpen: 1000,
    formUpdate: 3000
  },

  // Debug settings
  debug: {
    verbose: true,
    saveHtml: false,
    logLevel: 'info' // error, warn, info, debug
  }
};

export default config;