export const CONCERN_CATEGORIES = [
  {id: 'safety', label: 'Care environment or safety'},
  {id: 'supervision', label: 'Supervision'},
  {id: 'communication', label: 'Communication'},
  {id: 'accessibility', label: 'Access or inclusion'},
  {id: 'fees', label: 'Fees or charges'},
  {id: 'other', label: 'Something else'}
];
export const CONCERN_OBSERVATIONS = [
  {id: 'unclear_supervision', label: 'Supervision was unclear'},
  {id: 'environment_concern', label: 'Concern about the care environment'},
  {id: 'communication_difficult', label: 'Communication was difficult'},
  {id: 'fee_unclear', label: 'A fee or charge was unclear'},
  {id: 'access_barrier', label: 'A barrier to accessing care'},
  {id: 'policy_unclear', label: 'A policy or process was unclear'},
  {id: 'other_observation', label: 'Something else I observed'}
];

// Safety screening is a fixed rule, not AI: predictable, testable and explainable.
export const SAFETY_CATEGORY_IDS = ['safety', 'supervision'];
export const RISK_ANSWERS = [
  {id: 'yes', label: 'Yes'},
  {id: 'unsure', label: 'Not sure'},
  {id: 'no', label: 'No'}
];
const HARM_WORDS = /\b(hit|hits|hitting|slap\w*|bruis\w*|hurt\w*|injur\w*|abus\w*|neglect\w*|unsafe|danger\w*|grab\w*|shook|shaking|left alone|unattended|bleed\w*|chok\w*)\b/i;
export const mentionsPossibleHarm = text => HARM_WORDS.test(text || '');
export const needsRiskQuestion = draft => (draft.categories || []).some(id => SAFETY_CATEGORY_IDS.includes(id)) || mentionsPossibleHarm(draft.summary);
export const isSafetyFlagged = record => ['yes', 'unsure'].includes(record?.risk);
