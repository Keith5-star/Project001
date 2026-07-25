const BLOCKED_KEYWORDS = [
  "passport",
  "driver license",
  "driver's license",
  "driving licence",
  "driving license",
  "national id",
  "national identity",
  "visa",
  "birth certificate",
  "school id",
  "student id",
  "government",
  "credential",
];

export function containsBlockedKeywords(str: string): boolean {
  const s = str.toLowerCase();
  return BLOCKED_KEYWORDS.some((kw) => s.includes(kw));
}

export function blocklistError(): string {
  return "Identity documents (passports, driver's licenses, visas, national IDs, birth certificates, school IDs, etc.) are strictly out of scope.";
}

export function validateSubmittedData(
  fields: { psdLayerName: string; label: string; fieldType: string; required: boolean }[],
  submittedData: Record<string, string>
): string | null {
  for (const field of fields) {
    const value = submittedData[field.psdLayerName];
    if (field.required && !value?.trim()) {
      return `Field "${field.label}" is required`;
    }
    if (value && field.fieldType === "DATE" && Number.isNaN(Date.parse(value))) {
      return `Field "${field.label}" must be a valid date`;
    }
    if (value && field.fieldType === "IMAGE_UPLOAD" && !value.startsWith("/uploads/")) {
      return `Field "${field.label}" must be a valid uploaded image`;
    }
  }
  return null;
}
