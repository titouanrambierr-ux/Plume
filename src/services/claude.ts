import { CoverLetterRequest, UserProfile } from "../types";

export async function analyzeCV(pdfBase64: string): Promise<Partial<UserProfile>> {
  const response = await fetch("/api/analyze-cv", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pdfBase64 }),
  });

  if (!response.ok) {
    throw new Error("Failed to analyze CV");
  }

  return response.json();
}

export async function getUsage(): Promise<{ count: number; limit: number; expiresAt?: number }> {
  const response = await fetch("/api/usage");
  if (!response.ok) throw new Error("Failed to fetch usage");
  return response.json();
}

export async function createCheckoutSession(priceId: string, limit: number): Promise<{ url: string }> {
  const response = await fetch("/api/create-checkout-session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ priceId, limit }),
  });
  if (!response.ok) throw new Error("Failed to create checkout session");
  return response.json();
}

export async function verifyPayment(sessionId: string): Promise<{ success: boolean; limit: number; planId?: string }> {
  const response = await fetch("/api/verify-payment", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sessionId }),
  });
  if (!response.ok) throw new Error("Failed to verify payment");
  return response.json();
}

export async function incrementUsage(): Promise<{ success: boolean; count: number }> {
  const response = await fetch("/api/increment-usage", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
  });
  if (!response.ok) throw new Error("Failed to increment usage");
  return response.json();
}

export async function generateCoverLetter(request: CoverLetterRequest & { planExpiryDate?: string | null }): Promise<{ text: string; isPreview: boolean }> {
  const response = await fetch("/api/generate-letter", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    const details = errorData.details || errorData.message;
    const message = details 
      ? `${errorData.error}: ${details}` 
      : (errorData.error || "Failed to generate cover letter");
    throw new Error(message);
  }

  return response.json();
}
