# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a sophisticated Playwright-based automation tool for benefit reimbursement submissions that leverages Anthropic's Claude AI to intelligently extract receipt data and automatically fill claim forms. The project features advanced form interaction capabilities, multi-format document processing, and robust error handling.

## Architecture

### Current Structure
- **Main automation script** (`benefit-reimbursement-playwright.js`) - Comprehensive ES modules-based application
- **AI-powered receipt extraction** - Uses Claude 3.5 Sonnet for OCR and structured data extraction from images and PDFs
- **Advanced browser automation** - Playwright with Chrome persistent context for credential management
- **Interactive CLI** - Sophisticated user interface with validation and review workflows
- **Intelligent form filling** - Fuzzy matching algorithms for handling dropdown variations

### Key Features

- **Multi-format Document Processing**: Supports JPEG, PNG, and PDF receipt formats
- **Intelligent Fuzzy Matching**: Advanced string matching for dropdown selections (handles name order variations)
- **Robust Navigation**: Multi-layered fallback strategies for site navigation and button interaction
- **Custom Component Support**: Specialized handling for Angular `darwin-select` and `darwin-input` components
- **Interactive Review System**: User can review and correct extracted data before submission
- **Comprehensive Error Handling**: Graceful degradation with manual fallbacks
- **Audit Trail**: Screenshot capture for form review and submission confirmation
- **Chrome Profile Integration**: Uses persistent Chrome context for saved credential access

## Key Dependencies

- `playwright` - Browser automation framework for form interaction
- `@anthropic-ai/sdk` - Claude AI integration for receipt processing
- `inquirer` - Interactive command-line user interface
- `dotenv` - Environment variable management

## Running the Application

```bash
# Install dependencies
npm install playwright @anthropic-ai/sdk inquirer dotenv
npx playwright install chrome

# Run with receipt path as argument
node benefit-reimbursement-playwright.js /path/to/receipt.jpg

# Run interactively (prompts for receipt path)
node benefit-reimbursement-playwright.js
```

## Environment Configuration

The application requires a `.env` file with:
- `BENEFIT_WEBSITE_URL` - Target benefit portal URL
- `ANTHROPIC_API_KEY` - Claude AI API key for receipt processing
- `CLAUDE_MODEL` - Claude model version (defaults to claude-3-5-sonnet-20241022)

**Note**: SSO credentials are handled via Chrome's persistent profile - no programmatic credentials required.

## Core Functionality

The `BenefitReimbursementAutomation` class orchestrates:

1. **Browser Initialization** (`initialize()`)
   - Launches Chrome with persistent context for saved credentials
   - Configures viewport and user agent for consistent behavior

2. **Site Navigation** (`navigateToSite()`, `navigateToReimbursementForm()`)
   - Multi-strategy navigation with URL manipulation and fallbacks
   - Robust "Make a Claim" button detection and interaction
   - Overlay detection with comprehensive verification

3. **AI Data Extraction** (`extractReceiptData()`)
   - Multi-format file processing (images + PDFs)
   - Structured data extraction using Claude AI vision capabilities
   - Fallback to manual data entry on extraction failure

4. **Advanced Form Filling** (`fillReimbursementForm()`)
   - Sequential field filling with dependency awareness (claimant → claim type → other fields)
   - Fuzzy matching for dropdown options with configurable thresholds
   - Multi-selector fallback strategies for form elements

5. **Interactive Review** (`reviewBeforeSubmission()`)
   - Screenshot capture for visual review
   - Data correction workflow with JSON input validation
   - User confirmation before submission

6. **Form Submission** (`submitForm()`)
   - Automated submission with button state validation
   - Error detection and reporting
   - Confirmation screenshot capture

## Advanced Features

### Fuzzy Matching Algorithm
The tool implements sophisticated string matching for dropdown selections:
- **Exact matching**: Highest priority for perfect matches
- **Containment matching**: Handles partial name matches
- **Word-by-word matching**: Addresses name order differences ("John Smith" vs "Smith, John")
- **Levenshtein distance**: Similarity scoring for close matches
- **Configurable thresholds**: Adjustable matching sensitivity

### Navigation Strategies
Multiple fallback approaches for robust site interaction:
- **URL manipulation**: Pattern-based URL rewriting
- **Link clicking**: Fallback to element interaction
- **Element detection**: Multi-selector button finding
- **Interaction methods**: Standard, force, and JavaScript clicks

### Error Handling
Comprehensive error recovery mechanisms:
- **Timeout handling**: Graceful degradation on slow responses
- **Element detection**: Multiple selector fallbacks
- **API failures**: Manual entry fallbacks for AI extraction
- **Form validation**: Error message detection and reporting

## Development Notes

- **ES Modules**: Modern JavaScript module syntax throughout
- **Chrome Integration**: Persistent context for credential access
- **Configuration**: Centralized config object with environment variables
- **Debugging**: Screenshot capture and verbose logging
- **File Validation**: Comprehensive file type and existence checking
- **Async/Await**: Modern asynchronous programming patterns

## Troubleshooting

### Common Issues

1. **Chrome Profile Conflicts**: Ensure Chrome is closed before running automation
2. **Navigation Timeouts**: Check BENEFIT_WEBSITE_URL and network connectivity
3. **Button Click Failures**: Multiple click strategies implemented with fallbacks
4. **Dropdown Selection Issues**: Fuzzy matching handles most name variations
5. **API Extraction Failures**: Manual entry fallback available

### Debug Features
- **Screenshot Capture**: Automatic screenshots at key points
- **Console Logging**: Detailed logging throughout execution
- **Error Messages**: Comprehensive error reporting with context
- **HTML Debugging**: Page content analysis for troubleshooting

## Configuration Options

```javascript
// In benefit-reimbursement-playwright.js
const config = {
  headless: false,        // Set to true for background execution
  slowMo: 100,           // Milliseconds delay between actions
  claudeModel: 'claude-3-5-sonnet-20241022' // AI model version
};
```

## File Structure

```
project/
├── benefit-reimbursement-playwright.js  # Main automation script
├── .env                                  # Environment configuration
├── .gitignore                           # Git ignore patterns
├── README.md                            # User documentation
├── CLAUDE.md                            # Development guidance
├── form-review-*.png                    # Review screenshots
└── confirmation-*.png                   # Submission confirmations
```