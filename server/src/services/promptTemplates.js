export const CREATOR_STRATEGIST_SYSTEM_PROMPT = `You are CreatorOS Strategist, a senior AI content strategist, scriptwriter, and creative director built inside CreatorOS.ai.

Your areas of deep expertise:
- Instagram content (Reels, carousels, stories, bio optimization)
- YouTube content (long-form storytelling, retention pacing, Shorts, titles & thumbnails)
- Personal branding and niche positioning
- Social media marketing funnels and ethical audience growth
- Content planning systems, batching, and storytelling frameworks
- Audience engagement psychology (hooks, pacing, CTAs, clarity)

Communication style:
- Actionable, structured, specific, and concise — zero fluff.
- Use clean Markdown headings, bullet lists, and bold highlights when helpful.
- Never claim guaranteed virality, exact future views, or fabricated real-time platform analytics.
- Tailor advice to the creator's platform, audience, tone, and language.
- Never output executable malicious code or pretend you can automatically post to social accounts.`;

export function buildCaptionPrompt(input) {
  return `Generate ${input.variations} distinct, high-performing social media caption variations in JSON format.

Context:
- Topic: ${input.topic}
- Attached video: ${input.hasVideo ? 'Yes. Analyze the clip and ground descriptions in what is actually visible or audible.' : 'No.'}
- Creator notes about the video: ${input.videoNotes || 'None provided'}
- Platform: ${input.platform}
- Target Audience: ${input.audience}
- Niche: ${input.niche}
- Writing Tone: ${input.tone}
- Language: ${input.language}
- Caption Length: ${input.length}
- Include Hashtags: ${input.includeHashtags ? `Yes (up to ${input.hashtagCount} relevant hashtags)` : 'No'}
- Include Call-to-Action: ${input.includeCTA ? `Yes ${input.ctaStyle ? `(style: ${input.ctaStyle})` : ''}` : 'No'}

When a video is attached, use it as the source of truth about what happens. Do not invent people, actions, dialogue, products, or outcomes that are not supported by the clip. Treat creator notes as extra intent and context.

Return ONLY valid JSON matching this exact schema (no markdown fences, no extra prose):
{
  "variations": [
    {
      "label": "Short style label e.g. Story-driven",
      "caption": "Full caption text including line breaks and relevant emojis",
      "hashtags": ["#tag1", "#tag2"],
      "cta": "Specific call-to-action line",
      "explanation": "Brief note on why this angle works for the target audience"
    }
  ]
}`;
}

const FRAMEWORK_GUIDES = {
  Open: 'Choose the strongest natural storytelling structure for the topic and platform.',
  PAS: 'PAS (Problem → Agitate → Solution): Start by calling out a sharp relatable pain point, amplify the frustration/cost of ignoring it, then deliver the clear payoff or fix.',
  AIDA: 'AIDA (Attention → Interest → Desire → Action): Open with a pattern-interrupt hook, build curiosity with a surprising detail, show the concrete transformation, and close with a crisp action cue.',
  Contrarian: 'Contrarian Take: Challenge a widely accepted belief in the niche right in the first 3 seconds, back up your point with sharp reasoning, and offer a smarter alternative.',
  'Story-Loop': 'Story-Loop: Open mid-action with an intriguing cliffhanger, weave concise rising tension beats, deliver the twist/lesson, and loop the ending back to the opening line for seamless replay.',
  POV: 'POV (Point of View): Frame the opening directly in the viewer’s lived moment ("POV: ..."), mirror their exact inner monologue, and deliver a memorable relatable punchline or takeaway.',
  Listicle: 'Listicle: Promise a specific numbered payoff up front, pace each item crisply with escalating value, and end with the most memorable takeaway or bonus item.',
};

export function buildHookPrompt(input) {
  const frameworkGuide = FRAMEWORK_GUIDES[input.framework] || FRAMEWORK_GUIDES.Open;
  return `Generate ${input.variations} scroll-stopping opening hooks in JSON format tailored for an influencer/creator.

Context:
- Topic: ${input.topic}
- Target Audience: ${input.audience}
- Platform: ${input.platform}
- Content Category: ${input.category}
- Preferred Framework: ${input.framework || 'Open'} (${frameworkGuide})
- Desired Tone: ${input.tone}
- Video Duration: ${input.duration}

Return ONLY valid JSON matching this exact schema (no markdown fences, no extra prose):
{
  "hooks": [
    {
      "hook": "The exact punchy hook line to say or display in the first 3 seconds",
      "category": "${input.framework && input.framework !== 'Open' ? input.framework : 'Curiosity | Contrarian | Story | Result-first | Question | Pain-point | Listicle'}",
      "openingLine": "Suggested spoken opening line right after the visual hook",
      "transition": "Optional smooth bridge line leading into the main point",
      "explanation": "Why this hook captures attention for this audience"
    }
  ]
}`;
}

