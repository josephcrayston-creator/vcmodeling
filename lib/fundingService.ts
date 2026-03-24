export interface FundingData {
  roundType: string;
  amountRaised: number | null;
  date: string | null;
  leadInvestor: string | null;
  sourceUrl: string | null;
  postMoneyValuation: number | null;
}

/**
 * Generates a deterministic hash number from a string.
 * Used to produce consistent mock data for the same company name.
 */
function deterministicHash(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0; // Convert to 32-bit integer
  }
  return Math.abs(hash);
}

/**
 * Generates plausible mock funding data for a company.
 * Uses a deterministic seed based on the company name so the same
 * company always produces the same mock values.
 *
 * @param companyName - The company name to generate mock data for
 * @returns A FundingData object with "[Mock]" prefixed values
 */
function generateMockFunding(companyName: string): FundingData {
  const hash = deterministicHash(companyName.toLowerCase().trim());

  const roundTypes = ["Seed", "Series A", "Series B", "Series C"];
  const roundType = roundTypes[hash % roundTypes.length];

  // Amount between 1M and 50M, in increments of 500K
  const amountSteps = ((hash >> 4) % 98) + 2; // 2-99
  const amountRaised = amountSteps * 500_000; // 1M - 49.5M

  // Date in the last 2 years
  const now = new Date();
  const daysAgo = (hash >> 8) % 730; // 0-729 days ago
  const fundingDate = new Date(now.getTime() - daysAgo * 24 * 60 * 60 * 1000);
  const date = fundingDate.toISOString().split("T")[0];

  const leadInvestors = [
    "Sequoia Capital",
    "a16z",
    "Accel",
    "Benchmark",
    "Lightspeed Venture Partners",
    "Greylock Partners",
    "Kleiner Perkins",
    "Index Ventures",
    "Founders Fund",
    "GV (Google Ventures)",
    "NEA",
    "Bessemer Venture Partners",
  ];
  const leadInvestor = leadInvestors[(hash >> 12) % leadInvestors.length];

  // Valuation is typically 3-6x the round size
  const valuationMultiple = 3 + ((hash >> 16) % 4);
  const postMoneyValuation = amountRaised * valuationMultiple;

  return {
    roundType: `[Mock] ${roundType}`,
    amountRaised,
    date,
    leadInvestor: `[Mock] ${leadInvestor}`,
    sourceUrl: null,
    postMoneyValuation,
  };
}

/**
 * Fetches funding data for a company from the Crunchbase API,
 * or returns deterministic mock data if no API key is configured.
 *
 * @param companyName - The company name to look up
 * @param domain - Optional company domain to improve search accuracy
 * @returns A FundingData object, or null on failure
 */
export async function getFundingData(
  companyName: string,
  domain?: string | null
): Promise<FundingData | null> {
  try {
    const apiKey = process.env.CRUNCHBASE_API_KEY;

    if (!apiKey) {
      return generateMockFunding(companyName);
    }

    // Search for the organization on Crunchbase
    const searchQuery = encodeURIComponent(companyName);
    const searchUrl = `https://api.crunchbase.com/api/v4/autocompletes?query=${searchQuery}&collection_ids=organizations&limit=5&user_key=${apiKey}`;

    const searchResponse = await fetch(searchUrl);
    if (!searchResponse.ok) {
      console.error(
        `Crunchbase search failed with status ${searchResponse.status}:`,
        await searchResponse.text()
      );
      return generateMockFunding(companyName);
    }

    const searchData = await searchResponse.json();
    const entities = searchData?.entities;

    if (!entities || entities.length === 0) {
      console.warn(`No Crunchbase results for "${companyName}"`);
      return null;
    }

    // Try to match by domain if provided, otherwise use the first result
    let matchedEntity = entities[0];
    if (domain) {
      const domainMatch = entities.find(
        (e: { properties?: { short_description?: string; identifier?: { permalink?: string } } }) =>
          e.properties?.short_description?.toLowerCase().includes(domain.toLowerCase()) ||
          e.properties?.identifier?.permalink?.toLowerCase().includes(domain.replace(/\.\w+$/, "").toLowerCase())
      );
      if (domainMatch) {
        matchedEntity = domainMatch;
      }
    }

    const permalink = matchedEntity?.identifier?.permalink;
    if (!permalink) {
      console.warn(`No permalink found for "${companyName}"`);
      return null;
    }

    // Fetch the organization's funding rounds
    const orgUrl = `https://api.crunchbase.com/api/v4/entities/organizations/${permalink}/cards/raised_funding_rounds?user_key=${apiKey}`;

    const orgResponse = await fetch(orgUrl);
    if (!orgResponse.ok) {
      console.error(
        `Crunchbase org fetch failed with status ${orgResponse.status}:`,
        await orgResponse.text()
      );
      return null;
    }

    const orgData = await orgResponse.json();
    const rounds = orgData?.cards?.raised_funding_rounds;

    if (!rounds || rounds.length === 0) {
      return null;
    }

    // Get the most recent funding round
    const latestRound = rounds[0];

    return {
      roundType: latestRound.investment_type ?? latestRound.funding_type ?? "Unknown",
      amountRaised: latestRound.money_raised?.value_usd ?? latestRound.money_raised?.value ?? null,
      date: latestRound.announced_on ?? null,
      leadInvestor: latestRound.lead_investor_identifiers?.[0]?.value ?? null,
      sourceUrl: permalink
        ? `https://www.crunchbase.com/organization/${permalink}`
        : null,
      postMoneyValuation: latestRound.post_money_valuation?.value_usd ?? latestRound.post_money_valuation?.value ?? null,
    };
  } catch (err) {
    console.error(`Failed to fetch funding data for "${companyName}":`, err);
    return null;
  }
}

/**
 * Refreshes funding data for a list of portfolio companies.
 * Processes each company sequentially to respect API rate limits.
 *
 * @param portfolioCompanies - Array of companies with name and optional domain
 * @returns A Map keyed by company name to their FundingData (or null)
 */
export async function refreshAllFunding(
  portfolioCompanies: Array<{ companyName: string; domain?: string | null }>
): Promise<Map<string, FundingData | null>> {
  const results = new Map<string, FundingData | null>();

  for (const company of portfolioCompanies) {
    try {
      const data = await getFundingData(company.companyName, company.domain);
      results.set(company.companyName, data);
    } catch (err) {
      console.error(`Failed to refresh funding for "${company.companyName}":`, err);
      results.set(company.companyName, null);
    }
  }

  return results;
}
