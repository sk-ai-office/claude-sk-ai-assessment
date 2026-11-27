# Provider operations: verified public-source research

Reviewed 26 November 2026. This is a focused inventory for the independent Childcare Connect proposal, covering regulated Saskatchewan family/group homes and selected centre differences. It does not claim to cover every licence category, grant, municipal requirement or consultant-issued form. The original submission was read as background and was not changed.

The structured inventory in `src/providerResearch.js` contains the source links, applicability, actual field groups, timing and routes used by the resource hub. It currently maps 12 requirement areas, 19 form workflows and 10 funding programs. Field groups summarize inspected documents; they are not a new official electronic form or an assertion that every printed field is mandatory in every case.

## What the real operating workflow needs

The research supports distinct work queues: enrolled-child records; attendance/fees; incidents and safety; provider/licence changes; grant applications and evidence; and Ministry review. One monthly aggregate summary cannot stand in for all of these.

| Work | Evidence and implication for the proposal |
| --- | --- |
| Attendance | The Ministry requires actual child-level attendance and parent verification. Its current guidance specifies six-year retention and production on request. Daily arrival/departure data can help prepare the monthly record; an application count or enrolment total cannot. [Attendance guidance](https://publications.saskatchewan.ca/api/v1/products/127851/formats/152721/download) |
| Enrolled-child records | The September 2026 manual lists the service agreement, enrolment declaration, health resume, excursion consent and emergency card for every child, with additional records when needed. These records belong to the operating relationship, not the initial search profile. [Facility standards, sections 36–40](https://publications.saskatchewan.ca/api/v1/products/76930/formats/150054/download) |
| Incidents | The official report is child-specific and records the occurrence, response, witnesses, preventative action and parent comments. Section 34 gives a separate notification/submission sequence: immediate parent/emergency-contact notice, consultant notice within 24 hours, and the report within seven days. A saved app draft is not that notification. [Official incident form](https://publications.saskatchewan.ca/api/v1/products/70084/formats/87870/download) |
| Inspection | Published monitoring guidance describes an annual review and possible shortened inspection based on compliance history. A provider cannot self-certify that a short checklist replaces the inspection. [Differential monitoring](https://publications.saskatchewan.ca/api/v1/products/127848/formats/152717/download) |
| Provider changes | The September 2026 form covers address/name, new residents, licence type and licensed spaces. Changes involving criminal checks have a postal/sealed-document route; a change without checks may be emailed. A profile edit must not silently change a licence. [Change form](https://publications.saskatchewan.ca/api/v1/products/69605/formats/97095/download) |
| Funding | Each program has its own stage, evidence and approval. The equipment application, for example, separates purchases and capped expense categories; nutrition asks for operating hours and a menu. A generic purpose-and-amount request does not represent either official application. [Equipment application](https://publications.saskatchewan.ca/api/v1/products/75896/formats/84863/download), [nutrition application](https://publications.saskatchewan.ca/api/v1/products/69612/formats/77368/download) |

## Currentness findings that affect the design

1. **Keep law, policy and templates distinct.** The current regulations PDF incorporates SR55/2026. The Act and regulation downloads describe themselves as convenience consolidations. The manual additionally labels regulatory text, policy and guidance. The app should preserve those distinctions rather than convert all prose into mandatory validation. [Regulations](https://pubsaskdev.blob.core.windows.net/pubsask-prod/82271/C7-31r1.pdf), [Act](https://pubsaskdev.blob.core.windows.net/pubsask-prod/82267/C7-31.pdf)

2. **Grant availability is not universally gated by an operational dashboard.** Fire/Health/Safety support applies during home developmental licensing. Active Play requires a licensed home, while a centre can qualify with a developmental licence. Equipment/Program policy requires a year of service. The application/approval/operational-setup sequence is a proposed interface; individual funding routes need their own rules. [Fire application](https://publications.saskatchewan.ca/api/v1/products/75887/formats/84855/download), [Active Play guidance](https://publications.saskatchewan.ca/api/v1/products/127892/formats/153084/download), [grant manual, sections 81 and 90](https://publications.saskatchewan.ca/api/v1/products/76930/formats/150058/download)

3. **Parent Fee Reduction changed in 2026.** July guidance caps support by licensed-space number/type. The current enrolment declaration records primary and secondary facilities and care type, addressing duplicate funding. The September grant manual includes eligible kindergarten children and Ministry consideration of exceptional arrangements. Do not infer an award from age alone, a waitlist position, or a provider marking intake open. [2026 funding information](https://publications.saskatchewan.ca/api/v1/products/115285/formats/130497/download), [parent declaration](https://publications.saskatchewan.ca/api/v1/products/128981/formats/154766/download)

4. **A current template can contain conflicting rows.** The April 2026 home operations framework prohibits mandatory donations/fundraising and waitlist/application fees. Its accompanying sample fee template nevertheless includes fundraising and volunteer fee rows. Those blanks are not permission to charge them. Confirm the conflict with the Ministry before implementing fee rules or filling the template. [Home framework, PDF pages 83–93](https://publications.saskatchewan.ca/api/v1/products/76930/formats/150060/download#page=83)

5. **Home expansion is not just a capacity number.** The September assessment asks for community need, municipal documentation, measured indoor space, outdoor space and staffing/absence cover. Expansion beyond 12 spaces requires the specified operating history and a Ministry decision. [Expansion assessment](https://publications.saskatchewan.ca/api/v1/products/129928/formats/157353/download), [group-home guidance](https://publications.saskatchewan.ca/api/v1/products/129930/formats/157364/download)

6. **Use the live form, retaining its printed revision date.** The current tuition download is EY02/2026 and the PD claim is 2026–27; both have specific evidence and submission periods. Several operating-grant downloads still print 2021. Age alone does not prove a form is obsolete, and a newly downloaded form does not independently establish current entitlement. [Tuition application](https://publications.saskatchewan.ca/api/v1/products/75740/formats/87878/download), [PD application](https://publications.saskatchewan.ca/api/v1/products/74953/formats/83852/download)

## Actual records inspected

The monthly attendance example has a facility/month header, two fee schedules, daily child hours, age categories, alternate-care hours, closure markers, monthly totals and parent signatures. Its instructions distinguish absence while open from a closure. This is a strong candidate for reviewed assistance based on factual daily records, with the parent still verifying the result. [Sample and instructions, PDF pages 58–62](https://publications.saskatchewan.ca/api/v1/products/76930/formats/150060/download#page=58)

The child emergency card collects contacts and relevant health information; it does **not** have an emergency-treatment authorization/signature field. The separate medication record has authorization, administration and termination sections. Consent cannot be inferred from a completed profile. [Emergency card](https://publications.saskatchewan.ca/api/v1/products/70076/formats/87857/download), [medication form](https://publications.saskatchewan.ca/api/v1/products/70085/formats/87871/download)

The two learning-environment grants require plans, not just a funding total. Active Play asks how purchases improve active play. Play and Exploration groups the planned benefit by developmental domains and adds workshop evidence. [Active plan](https://publications.saskatchewan.ca/api/v1/products/128037/formats/153257/download), [Play and Exploration plan](https://publications.saskatchewan.ca/api/v1/products/127890/formats/153082/download)

## Centre differences

Homes and centres share some facility records but have distinct staffing, premises, governance and funding rules. The centre checklist already directs fee-schedule submission through an Enrolment Portal. The reviewed public sources therefore do not support saying the entire existing service is paper-based. A centre-specific workflow needs its own requirements rather than a relabelled home application. [Centre standards](https://publications.saskatchewan.ca/api/v1/products/76930/formats/150055/download), [centre checklist](https://pubsaskdev.blob.core.windows.net/pubsask-prod/146785/Opening%252Ba%252BRegulated%252BChild%252BCare%252BCentre%252BChecklist%252B-%252BFinal.pdf)

## What remains unverified

- No authenticated Ministry portal was inspected. Public evidence did not establish the exact home enrolment-claim screen, submission cadence or a universal filing deadline. Do not invent these.
- Inclusion funding is consultant coordinated; a complete current public application blank was not verified. Do not generate an official-looking substitute or collect sensitive supporting information by default.
- The full public child-file catalogue contains additional records; this inventory does not recreate all of them. The health resume is identified as required in the manual but its exact current blank was not mapped here.
- Current PD eligibility must be checked against the applicable event list. A reimbursement form does not make every course or event eligible.
- Retention rules differ by record. Application withdrawal is not a blanket right to erase enrolled-child, attendance, financial or incident evidence.

## Practical next implementation

Keep official resources accessible before approval. Offer the appropriate program/form rather than a universal funding request, and preserve required attachments, consent and signatures. Use a source date and explicit unknowns to help people verify information quickly. Any future AI may explain a linked passage, summarize a user's chosen draft or flag a missing answer; it must not supply inspection results, police clearances, signatures, medical facts or eligibility decisions. Validate factual support and task completion time before claiming an accuracy or speed improvement.

Verification used current public downloads, extracted text and visual checks of the attendance tables, primary-provider declaration, equipment application and conflicting home fee template. The local source downloads are research scratch files; the deployed resource links point to the government originals. No real provider information, submissions or messages were sent.
