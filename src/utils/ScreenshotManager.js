// Screenshot management utility for audit trails and debugging
import config from '../config/default.js';

export class ScreenshotManager {
  constructor(browserManager) {
    this.browserManager = browserManager;
    this.screenshotDirectory = config.screenshots.directory;
    this.screenshotOptions = {
      fullPage: config.screenshots.fullPage,
      quality: config.screenshots.quality
    };
  }

  // Take a screenshot with automatic naming
  async capture(type = 'debug', options = {}) {
    if (!config.screenshots.enabled) {
      console.log('📸 Screenshot capture disabled in config');
      return null;
    }

    const timestamp = Date.now();
    const filename = `${type}-${timestamp}.png`;
    
    try {
      await this.browserManager.takeScreenshot(filename, {
        ...this.screenshotOptions,
        ...options
      });
      
      return {
        filename,
        timestamp,
        type,
        success: true
      };
    } catch (error) {
      console.error(`❌ Failed to capture ${type} screenshot:`, error.message);
      return {
        filename,
        timestamp,
        type,
        success: false,
        error: error.message
      };
    }
  }

  // Take form review screenshot
  async captureFormReview() {
    console.log('📸 Taking form review screenshot...');
    return await this.capture('form-review', {
      fullPage: true
    });
  }

  // Take confirmation screenshot
  async captureConfirmation() {
    console.log('📸 Taking confirmation screenshot...');
    return await this.capture('confirmation', {
      fullPage: true
    });
  }

  // Take debug screenshot
  async captureDebug(suffix = '') {
    const type = suffix ? `debug-${suffix}` : 'debug';
    console.log(`📸 Taking debug screenshot: ${type}...`);
    return await this.capture(type, {
      fullPage: true
    });
  }

  // Take element screenshot
  async captureElement(element, type = 'element') {
    if (!config.screenshots.enabled) {
      console.log('📸 Screenshot capture disabled in config');
      return null;
    }

    const timestamp = Date.now();
    const filename = `${type}-${timestamp}.png`;
    
    try {
      await element.screenshot({
        path: filename,
        quality: this.screenshotOptions.quality
      });
      
      console.log(`📸 Element screenshot saved: ${filename}`);
      
      return {
        filename,
        timestamp,
        type,
        success: true
      };
    } catch (error) {
      console.error(`❌ Failed to capture element screenshot:`, error.message);
      return {
        filename,
        timestamp,
        type,
        success: false,
        error: error.message
      };
    }
  }

  // Take viewport screenshot (visible area only)
  async captureViewport(type = 'viewport') {
    return await this.capture(type, {
      fullPage: false
    });
  }

  // Take full page screenshot
  async captureFullPage(type = 'fullpage') {
    return await this.capture(type, {
      fullPage: true
    });
  }

  // Take screenshot before critical operations
  async captureBeforeOperation(operationName) {
    return await this.capture(`before-${operationName}`);
  }

  // Take screenshot after critical operations
  async captureAfterOperation(operationName, success = true) {
    const status = success ? 'success' : 'failed';
    return await this.capture(`after-${operationName}-${status}`);
  }

  // Take screenshot with custom filename
  async captureWithName(filename, options = {}) {
    if (!config.screenshots.enabled) {
      console.log('📸 Screenshot capture disabled in config');
      return null;
    }

    try {
      await this.browserManager.takeScreenshot(filename, {
        ...this.screenshotOptions,
        ...options
      });
      
      return {
        filename,
        timestamp: Date.now(),
        type: 'custom',
        success: true
      };
    } catch (error) {
      console.error(`❌ Failed to capture screenshot ${filename}:`, error.message);
      return {
        filename,
        timestamp: Date.now(),
        type: 'custom',
        success: false,
        error: error.message
      };
    }
  }

