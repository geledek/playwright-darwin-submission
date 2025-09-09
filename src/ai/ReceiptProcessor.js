// AI-powered receipt processing using Claude API
import Anthropic from '@anthropic-ai/sdk';
import { readFileSync } from 'fs';
import config from '../config/default.js';
import { MEDICAL_RECEIPT_PROMPT, GENERAL_RECEIPT_PROMPT } from '../config/prompts.js';

export class ReceiptProcessor {
  constructor() {
    this.anthropic = new Anthropic({
      apiKey: config.ai.apiKey,
    });
  }

  async processReceipt(filePath, receiptType = 'medical') {
    console.log('🤖 Processing receipt with Claude AI...');
    
    try {
      // Validate file and get file info
      const fileInfo = this._analyzeFile(filePath);
      console.log(`📄 Processing ${fileInfo.contentType} file: ${fileInfo.extension} (${fileInfo.mediaType})`);
      
      // Read and encode file
      const base64Data = this._encodeFile(filePath);
      
      // Prepare content for Claude API
      const contentItem = this._prepareContentForClaude(fileInfo, base64Data);
      
      // Get appropriate prompt based on receipt type
      const prompt = receiptType === 'medical' ? MEDICAL_RECEIPT_PROMPT : GENERAL_RECEIPT_PROMPT;
      
      // Call Claude API
      const extractedData = await this._callClaudeAPI(contentItem, prompt);
      
      console.log('✅ Receipt processed successfully!');
      console.log('📄 Extracted data:', JSON.stringify(extractedData, null, 2));
      
      return extractedData;
    } catch (error) {
      console.error('❌ Receipt processing failed:', error);
      throw new Error(`Failed to process receipt: ${error.message}`);
    }
  }

  _analyzeFile(filePath) {
    const extension = filePath.split('.').pop().toLowerCase();
    
    let mediaType, contentType;
    
    if (extension === 'pdf') {
      mediaType = 'application/pdf';
      contentType = 'document';
    } else if (extension === 'png') {
      mediaType = 'image/png';
      contentType = 'image';
    } else {
      mediaType = 'image/jpeg';
      contentType = 'image';
    }
    
    return { extension, mediaType, contentType };
  }

  _encodeFile(filePath) {
    try {
      const fileBuffer = readFileSync(filePath);
      return fileBuffer.toString('base64');
    } catch (error) {
      throw new Error(`Failed to read file: ${error.message}`);
    }
  }

  _prepareContentForClaude(fileInfo, base64Data) {
    if (fileInfo.contentType === 'document') {
      return {
        type: "document",
        source: {
          type: "base64",
          media_type: fileInfo.mediaType,
          data: base64Data
        }
      };
    } else {
      return {
        type: "image",
        source: {
          type: "base64",
          media_type: fileInfo.mediaType,
          data: base64Data
        }
      };
    }
  }

  async _callClaudeAPI(contentItem, prompt) {
    try {
      const response = await this.anthropic.messages.create({
        model: config.ai.model,
        max_tokens: config.ai.maxTokens,
        messages: [
          {
            role: "user",
            content: [
              contentItem,
              {
                type: "text",
                text: prompt
              }
            ]
          }
        ]
      });
      
      // Extract and parse JSON response
      const responseText = response.content[0].text;
      return this._parseClaudeResponse(responseText);
    } catch (error) {
      if (error.name === 'APIError') {
        throw new Error(`Claude API error: ${error.message}`);
      } else if (error.name === 'APIConnectionError') {
        throw new Error('Failed to connect to Claude API. Check your internet connection.');
      } else if (error.name === 'RateLimitError') {
        throw new Error('Rate limit exceeded. Please wait before trying again.');
      } else if (error.name === 'AuthenticationError') {
        throw new Error('Invalid API key. Please check your ANTHROPIC_API_KEY.');
      }
      throw error;
    }
  }

  _parseClaudeResponse(responseText) {
    try {
      // Try to parse the JSON, handling cases where Claude might include markdown
      let jsonStr = responseText.trim();
      
      // Remove markdown code blocks if present
      if (responseText.includes('```json')) {
        jsonStr = responseText.split('```json')[1].split('```')[0].trim();
      } else if (responseText.includes('```')) {
        jsonStr = responseText.split('```')[1].split('```')[0].trim();
      }
      
      const parsedData = JSON.parse(jsonStr);
      
      // Validate required fields are present
      this._validateExtractedData(parsedData);
      
      return parsedData;
    } catch (parseError) {
      console.error('❌ Failed to parse Claude response:', responseText);
      throw new Error(`Invalid JSON response from Claude: ${parseError.message}`);
    }
  }

  _validateExtractedData(data) {
    // Basic validation to ensure we have a valid object
    if (!data || typeof data !== 'object') {
      throw new Error('Extracted data is not a valid object');
    }
    
    // For medical receipts, check for key fields
    if (data.hasOwnProperty('claimant') || data.hasOwnProperty('clinic_provider_name')) {
      // This looks like medical receipt data
      console.log('📋 Detected medical receipt format');
      return;
    }
    
    // For general receipts, check for key fields
    if (data.hasOwnProperty('merchant_name') || data.hasOwnProperty('total_amount')) {
      // This looks like general receipt data
      console.log('📋 Detected general receipt format');
      return;
    }
    
    // If we get here, the data format might be unexpected but not necessarily invalid
    console.log('⚠️ Extracted data format is non-standard but proceeding...');
  }

  async processWithRetry(filePath, receiptType = 'medical', maxRetries = 2) {
    let lastError;
    
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        if (attempt > 0) {
          console.log(`🔄 Retry attempt ${attempt}/${maxRetries}...`);
          // Wait before retrying
          await new Promise(resolve => setTimeout(resolve, 1000 * attempt));
        }
        
        return await this.processReceipt(filePath, receiptType);
      } catch (error) {
        lastError = error;
        console.log(`⚠️ Attempt ${attempt + 1} failed: ${error.message}`);
        
        if (attempt === maxRetries) {
          break;
        }
      }
    }
    
    throw new Error(`Failed to process receipt after ${maxRetries + 1} attempts: ${lastError.message}`);
  }

  // Utility method to check if API key is configured
  isConfigured() {
    return !!config.ai.apiKey;
  }

  // Utility method to get supported file types
  getSupportedTypes() {
    return config.files.supportedTypes;
  }
}

export default ReceiptProcessor;