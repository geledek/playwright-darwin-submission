# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a Playwright-based automation tool for benefit reimbursement submissions that uses Anthropic's Claude AI to extract receipt data and automatically fill claim forms. The project consists of a single main script with comprehensive documentation.

## Architecture

- **Single-file Node.js application** (`benefit-reimbursement-playwright.js`) - Main automation script using ES modules
- **AI-powered receipt extraction** - Uses Anthropic Claude 3.5 Sonnet for OCR and data extraction
- **Browser automation** - Playwright with Chrome for web form interaction
- **Interactive CLI** - Uses inquirer.js for user prompts and data validation

## Key Dependencies

- `playwright` - Browser automation framework
- `@anthropic-ai/sdk` - Claude AI integration for receipt processing
- `inquirer` - Interactive command-line user interface
- `dotenv` - Environment variable management

## Running the Application

```bash
# Install dependencies first
npm install playwright @anthropic-ai/sdk inquirer dotenv
npx playwright install chrome

# Run the main automation script
node benefit-reimbursement-playwright.js
```

## Environment Configuration

The application requires a `.env` file with:
- `BENEFIT_WEBSITE_URL` - Target benefit portal URL
- `SSO_LOGIN_URL` - Single Sign-On provider URL  
- `SSO_USERNAME` - Login credentials
- `SSO_PASSWORD` - Login credentials
- `ANTHROPIC_API_KEY` - Claude AI API key for receipt processing

## Core Functionality

The `BenefitReimbursementAutomation` class handles:
1. Chrome browser initialization and navigation
2. SSO authentication flow
3. Receipt image processing via Claude AI
4. Automatic form filling with extracted data
5. User review and confirmation workflow
6. Screenshot capture for audit trails

## Development Notes

- Uses ES modules syntax (import/export)
- No package.json exists - dependencies managed manually
- Headless mode configurable via `config.headless` for production use
- Browser actions include slowMo delays for debugging
- Screenshots saved locally in `screenshots/` directory for form review and confirmations