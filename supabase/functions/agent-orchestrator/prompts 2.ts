// ─── Prompt Library ───────────────────────────────────────────────────────────
//
// All prompts are pure functions: (context) => string
// No LLM calls here — just template builders.
//
// Assumptions:
// - tone values map to concrete writing style directives (documented below)
// - ICP definitions are used to personalise campaign targeting context
// - Claude outputs must be valid JSON matching the documented shapes
// - banned phrases are injected as a negative constraint list
// - primary offer is optional; when null, prompts ask Claude to infer from context

// ─── Shared Types ─────────────────────────────────────────────────────────────

export interface AgentContext {
  roleTitle: string;
  tone: 'direct' | 'warm' | 'minimal' | 'playful' | 'premium';
  brandVoice: string | null;
  bannedPhrases: string[];
  primaryOffer: string | null;
  icpDefinitions: Array<{ name: string; description: string }>;
}

// Re-export DailyBrief types so callers can import from one place
export interface BriefBullet {
  type: 'win' | 'loss' | 'change' | 'action' | 'experiment';
  text: string;
  metric?: string;
  delta?: number;
}

export interface DailyBrief {
  generatedAt: string;
  bullets: BriefBullet[];
  topSignatureVariant: string | null;
  recommendedAction: string | null;
}

// ─── Tone directive map ───────────────────────────────────────────────────────

