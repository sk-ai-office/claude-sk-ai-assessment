// Verified public routes and proposed preview inputs are deliberately separate.
// Research notes and form-field checks: research/family-journey-research.md.
export const familyResearch = {
  reviewedAt: '2026-11-26',
  journey: [
    {
      title: 'Find care and apply to a provider',
      text: 'Use the provincial directory to find regulated providers. Follow the selected provider’s enquiry or waitlist process; an application does not confirm a space. This preview connects one fictional provider to the family inbox.',
      sourceIds: ['care-directory', 'provider-waitlist']
    },
    {
      title: 'Complete enrolment with the provider',
      text: 'Once a place is offered, families and providers arrange the care agreement, schedule, fees and required enrolment information. The published forms include an Agreement for Child Care Services and a Child’s Health Resume. This preview does not replace those documents.',
      sourceIds: ['care-agreement', 'health-resume']
    },
    {
      title: 'Keep fee reductions and family benefits separate',
      text: 'Parent Fee Reduction Grants are paid to regulated providers to lower eligible families’ fees. Families do not use this preview’s provider grant form. The Saskatchewan Employment Incentive is a separate application for qualifying working families with low incomes; the former provincial Child Care Subsidy closed in 2025.',
      sourceIds: ['fee-updates', 'sei', 'subsidy-closure']
    },
    {
      title: 'Raise a concern through the right route',
      text: 'A family can raise a care concern separately from its application. The published route for unresolved care concerns is the Child Care Office. Emergencies and suspected abuse or neglect need the direct official routes below.',
      sourceIds: ['care-concerns', 'sask911', 'child-protection']
    }
  ],
  concerns: {
    intro: 'Choose a few short answers and review the summary before sharing. These suggested inputs are a design proposal, not an official complaint form.',
    fields: [
      {id: 'provider', label: 'Which provider?', approach: 'Choose the connected provider; do not retype known facility details.'},
      {id: 'topic', label: 'What is the concern about?', approach: 'Select a clear topic, with Other and Not sure available.'},
      {id: 'when', label: 'When did this happen?', approach: 'Offer a recent date, ongoing or not sure; avoid requiring an exact time.'},
      {id: 'contacted', label: 'Have you discussed it with the provider?', approach: 'Optional context only. Include Not appropriate; never make prior contact a condition of escalation.'},
      {id: 'outcome', label: 'What would help?', approach: 'Offer follow-up, clarification or reviewing the concern; do not promise an outcome.'},
      {id: 'details', label: 'Anything to add?', approach: 'Optional short explanation, with no required child names, medical details or lengthy narrative.'},
      {id: 'review', label: 'Review and choose to share', approach: 'Build the summary from chosen answers, allow edits, identify the recipient and confirm sharing.'}
    ],
    recommendedCategories: ['Supervision or safety', 'Health, hygiene or meals', 'Treatment or inclusion', 'Communication or follow-up', 'Fees or care arrangements', 'Other / not sure'],
    officialRoute: {
      text: 'For ordinary care concerns, provincial guidance suggests speaking with the caregiver and contacting the nearest Child Care Regional Office if unresolved. Child Care Office: 1-855-824-9419. Its guidance describes Ministry oversight of regulated care and investigation of over-enrolment complaints in unregulated care.',
      phone: '1-855-824-9419',
      sourceIds: ['care-concerns']
    },
    urgentGuidance: [
      {text: 'If there is an emergency, call 911. Do not wait for a response in this preview.', sourceIds: ['sask911']},
      {text: 'For suspected child abuse or neglect, contact the nearest Ministry of Social Services office, First Nations Child and Family Services Agency, or local police/RCMP immediately. Do not wait to collect every detail or contact the alleged perpetrator.', sourceIds: ['child-protection']}
    ],
    limits: [
      'Preview reports stay inside this fictional workspace. They do not reach a real Ministry office, emergency service or provider.',
      'The proposed Ministry inbox records a family’s report; it does not establish wrongdoing, investigate a real complaint or promise a resolution time.',
      'Provider access to a family application does not give access to its concern report. Reviewers receive only the details the family chooses to share.',
      'A category choice does not determine the legal status of a concern. Official services decide the appropriate response.'
    ]
  },
  sources: [
    {id: 'care-directory', title: 'Saskatchewan: regulated child care directory', url: 'https://www.saskatchewan.ca/residents/family-and-social-support/child-care/find-a-child-care-provider-in-my-community'},
    {id: 'provider-waitlist', title: 'Blooms Early Learning: provider waitlist and registration example', url: 'https://www.bloomsway.ca/register-now'},
    {id: 'care-agreement', title: 'Agreement for Child Care Services — official printable form', url: 'https://pubsaskdev.blob.core.windows.net/pubsask-prod/131539/7777%252B-%252BAgreement%252Bfor%252BChild%252BCare%252BServices%252BJuly%252B2021%252B-%252BPrintable.pdf'},
    {id: 'health-resume', title: 'Child’s Health Resume — official form', url: 'https://publications.saskatchewan.ca/api/v1/products/75889/formats/87858/download'},
    {id: 'fee-updates', title: 'Saskatchewan: parent fees and Parent Fee Reduction Grants', url: 'https://www.saskatchewan.ca/residents/family-and-social-support/child-care/child-care-updates'},
    {id: 'sei', title: 'Saskatchewan Employment Incentive: eligibility and application', url: 'https://www.saskatchewan.ca/Residents/Family-and-Social-Support/Financial-Help/Saskatchewan-Employment-Incentive-SEI'},
    {id: 'sei-guide', title: 'How to Apply Online for SEI — official guide', url: 'https://pubsaskdev.blob.core.windows.net/pubsask-prod/142573/How%252Bto%252BApply%252BOnline%252Bfor%252BSEI.pdf'},
    {id: 'subsidy-closure', title: 'Saskatchewan 2026–27 strategy: SEI and former subsidy closure', url: 'https://www.saskatchewan.ca/government/health-care-administration-and-provider-resources/saskatchewan-health-initiatives/saskatchewans-children-and-youth-strategy/supporting-healthy-children-youth-and-families'},
    {id: 'care-concerns', title: 'Saskatchewan: child care types and reporting concerns', url: 'https://www.saskatchewan.ca/residents/family-and-social-support/child-care/child-care-in-saskatchewan'},
    {id: 'child-protection', title: 'Saskatchewan: reporting child abuse and neglect', url: 'https://www.saskatchewan.ca/Residents/Justice-Crime-and-the-Law/Child-Protection/Child-Abuse-and-Neglect'},
    {id: 'sask911', title: 'Saskatchewan Public Safety Agency: Sask911', url: 'https://www.saskpublicsafety.ca/public-resources/sask911'}
  ]
};
