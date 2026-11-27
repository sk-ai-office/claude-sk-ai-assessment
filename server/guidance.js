// Concise paraphrases of official public pages reviewed on the date below.
// Keep official process context separate from this app's fictional workflow.
export const GUIDANCE_REVIEWED_AT = '2026-11-26';

export const GUIDANCE_SOURCES = Object.freeze([
  Object.freeze({
    id: 'sk-family-home-application',
    title: 'Apply to Start a Regulated Family Child Care Home',
    publisher: 'Government of Saskatchewan',
    url: 'https://www.saskatchewan.ca/business/entrepreneurs-start-or-exit-a-business/start-a-business/managing-a-child-care-business/start-a-licensed-family-child-care-home/apply-to-start-a-regulated-family-child-care-home',
    reviewedAt: GUIDANCE_REVIEWED_AT,
    section: 'How to Apply for Regulation'
  }),
  Object.freeze({
    id: 'sk-provider-directory',
    title: 'Regulated Child Care Facilities in Your Community',
    publisher: 'Government of Saskatchewan',
    url: 'https://www.saskatchewan.ca/residents/family-and-social-support/child-care/find-a-child-care-provider-in-my-community',
    reviewedAt: GUIDANCE_REVIEWED_AT,
    section: 'Directory introduction'
  })
]);

export const GUIDANCE_SNIPPETS = Object.freeze([
  Object.freeze({
    id: 'information-session', title: 'Start with the official information session', sourceId: 'sk-family-home-application',
    roles: ['applicant', 'reviewer'], fields: [],
    text: 'The official process begins with an online applicant information session explaining what running a regulated family child care home involves.'
  }),
  Object.freeze({
    id: 'application-package', title: 'The real application includes supporting documents', sourceId: 'sk-family-home-application',
    roles: ['applicant', 'reviewer'], fields: ['premisesReady', 'referencesReady'],
    text: 'The government page lists a licence application, family assessment questionnaire, direct-deposit form, and criminal-record and vulnerable-sector checks for the applicant and adult household members.'
  }),
  Object.freeze({
    id: 'consultant-visits', title: 'A consultant guides visits and inspections', sourceId: 'sk-family-home-application',
    roles: ['applicant', 'reviewer'], fields: ['premisesReady', 'safetyPlanReady', 'programDescription'],
    text: 'The Ministry describes screening and home visits. An Early Learning and Child Care Consultant advises when fire and heating inspections should be arranged and what they should include.'
  }),
  Object.freeze({
    id: 'licensing-decision', title: 'Licensing follows the full process', sourceId: 'sk-family-home-application',
    roles: ['applicant', 'reviewer', 'provider'], fields: ['openingDate', 'capacity'],
    text: 'The official process includes further learning, documentation and a licensing meeting. A consultant communicates application status; the licence is delivered after the required steps are completed.'
  }),
  Object.freeze({
    id: 'find-regulated-care', title: 'Use the official directory for real providers', sourceId: 'sk-provider-directory',
    roles: ['family', 'provider'], fields: [],
    text: 'Saskatchewan’s directory provides a searchable map with location and facility-type filters. The page also links to 211 Saskatchewan Parent Central for regulated child care searches.'
  })
].map(snippet => Object.freeze({...snippet, sourceUrl: GUIDANCE_SOURCES.find(source => source.id === snippet.sourceId).url, reviewedAt: GUIDANCE_REVIEWED_AT})));

export const DEMO_GUIDANCE = Object.freeze([
  Object.freeze({id: 'demo-preparation', title: 'Prepare your application', roles: ['applicant'], text: 'Review the prefilled details and complete the three preparation checks before submitting. Use the official source guide for the full application requirements.'}),
  Object.freeze({id: 'demo-correction', title: 'Respond to a correction', roles: ['applicant', 'reviewer'], text: 'Change the requested answer or add an explanation beside the correction, then resubmit. The reviewer sees the response and the earlier submitted copy. A corrected checkbox can stay confirmed when the explanation answers the request.'}),
  Object.freeze({id: 'demo-decision', title: 'Keep review and approval separate', roles: ['reviewer'], text: 'Complete review of the submitted answers first. Record a separate approval to create the provider workspace. A decline needs an explanation and does not create a provider listing.'}),
  Object.freeze({id: 'demo-intake', title: 'Check application availability', roles: ['family'], text: 'Check whether a provider is accepting applications before applying. A newly approved provider may still need to confirm intake. Accepting applications does not promise an available care space.'}),
  Object.freeze({id: 'demo-provider-intake', title: 'Keep application availability current', roles: ['provider'], text: 'Use your provider profile to confirm or update whether you are accepting applications. A newly approved provider may need to confirm intake before families can apply. Accepting applications does not promise an available care space.'}),
  Object.freeze({id: 'demo-sharing', title: 'Review the family information being shared', roles: ['family', 'provider'], text: 'The family chooses a child and reviews the information before consenting to share it with the selected provider. Later profile edits require a separate sharing update. Withdrawal ends that provider’s access to the shared profile.'})
]);

export const GUIDANCE_LIMITS = Object.freeze([
  'This is general source-linked context and a fictional demonstration, not a determination of legal eligibility, permitted capacity, funding entitlement or compliance.',
  'The three preparation checks are not a complete licensing checklist. No documents, inspections, signatures, references or background checks are verified here.',
  'Demo review, approval, provider accounts and family applications do not submit information to government or issue a real licence.',
  'Official pages may change. Use the linked sources and the responsible consultant for a real application or case-specific requirements.',
  'The source guide is curated. AI explanations use this guide, may make mistakes, and leave every decision to people.'
]);

export function getGuidance(role) {
  const visible = item => !role || item.roles.includes(role);
  return JSON.parse(JSON.stringify({
    reviewedAt: GUIDANCE_REVIEWED_AT,
    sources: GUIDANCE_SOURCES,
    snippets: GUIDANCE_SNIPPETS.filter(visible),
    demo: DEMO_GUIDANCE.filter(visible),
    limits: GUIDANCE_LIMITS
  }));
}
