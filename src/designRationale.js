// Public evidence explains the design; expected benefits still need validation.
// The original submission remains unchanged. Its research and working family
// workflow are the foundation for this connected proposal.
export const designReviewedAt = '2026-11-26';

export const designIntro = {
  headline: 'Accurate information. Faster next steps.',
  problem: 'Families need suitable care and a trustworthy answer about what happens next. Providers and Ministry staff need the right information without avoidable handoffs.',
  proposal: 'Connect discovery, consented applications and human review. Show the source, age and owner of information; make unknowns clear; use AI only where it can help people understand or prepare their next step.',
  baseline: 'The comparison below uses published Saskatchewan processes, provider information and the original assessment. It describes the public journey, not every internal government system.',
  validation: 'These are expected benefits, not measured improvements. Compare the same tasks with families, providers and Ministry staff before claiming better accuracy or faster completion.'
};

export const designSources = [
  {
    id: 'sk-directory',
    title: 'Saskatchewan: regulated child care directory',
    url: 'https://www.saskatchewan.ca/residents/family-and-social-support/child-care/find-a-child-care-provider-in-my-community'
  },
  {
    id: 'parent-central',
    title: 'Parent Central: how child care connections work (sections 14–15)',
    url: 'https://parentcentral.sk.211.ca/terms-of-use/'
  },
  {
    id: 'provider-intake',
    title: 'Blooms Early Learning: provider waitlist intake example',
    url: 'https://www.bloomsway.ca/register-now'
  },
  {
    id: 'sk-home-application',
    title: 'Saskatchewan: apply to start a regulated family child care home',
    url: 'https://www.saskatchewan.ca/business/entrepreneurs-start-or-exit-a-business/start-a-business/managing-a-child-care-business/start-a-licensed-family-child-care-home/apply-to-start-a-regulated-family-child-care-home'
  },
  {
    id: 'sk-home-grants',
    title: 'Saskatchewan: grants for regulated family child care homes',
    url: 'https://www.saskatchewan.ca/business/entrepreneurs-start-or-exit-a-business/start-a-business/managing-a-child-care-business/start-a-licensed-family-child-care-home/grants-for-regulated-family-child-care-homes'
  },
  {
    id: 'sk-centre-checklist',
    title: 'Saskatchewan: centre opening checklist and existing Enrolment Portal',
    url: 'https://pubsaskdev.blob.core.windows.net/pubsask-prod/146785/Opening%252Ba%252BRegulated%252BChild%252BCare%252BCentre%252BChecklist%252B-%252BFinal.pdf'
  },
  {
    id: 'sk-home-resources',
    title: 'Saskatchewan: starting and managing a regulated child care home',
    url: 'https://www.saskatchewan.ca/business/entrepreneurs-start-or-exit-a-business/start-a-business/managing-a-child-care-business/start-a-licensed-family-child-care-home'
  }
];

