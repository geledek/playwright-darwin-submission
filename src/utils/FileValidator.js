// File validation utility for receipt processing
import { readFileSync, statSync } from 'fs';
import { existsSync } from 'fs';
import config from '../config/default.js';

export class FileValidator {
  constructor() {
    this.supportedTypes = config.files.supportedTypes;
    this.maxSize = config.files.maxSize;
  }

  // Main validation method
  validateFile(filePath) {
    const validation = {
      isValid: false,
      errors: [],
      warnings: [],
      fileInfo: null
    };

    try {
      // Check if file exists
      if (!this._checkExists(filePath)) {
        validation.errors.push('File does not exist');
        return validation;
      }

      // Get file information
      const fileInfo = this._getFileInfo(filePath);
      validation.fileInfo = fileInfo;

      // Validate file extension
      if (!this._checkExtension(fileInfo.extension)) {
        validation.errors.push(`Unsupported file type: ${fileInfo.extension.toUpperCase()}`);
        validation.errors.push(`Supported types: ${this.supportedTypes.map(t => t.toUpperCase()).join(', ')}`);
      }

      // Validate file size
      const sizeValidation = this._checkSize(fileInfo.size);
      if (!sizeValidation.isValid) {
        validation.errors.push(sizeValidation.error);
      }
      if (sizeValidation.warning) {
        validation.warnings.push(sizeValidation.warning);
      }

      // Try to read file (basic accessibility check)
      if (!this._checkReadable(filePath)) {
        validation.errors.push('File is not readable - check permissions');
      }

      // Additional content validation
      const contentValidation = this._validateContent(filePath, fileInfo.extension);
      if (!contentValidation.isValid) {
        validation.errors.push(contentValidation.error);
      }
      if (contentValidation.warning) {
        validation.warnings.push(contentValidation.warning);
      }

      // Set overall validation status
      validation.isValid = validation.errors.length === 0;

      return validation;
    } catch (error) {
      validation.errors.push(`Validation error: ${error.message}`);
      return validation;
    }
  }

  // Quick validation for command-line usage
  validateQuick(filePath) {
    try {
      if (!existsSync(filePath)) {
        return { isValid: false, error: 'File not found' };
      }

      const extension = this._getExtension(filePath);
      if (!this.supportedTypes.includes(extension)) {
        return { 
          isValid: false, 
          error: `Unsupported file type: ${extension.toUpperCase()}. Supported: ${this.supportedTypes.map(t => t.toUpperCase()).join(', ')}` 
        };
      }

      return { isValid: true };
    } catch (error) {
      return { isValid: false, error: `Validation failed: ${error.message}` };
    }
  }

  _checkExists(filePath) {
    return existsSync(filePath);
  }

  _getFileInfo(filePath) {
    const stats = statSync(filePath);
    const extension = this._getExtension(filePath);
    
    return {
      path: filePath,
      size: stats.size,
      extension: extension,
      isFile: stats.isFile(),
      lastModified: stats.mtime,
      sizeFormatted: this._formatFileSize(stats.size)
    };
  }

  _getExtension(filePath) {
    return filePath.split('.').pop()?.toLowerCase() || '';
  }

  _checkExtension(extension) {
    return this.supportedTypes.includes(extension);
  }

  _checkSize(size) {
    const result = {
      isValid: true,
      error: null,
      warning: null
    };

    if (size > this.maxSize) {
      result.isValid = false;
      result.error = `File too large: ${this._formatFileSize(size)}. Maximum allowed: ${this._formatFileSize(this.maxSize)}`;
    } else if (size > this.maxSize * 0.8) {
      result.warning = `Large file detected: ${this._formatFileSize(size)}. Consider optimizing for faster processing.`;
    } else if (size < 1024) {
      result.warning = `Very small file: ${this._formatFileSize(size)}. Ensure this is a valid receipt.`;
    }

    return result;
  }

  _checkReadable(filePath) {
    try {
      const buffer = readFileSync(filePath, { flag: 'r' });
      return buffer.length > 0;
    } catch (error) {
      return false;
    }
  }

