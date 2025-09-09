// Fuzzy string matching utility for dropdown selections and name variations
import config from '../config/default.js';

export class FuzzyMatcher {
  constructor(options = {}) {
    this.defaultThreshold = options.defaultThreshold || config.matching.defaultThreshold;
  }

  // Main fuzzy matching method with multiple algorithms
  findBestMatch(target, candidates, threshold = null) {
    if (!target || !candidates || candidates.length === 0) {
      return null;
    }
    
    const actualThreshold = threshold !== null ? threshold : this.defaultThreshold;
    
    // Normalize target string
    const normalizedTarget = target.toLowerCase().trim();
    const targetWords = normalizedTarget.split(/\s+/);
    
    let bestMatch = null;
    let bestScore = 0;
    
    for (const candidate of candidates) {
      if (!candidate) continue;
      
      const normalizedCandidate = candidate.toLowerCase().trim();
      const candidateWords = normalizedCandidate.split(/\s+/);
      
      // Calculate combined similarity score
      const score = this._calculateScore(
        normalizedTarget,
        normalizedCandidate,
        targetWords,
        candidateWords
      );
      
      if (score > bestScore && score >= actualThreshold) {
        bestScore = score;
        bestMatch = candidate;
      }
    }
    
    if (bestMatch && config.debug.verbose) {
      console.log(`🎯 Fuzzy match: "${target}" → "${bestMatch}" (score: ${bestScore.toFixed(3)})`);
    }
    
    return bestMatch;
  }

  // Calculate comprehensive similarity score using multiple algorithms
  _calculateScore(target, candidate, targetWords, candidateWords) {
    let score = 0;
    
    // 1. Exact match gets highest score
    if (target === candidate) {
      return 1.0;
    }
    
    // 2. Check if target is contained in candidate or vice versa
    if (candidate.includes(target) || target.includes(candidate)) {
      score += 0.8;
    }
    
    // 3. Word-by-word matching (handles first/last name order differences)
    const wordScore = this._calculateWordScore(targetWords, candidateWords);
    score += wordScore * 0.7;
    
    // 4. Levenshtein distance for similar strings
    const distanceScore = this._calculateDistanceScore(target, candidate);
    score += distanceScore * 0.3;
    
    // 5. Bonus for matching start/end of strings
    if (target.startsWith(candidate.substring(0, 3)) || 
        candidate.startsWith(target.substring(0, 3))) {
      score += 0.1;
    }
    
    return Math.min(score, 1.0); // Cap at 1.0
  }

  // Word-by-word matching to handle name order variations
  _calculateWordScore(targetWords, candidateWords) {
    let wordMatches = 0;
    const maxWords = Math.max(targetWords.length, candidateWords.length);
    
    for (const targetWord of targetWords) {
      let bestWordMatch = 0;
      
      for (const candidateWord of candidateWords) {
        if (targetWord === candidateWord) {
          bestWordMatch = 1.0;
          break;
        }
        
        // Partial matches for names
        if (targetWord.length > 2 && candidateWord.includes(targetWord)) {
          bestWordMatch = Math.max(bestWordMatch, 0.8);
        }
        
        if (candidateWord.length > 2 && targetWord.includes(candidateWord)) {
          bestWordMatch = Math.max(bestWordMatch, 0.8);
        }
        
        // Levenshtein for similar words
        const wordDistance = this.levenshteinDistance(targetWord, candidateWord);
        const wordSimilarity = 1 - (wordDistance / Math.max(targetWord.length, candidateWord.length));
        if (wordSimilarity > 0.7) {
          bestWordMatch = Math.max(bestWordMatch, wordSimilarity * 0.6);
        }
      }
      
      wordMatches += bestWordMatch;
    }
    
    return maxWords > 0 ? wordMatches / maxWords : 0;
  }

  // Calculate similarity based on Levenshtein distance
  _calculateDistanceScore(str1, str2) {
    const distance = this.levenshteinDistance(str1, str2);
    const maxLength = Math.max(str1.length, str2.length);
    
    return maxLength > 0 ? (1 - distance / maxLength) : 0;
  }

  // Levenshtein distance implementation
  levenshteinDistance(str1, str2) {
    const matrix = [];
    
    // Initialize matrix
    for (let i = 0; i <= str2.length; i++) {
      matrix[i] = [i];
    }
    
    for (let j = 0; j <= str1.length; j++) {
      matrix[0][j] = j;
    }
    
    // Calculate distance
    for (let i = 1; i <= str2.length; i++) {
      for (let j = 1; j <= str1.length; j++) {
        if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
          matrix[i][j] = matrix[i - 1][j - 1];
        } else {
          matrix[i][j] = Math.min(
            matrix[i - 1][j - 1] + 1, // substitution
            matrix[i][j - 1] + 1,     // insertion
            matrix[i - 1][j] + 1      // deletion
          );
        }
      }
    }
    
