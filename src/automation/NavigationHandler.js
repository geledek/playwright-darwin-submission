// Navigation handling module with robust fallback strategies
import config from '../config/default.js';
import { NAVIGATION_SELECTORS } from '../config/selectors.js';

export class NavigationHandler {
  constructor(browserManager) {
    this.browserManager = browserManager;
    this.page = browserManager.getPage();
  }

  async navigateToSite(benefitUrl = config.website.benefitUrl) {
    console.log('🔐 Navigating to benefit website...');
    
    try {
      await this.browserManager.navigateToUrl(benefitUrl);
      
      // Additional verification that site is ready
      await this.page.waitForFunction(() => {
        return document.readyState === 'complete' || 
               window.location.href.includes('RewardCentre') ||
               document.body.innerHTML.length > 1000;
      }, { timeout: config.website.navigationTimeout });
      
      console.log('✅ Successfully navigated to benefit website!');
      return true;
    } catch (error) {
      console.error('❌ Navigation failed:', error);
      console.log('💡 Please check the BENEFIT_WEBSITE_URL in your .env file');
      throw error;
    }
  }

  async navigateToReimbursementForm() {
    console.log('📍 Navigating to SpendingAccount...');
    
    try {
      // First, try URL manipulation
      await this._tryUrlNavigation();
      
      // Then, find and click the Make a Claim button
      await this._findAndClickMakeClaimButton();
      
      // Verify overlay opened
      await this._verifyOverlayOpened();
      
      return true;
    } catch (error) {
      console.error('❌ Navigation to reimbursement form failed:', error);
      throw error;
    }
  }