  _validateContent(filePath, extension) {
    const result = {
      isValid: true,
      error: null,
      warning: null
    };

    try {
      const buffer = readFileSync(filePath);
      
      if (extension === 'pdf') {
        return this._validatePdfContent(buffer);
      } else if (extension === 'png' || extension === 'jpg' || extension === 'jpeg') {
        return this._validateImageContent(buffer, extension);
      }

      return result;
    } catch (error) {
      result.isValid = false;
      result.error = `Content validation failed: ${error.message}`;
      return result;
    }
  }

  _validatePdfContent(buffer) {
    const result = {
      isValid: true,
      error: null,
      warning: null
    };

    // Check PDF magic bytes
    const pdfHeader = buffer.toString('ascii', 0, 4);
    if (pdfHeader !== '%PDF') {
      result.isValid = false;
      result.error = 'File does not appear to be a valid PDF';
      return result;
    }

    // Check for basic PDF structure
    const content = buffer.toString('binary');
    if (!content.includes('endobj') || !content.includes('xref')) {
      result.warning = 'PDF structure may be corrupted or incomplete';
    }

    return result;
  }

  _validateImageContent(buffer, extension) {
    const result = {
      isValid: true,
      error: null,
      warning: null
    };

    // Check image magic bytes
    if (extension === 'png') {
      const pngHeader = buffer.toString('hex', 0, 8);
      if (pngHeader !== '89504e470d0a1a0a') {
        result.isValid = false;
        result.error = 'File does not appear to be a valid PNG image';
      }
    } else if (extension === 'jpg' || extension === 'jpeg') {
      const jpegHeader = buffer.toString('hex', 0, 2);
      if (jpegHeader !== 'ffd8') {
        result.isValid = false;
        result.error = 'File does not appear to be a valid JPEG image';
      }
    }

    return result;
  }

  _formatFileSize(bytes) {
    const units = ['B', 'KB', 'MB', 'GB'];
    let size = bytes;
    let unitIndex = 0;

    while (size >= 1024 && unitIndex < units.length - 1) {
      size /= 1024;
      unitIndex++;
    }

    return `${size.toFixed(1)} ${units[unitIndex]}`;
  }

  // Utility methods for external use
  getSupportedTypes() {
    return [...this.supportedTypes];
  }

  getMaxSize() {
    return this.maxSize;
  }

  getMaxSizeFormatted() {
    return this._formatFileSize(this.maxSize);
  }

  // Static method for quick extension check
  static isSupported(filePath) {
    const extension = filePath.split('.').pop()?.toLowerCase() || '';
    return config.files.supportedTypes.includes(extension);
  }

  // Validate multiple files
  validateMultiple(filePaths) {
    return filePaths.map(filePath => ({
      filePath,
      ...this.validateFile(filePath)
    }));
  }

  // Get validation summary for reporting
  getValidationSummary(validation) {
    const summary = {
      status: validation.isValid ? 'VALID' : 'INVALID',
      file: validation.fileInfo?.path || 'Unknown',
      size: validation.fileInfo?.sizeFormatted || 'Unknown',
      extension: validation.fileInfo?.extension?.toUpperCase() || 'Unknown',
      issues: {
        errors: validation.errors.length,
        warnings: validation.warnings.length
      }
    };

    return summary;
  }

  // Log validation results
  logValidation(validation, verbose = false) {
    const summary = this.getValidationSummary(validation);
    
    if (validation.isValid) {
      console.log(`✅ File validation passed: ${summary.file}`);
      console.log(`📄 Type: ${summary.extension}, Size: ${summary.size}`);
      
      if (validation.warnings.length > 0 && verbose) {
        console.log('⚠️ Warnings:');
        validation.warnings.forEach(warning => console.log(`  - ${warning}`));
      }
    } else {
      console.log(`❌ File validation failed: ${summary.file}`);
      console.log('❌ Errors:');
      validation.errors.forEach(error => console.log(`  - ${error}`));
      
      if (validation.warnings.length > 0) {
        console.log('⚠️ Warnings:');
        validation.warnings.forEach(warning => console.log(`  - ${warning}`));
      }
    }
  }
}

export default FileValidator;