export const designDecisions = [
  {
    id: 'trustworthy-discovery',
    title: 'Find suitable care with clear evidence',
    current: 'The government directory supports discovery. Parent Central explains that providers supply availability information and families still need to confirm a space.',
    proposal: 'Put age at the requested start date, schedule, location, source links and review dates together. Distinguish unknown availability, closed waitlists and accepting applications. None promises a space.',
    benefit: 'Help families find relevant options quickly and see which details still need confirmation.',
    sourceIds: ['sk-directory', 'parent-central'],
    validation: 'Measure time to find a suitable option, agreement with provider-verified details, and how often users mistake unknown availability for a confirmed space.'
  },
  {
    id: 'consented-reuse',
    title: 'Reuse details with the family’s permission',
    current: 'Providers retain their own application processes. Blooms, for example, directs families to a separate waitlist form before registration.',
    proposal: 'Let a family reuse its profile, choose one child and review the exact information shared with each participating provider. Review later updates before sharing them.',
    benefit: 'Reduce repeated entry while keeping the recipient and purpose of sharing visible.',
    sourceIds: ['parent-central', 'provider-intake'],
    validation: 'Compare repeated fields, completion time and correction rates. Check that unrelated providers cannot see an application and withdrawal removes access.'
  },
  {
    id: 'confirmed-status',
    title: 'Show what the provider has actually confirmed',
    current: 'Parent Central distinguishes making contact from securing a place; acceptance follows the provider’s process.',
    proposal: 'Connect the family application to a provider inbox. Record receipt, requests for information and waitlist confirmation as separate provider actions with a visible history.',
    benefit: 'Make the next action clear and reduce uncertainty about whether the provider has responded.',
    sourceIds: ['parent-central'],
    validation: 'Ask users to identify the current state and who acts next. Measure acknowledgement time and status-enquiry volume in a participating-provider pilot.'
  },
  {
    id: 'human-review',
    title: 'Make corrections easier; keep decisions with people',
    current: 'The home-licensing process includes an application package, Ministry screening, learning requirements, visits and inspections before a licence can be issued.',
    proposal: 'Give applicants and reviewers a shared case, specific correction requests and revision history. Keep completeness checks separate from the reviewer’s approval decision.',
    benefit: 'Help people resolve missing information without mistaking a completed checklist for a licence.',
    sourceIds: ['sk-home-application'],
    validation: 'Measure time to resolve a correction, repeat clarification requests and users’ ability to distinguish submitted, reviewed and approved states.'
  },
  {
    id: 'provider-lifecycle',
    title: 'Carry the provider from application into operation',
    current: 'Public guidance covers licensing, startup and ongoing grants, and operating resources. Existing digital steps also exist: the centre checklist directs fee schedules to the Enrolment Portal.',
    proposal: 'Organize one workspace around application → Ministry approval → operational setup → family inbox, with illustrative grant and reporting workflows. This is a product workflow, not a statement of legal eligibility; some grants are available during licensing.',
    benefit: 'Help providers find the task appropriate to their stage and reuse verified information where the responsible service permits it.',
    sourceIds: ['sk-home-application', 'sk-home-grants', 'sk-centre-checklist', 'sk-home-resources'],
    validation: 'Test whether providers find the right task and understand its prerequisites. Confirm each grant and reporting rule with service owners before implementing it.'
  },
  {
    id: 'selective-ai',
    title: 'Use AI where it can save effort without hiding uncertainty',
    current: 'Authoritative guidance is spread across application instructions, grant pages and supporting resources. Finding the relevant passage is a separate task from completing an application.',
    proposal: 'The preview already offers a curated guide with official links and a review date. Optional AI explanations require configured access; summaries, missing-answer suggestions and draft help are future opportunities, always subject to source checks and human confirmation.',
    benefit: 'Aim to shorten reading and drafting time while preserving the authoritative source and the person responsible for the decision.',
    sourceIds: ['sk-home-application', 'sk-home-grants', 'sk-home-resources'],
    validation: 'Compare time and task success with and without assistance. Review factual support, omitted requirements, unsupported claims and handling of questions the sources cannot answer.'
  }
];

export const prototypeComparison = [
  {
    title: 'From separate prototypes to a connected preview',
    original: 'The submission included a working local family/provider pilot and separate licensing prototypes.',
    proposal: 'A hosted preview connects Family, Provider and Ministry around the same fictional service journey.'
  },
  {
    title: 'Keep the useful foundations',
    original: 'The family pilot already had persistence, per-child consent, a provider inbox, status history and reviewed profile updates.',
    proposal: 'Preserve those behaviours while connecting the provider’s application, approval and operating state.'
  },
  {
    title: 'Make the service easier to evaluate',
    original: 'The submission explored a wider collection of research, forms and workflow concepts.',
    proposal: 'Start with the family’s Find care task, keep preview controls outside the product, and offer three clear perspectives. This narrower journey does not replace the original forms research.'
  }
];

export const aiOpportunities = [
  {
    title: 'Explain the relevant guidance',
    description: 'Summarize a reviewed official passage in plain language, link the source and say when the answer is unknown. A source-linked guide is already available; live AI depends on configuration.'
  },
  {
    title: 'Help prepare an application',
    description: 'Future option: suggest unanswered questions or draft wording from information the applicant chooses to provide. The applicant checks every suggestion before saving or sending it.'
  },
  {
    title: 'Help a reviewer understand changes',
    description: 'Future option: summarize a resubmission and point to the changed fields or evidence. Staff verify the summary and retain responsibility for licensing and funding decisions.'
  }
];

export const designLimits = [
  'This is an independent proposal using fictional connected records. It does not submit real applications, issue licences, award grants or create child care capacity.',
  'The preview’s three illustrative licensing checks are not the full government process. Home and centre requirements differ; the centre portal example does not establish a home reporting requirement.',
  'Public sources do not establish the capabilities of internal Ministry systems or access to live registry feeds. Production would require service-owner agreements, verified identities, integrations and ongoing source maintenance.',
  'Expected time savings and accuracy improvements remain hypotheses. Validate them with representative users, accessibility testing and independently checked records; AI assistance must also pass source-grounding checks.'
];