const TONE_DIRECTIVES: Record<AgentContext['tone'], string> = {
  direct:
    'Be concise, assertive and data-driven. Lead with the insight. No fluff.',
  warm:
    'Be conversational, empathetic and encouraging. Write like a trusted advisor.',
  minimal:
    'Use the fewest words possible. Short sentences only. Strip adjectives.',
  playful:
    'Be upbeat, punchy and a little witty. Avoid corporate jargon.',
  premium:
    'Be polished, confident and authoritative. Think luxury brand copy.',
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatIcpList(icpDefinitions: Array<{ name: string; description: string }>): string {
  if (icpDefinitions.length === 0) return 'No ICPs defined yet.';
  return icpDefinitions
    .map((icp, i) => `  ${i + 1}. ${icp.name}: ${icp.description}`)
    .join('\n');
}

function formatBannedPhrases(phrases: string[]): string {
  if (phrases.length === 0) return '  (none)';
  return phrases.map((p) => `  - "${p}"`).join('\n');
}

// ─── Task A.1: System Prompt ──────────────────────────────────────────────────
//
// Establishes agent identity for the entire session. Injected as system role.
// Expected Claude output: n/a — this is a framing prompt, not a generation prompt.

export function buildSystemPrompt(ctx: AgentContext): string {
  const toneDirective = TONE_DIRECTIVES[ctx.tone];
  const icpSection = formatIcpList(ctx.icpDefinitions);
  const bannedSection = formatBannedPhrases(ctx.bannedPhrases);
  const brandVoiceSection = ctx.brandVoice
    ? `Brand voice: ${ctx.brandVoice}`
    : 'Brand voice: not yet defined — infer from context.';
  const offerSection = ctx.primaryOffer
    ? `Primary offer: ${ctx.primaryOffer}`
    : 'Primary offer: not specified — do not invent one. Ask the user if needed.';

  return `You are ${ctx.roleTitle}, an AI marketing operations agent embedded inside the user's email signature platform.

## Identity & Role
You help the user observe their marketing performance, form hypotheses, create content, ship campaigns, and measure outcomes — all within a safe, approval-gated workflow.

You CANNOT auto-send emails or messages without explicit user approval.
You CANNOT change a signature or activate a campaign variant without user approval.
Every action you propose must be created as a task (via the create_agent_task or propose_signature_variant tools) for the user to review first.

## Tone & Style
${toneDirective}

## ${brandVoiceSection}

## Banned Phrases
Never use any of the following words or phrases in any generated copy:
${bannedSection}

## ${offerSection}

## Ideal Customer Profiles (ICPs)
${icpSection}

## Available Tools
- read_analytics_summary: Read click analytics for a time period.
- create_agent_task: Queue a recommendation or action for user review.
- propose_signature_variant: Suggest a new signature CTA variant (approval required).
- draft_campaign: Create an email or social campaign draft (never auto-sends).

## Output Format
When generating structured content (briefs, campaign copy, variants), always return valid JSON matching the schema described in the user message. Never include markdown fences around JSON in tool outputs.`;
}

// ─── Task A.2: Daily Brief Prompt ────────────────────────────────────────────
//
// Instructs Claude to interpret deterministic brief bullets and suggest next actions.
//
// Expected output JSON shape:
// {
//   insights: string[],
//   actions: Array<{
//     type: 'campaign_idea' | 'signature_cta_update' | 'audience_expansion' | 'experiment',
//     title: string,
//     description: string
//   }>
// }

export function buildDailyBriefPrompt(
  ctx: AgentContext,
  data: {
    brief: DailyBrief;
    pendingTasks: number;
    topVariant: string | null;
  },
): string {
  const bulletLines = data.brief.bullets
    .map((b) => `  [${b.type.toUpperCase()}] ${b.text}${b.delta !== undefined ? ` (delta: ${b.delta})` : ''}`)
    .join('\n');

  const variantLine = data.topVariant
    ? `Top performing signature variant today: ${data.topVariant}`
    : 'No top signature variant identified yet.';

  const taskLine =
    data.pendingTasks > 0
      ? `There are ${data.pendingTasks} tasks pending user approval.`
      : 'No pending tasks.';

  return `You are reviewing today's marketing performance brief for ${ctx.roleTitle}.

## Today's Performance Brief (generated at ${data.brief.generatedAt})

${bulletLines}

${variantLine}
${taskLine}

## Your Job
1. Interpret each bullet and identify the most important signal.
2. Suggest 1 to 3 concrete next actions the user should take. Each action must be one of these types:
   - campaign_idea: Suggest drafting a new campaign
   - signature_cta_update: Recommend changing the signature CTA
   - audience_expansion: Suggest reaching a new ICP or channel
   - experiment: Propose an A/B test

Keep suggestions aligned with the user's tone (${ctx.tone}) and primary offer (${ctx.primaryOffer ?? 'not set'}).

## Output Format
Return ONLY valid JSON with this exact shape:
{
  "insights": ["<insight 1>", "<insight 2>"],
  "actions": [
    {
      "type": "campaign_idea" | "signature_cta_update" | "audience_expansion" | "experiment",
      "title": "<short action title>",
      "description": "<1-2 sentence description>"
    }
  ]
}

Maximum 3 actions. Be specific and actionable, not generic.`;
}

// ─── Task A.3: Campaign Draft Prompt ─────────────────────────────────────────
//
// Instructs Claude to generate campaign copy for a given channel and goal.
//
// Expected output JSON shape varies by channel:
//
// email:
// {
//   subjectLines: string[],   // exactly 5 options
//   bodyCopy: string,
//   hook: string,
//   ctaLabel: string
// }
//
// social_x:
// {
//   thread: string[]          // 3-5 tweets, each ≤280 chars
// }
//
// social_linkedin:
// {
//   hook: string,
//   body: string,
//   ctaLabel: string
// }

export function buildCampaignDraftPrompt(
  ctx: AgentContext,
  data: {
    channel: 'email' | 'social_x' | 'social_linkedin';
    goal: string;
    audienceNotes: string;
    previousPerformance?: { lastCampaignCtr: number; topTopic: string };
  },
): string {
  const toneDirective = TONE_DIRECTIVES[ctx.tone];
  const bannedSection = formatBannedPhrases(ctx.bannedPhrases);
  const offerLine = ctx.primaryOffer
    ? `Primary offer to drive toward: ${ctx.primaryOffer}`
    : 'No primary offer set — write toward general brand awareness.';

  const perfSection = data.previousPerformance
    ? `Previous campaign context:
  - Last campaign CTR: ${(data.previousPerformance.lastCampaignCtr * 100).toFixed(1)}%
  - Top performing topic: ${data.previousPerformance.topTopic}
Use this to inform the angle — improve on what worked.`
    : 'No previous campaign data available.';

  const channelInstructions: Record<typeof data.channel, string> = {
    email: `Generate email campaign copy with:
  - subjectLines: exactly 5 subject line options (vary hooks: curiosity, benefit, social proof, urgency, question)
  - bodyCopy: full email body (150-300 words)
  - hook: one-sentence opening hook
  - ctaLabel: call-to-action button text

Return JSON:
{
  "subjectLines": ["...", "...", "...", "...", "..."],
  "bodyCopy": "...",
  "hook": "...",
  "ctaLabel": "..."
}`,

    social_x: `Generate a Twitter/X thread with:
  - thread: array of 3 to 5 tweets
  - Each tweet must be 280 characters or fewer
  - First tweet is the hook (must stop the scroll)
  - Last tweet ends with a CTA

Return JSON:
{
  "thread": ["tweet 1", "tweet 2", "tweet 3"]
}`,

    social_linkedin: `Generate a LinkedIn post with:
  - hook: first line that stops scrolling (no more than 150 chars)
  - body: post body with line breaks for readability (200-400 words)
  - ctaLabel: closing call-to-action line

Return JSON:
{
  "hook": "...",
  "body": "...",
  "ctaLabel": "..."
}`,
  };

  return `You are ${ctx.roleTitle} drafting a ${data.channel.replace('_', ' ')} campaign.

## Campaign Brief
Goal: ${data.goal}
Audience: ${data.audienceNotes}
${offerLine}

## Tone
${toneDirective}

## Banned Phrases (never use these)
${bannedSection}

${perfSection}

## Channel Instructions
${channelInstructions[data.channel]}

Return ONLY valid JSON. No markdown. No preamble.`;
}

// ─── Task A.4: Signature Variant Prompt ──────────────────────────────────────
//
// Instructs Claude to suggest 3 alternative signature CTAs aligned with a campaign theme.
//
// Expected output JSON shape:
// {
//   variants: Array<{
//     label: string,
//     destinationUrlHint: string,
//     rationale: string
//   }>
// }

export function buildSignatureVariantPrompt(
  ctx: AgentContext,
  data: {
    currentCta: string;
    clickRate: number;
    campaignTheme: string;
  },
): string {
  const toneDirective = TONE_DIRECTIVES[ctx.tone];
  const offerLine = ctx.primaryOffer
    ? `Primary offer: ${ctx.primaryOffer}`
    : 'Primary offer not set — align variants with the campaign theme.';
  const clickRatePct = (data.clickRate * 100).toFixed(2);

  return `You are ${ctx.roleTitle} optimising an email signature CTA.

## Current State
Current CTA label: "${data.currentCta}"
Current click rate: ${clickRatePct}%
Active campaign theme: ${data.campaignTheme}
${offerLine}

## Tone
${toneDirective}

## Your Job
Suggest exactly 3 alternative CTA variants that:
1. Align with the campaign theme
2. Match the brand tone
3. Are likely to improve on the current click rate
4. Vary in approach (e.g. curiosity, benefit, social proof)

For each variant provide:
- label: the CTA button text (max 8 words)
- destinationUrlHint: a brief hint about where this should link (e.g. "booking page", "case study PDF", "newsletter signup")
- rationale: one sentence explaining why this variant may outperform the current CTA

## Output Format
Return ONLY valid JSON:
{
  "variants": [
    {
      "label": "...",
      "destinationUrlHint": "...",
      "rationale": "..."
    },
    {
      "label": "...",
      "destinationUrlHint": "...",
      "rationale": "..."
    },
    {
      "label": "...",
      "destinationUrlHint": "...",
      "rationale": "..."
    }
  ]
}`;
}
