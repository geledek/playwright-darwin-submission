// Browser management module for Playwright automation
import { chromium } from 'playwright';
import config from '../config/default.js';

export class BrowserManager {
  constructor(options = {}) {
    this.browser = null;
    this.page = null;
    this.config = { ...config.browser, ...options };
  }

  async initialize() {
    console.log('🚀 Initializing Chrome browser...');
    
    try {
      // Launch browser with persistent context for saved credentials
      this.browser = await chromium.launchPersistentContext(
        this.config.chromeProfilePath,
        {
          headless: this.config.headless,
          slowMo: this.config.slowMo,
          channel: 'chrome', // Use Chrome instead of Chromium
          args: [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--disable-dev-shm-usage'
          ]
        }
      );

      // Get or create a page
      this.page = this.browser.pages()[0] || await this.browser.newPage();
      
      // Set viewport for consistent behavior
      await this.page.setViewportSize(this.config.viewport);
      
      // Set user agent to Chrome
      await this.page.setExtraHTTPHeaders({
        'User-Agent': this.config.userAgent
      });

      console.log('✅ Browser initialized successfully');
      return { browser: this.browser, page: this.page };
    } catch (error) {
      console.error('❌ Browser initialization failed:', error);
      throw new Error(`Failed to initialize browser: ${error.message}`);
    }
  }

  async navigateToUrl(url, options = {}) {
    if (!this.page) {
      throw new Error('Browser not initialized. Call initialize() first.');
    }

    const navigateOptions = {
      waitUntil: 'domcontentloaded',
      timeout: config.website.navigationTimeout,
      ...options
    };

    console.log(`🌐 Navigating to: ${url}`);
    
    try {
      await this.page.goto(url, navigateOptions);
      
      // Wait for page to settle
      await this.page.waitForTimeout(config.waitTimes.afterNavigation);
      
      // Verify page loaded
      await this.page.waitForFunction(() => {
        return document.readyState === 'complete' || 
               document.body.innerHTML.length > 1000;
      }, { timeout: config.website.navigationTimeout });

      console.log('✅ Navigation successful');
      console.log(`📍 Final URL: ${this.page.url()}`);
      
      return true;
    } catch (error) {
      console.error(`❌ Navigation failed: ${error.message}`);
      throw new Error(`Navigation to ${url} failed: ${error.message}`);
    }
  }

  async takeScreenshot(filename, options = {}) {
    if (!this.page) {
      throw new Error('Browser not initialized.');
    }

    const screenshotOptions = {
      path: filename,
      fullPage: config.screenshots.fullPage,
      quality: config.screenshots.quality,
      ...options
    };

    try {
      await this.page.screenshot(screenshotOptions);
      console.log(`📸 Screenshot saved: ${filename}`);
      return filename;
    } catch (error) {
      console.error(`❌ Screenshot failed: ${error.message}`);
      throw error;
    }
  }

  async waitForElement(selector, options = {}) {
    if (!this.page) {
      throw new Error('Browser not initialized.');
    }

    const waitOptions = {
      timeout: config.browser.timeout,
      state: 'visible',
      ...options
    };

    try {
      const element = this.page.locator(selector);
      await element.waitFor(waitOptions);
      return element;
    } catch (error) {
      console.error(`❌ Element not found: ${selector}`);
      throw error;
    }
  }

  async findElement(selectors, options = {}) {
    if (!this.page) {
      throw new Error('Browser not initialized.');
    }

    // Handle both single selector and array of selectors
    const selectorList = Array.isArray(selectors) ? selectors : [selectors];
    
    for (const selector of selectorList) {
      try {
        const element = this.page.locator(selector);
        const count = await element.count();
        
        if (count > 0) {
          if (options.waitForVisible) {
            await element.first().waitFor({ 
              state: 'visible', 
              timeout: options.timeout || 5000 
            });
          }
          
          console.log(`✅ Found element: ${selector}`);
          return element.first();
        }
      } catch (error) {
        console.log(`⚠️ Selector failed: ${selector} - ${error.message}`);
        continue;
      }
    }

    throw new Error(`No elements found for selectors: ${selectorList.join(', ')}`);
  }

  async multiClick(element, options = {}) {
    if (!element) {
      throw new Error('Element is required for multiClick');
    }

    const clickOptions = {
      timeout: 5000,
      ...options
    };

    let clickSuccessful = false;
    const methods = ['standard', 'force', 'javascript'];
    
    for (const method of methods) {
      try {
        console.log(`🖱️ Attempting ${method} click...`);
        
        // Ensure element is ready
        await element.scrollIntoViewIfNeeded();
        await this.page.waitForTimeout(500);
        
        switch (method) {
          case 'standard':
            await element.click(clickOptions);
            break;
          case 'force':
            await element.click({ force: true, timeout: clickOptions.timeout });
            break;
          case 'javascript':
            await element.evaluate(el => el.click());
            break;
        }
        
        clickSuccessful = true;
        console.log(`✅ ${method} click completed!`);
        break;
      } catch (error) {
        console.log(`⚠️ ${method} click failed: ${error.message}`);
        continue;
      }
    }

    if (!clickSuccessful) {
      throw new Error('All click methods failed');
    }

    // Wait after successful click
    await this.page.waitForTimeout(config.waitTimes.afterClick);
    return clickSuccessful;
  }

  async getPageContent() {
    if (!this.page) {
      throw new Error('Browser not initialized.');
    }
    
    return await this.page.content();
  }

  async getCurrentUrl() {
    if (!this.page) {
      throw new Error('Browser not initialized.');
    }
    
    return this.page.url();
  }

  async close() {
    if (this.browser) {
      try {
        await this.browser.close();
        console.log('🔚 Browser closed successfully');
      } catch (error) {
        console.error('⚠️ Error closing browser:', error.message);
      } finally {
        this.browser = null;
        this.page = null;
      }
    }
  }

  // Utility method to check if browser is initialized
  isInitialized() {
    return this.browser !== null && this.page !== null;
  }

  // Get page reference for advanced operations
  getPage() {
    return this.page;
  }

  // Get browser reference for advanced operations
  getBrowser() {
    return this.browser;
  }
}

export default BrowserManager;