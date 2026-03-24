import Anthropic from "@anthropic-ai/sdk";

export interface EmailAnalysis {
  companyName: string;
  website: string | null;
  domain: string | null;
  contactName: string | null;
  contactEmail: string | null;
  stageSignal: string;
  summary: string;
}

/**
 * Extracts an email address from a "From" header value like "Jane Doe <jane@acme.com>".
 */
function extractEmailAddress(from: string): string | null {
  const match = from.match(/<([^>]+)>/);
  if (match) return match[1];
  // If no angle brackets, check if the whole string looks like an email
  if (from.includes("@")) return from.trim();
  return null;
}

/**
 * Extracts a display name from a "From" header value like "Jane Doe <jane@acme.com>".
 */
function extractDisplayName(from: string): string | null {
  const match = from.match(/^"?([^"<]+)"?\s*</);
  if (match) return match[1].trim();
  // If no angle brackets, return null (it's just an email)
  if (!from.includes("<")) return null;
  return null;
}

/**
 * Extracts a domain from an email address.
 */
function extractDomain(email: string | null): string | null {
  if (!email) return null;
  const parts = email.split("@");
  if (parts.length === 2) return parts[1];
  return null;
}

/**
 * Generates a mock EmailAnalysis from email metadata when no API key is available.
 * Attempts to derive reasonable values from the from address and subject.
 */
function buildMockAnalysis(subject: string, body: string, from: string): EmailAnalysis {
  const contactEmail = extractEmailAddress(from);
  const contactName = extractDisplayName(from);
  const domain = extractDomain(contactEmail);

  // Guess company name from the domain (strip TLD) or fall back to subject
  let companyName = "Unknown Company";
  if (domain) {
    const domainParts = domain.split(".");
    // Use the second-level domain, capitalize it
    if (domainParts.length >= 2) {
      const name = domainParts[domainParts.length - 2];
      companyName = name.charAt(0).toUpperCase() + name.slice(1);
    }
  } else {
    // Use first few meaningful words from subject
    companyName = subject.replace(/^(re:|fwd?:)\s*/gi, "").trim().slice(0, 40) || "Unknown Company";
  }

  // Determine stage signal from subject/body keywords
  const combined = `${subject} ${body}`.toLowerCase();
  let stageSignal = "general";
  if (/due\s*diligence|dd\s|term\s*sheet/i.test(combined)) {
    stageSignal = "due_diligence";
  } else if (/pitch|deck|present/i.test(combined)) {
    stageSignal = "pitch";
  } else if (/follow[\s-]*up|checking\s*in|touch\s*base/i.test(combined)) {
    stageSignal = "follow-up";
  } else if (/intro|introduc|meet/i.test(combined)) {
    stageSignal = "intro";
  } else if (/pass|not\s*a\s*fit|decline/i.test(combined)) {
    stageSignal = "pass";
  }

  return {
    companyName,
    website: domain ? `https://${domain}` : null,
    domain,
    contactName,
    contactEmail,
    stageSignal,
    summary: `[Mock] Email from ${contactName ?? contactEmail ?? "unknown"} regarding "${subject.slice(0, 60)}"`,
  };
}

/**
 * Analyzes a single email using Claude to extract deal pipeline information.
 *
 * If no apiKey is provided, returns mock analysis data derived from the email metadata.
 * If an apiKey is provided, calls Claude claude-sonnet-4-20250514 to perform the analysis.
 *
 * @param subject - The email subject line
 * @param body - The email body text
 * @param from - The "From" header value
 * @param apiKey - Optional Anthropic API key. If omitted, returns mock data.
 * @returns An EmailAnalysis object, or null on failure
 */
export async function analyzeEmail(
  subject: string,
  body: string,
  from: string,
  apiKey?: string
): Promise<EmailAnalysis | null> {
  try {
    if (!apiKey) {
      return buildMockAnalysis(subject, body, from);
    }

    const client = new Anthropic({ apiKey });

    // Truncate body to avoid exceeding token limits
    const truncatedBody = body.slice(0, 8000);

    const message = await client.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 1024,
      messages: [
        {
          role: "user",
          content: `You are a VC deal pipeline analyst. Analyze the following email and extract structured data.

From: ${from}
Subject: ${subject}
Body:
${truncatedBody}

Return a JSON object with exactly these fields:
- companyName (string): The name of the company being discussed. If unclear, make your best guess.
- website (string or null): The company's website URL if mentioned or inferable from the domain.
- domain (string or null): The email domain or company domain.
- contactName (string or null): The name of the sender or primary contact.
- contactEmail (string or null): The email address of the sender or primary contact.
- stageSignal (string): One of: "intro", "pitch", "follow-up", "due_diligence", "pass", "general"
- summary (string): A concise one-line summary of the email's relevance to deal flow.

Respond with ONLY the JSON object, no markdown fences or extra text.`,
        },
      ],
    });

    // Extract the text content from Claude's response
    const textBlock = message.content.find((block) => block.type === "text");
    if (!textBlock || textBlock.type !== "text") {
      console.error("No text block in Claude response");
      return null;
    }

    // Strip any markdown code fences if Claude included them despite instructions
    let jsonStr = textBlock.text.trim();
    jsonStr = jsonStr.replace(/^```(?:json)?\s*\n?/i, "").replace(/\n?```\s*$/i, "");

    const parsed = JSON.parse(jsonStr) as EmailAnalysis;

    // Validate the stageSignal value
    const validStages = ["intro", "pitch", "follow-up", "due_diligence", "pass", "general"];
    if (!validStages.includes(parsed.stageSignal)) {
      parsed.stageSignal = "general";
    }

    return parsed;
  } catch (err) {
    console.error("Failed to analyze email:", err);
    return null;
  }
}

/**
 * Analyzes a batch of emails sequentially to avoid rate limits.
 *
 * @param emails - Array of email objects with subject, body, and from fields
 * @param apiKey - Optional Anthropic API key. If omitted, returns mock data for each email.
 * @returns An array of EmailAnalysis objects (or nulls for failures), one per input email
 */
export async function analyzeEmailBatch(
  emails: Array<{ subject: string; body: string; from: string }>,
  apiKey?: string
): Promise<(EmailAnalysis | null)[]> {
  const results: (EmailAnalysis | null)[] = [];

  for (const email of emails) {
    const analysis = await analyzeEmail(email.subject, email.body, email.from, apiKey);
    results.push(analysis);
  }

  return results;
}