  // Sequential screenshot capture for process documentation
  async captureSequence(steps) {
    const results = [];
    
    for (const step of steps) {
      const result = await this.capture(step.name, step.options || {});
      results.push({
        step: step.name,
        description: step.description || '',
        ...result
      });
      
      // Optional delay between screenshots
      if (step.delay) {
        await new Promise(resolve => setTimeout(resolve, step.delay));
      }
    }
    
    return results;
  }

  // Error screenshot with automatic fallback options
  async captureError(errorContext = '') {
    console.log('📸 Taking error screenshot...');
    
    const suffix = errorContext ? `-${errorContext}` : '';
    
    // Try full page first
    let result = await this.capture(`error${suffix}`, { fullPage: true });
    
    // Fallback to viewport if full page fails
    if (!result.success) {
      console.log('⚠️ Full page screenshot failed, trying viewport...');
      result = await this.capture(`error-viewport${suffix}`, { fullPage: false });
    }
    
    return result;
  }

  // Screenshot with retry mechanism
  async captureWithRetry(type = 'retry', maxRetries = 2, options = {}) {
    let lastError;
    
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        if (attempt > 0) {
          console.log(`📸 Screenshot retry ${attempt}/${maxRetries}...`);
          // Brief delay before retry
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
        
        return await this.capture(`${type}-attempt${attempt + 1}`, options);
      } catch (error) {
        lastError = error;
        console.log(`⚠️ Screenshot attempt ${attempt + 1} failed:`, error.message);
      }
    }
    
    console.error(`❌ All screenshot attempts failed: ${lastError?.message}`);
    return {
      filename: `${type}-failed-${Date.now()}.png`,
      timestamp: Date.now(),
      type,
      success: false,
      error: lastError?.message || 'Unknown error'
    };
  }

  // Batch screenshot capture
  async captureBatch(screenshots) {
    const results = [];
    
    for (const screenshot of screenshots) {
      const result = await this.capture(screenshot.type, screenshot.options || {});
      results.push({
        ...screenshot,
        ...result
      });
    }
    
    return results;
  }

  // Get screenshot summary for reporting
  getScreenshotSummary(results) {
    if (!Array.isArray(results)) {
      results = [results];
    }
    
    const summary = {
      total: results.length,
      successful: results.filter(r => r.success).length,
      failed: results.filter(r => r.success === false).length,
      screenshots: results.map(r => ({
        filename: r.filename,
        type: r.type,
        status: r.success ? 'SUCCESS' : 'FAILED',
        timestamp: new Date(r.timestamp).toISOString()
      }))
    };
    
    return summary;
  }

  // Log screenshot results
  logScreenshots(results, verbose = false) {
    const summary = this.getScreenshotSummary(results);
    
    console.log(`📸 Screenshot Summary: ${summary.successful}/${summary.total} successful`);
    
    if (verbose) {
      summary.screenshots.forEach(screenshot => {
        const status = screenshot.status === 'SUCCESS' ? '✅' : '❌';
        console.log(`${status} ${screenshot.filename} (${screenshot.type})`);
      });
    }
    
    if (summary.failed > 0) {
      const failedScreenshots = results.filter(r => !r.success);
      console.log('❌ Failed screenshots:');
      failedScreenshots.forEach(failed => {
        console.log(`  - ${failed.filename}: ${failed.error}`);
      });
    }
  }

  // Cleanup old screenshots (utility method)
  async cleanupOldScreenshots(maxAge = 7 * 24 * 60 * 60 * 1000) { // 7 days
    // This would require fs operations to scan and delete old files
    // Implementation depends on requirements and file system access patterns
    console.log('🧹 Screenshot cleanup not implemented - manual cleanup recommended');
  }

  // Check if screenshots are enabled
  isEnabled() {
    return config.screenshots.enabled;
  }

  // Enable/disable screenshots at runtime
  setEnabled(enabled) {
    // Note: This modifies the config at runtime, which may not persist
    config.screenshots.enabled = enabled;
    console.log(`📸 Screenshots ${enabled ? 'enabled' : 'disabled'}`);
  }
}

export default ScreenshotManager;