  async _tryUrlNavigation() {
    const currentUrl = this.page.url();
    console.log(`📍 Current URL before navigation: ${currentUrl}`);
    
    // Try multiple URL replacement patterns
    const replacements = [
      { from: /\/Home$/i, to: '/SpendingAccount' },
      { from: /Home/i, to: 'SpendingAccount' },
      { from: /#\/Home/i, to: '#/SpendingAccount' }
    ];
    
    let targetUrl = currentUrl;
    for (const { from, to } of replacements) {
      const newUrl = currentUrl.replace(from, to);
      if (newUrl !== currentUrl) {
        targetUrl = newUrl;
        break;
      }
    }
    
    console.log(`📍 Target URL: ${targetUrl}`);
    
    try {
      if (targetUrl !== currentUrl) {
        await this.browserManager.navigateToUrl(targetUrl);
      }
    } catch (navError) {
      console.log(`⚠️ URL navigation failed: ${navError.message}`);
      console.log('🔄 Trying alternative navigation method...');
      
      // Try clicking on SpendingAccount link instead
      await this._tryLinkNavigation();
    }
  }

  async _tryLinkNavigation() {
    try {
      const spendingLink = await this.browserManager.findElement(
        NAVIGATION_SELECTORS.spendingAccountLink,
        { timeout: 5000 }
      );
      
      await this.browserManager.multiClick(spendingLink);
      await this.page.waitForTimeout(config.waitTimes.afterNavigation);
      console.log('✅ Navigated via link click!');
    } catch (clickError) {
      console.log(`⚠️ Link click also failed: ${clickError.message}`);
      console.log('📍 Continuing with current page...');
    }
  }

  async _findAndClickMakeClaimButton() {
    console.log('🔍 Looking for Make a Claim button...');
    
    // Debug: Check page content
    await this._debugPageContent();
    
    // Wait for page to settle
    await this.page.waitForTimeout(config.waitTimes.pageSettle);
    console.log('⏳ Waited for page to settle...');
    
    // Try to find the button with multiple approaches
    const button = await this._findMakeClaimButton();
    
    console.log('✅ Found Make a Claim button!');
    
    // Ensure button is ready and click it
    await button.scrollIntoViewIfNeeded();
    await this.page.waitForTimeout(config.waitTimes.afterClick);
    
    await this.browserManager.multiClick(button);
    
    console.log('⏳ Waiting for overlay to appear after click...');
  }

  async _debugPageContent() {
    if (!config.debug.verbose) return;
    
    console.log('🔍 Debugging: Checking page content...');
    const pageContent = await this.page.content();
    console.log(`📄 Page contains "add-claim-button": ${pageContent.includes('add-claim-button')}`);
    console.log(`📄 Page contains "Make a Claim": ${pageContent.includes('Make a Claim')}`);
  }

  async _findMakeClaimButton() {
    const selectors = [
      NAVIGATION_SELECTORS.makeClaimButton.primary,
      ...NAVIGATION_SELECTORS.makeClaimButton.alternatives
    ];

    for (let i = 0; i < selectors.length; i++) {
      const selector = selectors[i];
      
      try {
        console.log(`🔍 Trying selector ${i + 1}/${selectors.length}: ${selector}`);
        
        const button = await this.browserManager.findElement(selector, {
          waitForVisible: true,
          timeout: 5000
        });
        
        console.log(`✅ Found button with selector: ${selector}`);
        return button;
      } catch (error) {
        console.log(`⚠️ Selector failed: ${selector} - ${error.message}`);
        continue;
      }
    }

    // If no button found, list all available buttons for debugging
    await this._debugAvailableButtons();
    throw new Error('Make a Claim button not found after trying all approaches');
  }

  async _debugAvailableButtons() {
    if (!config.debug.verbose) return;
    
    console.log('❌ No Make a Claim button found. Listing all buttons on page:');
    
    try {
      const allButtons = await this.page.locator('button').all();
      for (let i = 0; i < Math.min(allButtons.length, 10); i++) {
        const button = allButtons[i];
        const buttonText = await button.textContent();
        const buttonId = await button.getAttribute('id');
        const buttonClass = await button.getAttribute('class');
        console.log(`Button ${i}: id="${buttonId}", class="${buttonClass}", text="${buttonText}"`);
      }
    } catch (error) {
      console.log('⚠️ Could not list buttons:', error.message);
    }
  }

  async _verifyOverlayOpened() {
    console.log('🔍 Verifying overlay opened...');
    
    let overlayFound = false;
    const selectors = [
      NAVIGATION_SELECTORS.overlay.content,
      ...NAVIGATION_SELECTORS.overlay.alternatives
    ];

    // Try different overlay detection methods
    for (const selector of selectors) {
      try {
        console.log(`🔍 Checking for ${selector}...`);
        await this.page.waitForSelector(selector, { 
          timeout: config.website.formTimeout, 
          state: 'visible' 
        });
        
        overlayFound = true;
        console.log(`✅ Overlay found: ${selector}`);
        
        // Try to verify overlay title if available
        await this._verifyOverlayTitle();
        break;
      } catch (error) {
        console.log(`⚠️ ${selector} not found: ${error.message}`);
        continue;
      }
    }

    // Fallback: Check for form elements
    if (!overlayFound) {
      overlayFound = await this._checkForFormElements();
    }

    // Final fallback: Content comparison
    if (!overlayFound) {
      overlayFound = await this._checkContentChange();
    }

    if (!overlayFound) {
      // Take debug screenshot
      await this.browserManager.takeScreenshot('debug-after-click.png');
      console.log('📸 Debug screenshot saved as debug-after-click.png');
      throw new Error('Make a Claim overlay did not appear after clicking button');
    }

    console.log('✅ Overlay verification successful');
  }

  async _verifyOverlayTitle() {
    try {
      const overlayTitle = await this.page.locator(NAVIGATION_SELECTORS.overlayTitle)
        .textContent({ timeout: 3000 });
      
      if (overlayTitle && overlayTitle.includes('Make a Claim')) {
        console.log('✅ Confirmed: Make a Claim form is open!');
      }
    } catch {
      console.log('⚠️ Could not verify overlay title, but overlay is present');
    }
  }

  async _checkForFormElements() {
    try {
      console.log('🔍 Checking for form elements...');
      await this.page.waitForSelector(
        'input[id*="receipt-amount"], select[id*="claimant"], .claim-form-container',
        { timeout: 5000 }
      );
      console.log('✅ Form elements detected - overlay likely opened!');
      return true;
    } catch (error) {
      console.log('⚠️ No form elements found:', error.message);
      return false;
    }
  }

  async _checkContentChange() {
    console.log('⚠️ No overlay detected. Checking if page content changed...');
    
    const pageContent = await this.page.content();
    if (pageContent.includes('Make a Claim') && pageContent.includes('overlay')) {
      console.log('✅ Page content suggests overlay opened (content-based detection)');
      return true;
    } else {
      console.log('❌ No indication that overlay opened');
      return false;
    }
  }
}

export default NavigationHandler;