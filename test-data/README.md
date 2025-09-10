# Test Data for Development

This directory contains mock invoice data and test utilities for development and testing purposes.

## Mock Invoice Data

The test file includes several mock invoice scenarios:

### Medical Invoices
- **medical1**: Standard medical expense (John Smith)
- **medical2**: Medical expense with reversed name format (Wilson, Michael)

### Specialized Treatments
- **physiotherapy**: MSA - Physiotherapy claim (Sarah Johnson)  
- **dental**: Dental care expense (Emily Chen)
- **vision**: Vision care expense (Robert Davis)

## Usage Examples

### Interactive Testing
```bash
# Start interactive test mode with menu selection
node test-development.js
```

### Quick Testing
```bash
# Test specific mock data
node test-development.js quick medical1
node test-development.js quick physiotherapy
node test-development.js quick dental
```

### Batch Testing
```bash
# Test all mock data scenarios
node test-development.js batch
```

## Mock Data Structure

Each mock invoice contains:
- `claimant`: Patient/claimant name
- `type_of_claim`: Type of medical claim
- `clinic_provider_name`: Healthcare provider name
- `receipt_amount`: Treatment cost
- `receipt_date_dd/mm/yyyy`: Treatment date (split format)
- `receipt_number`: Invoice/receipt identifier

## Benefits for Development

1. **No LLM API Calls**: Test form filling without using Claude AI credits
2. **Consistent Data**: Reproducible test scenarios
3. **Edge Case Testing**: Different name formats and claim types
4. **Fast Iteration**: Quick testing of form automation logic
5. **Screenshot Capture**: Visual verification of form filling

## Test Scenarios Covered

- ✅ Standard medical expenses
- ✅ Physiotherapy (MSA) claims  
- ✅ Name format variations (First Last vs Last, First)
- ✅ Different claim types (Medical, Dental, Vision)
- ✅ Various date formats and amounts
- ✅ Optional receipt numbers

## Development Workflow

1. Use `test-development.js` for initial development and debugging
2. Test form filling logic without API dependencies
3. Verify fuzzy matching with different name formats
4. Validate form field mapping and interaction
5. Capture screenshots for visual verification
6. Once satisfied, test with real receipts using the main automation script