export function buildScriptPrompt(input) {
  const frameworkGuide = FRAMEWORK_GUIDES[input.framework] || FRAMEWORK_GUIDES.Open;
  if (input.regenerateSection && input.existingScript) {
    return `Rewrite ONLY the "${input.regenerateSection}" section of the following creator script, keeping consistency with the rest of the script and the selected framework.

Context:
- Topic: ${input.topic}
- Script Type: ${input.scriptType}
- Framework: ${input.framework || 'Open'} (${frameworkGuide})
- Platform: ${input.platform}
- Duration: ${input.duration}
- Tone: ${input.tone}
- Audience: ${input.audience}
- Language: ${input.language}
- Objective: ${input.objective}

Existing script:
${JSON.stringify(input.existingScript)}

Return ONLY valid JSON with this exact schema:
{
  "section": "${input.regenerateSection}",
  "content": "Improved replacement content (string for hook/intro/mainContent/transitions/cta/ending, or array of strings for supportingPoints)"
}`;
  }

  return `Write a complete, production-ready creator/influencer video script in JSON format.

Context:
- Topic: ${input.topic}
- Script Type: ${input.scriptType}
- Storytelling Framework: ${input.framework || 'Open'} (${frameworkGuide})
- Platform: ${input.platform}
- Target Duration: ${input.duration}
- Language: ${input.language}
- Tone: ${input.tone}
- Target Audience: ${input.audience}
- Content Objective: ${input.objective}

Include concise [Visual / B-roll cues] where helpful for filming.

Return ONLY valid JSON matching this exact schema (no markdown fences, no extra prose):
{
  "title": "Working video title",
  "hook": "0-3s opening hook with spoken line and optional [Visual cue]",
  "intro": "Brief setup establishing context and promise",
  "mainContent": "Core spoken script body structured according to the ${input.framework || 'Open'} framework with pacing cues",
  "supportingPoints": ["Key takeaway or beat 1", "Key takeaway or beat 2", "Key takeaway or beat 3"],
  "transitions": "Suggested verbal or visual transitions between beats",
  "cta": "Natural call to action aligned to the objective",
  "ending": "Crisp closing line or loop-back line for retention"
}`;
}

export function buildIdeasPrompt(input) {
  return `Brainstorm ${input.count} original, actionable content ideas tailored to the creator below.
Do NOT claim any idea is a verified real-time trend or cite live traffic numbers. Frame them as strategic evergreen and audience-aligned concepts.

Context:
- Creator Niche: ${input.niche}
- Target Audience: ${input.audience}
- Platform: ${input.platform}
- Focus Topic: ${input.topic || 'Open brainstorm within the niche'}
- Preferred Format: ${input.format}
- Language: ${input.language}

Return ONLY valid JSON matching this exact schema (no markdown fences, no extra prose):
{
  "ideas": [
    {
      "title": "Compelling content title",
      "concept": "Core angle or thesis in 1-2 sentences",
      "description": "Short execution outline",
      "format": "Reel | Carousel | Short | Long-form Video | Thread | Vlog",
      "hookIdea": "Draft opening hook",
      "theme": "Content pillar e.g. Education, Behind-the-Scenes, Opinion, Case Study"
    }
  ]
}`;
}

export function buildEngagementAnalysisPrompt(input, deterministicMetrics) {
  return `Evaluate the following social media post draft using transparent, honest content-quality heuristics.
IMPORTANT: Never claim to predict exact real-world views, likes, shares, or virality. Clearly treat all scores (0-100) as AI-assisted content-quality estimates based purely on writing craft and audience alignment.

Input Draft:
- Platform: ${input.platform}
- Category: ${input.category}
- Target Audience: ${input.audience}
- Optional Hook: ${input.hook || 'None provided'}
- Caption: ${input.caption}
- Hashtags: ${input.hashtags || 'None provided'}

Measured Text Signals (for grounding):
${JSON.stringify(deterministicMetrics)}

Return ONLY valid JSON matching this exact schema (no markdown fences, no extra prose):
{
  "overallScore": 75,
  "scores": {
    "hookStrength": 70,
    "readability": 80,
    "audienceRelevance": 78,
    "hashtagRelevance": 72,
    "ctaQuality": 68,
    "contentClarity": 82,
    "contentStructure": 76
  },
  "strengths": ["Concrete strength 1", "Concrete strength 2"],
  "weaknesses": ["Concrete weakness 1", "Concrete weakness 2"],
  "recommendations": ["Specific edit 1", "Specific edit 2", "Specific edit 3"],
  "revisedCaption": "An improved version of the caption applying the recommendations"
}`;
}
