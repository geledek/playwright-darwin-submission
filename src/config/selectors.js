// CSS selectors for form elements and page interaction

export const NAVIGATION_SELECTORS = {
  makeClaimButton: {
    primary: '#add-claim-button',
    alternatives: [
      'button.btn.btn-primary',
      'button:has-text("Make a Claim")',
      'button:has-text("Add Claim")',
      '[data-testid="make-claim"]',
      '.claim-button'
    ]
  },
  
  spendingAccountLink: [
    'a:has-text("SpendingAccount")',
    '[href*="SpendingAccount"]',
    'a[href*="spending"]',
    'nav a:has-text("Spending")'
  ],

  overlay: {
    content: '.overlay-content',
    alternatives: [
      'claim-edit-overlay',
      '.modal-content',
      '.claim-form-container',
      '.popup-content'
    ]
  },

  overlayTitle: '.overlay-title'
};

export const FORM_SELECTORS = {
  fileUpload: 'input[type="file"]',
  
  claimant: {
    primary: 'darwin-select#claimant-0',
    container: '.darwin-select-container',
    dropdown: '.animated-drop-down',
    options: [
      '[role="option"]',
      '.option',
      '.select-option',
      'div[tabindex="0"]',
      'div[role="button"]',
      'div.option-item',
      'li'
    ]
  },

  claimType: {
    primary: 'darwin-select#claimType-0',
    container: '.darwin-select-container',
    dropdown: '.animated-drop-down',
    options: [
      '[role="option"]',
      '.option',
      '.select-option',
      'div[tabindex="0"]',
      'div[role="button"]',
      'div.option-item',
      'li'
    ]
  },

  clinicProvider: [
    'input[name*="clinic"]',
    'input[name*="provider"]',
    'input[placeholder*="clinic" i]',
    'input[placeholder*="provider" i]',
    'darwin-input:near(:text("Clinic/Provider Name")) input',
    ':text("Clinic/Provider Name") + * input',
    ':text("Clinic/Provider Name") ~ input'
  ],

  receiptAmount: [
    '#receipt-amount-0 input',
    'input[id*="receipt-amount"]',
    'darwin-input[id*="receipt-amount"] input',
    'input[name*="amount"]',
    'input[placeholder*="amount"]'
  ],

  receiptNumber: {
    primary: 'darwin-input#receipt-number-0 input',
    alternatives: [
      'darwin-input[id*="receipt-number"] input',
      'input[name*="receipt"]:not([name*="amount"])',
      'input[placeholder*="receipt" i]:not([placeholder*="amount" i])',
      'input[name*="transaction"]'
    ]
  },

  dateFields: {
    day: [
      'input[name*="day"]',
      'input[placeholder*="DD"]',
      'select[name*="day"]',
      'input[id*="day"]'
    ],
    month: [
      'input[name*="month"]',
      'input[placeholder*="MM"]',
      'select[name*="month"]',
      'input[id*="month"]'
    ],
    year: [
      'input[name*="year"]',
      'input[placeholder*="YYYY"]',
      'select[name*="year"]',
      'input[id*="year"]'
    ],
    generic: [
      'input[type="date"]',
      'input[name*="date"]',
      'input[placeholder*="date"]'
    ]
  },

  category: [
    'select[name*="category"]',
    'select[name*="type"]',
    'select[name*="expense"]'
  ],

  description: [
    'textarea[name*="description"]',
    'textarea[name*="notes"]',
    'textarea[name*="comment"]',
    'input[name*="description"]'
  ],

  submit: [
    'button[type="submit"]:not([disabled])',
    'button:has-text("Submit"):not([disabled])',
    'button:has-text("Send"):not([disabled])',
    'button:has-text("Create"):not([disabled])',
    'button:has-text("Save"):not([disabled])'
  ]
};

export const VALIDATION_SELECTORS = {
  errors: [
    '.error',
    '.alert-danger',
    '[role="alert"]',
    '.validation-error',
    '.form-error'
  ],
  
  success: [
    'text=/submitted|success|confirmed|received/i',
    '.success-message',
    '.alert-success',
    '.confirmation'
  ]
};

export const DEBUG_SELECTORS = {
  allButtons: 'button',
  allInputs: 'input',
  allSelects: 'select',
  allTextareas: 'textarea',
  allFormElements: 'input, select, textarea, button'
};

// Correction selectors for manual data entry
export const CORRECTION_SELECTORS = {
  merchant_name: [
    'input[name*="merchant"]',
    'input[name*="vendor"]',
    'input[name*="provider"]'
  ],
  date: [
    'input[type="date"]',
    'input[name*="date"]'
  ],
  total_amount: [
    'input[name*="amount"]',
    'input[name*="total"]'
  ],
  receipt_number: [
    'input[name*="receipt"]',
    'input[name*="transaction"]'
  ],
  currency: [
    'select[name*="currency"]',
    'input[name*="currency"]'
  ]
};

export default {
  NAVIGATION_SELECTORS,
  FORM_SELECTORS,
  VALIDATION_SELECTORS,
  DEBUG_SELECTORS,
  CORRECTION_SELECTORS
};