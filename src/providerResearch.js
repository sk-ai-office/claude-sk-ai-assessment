// A researched resource inventory, not a replacement for official forms or a
// rules engine. Source downloads were checked on the date below; older printed
// revision dates are retained where they remain the current public download.
const publication = (product, format) => `https://publications.saskatchewan.ca/api/v1/products/${product}/formats/${format}/download`;

export const providerResearch = {
  reviewedAt: '2026-11-26',
  scope: 'Selected Saskatchewan requirements, operating records and funding routes for regulated family and group family child care homes, with relevant centre differences. This inventory covers the public sources inspected; it is not the complete licensing manual or every program.',
  regulations: [
    {
      title: 'Monthly attendance and parent verification',
      basis: 'Legal requirement; retention period from Ministry guidance',
      summary: 'Section 37 requires monthly attendance records and parent verification of hours, days and facility/parent fees. Ministry guidance specifies six-year retention and records available on request. A daily sign-in sheet supports this work; an aggregate enrolment total does not replace it.',
      appliesTo: 'Regulated homes and centres',
      sourceIds: ['regulations', 'attendance-info', 'attendance-sample']
    },
    {
      title: 'Child files and confidentiality',
      basis: 'Legal requirement and Ministry record policy',
      summary: 'Keep each attending child’s records for two years after they leave. The manual lists a service agreement, enrolment declaration, health resume, excursion consent and emergency information for every child; medication and incident records are conditional. Protect access and update changed information.',
      appliesTo: 'Regulated homes and centres; enrolled children',
      sourceIds: ['regulations', 'manual-facilities', 'children-forms']
    },
    {
      title: 'Injuries and unusual occurrences',
      basis: 'Legal requirement: section 34',
      summary: 'For an injury requiring medical treatment or an unusual/unexpected occurrence, notify the parent or designated emergency contact immediately, a program consultant within 24 hours, and submit the Ministry report within seven days. Keep a copy in the child’s file.',
      appliesTo: 'Regulated homes and centres',
      sourceIds: ['incident-report']
    },
    {
      title: 'Ongoing safety preparation',
      basis: 'Legal requirement: sections 27, 30, 32, 33 and 38',
      summary: 'Practise evacuation monthly; maintain emergency information, appropriate first-aid supplies and insurance. Medication requires prior written parent permission and a record of each dose. Excursions require the applicable information, supplies and consent.',
      appliesTo: 'Regulated homes and centres',
      sourceIds: ['regulations', 'medication-form', 'manual-appendices']
    },
    {
      title: 'Annual inspection and records access',
      basis: 'Act inspection powers; Ministry monitoring policy',
      summary: 'The Ministry describes an annual licensing review. A consistently compliant facility may receive a shortened inspection, but must prepare for a full review. The Act requires operating records to be available for inspection and compliance with specified information requests.',
      appliesTo: 'Regulated homes and centres',
      sourceIds: ['monitoring', 'act']
    },
    {
      title: 'Home-provider training and cover',
      basis: 'Legal requirements: home standards',
      summary: 'Home providers need appropriate first aid/CPR and continuing education of at least six hours yearly. The current introductory ECE requirement is 45 hours or an accepted equivalent; group-home qualifications and assistant records have additional requirements. Plan qualified alternate care for absences.',
      appliesTo: 'Family and group family child care homes',
      sourceIds: ['manual-homes']
    },
    {
      title: 'Capacity depends on ages, attendance and staffing',
      basis: 'Legal limits plus Ministry expansion policy',
      summary: 'Follow the licence and applicable age-combination chart, including resident-child rules. Group homes cannot infer capacity from a staff count alone. Expansion beyond 12 spaces requires a separate application, at least two years on a regular licence and consideration of community need.',
      appliesTo: 'Family and group family child care homes',
      sourceIds: ['group-update', 'expansion-form', 'regulations']
    },
    {
      title: 'Report provider and household changes',
      basis: 'Published Ministry change process',
      summary: 'Use the change form for name/address, household, licence-type or space changes. New adult residents require the specified criminal/vulnerable-sector checks. Conversion to a group home or expansion beyond 12 also requires the expansion assessment; updating an app profile is not approval.',
      appliesTo: 'Existing licensed family and group homes',
      sourceIds: ['change-information', 'expansion-form']
    },
    {
      title: 'Fees and funded core services',
      basis: 'Ministry operations and funding policy',
      summary: 'Distinguish the approved facility fee, the family’s core fee and genuinely optional services. The home framework prohibits waitlist/application fees and mandatory fundraising. Its sample fee template contains conflicting fundraising rows; confirm current policy before using those rows.',
      appliesTo: 'Homes participating in regulated child care funding',
      sourceIds: ['home-operations-framework', 'home-fees']
    },
    {
      title: 'Menus, budgets and funding evidence',
      basis: 'Ministry operating policy and grant conditions',
      summary: 'Maintain appropriate menus and financial records, review budgets, and keep evidence that grants funded their approved purposes. The home framework calls for an operating budget at application or renewal. Exact claims, supporting documents and due dates depend on the program.',
      appliesTo: 'Regulated homes; program-specific conditions',
      sourceIds: ['home-operations-framework', 'menu-info', 'equipment-grant', 'nutrition-grant']
    },
    {
      title: 'Parent Fee Reduction uses eligible enrolment',
      basis: 'Current program conditions',
      summary: 'From July 2026, funding aligns with the number and types of licensed spaces. Primary-facility declarations address children enrolled at multiple providers. Keep actual attendance, enrolment and fee records distinct; a vacancy or application is not funded enrolment.',
      appliesTo: 'Participating regulated homes and centres',
      sourceIds: ['parent-fee-info', 'parent-declaration', 'manual-grants']
    },
    {
      title: 'Centres need their own operating pathway',
      basis: 'Different legal standards and program eligibility',
      summary: 'Centres have separate director/staff qualifications, ratios, governance and development requirements. The public opening checklist already uses an Enrolment Portal for fee schedules. Centre development funding and home-provider grants are not interchangeable.',
      appliesTo: 'Centres; contrast with home-provider pathway',
      sourceIds: ['manual-centres', 'centre-checklist', 'centre-process']
    }
  ],
  forms: [
    {
      id: 'monthly-attendance', title: 'Sample Monthly Child Care Attendance Form',
      purpose: 'Maintain the child-level record supporting attendance and fee verification.',
      appliesTo: 'Regulated homes and centres', when: 'Record attendance throughout the month; obtain parent verification each month.',
      fields: ['Provider/facility and month', 'Facility and parent fee schedules by age category', 'Child identity and age category', 'Hours for each calendar day and monthly total', 'Alternate-care hours and closure codes', 'Fee charged and parent signature'],
      route: 'Keep signed records on file; provide them to Ministry staff on request. The Ministry publishes a sample and allows an appropriate equivalent record. This is not a universal monthly upload deadline.',
      sourceIds: ['attendance-sample', 'attendance-info']
    },
    {
      id: 'service-agreement', title: 'Agreement for Child Care Services',
      purpose: 'Record the agreement between the family and provider before admission.',
      appliesTo: 'Homes and centres', when: 'Before care starts; renew when relevant children, hours, fees or policies change.',
      fields: ['Family and provider names/addresses', 'Children and birth dates', 'Care hours for each day', 'Additional schedules and alternate arrangements', 'Fee, payment timing and notice terms', 'Optional late-pickup terms', 'Termination provisions and signatures/witnesses'],
      route: 'Provider keeps the original and gives the parent a copy. Read the current fee rules alongside this older printed form; a blank fee field does not authorize a charge.',
      sourceIds: ['service-agreement', 'home-operations-framework']
    },
    {
      id: 'parent-declaration', title: 'Child Care Enrolment Parent Declaration',
      purpose: 'Identify the child’s primary regulated provider for Parent Fee Reduction funding.',
      appliesTo: 'Participating homes and centres', when: 'At enrolment; keep changed enrolment information current.',
      fields: ['Child name and birth date verified against a legal document', 'Parent/guardian names and contact information', 'Primary facility and full-time/daily care', 'Secondary facility and care type, if applicable', 'Parent declaration, provider signature and dates'],
      route: 'Retain in the child’s records. The form addresses duplicate funding; exceptional arrangements remain for Ministry consideration.',
      sourceIds: ['parent-declaration', 'manual-facilities', 'manual-grants']
    },
    {
      id: 'emergency-card', title: 'Child’s Emergency Information',
      purpose: 'Keep a portable emergency record available while the child is in care.',
      appliesTo: 'Homes and centres', when: 'For every attending child; update when details change and take on excursions.',
      fields: ['Child identity and record date', 'Parent names, addresses and contact details', 'Two other emergency contacts and relationships', 'Medical history, allergies, regular medications and conditions', 'Concerns or limitations relating to treatment'],
      route: 'Maintain securely at the facility and in portable form. This is an operating record, not a public application profile.',
      sourceIds: ['emergency-card', 'manual-facilities']
    },
    {
      id: 'excursion-consent', title: 'Excursion and Transportation Consent',
      purpose: 'Record the parent’s decisions about excursions and transport.',
      appliesTo: 'Homes and centres', when: 'Keep on each child’s file; obtain additional specific consent where required.',
      fields: ['Provider/facility and child', 'Parent decisions about excursions and transportation', 'Parent signature and date'],
      route: 'Provider retains the signed record. Special excursions use a separate form with destination, activities, transport, dates, supervision and departure/return times.',
      sourceIds: ['excursion-consent', 'special-excursion']
    },
    {
      id: 'medication-record', title: 'Medication Authorization and Record',
      purpose: 'Document authorization and each administration when a provider agrees to give medication.',
      appliesTo: 'Homes and centres', when: 'As required; a separate form for each medication.',
      fields: ['Child and facility', 'Medication, dose and scheduled times', 'Parent’s written authorization', 'Date/time, administering person’s initials and comments for each dose', 'Termination date and parent/provider signatures'],
      route: 'Keep in the child’s confidential file. This record does not supply medical instructions or replace the parent’s authorization.',
      sourceIds: ['medication-form']
    },
    {
      id: 'incident-report', title: 'Injuries / Unusual Occurrence Report',
      purpose: 'Document a qualifying incident and the response; separate from routine attendance.',
      appliesTo: 'Homes and centres', when: 'Use the section 34 notification and seven-day reporting sequence.',
      fields: ['Facility contact and incident date/time/location', 'Children present by age and staff present', 'One child’s identity per report', 'Incident description, immediate action and emergency services', 'Witnesses and preventative measures', 'Parent comments, signatures and date sent to the Early Years Branch'],
      route: 'Notify the consultant and submit through the Ministry route; retain a copy. Do not treat saving a draft as notification.',
      sourceIds: ['incident-report']
    },
    {
      id: 'evacuation-record', title: 'Emergency Evacuation Practice Record',
      purpose: 'Record the monthly practice and observations.',
      appliesTo: 'Homes and centres', when: 'Monthly practice; retain its record.',
      fields: ['Practice date and time', 'Participating children/staff', 'Comments about exits, attendance and the exercise'],
      route: 'The manual appendix provides a record template for facility use. No routine online submission route was established in the inspected source.',
      sourceIds: ['manual-appendices', 'regulations']
    },
    {
      id: 'provider-change', title: 'Change of Information — Licensed Family Child Care Home',
      purpose: 'Notify the Ministry about specified provider, household or licensing changes.',
      appliesTo: 'Existing licensed family and group homes', when: 'When an applicable change occurs; obtain Ministry decisions for licensing changes.',
      fields: ['Change categories and proposed licence/space changes', 'Provider identity, entity number and contact details', 'New residents’ names, birth dates and relationships', 'Expansion attachment where applicable', 'Declaration, signature and date'],
      route: 'Return to the regional Child Care Operations office. If criminal checks are included, mail separate sealed envelopes; where no checks are required, the form permits email to childcare@gov.sk.ca.',
      sourceIds: ['change-information']
    },
    {
      id: 'home-expansion', title: 'Expansion Assessment Questionnaire',
      purpose: 'Support conversion to a group home or requested expansion beyond 12 licensed spaces.',
      appliesTo: 'Eligible existing licensed homes', when: 'With the change application; approval is separate from a draft request.',
      fields: ['Current and proposed capacity; eligibility declaration', 'Provider/contact and entity details', 'Community-need rationale', 'Municipal evidence and measured floor plan', 'Outdoor space description', 'Staffing, assistant-absence plan and check dates', 'Applicant declaration and signature'],
      route: 'Attach to Change of Information and follow its regional submission instructions. The Ministry considers local need and supporting evidence.',
      sourceIds: ['expansion-form', 'change-information', 'group-update']
    },
    {
      id: 'weekly-menu', title: 'Menu Planning Form for Child Care Facilities',
      purpose: 'Plan meals and snacks and support nutrition-grant evidence.',
      appliesTo: 'Homes and centres', when: 'Plan for the operating schedule; update the menu as the program changes.',
      fields: ['Facility and date', 'Meals and snacks by weekday', 'Food-group, milk and water checks; planned food items'],
      route: 'Use with current menu guidance; the nutrition-grant application requires a copy of the current menu. The framework recommends periodic menu review; it does not make every suggestion a statute.',
      sourceIds: ['menu-form', 'menu-info', 'nutrition-grant']
    },
    {
      id: 'fire-safety-application', title: 'Fire, Health and Safety Grant Application',
      purpose: 'Seek support for approved costs during home licensing.',
      appliesTo: 'Home developmental-licensing applicants meeting program conditions', when: 'During licensing; obtain approval before purchases.',
      fields: ['Applicant/contact details', 'Itemized proposed costs including tax', 'Written estimates and total', 'Receipt-retention and repayment declarations', 'Any declined amount; applicant signature/date'],
      route: 'Work with the ELCC consultant/regional office. The form does not establish an automatic award or an app submission channel.',
      sourceIds: ['fire-grant', 'manual-grants', 'home-grants-page']
    },
    {
      id: 'startup-application', title: 'Family Child Care Home Start-Up Grant Application',
      purpose: 'Plan approved opening equipment/program and qualifying safety expenditures.',
      appliesTo: 'Family/group homes, including listed northern and conversion categories', when: 'Opening or an eligible conversion; confirm timing with the consultant.',
      fields: ['Licensee/contact details and home category', 'Equipment/program items and tax-inclusive estimates', 'Qualifying safety costs, estimates and subtotals', 'Total, receipts/repayment declarations and any declined amount', 'Licensee signature/date'],
      route: 'Use the official application with the ELCC consultant. The form allocates at least half to equipment/program and limits safety spending to half; approval and receipts remain necessary.',
      sourceIds: ['startup-grant', 'manual-grants']
    },
    {
      id: 'nutrition-application', title: 'Nutrition Grant Application',
      purpose: 'Apply for ongoing meal/snack support.',
      appliesTo: 'Licensed family and group homes', when: 'For the applicable licensing year; consultant confirms enrolment-based entitlement.',
      fields: ['Licensee and contact details', 'Operating hours', 'Current menu attachment', 'Purpose declaration and any declined amount', 'Licensee signature/date'],
      route: 'Consultant/regional office confirms the monthly amount and enrolment adjustments. The publicly supplied form remains EY06/2021; do not calculate current entitlement from its age alone.',
      sourceIds: ['nutrition-grant', 'manual-grants']
    },
    {
      id: 'equipment-application', title: 'Child Care Home Equipment and Program Grant Application',
      purpose: 'Plan the annual grant’s approved purchases and retain expenditure evidence.',
      appliesTo: 'Eligible licensed family/group homes after at least one year of service', when: 'For the applicable licensing year; consultant confirms the amount.',
      fields: ['Licensee/contact details and operating hours', 'Equipment/furnishings/supplies item costs', 'Children’s activities, business expenses and safety categories', 'Tax-inclusive subtotals, percentages and total', 'Receipt/purpose declarations, any declined amount, signature/date'],
      route: 'Submit through the ELCC consultant’s process. The current public form has 15% caps for each of activities, business expenses and safety; confirm approved items and retain receipts.',
      sourceIds: ['equipment-grant', 'manual-grants']
    },
    {
      id: 'active-play-application', title: 'Active Play Grant Application and Planning Template',
      purpose: 'Explain how proposed purchases will support active play.',
      appliesTo: 'Licensed homes; centres with a developmental licence', when: 'One-time grant subject to the program’s licensing and expenditure conditions.',
      fields: ['Facility/contact details and licensed spaces', 'Facility category and applicable grant amount', 'Planning template with purchases, costs and intended active-play benefit', 'Purpose/receipt/repayment declarations', 'Licensee or board-chair signature/date'],
      route: 'Email the application and planning template to childcare@gov.sk.ca; keep receipts for review.',
      sourceIds: ['active-application', 'active-plan', 'active-info']
    },
    {
      id: 'play-exploration-application', title: 'Play and Exploration Grant Application and Planning Template',
      purpose: 'Plan resources that improve the learning environment under the provincial program guide.',
      appliesTo: 'Eligible regulated homes and centres; training conditions differ', when: 'One-time program support; complete the applicable workshop requirements.',
      fields: ['Facility/contact details, spaces and facility category', 'Purchases, costs and benefit across social-emotional, physical, intellectual and spiritual domains', 'Home provider’s Phase I certificate', 'Centre staff workshop evidence where applicable', 'Declarations and provider/board-chair signature/date'],
      route: 'Email the application, planning template and required workshop evidence to childcare@gov.sk.ca. Homes submit their certificate; centres have a staff-participation requirement.',
      sourceIds: ['play-application', 'play-plan', 'play-info']
    },
    {
      id: 'tuition-application', title: 'Child Care Application for Tuition Reimbursement',
      purpose: 'Claim eligible, successfully completed ECE coursework and required books.',
      appliesTo: 'Eligible home licensees and facility employees; program conditions apply', when: 'The EY02/2026 form requires receipt within one year after an eligible class is completed.',
      fields: ['Applicant and employment/certification details', 'Facility/entity and employment type', 'Course, institution, completion date and tuition/book amounts', 'Payment receipts and successful-completion transcript', 'Provider/board certification and applicant’s no-duplicate-funding declaration'],
      route: 'Email the application and evidence to childcare@gov.sk.ca. Other funding, employment and course eligibility must be checked; a completed course is not automatically reimbursable.',
      sourceIds: ['tuition-grant']
    },
    {
      id: 'professional-development', title: 'Professional Development Expense Reimbursement — 2026–27',
      purpose: 'Claim an eligible completed training event and permitted associated costs.',
      appliesTo: 'Eligible regulated home providers and centre participants', when: 'The current form specifies submission within two months of attending the event.',
      fields: ['Facility/provider, entity number and town', 'Participant, eligible event and completion date', 'Registration and permitted travel costs', 'Eligible staffing stipend and claim totals', 'Provider/board representative certification'],
      route: 'Email to childcare@gov.sk.ca. Check the current eligible-opportunities list; keep attendance certificates or the specified reflection record. Stipends cannot be claimed during the PD closure days described on the form.',
      sourceIds: ['pd-grant']
    }
  ],
  grants: [
    {
      id: 'fire-safety', title: 'Fire, Health and Safety', who: 'Eligible home developmental licensees',
      stage: 'During the licensing process', what: 'One-time support up to $2,400 for approved safety-related costs; estimates and purchase approval are required.',
      applicationRoute: 'Official itemized application through the ELCC consultant/regional office. Retain receipts; repayment can apply if funds are misused or regulation does not proceed.',
      sourceIds: ['fire-grant', 'manual-grants']
    },
    {
      id: 'startup', title: 'Home Start-Up', who: 'Eligible family/group home licensees; amounts differ by region and conversion',
      stage: 'Opening or qualifying conversion/relicensing', what: 'The form lists up to $3,525 for a non-northern family home and $3,725 for a non-northern group home, with separate northern and conversion amounts.',
      applicationRoute: 'Official start-up form, proposed purchases and required estimates; consultant confirms eligibility and timing. It is not a universal payment for every approved application.',
      sourceIds: ['startup-grant']
    },
    {
      id: 'nutrition', title: 'Nutrition', who: 'Eligible licensed family/group homes',
      stage: 'Ongoing operation', what: 'Monthly support for nutritious meals and snacks. The consultant determines the applicable amount and adjustments; a current menu supports the application.',
      applicationRoute: 'Nutrition application through the ELCC consultant/regional office. Do not replace it with a generic free-text funding request.',
      sourceIds: ['nutrition-grant', 'home-grants-page']
    },
    {
      id: 'equipment', title: 'Equipment and Program', who: 'Eligible licensed family/group homes with at least one year of service',
      stage: 'Annual operating support after the first year', what: 'Support for approved programming, equipment and supplies. The application separates expense categories, estimates and spending caps.',
      applicationRoute: 'Consultant confirms entitlement; use the official itemized application and retain purchase receipts.',
      sourceIds: ['equipment-grant', 'manual-grants']
    },
    {
      id: 'active-play', title: 'Active Play', who: 'Licensed homes; centres with a developmental licence',
      stage: 'One-time program support at the applicable licensing stage', what: 'Application amounts are $500 for family homes and $750 for group homes; centre amounts use a different formula.',
      applicationRoute: 'Application plus planning template to childcare@gov.sk.ca. Expenditure eligibility and receipts matter.',
      sourceIds: ['active-application', 'active-info']
    },
    {
      id: 'play-exploration', title: 'Play and Exploration', who: 'Eligible regulated homes/centres meeting the respective workshop conditions',
      stage: 'One-time support for the licensed learning program', what: 'Application amounts are $600 for family homes and $900 for group homes. A home provider supplies a Phase I certificate; centres have a distinct staff-training requirement.',
      applicationRoute: 'Application, plan and applicable workshop evidence to childcare@gov.sk.ca; retain receipts.',
      sourceIds: ['play-application', 'play-info']
    },
    {
      id: 'parent-fee-reduction', title: 'Parent Fee Reduction', who: 'Participating regulated facilities with eligible enrolled children',
      stage: 'Ongoing funded enrolment; home payments do not predate licensing', what: 'Funding reflects approved fees and eligible enrolment within licensed-space limits. Current guidance includes eligible kindergarten children and a primary-provider declaration where a child attends multiple facilities.',
      applicationRoute: 'Use the Ministry’s current enrolment/fee reporting arrangements. A universal public home claim form, portal fields and routine submission deadline were not verified; confirm these with the consultant.',
      sourceIds: ['parent-fee-info', 'parent-declaration', 'manual-grants']
    },
    {
      id: 'tuition', title: 'Tuition Reimbursement', who: 'Eligible home licensees and facility employees taking qualifying ECE courses',
      stage: 'After successful course completion', what: 'Reimbursement addresses eligible tuition and required books, subject to other funding and program conditions. The current form identifies a ceiling of $1,500 per course.',
      applicationRoute: 'Official form, receipts and transcript to childcare@gov.sk.ca within the form’s one-year submission period.',
      sourceIds: ['tuition-grant']
    },
    {
      id: 'professional-development', title: 'Professional Development', who: 'Eligible regulated-home and centre participants in listed opportunities',
      stage: 'After an eligible training event', what: 'The 2026–27 application distinguishes event fees, permitted travel and staffing stipends. Eligibility follows the current event list, not any training chosen by the applicant.',
      applicationRoute: 'Current reimbursement form to childcare@gov.sk.ca within two months; retain participation evidence.',
      sourceIds: ['pd-grant']
    },
    {
      id: 'inclusion', title: 'Individual Inclusion and Enhanced Accessibility', who: 'Eligible licensed facilities supporting a child with assessed support needs',
      stage: 'Child-specific support with Ministry assessment and review', what: 'Different support levels and conditions apply. These are not general facility grants or automatic awards based on a family’s application.',
      applicationRoute: 'Coordinate with an ELCC consultant, the family and relevant professionals. A complete current public application blank was not verified; do not invent its questions or ask AI to assess eligibility.',
      sourceIds: ['home-grants-page', 'manual-grants']
    }
  ],
  sources: [
    {id: 'regulations', title: 'The Child Care Regulations, 2015 — consolidation including SR55/2026', url: 'https://pubsaskdev.blob.core.windows.net/pubsask-prod/82271/C7-31r1.pdf'},
    {id: 'act', title: 'The Child Care Act, 2014 — current published consolidation', url: 'https://pubsaskdev.blob.core.windows.net/pubsask-prod/82267/C7-31.pdf'},
    {id: 'manual-facilities', title: 'Licensee Manual: standards for facilities, including sections 34–40', url: publication(76930, 150054)},
    {id: 'manual-homes', title: 'Licensee Manual: home standards, including 2026 revisions', url: publication(76930, 150056)},
    {id: 'manual-centres', title: 'Licensee Manual: centre standards', url: publication(76930, 150055)},
    {id: 'manual-grants', title: 'Licensee Manual: grant rules and policy', url: publication(76930, 150058)},
    {id: 'manual-appendices', title: 'Licensee Manual: operating templates and policy appendices', url: publication(76930, 150060)},
    {id: 'home-operations-framework', title: 'Home Operations Policy Framework — April 2026, manual PDF pages 83–93', url: `${publication(76930, 150060)}#page=83`},
    {id: 'attendance-sample', title: 'Sample Monthly Child Care Attendance Form — manual PDF pages 58–62', url: `${publication(76930, 150060)}#page=58`},
    {id: 'attendance-info', title: 'Monthly Attendance Records for Regulated Child Care Facilities', url: publication(127851, 152721)},
    {id: 'monitoring', title: 'Differential Monitoring for Regulated Child Care Facilities', url: publication(127848, 152717)},
    {id: 'children-forms', title: 'Official catalogue: Forms for Children’s Files', url: 'https://publications.saskatchewan.ca/#/categories/718'},
    {id: 'service-agreement', title: 'Agreement for Child Care Services — current download, EY07/2021', url: publication(70075, 87856)},
    {id: 'parent-declaration', title: 'Child Care Enrolment Parent Declaration — current download', url: publication(128981, 154766)},
    {id: 'emergency-card', title: 'Child’s Emergency Information', url: publication(70076, 87857)},
    {id: 'excursion-consent', title: 'Excursion and Transportation Consent', url: publication(70081, 87865)},
    {id: 'special-excursion', title: 'Special Excursion Consent', url: publication(70089, 87876)},
    {id: 'medication-form', title: 'Medication Authorization and Record', url: publication(70085, 87871)},
    {id: 'incident-report', title: 'Injuries / Unusual Occurrence Report', url: publication(70084, 87870)},
    {id: 'change-information', title: 'Change of Information — home, September 2026', url: publication(69605, 97095)},
    {id: 'expansion-form', title: 'Expansion Assessment Questionnaire — September 2026', url: publication(129928, 157353)},
    {id: 'group-update', title: 'Group Family Child Care Home Providers — September 2026', url: publication(129930, 157364)},
    {id: 'menu-form', title: 'Menu Planning Form for Child Care Facilities', url: publication(101043, 111639)},
    {id: 'menu-info', title: 'Menu Requirements Backgrounder', url: publication(101044, 111640)},
    {id: 'home-fees', title: 'Setting Full-Time Monthly and Daily Fee Schedules: New Homes — April 2026', url: publication(127280, 150047)},
    {id: 'parent-fee-info', title: 'Parent Fee Reduction Grant Information Sheet — April 2026 / July changes', url: publication(115285, 130497)},
    {id: 'fire-grant', title: 'Fire, Health and Safety application — current download, EY10/2022', url: publication(75887, 84855)},
    {id: 'startup-grant', title: 'Home Start-Up application — current download, EY06/2024', url: publication(113704, 127921)},
    {id: 'nutrition-grant', title: 'Nutrition application — current download, EY06/2021', url: publication(69612, 77368)},
    {id: 'equipment-grant', title: 'Equipment and Program application — current download, EY06/2021', url: publication(75896, 84863)},
    {id: 'active-application', title: 'Active Play application — EY12/2025', url: publication(127893, 153085)},
    {id: 'active-plan', title: 'Active Play planning template', url: publication(128037, 153257)},
    {id: 'active-info', title: 'Active Play eligibility and expenditure guidance', url: publication(127892, 153084)},
    {id: 'play-application', title: 'Play and Exploration application — EY12/2025', url: publication(127883, 153076)},
    {id: 'play-plan', title: 'Play and Exploration planning template', url: publication(127890, 153082)},
    {id: 'play-info', title: 'Play and Exploration eligibility and expenditure guidance', url: publication(127884, 153077)},
    {id: 'tuition-grant', title: 'Tuition Reimbursement application — EY02/2026', url: publication(75740, 87878)},
    {id: 'pd-grant', title: 'Professional Development reimbursement application — 2026–27', url: publication(74953, 83852)},
    {id: 'home-grants-page', title: 'Government of Saskatchewan: grants for regulated family child care homes', url: 'https://www.saskatchewan.ca/business/entrepreneurs-start-or-exit-a-business/start-a-business/managing-a-child-care-business/start-a-licensed-family-child-care-home/grants-for-regulated-family-child-care-homes'},
    {id: 'centre-checklist', title: 'Official centre opening checklist', url: 'https://pubsaskdev.blob.core.windows.net/pubsask-prod/146785/Opening%252Ba%252BRegulated%252BChild%252BCare%252BCentre%252BChecklist%252B-%252BFinal.pdf'},
    {id: 'centre-process', title: 'Government of Saskatchewan: apply to start a regulated child care centre', url: 'https://www.saskatchewan.ca/business/entrepreneurs-start-or-exit-a-business/start-a-business/managing-a-child-care-business/start-a-regulated-child-care-centre/apply-to-start-a-regulated-child-care-centre'}
  ],
  limits: [
    'This selected inventory is research for an independent proposal. It is not a complete compliance checklist, legal interpretation, grant entitlement calculation or authorized electronic filing service.',
    'A legal duty, Ministry policy, sample template and grant condition are different things. The source and applicable facility type must stay visible.',
    'The published Act and Regulations PDFs identify themselves as convenience consolidations. Consult the official enactments and responsible Ministry for interpretation or a specific case.',
    'Current download does not mean every printed instruction has been updated. The home fee template conflicts with surrounding fundraising policy, and older grant forms must be read with current conditions.',
    'No authenticated Ministry enrolment portal was inspected. Public evidence did not establish a universal home funding-report schema, routine filing deadline or a complete inclusion application blank.',
    'Attendance retention, enrolled-child records and an unaccepted family application are different records. Withdrawing a search/application must not be presented as deleting legally required operating records.',
    'Official signatures, police checks, professional assessments, inspections and Ministry decisions must come from the responsible person or authority. AI may explain sources or help draft chosen text; it must not invent those records.'
  ]
};