    return matrix[str2.length][str1.length];
  }

  // Specialized matching for names (handles common name variations)
  findBestNameMatch(target, candidates, threshold = null) {
    const actualThreshold = threshold !== null ? threshold : config.matching.claimantThreshold;
    
    // Try exact match first
    const exactMatch = this.findBestMatch(target, candidates, 0.99);
    if (exactMatch) return exactMatch;
    
    // Normalize names and try variations
    const normalizedTarget = this._normalizeName(target);
    const normalizedCandidates = candidates.map(name => ({
      original: name,
      normalized: this._normalizeName(name),
      reversed: this._reverseName(name)
    }));
    
    let bestMatch = null;
    let bestScore = 0;
    
    for (const candidate of normalizedCandidates) {
      // Try normal order
      const normalScore = this._calculateScore(
        normalizedTarget,
        candidate.normalized,
        normalizedTarget.split(/\s+/),
        candidate.normalized.split(/\s+/)
      );
      
      // Try reversed order
      const reversedScore = this._calculateScore(
        normalizedTarget,
        candidate.reversed,
        normalizedTarget.split(/\s+/),
        candidate.reversed.split(/\s+/)
      );
      
      const score = Math.max(normalScore, reversedScore);
      
      if (score > bestScore && score >= actualThreshold) {
        bestScore = score;
        bestMatch = candidate.original;
      }
    }
    
    return bestMatch;
  }

  // Normalize names by removing common prefixes/suffixes and standardizing
  _normalizeName(name) {
    if (!name) return '';
    
    return name
      .toLowerCase()
      .trim()
      .replace(/\b(mr|mrs|ms|dr|prof)\.?\s*/gi, '') // Remove titles
      .replace(/\s+/g, ' ') // Normalize whitespace
      .trim();
  }

  // Reverse name order (e.g., "John Smith" -> "Smith John")
  _reverseName(name) {
    if (!name) return '';
    
    const normalized = this._normalizeName(name);
    const parts = normalized.split(/\s+/);
    
    if (parts.length >= 2) {
      // For "First Last" -> "Last First"
      return `${parts[parts.length - 1]} ${parts.slice(0, -1).join(' ')}`;
    }
    
    return normalized;
  }

  // Specialized matching for claim types
  findBestClaimTypeMatch(target, candidates) {
    const threshold = config.matching.claimTypeThreshold;
    
    // Define claim type mappings
    const claimTypeMappings = {
      'medical': ['Medical Expenses', 'Medical', 'Medical Expense'],
      'physiotherapy': ['MSA - Physiotherapy', 'Physiotherapy', 'Physio', 'Physical Therapy'],
      'dental': ['Dental', 'Dental Expenses', 'Dentist'],
      'vision': ['Vision', 'Optical', 'Eye Care', 'Vision Care']
    };
    
    if (!target) {
      // Default to medical expenses
      return this.findBestMatch('Medical Expenses', candidates, threshold);
    }
    
    const normalizedTarget = target.toLowerCase();
    
    // Check for specific claim types
    for (const [, variations] of Object.entries(claimTypeMappings)) {
      for (const variation of variations) {
        if (normalizedTarget.includes(variation.toLowerCase()) || 
            variation.toLowerCase().includes(normalizedTarget)) {
          
          // Find the best match for this category
          const match = this.findBestMatch(variation, candidates, threshold);
          if (match) return match;
        }
      }
    }
    
    // Fallback to general fuzzy matching
    return this.findBestMatch(target, candidates, threshold);
  }

  // Test method to evaluate matching performance
  testMatch(target, candidates, expectedMatch = null) {
    const result = this.findBestMatch(target, candidates);
    
    console.log(`\n🧪 Testing fuzzy match:`);
    console.log(`Target: "${target}"`);
    console.log(`Candidates: [${candidates.map(c => `"${c}"`).join(', ')}]`);
    console.log(`Result: "${result}"`);
    
    if (expectedMatch) {
      const success = result === expectedMatch;
      console.log(`Expected: "${expectedMatch}" - ${success ? '✅ PASS' : '❌ FAIL'}`);
    }
    
    return result;
  }
}

export default FuzzyMatcher;