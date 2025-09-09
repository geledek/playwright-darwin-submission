// Claude AI prompts for receipt data extraction

export const MEDICAL_RECEIPT_PROMPT = `Please extract the following information from this medical receipt/invoice and return it as a valid JSON object only, with no additional text or markdown formatting:

{
  "claimant": "Name of the patient (usually in upper portion, before address)",
  "type_of_claim": "Medical Expense" (or "MSA - Physiotherapy" if it's physiotherapy-related),
  "clinic_provider_name": "Name of the clinic/medical provider/merchant (usually in header)",
  "receipt_date_dd": "Day as 2-digit string (e.g., '15')",
  "receipt_date_mm": "Month as 2-digit string (e.g., '03')",
  "receipt_date_yyyy": "Year as 4-digit string (e.g., '2025')",
  "receipt_amount": "Total amount including tax/GST as a number",
  "receipt_number": "Invoice or receipt number"
}

Rules:
- For claimant: Look for patient name usually in upper portion before address
- For type_of_claim: Default to "Medical Expenses", use "MSA - Physiotherapy" only if clearly physiotherapy
- For clinic_provider_name: Look for business/clinic name in header/letterhead
- For date: Split into separate DD, MM, YYYY fields as 2-digit/4-digit strings
- For amount: Include total with taxes/GST
- If any field is not visible or unclear, set it to null
- Return ONLY the JSON object, no explanations or markdown`;

export const GENERAL_RECEIPT_PROMPT = `Please extract the following information from this receipt and return it as a valid JSON object only:

{
  "merchant_name": "Name of the business/merchant",
  "date": "Transaction date in YYYY-MM-DD format",
  "total_amount": "Total amount as a number",
  "tax_amount": "Tax amount as a number (if visible)",
  "receipt_number": "Receipt/transaction number (if visible)",
  "currency": "Currency code (e.g., USD, CAD, EUR)",
  "items": [
    {
      "name": "Item name",
      "price": "Item price as number"
    }
  ],
  "payment_method": "Payment method if visible (credit, cash, etc.)"
}

Rules:
- Extract all visible line items if possible
- If date format is unclear, use best interpretation
- If currency is not specified, set to null
- Set any unclear fields to null
- Return ONLY the JSON object, no explanations or markdown`;

export const VALIDATION_PROMPTS = {
  dateValidation: "Please verify this date format is correct and convert to YYYY-MM-DD if needed:",
  amountValidation: "Please verify this amount is a valid number and extract just the numeric value:",
  nameValidation: "Please clean up this name and return just the person/business name:"
};

export const ERROR_RECOVERY_PROMPTS = {
  reextract: "The previous extraction failed. Please try again and focus on extracting only the clearly visible information:",
  simplify: "Please extract only the most obvious information from this receipt - merchant name, date, and total amount:",
  manual: "Could not automatically extract data. Please provide the following information manually:"
};

export default {
  MEDICAL_RECEIPT_PROMPT,
  GENERAL_RECEIPT_PROMPT,
  VALIDATION_PROMPTS,
  ERROR_RECOVERY_PROMPTS
};