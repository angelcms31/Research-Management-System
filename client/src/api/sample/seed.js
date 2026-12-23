// Sample data for development only. It never reaches a production build (see api/transport.js).
import { KINDS, TYPES, metaOf } from '../../../../shared/schema.js';
import { makeControlNo, makeEmail } from '../../../../shared/letter.js';
import { splitKeywords, uniqueKeywords } from '../../../../shared/text.js';
import facultySamples from './samples/faculty.js';
import employeeSamples from './samples/employee.js';
import studentSamples from './samples/student.js';
import presentedSamples from './samples/presented.js';
import journalSamples from './samples/journals.js';

// title → [keywords, abstract of 250–300 words]. A title that is not here keeps the short placeholder below (npm run check lists them).
export const SAMPLES = { ...facultySamples, ...employeeSamples, ...studentSamples, ...presentedSamples, ...journalSamples };

const a = (arr) => arr.map((x) => ({ ...x, active: true }));

export const SEED_VERSION = 8; // 8: full sample abstracts, more keywords, saved keyword library. 7: single "uploaded" status, honorifics, emails/abstracts/keywords, control numbers, delegations, legacy course

export function makeSeed() {
  const now = Date.now();
  const hoursAgo = (h) => new Date(now - h * 3600e3).toISOString();

  // Official PLM colleges and programs — source: https://www.schoolfinderph.com/blog/pamantasan-lungsod-maynila-courses-offered
  // (college abbreviations and program codes are ours; names are as listed at the source).
  const colleges = a([
    { id: 'ca', abbr: 'CA', name: 'College of Accountancy' },
    { id: 'casbe', abbr: 'CASBE', name: 'College of Architecture and Sustainable Built Environments' },
    { id: 'cba', abbr: 'CBA', name: 'College of Business Administration' },
    { id: 'ced', abbr: 'CED', name: 'College of Education' },
    { id: 'ce', abbr: 'CE', name: 'College of Engineering' },
    { id: 'chass', abbr: 'CHASS', name: 'College of Humanities, Arts and Social Sciences' },
    { id: 'cistm', abbr: 'CISTM', name: 'College of Information Systems and Technology Management' },
    { id: 'cl', abbr: 'CL', name: 'College of Law' },
    { id: 'cm', abbr: 'CM', name: 'College of Medicine' },
    { id: 'cn', abbr: 'CN', name: 'College of Nursing' },
    { id: 'cpt', abbr: 'CPT', name: 'College of Physical Therapy' },
    { id: 'cpa', abbr: 'CPA', name: 'College of Public Administration' },
    { id: 'cs', abbr: 'CS', name: 'College of Science' },
    { id: 'cthm', abbr: 'CTHM', name: 'College of Tourism and Hospitality Management' },
    { id: 'gsl', abbr: 'GSL', name: 'Graduate School of Law' },
  ]);
  // A legacy, deactivated course that still owns sample papers, so the Courses screen (merge / split) has something to show.
  colleges.push({ id: 'cit', abbr: 'CIT', name: 'College of Industrial Technology (legacy)', active: false });
  const courses = a([
    ['ca', [['bsa', 'BSA', 'BS Accountancy']]],
    ['casbe', [['bsarch', 'BSARCH', 'BS Architecture']]],
    ['cba', [
      ['bsba-be', 'BSBA-BE', 'BSBA major in Business Economics'], ['bsba-fm', 'BSBA-FM', 'BSBA major in Financial Management'],
      ['bsba-hrm', 'BSBA-HRM', 'BSBA major in Human Resource Management'], ['bsba-mkt', 'BSBA-MKT', 'BSBA major in Marketing Management'],
      ['bsba-om', 'BSBA-OM', 'BSBA major in Operations Management'], ['bsent', 'BSENT', 'BS Entrepreneurship'],
      ['bsrem', 'BSREM', 'BS Real Estate Management'], ['dba', 'DBA', 'Doctor in Business Administration'], ['mba', 'MBA', 'Master in Business Administration'],
    ]],
    ['ced', [
      ['beced', 'BECED', 'Bachelor of Early Childhood Education'], ['beed', 'BEED', 'Bachelor of Elementary Education'],
      ['bped', 'BPED', 'Bachelor of Physical Education'],
      ['bsed', 'BSED', 'Bachelor of Secondary Education (majors in English, Filipino, Mathematics, Sciences, Social Studies)'],
      ['bsned', 'BSNED', 'Bachelor of Special Needs Education (Generalist)'],
      ['edd', 'EDD', 'Doctor of Education (major in Educational Management and Leadership)'],
      ['masped', 'MASPED', 'MA in Special Education (specialization in Developmental Delays, non-thesis)'],
      ['maed', 'MAED', 'MA in Education (majors in Biological Science, Chemistry, Educational Management and Leadership, Physics, Social Sciences)'],
      ['msmathed', 'MSMATHED', 'MS in Mathematics Education'],
    ]],
    ['ce', [
      ['bsche', 'BSCHE', 'BS Chemical Engineering'], ['bsce', 'BSCE', 'BS Civil Engineering'],
      ['bsce-cm', 'BSCE-CM', 'BS Civil Engineering (specialization in Construction Management)'],
      ['bsce-se', 'BSCE-SE', 'BS Civil Engineering (specialization in Structural Engineering)'],
      ['bscpe', 'BSCPE', 'BS Computer Engineering'], ['bsee', 'BSEE', 'BS Electrical Engineering'], ['bsece', 'BSECE', 'BS Electronics Engineering'],
      ['bsmfge', 'BSMFGE', 'BS Manufacturing Engineering'], ['bsme', 'BSME', 'BS Mechanical Engineering'],
    ]],
    ['chass', [
      ['bacomm', 'BACOMM', 'BA Communication'], ['bacomm-pr', 'BACOMM-PR', 'BA Communication (specialization in Public Relations)'],
      ['bmus', 'BMUS', 'Bachelor of Music in Music Performance'], ['bssw', 'BSSW', 'BS Social Work'],
      ['macomm', 'MACOMM', 'MA in Communication'], ['msw', 'MSW', 'Master of Social Work'],
    ]],
    ['cistm', [['bscs', 'BSCS', 'BS Computer Science'], ['bsit', 'BSIT', 'BS Information Technology']]],
    ['cl', [['jd', 'JD', 'Juris Doctor']]],
    ['cm', [['md', 'MD', 'Doctor of Medicine'], ['emed', 'EMED', 'Enhanced Medicine Program (eMED)'], ['mph', 'MPH', 'Master of Public Health']]],
    ['cn', [['bsn', 'BSN', 'BS Nursing'], ['man', 'MAN', 'Master of Arts in Nursing']]],
    ['cpt', [['bspt', 'BSPT', 'BS Physical Therapy'], ['mpt', 'MPT', 'Master of Physical Therapy'], ['mspt', 'MSPT', 'Master of Science in Physical Therapy']]],
    ['cpa', [['bpa', 'BPA', 'Bachelor of Public Administration'], ['dpa', 'DPA', 'Doctor of Public Administration'], ['mpa', 'MPA', 'Master of Public Administration']]],
    ['cs', [
      ['bsbio', 'BSBIO', 'BS Biology'], ['bsbio-cmb', 'BSBIO-CMB', 'BS Biology (major in Cell and Molecular Biology)'],
      ['bsbio-eco', 'BSBIO-ECO', 'BS Biology (major in Ecology)'], ['bsbio-mb', 'BSBIO-MB', 'BS Biology (major in Medical Biology)'],
      ['bschem', 'BSCHEM', 'BS Chemistry'], ['bsmath', 'BSMATH', 'BS Mathematics'], ['bspsych', 'BSPSYCH', 'BS Psychology'],
      ['mapsych-cp', 'MAPSYCH-CP', 'MA Psychology (specialization in Clinical Psychology)'],
    ]],
    ['cthm', [['bshm', 'BSHM', 'BS Hospitality Management'], ['bstm', 'BSTM', 'BS Tourism Management']]],
    ['gsl', [['llm', 'LLM', 'Master of Laws']]],
    ['cit', [['bsind', 'BSIND', 'BS Industrial Technology (legacy)']]],
  ].flatMap(([college, list]) => list.map(([id, code, name]) => ({ id, code, name, college }))));
  const offices = a([
    { id: 'acct', code: 'ACCT', name: 'Accounting Office', category: 'Administrative', college: null },
    { id: 'reg', code: 'REG', name: "Registrar's Office", category: 'Administrative', college: null },
    { id: 'hr', code: 'HR', name: 'Human Resources Office', category: 'Administrative', college: null },
    { id: 'lib', code: 'LIB', name: 'University Library', category: 'Academic Support', college: null },
    { id: 'ro', code: 'RO', name: 'Research Office', category: 'Academic Support', college: null },
    { id: 'maint', code: 'MAINT', name: 'Buildings and Grounds', category: 'Maintenance', college: null },
    { id: 'sec', code: 'SEC', name: 'Security Office', category: 'Security', college: null },
    { id: 'ce-dean', code: 'CEDEAN', name: "CE Dean's Office", category: 'Administrative', college: 'ce' },
  ]);
  // Names in the source lists carry their honorific ("Dr. Maria Santos"); it becomes its own field so it can be edited per paper (Rev 3).
  const withHonorific = (list) => list.map((p) => { const m = /^(Dr|Prof|Atty|Engr|Mr|Ms|Mrs|Ar)\.\s+/.exec(p.name); return { ...p, honorific: m ? `${m[1]}.` : '', name: m ? p.name.slice(m[0].length) : p.name }; });
  const faculty = withHonorific(a([
    { id: 'f1', name: 'Dr. Maria Santos', college: 'ce', rank: 'Professor' },
    { id: 'f2', name: 'Dr. Jose Reyes', college: 'cs', rank: 'Professor' },
    { id: 'f3', name: 'Prof. Ana Garcia', college: 'chass', rank: 'Associate Professor' },
    { id: 'f4', name: 'Dr. Roberto Cruz', college: 'cba', rank: 'Professor' },
    { id: 'f5', name: 'Dr. Michael Lim', college: 'cistm', rank: 'Associate Professor' },
    { id: 'f6', name: 'Dr. Patricia Dela Cruz', college: 'ced', rank: 'Professor' },
    { id: 'f7', name: 'Atty. Ramon Flores', college: 'cl', rank: 'Assistant Professor' },
    { id: 'f8', name: 'Dr. Elena Bautista', college: 'cn', rank: 'Professor' },
    { id: 'f9', name: 'Dr. Juan Mendoza', college: 'ce', rank: 'Associate Professor' },
    { id: 'f10', name: 'Dr. Liza Villanueva', college: 'cs', rank: 'Associate Professor' },
    { id: 'f11', name: 'Prof. Carlos Ramos', college: 'cistm', rank: 'Assistant Professor' },
    { id: 'f12', name: 'Dr. Sunshine Tan', college: 'ced', rank: 'Professor' },
    { id: 'f13', name: 'Dr. Benito Aguilar', college: 'cn', rank: 'Associate Professor' },
    { id: 'f14', name: 'Prof. Diana Navarro', college: 'cba', rank: 'Assistant Professor' },
    { id: 'f15', name: 'Dr. Rosario Pineda', college: 'ced', rank: 'Associate Professor' },
    { id: 'f16', name: 'Prof. Gabriel Santiago', college: 'chass', rank: 'Assistant Professor' },
    { id: 'f17', name: 'Ar. Teresita Manalastas', college: 'casbe', rank: 'Professor' },
    { id: 'f18', name: 'Dr. Fernando Ilagan', college: 'ca', rank: 'Associate Professor' },
    { id: 'f19', name: 'Dr. Corazon Estrada', college: 'cm', rank: 'Professor' },
    { id: 'f20', name: 'Dr. Anton Salvador', college: 'cpt', rank: 'Associate Professor' },
    { id: 'f21', name: 'Dr. Marilou Cabrera', college: 'cpa', rank: 'Professor' },
    { id: 'f22', name: 'Prof. Jericho Valencia', college: 'cthm', rank: 'Assistant Professor' },
    { id: 'f23', name: 'Atty. Lourdes Macaraeg', college: 'gsl', rank: 'Associate Professor' },
    { id: 'f24', name: 'Dr. Ernesto Villar', college: 'cit', rank: 'Professor' },
    { id: 'f25', name: 'Prof. Leah Cordero', college: 'cit', rank: 'Assistant Professor' },
  ]));
  const S = (id, name, college, course) => ({ id, studentNo: `2021-${String(100 + +id.slice(1)).padStart(5, '0')}`, name, college, course, honorific: '' });
  const students = a([
    S('s1', 'Aira Valdez', 'cistm', 'bscs'), S('s2', 'Renz Aquino', 'cistm', 'bscs'), S('s3', 'Kyle Soriano', 'cistm', 'bscs'),
    S('s4', 'Marie Pascual', 'ced', 'bsed'), S('s5', 'Kristine Aguilar', 'ced', 'bsed'),
    S('s6', 'Jose Alvarado', 'chass', 'bacomm'), S('s7', 'Nina Cruz', 'chass', 'bacomm'), S('s8', 'Mark Ocampo', 'chass', 'bacomm'), S('s9', 'Sarah Gomez', 'chass', 'bacomm'),
    S('s10', 'Andrei Reyes', 'ce', 'bsee'), S('s11', 'Paolo Santos', 'ce', 'bsee'),
    S('s12', 'Diana Lopez', 'ca', 'bsa'), S('s13', 'Iris Navarro', 'ca', 'bsa'), S('s14', 'Roy Catalan', 'ca', 'bsa'),
    S('s15', 'Faith Santos', 'cs', 'bsbio'), S('s16', 'Marco Reyes', 'cs', 'bsbio'),
    S('s17', 'Hannah Villareal', 'cn', 'bsn'), S('s18', 'Lance Dizon', 'cn', 'bsn'),
    S('s19', 'Bea Fernandez', 'ced', 'bped'), S('s20', 'Carlo Mendoza', 'ce', 'bsce'),
    S('s21', 'Trisha Manalo', 'cistm', 'bsit'), S('s22', 'Gian Roque', 'cs', 'bschem'),
    S('s23', 'Pia Mercado', 'cit', 'bsind'), S('s24', 'Jomar Peña', 'cit', 'bsind'),
  ]);
  const E = (n, name, office, position) => ({ id: `e${n}`, employeeNo: `EMP-${String(n).padStart(4, '0')}`, name, office, position });
  const employees = withHonorific(a([
    E(1, 'Ms. Marites Dela Cruz', 'acct', 'Accountant III'), E(2, 'Mr. Eduardo Santos', 'sec', 'Security Supervisor'),
    E(3, 'Ms. Lourdes Bernardo', 'reg', 'Registrar Staff'), E(4, 'Mr. Ramil Pascual', 'maint', 'Maintenance Foreman'),
    E(5, 'Ms. Grace Ocampo', 'lib', 'Librarian II'), E(6, 'Mr. Dennis Villamor', 'hr', 'HR Officer'),
    E(7, 'Ms. Rhea Tolentino', 'ro', 'Research Assistant'), E(8, 'Mr. Arnel Castillo', 'sec', 'Security Guard'),
    E(9, 'Ms. Josefa Rivera', 'ce-dean', 'Administrative Aide'), E(10, 'Mr. Noel Garcia', 'maint', 'Utility Worker'),
  ]));
  const semesters = a([
    { id: 'sem1', name: '1st Semester', period: 'Aug – Dec' },
    { id: 'sem2', name: '2nd Semester', period: 'Jan – May' },
    { id: 'sem3', name: 'Summer', period: 'Jun – Jul' },
  ]);
  const academicYears = a(['2021-2022', '2022-2023', '2023-2024', '2024-2025', '2025-2026', '2026-2027'].map((l) => ({ id: l, label: l })));
  const indexing = a([
    { id: 'scopus', name: 'Scopus', color: '#C8A12A' },
    { id: 'wos', name: 'Web of Science', color: '#1F3A93' },
    { id: 'ched', name: 'CHED Accredited Journals', color: '#2E7D4F' },
    { id: 'pantas', name: 'Pantas', color: '#0E8A7D' },
    { id: 'others', name: 'Others', color: '#5C6B7A' },
  ]);
  const fundingAgencies = a([
    { id: 'fa-plm', name: 'PLM Research Office' }, { id: 'fa-dost', name: 'DOST-PCIEERD' },
    { id: 'fa-chedzrc', name: 'CHED-ZRC' }, { id: 'fa-chedphedf', name: 'CHED-PHEDF' },
    { id: 'fa-doe', name: 'DOE Philippines' }, { id: 'fa-doh', name: 'DOH Philippines' },
    { id: 'fa-dostpchrd', name: 'DOST-PCHRD' },
  ]);

  const users = [
    { id: 'u-admin', name: 'Research Office Admin', email: 'admin@plm.edu.ph', role: 'admin', status: 'active' },
    ...colleges.filter((c) => c.active !== false).map((c) => ({ id: `u-${c.id}`, name: `${c.abbr} Research Coordinator`, email: `${c.id}.research@plm.edu.ph`, role: 'coordinator', college: c.id, status: 'active' })), // one per college
    { id: 'u-faculty', name: 'Dr. Maria Santos', email: 'msantos@plm.edu.ph', role: 'faculty', personId: 'f1', status: 'active' },
    { id: 'u-student', name: 'Aira Valdez', email: 'avaldez@plm.edu.ph', role: 'student', personId: 's1', status: 'active' },
    { id: 'u-employee', name: 'Ms. Marites Dela Cruz', email: 'mdelacruz@plm.edu.ph', role: 'employee', personId: 'e1', status: 'active' },
    { id: 'u-faculty2', name: 'Dr. Jose Reyes', email: 'jreyes@plm.edu.ph', role: 'faculty', personId: 'f2', status: 'active' },
    { id: 'u-student2', name: 'Andrei Reyes', email: 'areyes@plm.edu.ph', role: 'student', personId: 's10', status: 'active' },
    { id: 'u-employee2', name: 'Mr. Eduardo Santos', email: 'esantos@plm.edu.ph', role: 'employee', personId: 'e2', status: 'active' },
    { id: 'u-audit', name: 'Auditor Account', email: 'audit@plm.edu.ph', role: 'auditor', status: 'active' },
    { id: 'u-staff', name: 'Research Office Staff', email: 'staff@plm.edu.ph', role: 'auditor', status: 'active' }, // has an active admin delegation in the sample data
    { id: 'u-former', name: 'Dr. Former Faculty', email: 'former.faculty@plm.edu.ph', role: 'faculty', personId: 'f16', status: 'inactive' },
  ].map((u) => ({ college: null, personId: null, lastLogin: null, ...u }));

  // ── Research records ────────────────────────────────────────────────────────
  // [title, authors, academicYear, semester, fundingAgency|null, extras]
  const FR = [
    ['Water Quality Assessment of the Pasig River Tributaries in Manila', ['f2', 'f10'], '2021-2022', 'sem1', null],
    ['Employee Engagement and Productivity in Philippine Local Government Units', ['f4'], '2021-2022', 'sem2', null],
    ['Teacher Readiness for Blended Learning in Manila Public Schools', ['f6'], '2021-2022', 'sem2', 'fa-plm'],
    ['Community-Based Disaster Risk Reduction Practices in Urban Poor Areas', ['f1'], '2022-2023', 'sem1', 'fa-dost'],
    ['Representation of Filipino Identity in Contemporary Television Dramas', ['f3', 'f16'], '2022-2023', 'sem2', null],
    ['Nurse Staffing Levels and Patient Outcomes in Metro Manila Hospitals', ['f8'], '2022-2023', 'sem1', 'fa-doh'],
    ['Drone-Assisted Structural Inspection of Heritage Buildings in Intramuros', ['f9', 'f1'], '2022-2023', 'sem2', 'fa-plm'],
    ['Impact of COVID-19 on Small and Medium Enterprises in Manila', ['f4'], '2023-2024', 'sem2', null],
    ['Semantic Analysis of Indigenous Filipino Literature in Contemporary Context', ['f3'], '2023-2024', 'sem1', null],
    ['Physical Fitness Levels of Senior High School Students After Remote Learning', ['f15'], '2023-2024', 'sem1', null],
    ['Bioactive Compounds in Philippine Seaweed Extracts for Wound Healing', ['f2', 'f10'], '2023-2024', 'sem2', 'fa-chedzrc'],
    ['Development of AI-Based Flood Prediction System for Metro Manila', ['f1', 'f9'], '2024-2025', 'sem1', 'fa-dost'],
    ['Machine Learning Applications in Philippine K-12 Assessment', ['f5', 'f11'], '2024-2025', 'sem1', null],
    ['Phytochemical Properties of Selected Philippine Medicinal Herbs', ['f2', 'f10'], '2024-2025', 'sem1', 'fa-chedzrc'],
    ['Effectiveness of Problem-Based Learning in Nursing Education', ['f8', 'f13'], '2024-2025', 'sem1', null],
    ['Renewable Energy Integration in Urban Philippine Communities', ['f1', 'f9'], '2024-2025', 'sem2', 'fa-doe'],
    ['Legal Framework for AI Regulation in the Philippines', ['f7'], '2024-2025', 'sem1', null],
    ['Mental Health Outcomes of Urban Youth in Post-Pandemic Manila', ['f8'], '2024-2025', 'sem2', 'fa-doh'],
    ['Smart Waste Management Systems for Philippine Local Government Units', ['f9'], '2024-2025', 'sem1', null],
    ['Large Language Models for Filipino Legal Document Summarization', ['f5', 'f7'], '2025-2026', 'sem1', 'fa-plm'],
    ['Microplastic Contamination in Manila Bay Sediments', ['f2'], '2025-2026', 'sem1', 'fa-dost'],
    ['Digital Payment Adoption Among Public Market Vendors in Manila', ['f14', 'f4'], '2025-2026', 'sem1', null, { hours: 30 }],
    ['Solar-Powered Microgrid Design for Barangay Evacuation Centers', ['f1', 'f9'], '2025-2026', 'sem1', 'fa-doe', { hours: 2 }],
    ['Flood Early-Warning Sensor Network Calibration for the Marikina River Basin', ['f1', 'f9'], '2025-2026', 'sem2', null, { hours: 100 }],
    // one sample per college that would otherwise have no faculty research
    ['Passive Cooling Strategies for Mid-Rise Residential Buildings in Metro Manila', ['f17'], '2024-2025', 'sem1', null],
    ['Audit Quality and Financial Reporting Compliance Among Philippine SMEs', ['f18'], '2024-2025', 'sem2', null],
    ['Prevalence of Hypertension Among Urban Poor Communities in Manila', ['f19'], '2024-2025', 'sem1', 'fa-doh'],
    ['Rehabilitation Outcomes After Stroke in Community-Based Physical Therapy Programs', ['f20'], '2025-2026', 'sem1', null],
    ['Citizen Participation in Barangay Budgeting Processes in Manila', ['f21'], '2024-2025', 'sem2', null],
    ['Heritage Tourism Potential of Intramuros as a Culinary Destination', ['f22'], '2025-2026', 'sem1', 'fa-plm'],
    ['Judicial Delay and Access to Justice in Philippine Trial Courts', ['f23'], '2025-2026', 'sem1', null],
  ];
  const ER = [
    ['Digital Records Management Practices in the University Accounting Office', ['e1'], 'acct', '2024-2025', 'sem1', null],
    ['Campus Security Incident Reporting: Gaps and Improvements', ['e2', 'e8'], 'sec', '2024-2025', 'sem1', null],
    ['Workload and Work-Life Balance Among Registrar Staff', ['e3'], 'reg', '2023-2024', 'sem2', null],
    ['Waste Segregation Compliance in PLM Buildings and Grounds', ['e4', 'e10'], 'maint', '2024-2025', 'sem2', 'fa-plm'],
    ['Library Services Satisfaction Survey Among Faculty and Students', ['e5'], 'lib', '2025-2026', 'sem1', null],
    ['Research Support Needs of Junior Faculty: A Needs Assessment', ['e7', 'e6'], 'ro', '2025-2026', 'sem1', 'fa-plm'],
    ['Telework Adoption in University Administrative Offices', ['e6'], 'hr', '2022-2023', 'sem2', null],
    ['Energy Use Behavior of Non-Teaching Personnel in the Engineering Building', ['e9'], 'ce-dean', '2025-2026', 'sem1', null],
    ['Accounting Controls for Research Grant Disbursement', ['e1', 'e7'], 'acct', '2025-2026', 'sem1', 'fa-dost', { hours: 5 }],
    ['Night-Shift Guard Fatigue and Incident Response', ['e2'], 'sec', '2025-2026', 'sem1', null],
  ];
  const PP = [
    ['Towards a Smart Water Management System for Philippine Urban Areas', ['f1'], '2024-2025', 'sem1', 'fa-plm', 'International Conference on Information Technology and Engineering Innovation Systems (ICTEIS)', 'Manila, Philippines', '2024-11-15'],
    ['Natural Language Processing for Filipino Code-Switched Text', ['f5'], '2024-2025', 'sem1', 'fa-chedphedf', 'ACL 2024: Annual Meeting of the Association for Computational Linguistics', 'Bangkok, Thailand', '2024-08-11'],
    ['The Legal Status of Digital Assets Under Philippine Property Law', ['f7'], '2024-2025', 'sem1', null, 'Asia Law and Society Annual Conference', 'Singapore', '2024-09-25'],
    ['Effectiveness of High-Intensity Interval Training on Metabolic Syndrome Risk Reduction', ['f15'], '2024-2025', 'sem1', null, 'ASEAN Sports Science Conference', 'Kuala Lumpur, Malaysia', '2024-10-05'],
    ['Digital Literacy Interventions for Senior Citizens in Urban Communities', ['f6'], '2023-2024', 'sem2', null, 'International Conference on ICT for Education', 'Cebu City, Philippines', '2024-03-12'],
    ['Bacteriostatic Properties of Lagundi (Vitex negundo) Against Clinical Isolates', ['f2'], '2024-2025', 'sem1', null, '13th National Convention on Statistics', 'Pasig City, Philippines', '2024-10-01'],
    ['Sentiment Analysis of Tagalog Tweets During Typhoon Events', ['f11'], '2022-2023', 'sem2', null, 'Philippine Computing Science Congress', 'Davao City, Philippines', '2023-03-23'],
    ['Adaptive Reuse of Heritage Structures for Public Libraries', ['f9'], '2023-2024', 'sem1', 'fa-plm', 'International Conference on Heritage and Built Environment', 'Kyoto, Japan', '2023-11-08'],
    ['Financial Inclusion Through Mobile Wallets: Evidence from Manila', ['f14'], '2024-2025', 'sem2', null, 'Asian Finance Association Conference', 'Seoul, South Korea', '2025-02-27'],
    ["Teachers' Experiences with AI Writing Assistants", ['f6'], '2025-2026', 'sem1', 'fa-chedphedf', 'Asia-Pacific Conference on Education', 'Hanoi, Vietnam', '2025-09-18'],
    ['Hospital Readiness for Heat-Related Illnesses', ['f8'], '2025-2026', 'sem1', 'fa-doh', 'ASEAN Public Health Forum', 'Jakarta, Indonesia', '2025-10-02', { hours: 52 }],
    ['Biosurveillance of Antimicrobial Resistance in Urban Waterways', ['f10'], '2025-2026', 'sem1', null, 'National Science and Technology Week Symposium', 'Quezon City, Philippines', '2025-11-21'],
    ['Early-Stage Detection of Mango Leaf Disease Using Edge Devices', ['f5', 'f11'], '2025-2026', 'sem2', 'fa-plm', 'IEEE Region 10 Symposium', 'Bangkok, Thailand', '2026-03-14'],
  ];
  const PJ = [
    ['Convolutional Neural Networks for Real-Time Flood Level Estimation in Philippine River Systems', ['f1', 'f9'], '2024-2025', 'sem1', 'Applied Sciences', '2076-3417', '14', 2024, '10.3390/app14010001', 'scopus'],
    ['Adaptive Learning System Using Collaborative Filtering for Philippine Higher Education', ['f5', 'f11'], '2024-2025', 'sem1', 'Computers & Education', '0360-1315', '198', 2024, '10.1016/j.compedu.2024.104978', 'scopus'],
    ['Anti-Inflammatory Properties of Vitex negundo Extracts Against LPS-Induced Inflammation', ['f2', 'f10'], '2023-2024', 'sem2', 'Journal of Ethnopharmacology', '0378-8741', '321', 2024, '10.1016/j.jep.2023.117456', 'wos'],
    ['Factors Affecting Research Productivity Among Filipino Faculty in Urban Universities', ['f12'], '2024-2025', 'sem1', 'Asia Pacific Education Review', '1598-1037', '25', 2024, '10.1007/s12564-024-09888-x', 'scopus'],
    ['Resilience Strategies of MSMEs in Post-Pandemic Philippines: A Grounded Theory Approach', ['f4', 'f14'], '2023-2024', 'sem2', 'Journal of Entrepreneurship in Emerging Economies', '2053-4604', '16', 2024, '10.1108/JEEE-07-2023-0189', 'scopus'],
    ["Nurses' Burnout and Turnover Intention During COVID-19: A Philippine Hospital Study", ['f8'], '2024-2025', 'sem1', 'Journal of Nursing Management', '0966-0429', '32', 2024, '10.1111/jonm.13956', 'wos'],
    ['Mother Tongue-Based Multilingual Education: Outcomes in Early Grades in Luzon', ['f6'], '2023-2024', 'sem2', 'International Journal of Bilingual Education and Bilingualism', '1367-0050', '27', 2024, '10.1080/13670050.2024.2290345', 'ched'],
    ['Decolonization Narratives in 21st-Century Filipino Graphic Novels', ['f3'], '2024-2025', 'sem1', 'Philippine Journal of Linguistics', '0048-3796', '54', 2024, '10.55944/pjl.54.2024.01', 'others'],
    ['Antioxidant Activity of Philippine Seaweed Extracts', ['f2', 'f10'], '2024-2025', 'sem2', 'Marine Drugs', '1660-3397', '22', 2025, '10.3390/md22010045', 'scopus'],
    ['UAV Photogrammetry for Condition Assessment of Heritage Structures', ['f1', 'f9'], '2024-2025', 'sem2', 'Journal of Cultural Heritage', '1296-2074', '65', 2025, '10.1016/j.culher.2024.11.003', 'wos'],
    ['Code-Switching Detection in Filipino Social Media Text', ['f5'], '2025-2026', 'sem1', 'Language Resources and Evaluation', '1574-020X', '59', 2025, '10.1007/s10579-025-09801-2', 'scopus'],
    ['Interprofessional Simulation Training in Philippine Nursing Schools', ['f8', 'f13'], '2025-2026', 'sem1', 'Nurse Education Today', '0260-6917', '147', 2025, '10.1016/j.nedt.2025.106301', 'scopus', { hours: 75 }],
    ['Digital Entrepreneurship Among Filipino Youth', ['f4'], '2022-2023', 'sem1', 'Philippine Management Review', '0117-3783', '30', 2022, '', 'ched'],
    ['Regulating Algorithmic Decision-Making: A Philippine Perspective', ['f7'], '2023-2024', 'sem1', 'Ateneo Law Journal', '0117-2318', '68', 2023, '', 'pantas'],
    ['Exercise Adherence Among Urban Adults: A Scoping Review', ['f15'], '2023-2024', 'sem2', 'Asian Journal of Sports Medicine', '2008-000X', '14', 2023, '10.5812/asjsm-132217', 'others'],
  ];
  const SR = [
    ['Automated Plant Disease Detection Using Convolutional Neural Networks', ['s1', 's2', 's3'], '2024-2025', 'sem1'],
    ['Effectiveness of Peer Tutoring on Mathematics Performance of Grade 7 Students', ['s4', 's5'], '2024-2025', 'sem1'],
    ['Effects of Social Media Usage on Academic Motivation Among PLM Freshmen', ['s6', 's7', 's8', 's9'], '2024-2025', 'sem1'],
    ['Cost-Benefit Analysis of Solar Panel Installation in PLM Campus Facilities', ['s10', 's11'], '2023-2024', 'sem2'],
    ['Financial Literacy Among Senior High School Students in Manila Public Schools', ['s12', 's13', 's14'], '2024-2025', 'sem1'],
    ['Antimicrobial Activity of Coconut Shell Biochar Extract on Selected Pathogens', ['s15', 's16'], '2024-2025', 'sem1'],
    ["Nurses' Perceptions of Telehealth Among Barangay Health Workers", ['s17', 's18'], '2025-2026', 'sem1'],
    ['Chatbot-Based Enrollment Assistant for PLM Students', ['s1', 's21'], '2025-2026', 'sem1', { hours: 27 }],
    ['Lifestyle Factors and Cardiorespiratory Fitness of PLM Student-Athletes', ['s19'], '2025-2026', 'sem1'],
    ['Structural Health Monitoring of Pedestrian Footbridges Using Low-Cost Sensors', ['s20', 's10'], '2025-2026', 'sem1'],
    ['Rapid Detection of Heavy Metals in Tap Water Using Colorimetric Assays', ['s22'], '2022-2023', 'sem2'],
    ['Parasocial Relationships and Brand Loyalty Among Gen Z Consumers', ['s14'], '2022-2023', 'sem1'],
    ['Language Attitudes Toward Filipino Among Senior High School Students', ['s6', 's7'], '2021-2022', 'sem2'],
    ['Smart Parking Management System for PLM Campus', ['s2', 's21'], '2023-2024', 'sem1'],
  ];


  // Student and employee Presented Papers / Published Journals (shared types, per-record author kind)
  // [title, authors, ay, sem, funding, event, venue, date, extras]
  const SPP = [
    ['Plant Disease Detection on Low-Cost Mobile Devices', ['s1', 's2'], '2024-2025', 'sem2', null, 'Philippine Student Computing Symposium', 'Quezon City, Philippines', '2025-03-08'],
    ['Chatbot Design for University Enrollment Queries', ['s1', 's21'], '2025-2026', 'sem1', 'fa-plm', 'ASEAN Student Research Forum', 'Bangkok, Thailand', '2025-10-24'],
    ['Gamified Learning of Algorithms for Senior High School', ['s1'], '2025-2026', 'sem2', null, 'National Youth Innovation Summit', 'Cebu City, Philippines', '2026-02-14', { hours: 20 }],
    ['Low-Cost Strain Sensors for Footbridge Monitoring', ['s10', 's20'], '2025-2026', 'sem1', 'fa-plm', 'Engineering Students Congress', 'Manila, Philippines', '2025-11-07'],
    ['Solar Roof Feasibility for Public Schools', ['s10', 's11'], '2023-2024', 'sem2', null, 'Philippine Renewable Energy Student Conference', 'Iloilo City, Philippines', '2024-04-19'],
    ['Microgrid Load Forecasting with Simple Regression Models', ['s10'], '2025-2026', 'sem2', null, 'IEEE Student Branch Congress', 'Taipei, Taiwan', '2026-03-28', { hours: 8 }],
    ['Social Media Use and Study Habits Among College Freshmen', ['s6', 's7'], '2024-2025', 'sem1', null, 'Asian Communication Students Forum', 'Singapore', '2024-11-02'],
    ['Biochar Filters for Household Water Treatment', ['s15', 's16'], '2024-2025', 'sem1', 'fa-dostpchrd', 'National Science Students Congress', 'Baguio City, Philippines', '2024-12-05'],
  ];
  // [title, authors, ay, sem, journal, issn, volume, year, doi, indexing, extras]
  const SPJ = [
    ['Comparing Lightweight CNN Models for Leaf Disease Classification', ['s1', 's2'], '2025-2026', 'sem1', 'Philippine Journal of Science and Computing', '0031-7683', '154', 2025, '', 'ched'],
    ['Student Perceptions of AI Chatbots in University Services', ['s1'], '2025-2026', 'sem2', 'Journal of Educational Technology Research', '1738-6284', '12', 2026, '10.1000/jetr.2026.12.3', 'others', { hours: 60 }],
    ['Low-Cost Sensor Networks for Pedestrian Bridge Monitoring', ['s10', 's20'], '2025-2026', 'sem2', 'Philippine Engineering Journal', '0115-6179', '46', 2026, '', 'ched', { hours: 90 }],
    ['Peer Tutoring and Math Anxiety in Grade 7', ['s4', 's5'], '2024-2025', 'sem2', 'Education Research Journal of the Philippines', '1908-3429', '9', 2025, '', 'ched'],
    ['Coconut Shell Biochar as an Antimicrobial Agent', ['s15', 's16'], '2024-2025', 'sem2', 'Philippine Journal of Biological Sciences', '1655-4421', '28', 2025, '', 'pantas'],
  ];
  // [title, authors, office, ay, sem, funding, event, venue, date, extras]
  const EPP = [
    ['Paperless Accounting Workflows in State Universities', ['e1'], 'acct', '2024-2025', 'sem2', null, 'National Public Finance Conference', 'Pasay City, Philippines', '2025-03-20'],
    ['Internal Controls for Research Grant Disbursement', ['e1', 'e7'], 'acct', '2025-2026', 'sem1', 'fa-plm', 'Philippine Institute of Accountants Convention', 'Cebu City, Philippines', '2025-11-13'],
    ['Digitizing Employee Service Records', ['e1'], 'acct', '2025-2026', 'sem2', null, 'Government Records Management Forum', 'Davao City, Philippines', '2026-02-27', { hours: 14 }],
    ['Incident Reporting Practices of University Guards', ['e2', 'e8'], 'sec', '2024-2025', 'sem1', null, 'National Campus Security Summit', 'Pasig City, Philippines', '2024-10-18'],
    ['Visitor Management Systems for Open Campuses', ['e2'], 'sec', '2025-2026', 'sem1', null, 'ASEAN Safety and Security Conference', 'Kuala Lumpur, Malaysia', '2025-10-09', { hours: 70 }],
    ['Emergency Evacuation Drills Compliance in Campus Buildings', ['e2', 'e4'], 'sec', '2025-2026', 'sem2', null, 'Disaster Preparedness Expo', 'Manila, Philippines', '2026-03-05', { hours: 11 }],
    ['Open Access Services for Faculty Researchers', ['e5'], 'lib', '2025-2026', 'sem1', 'fa-chedphedf', 'Philippine Librarians Congress', 'Tagaytay City, Philippines', '2025-09-30'],
    ['Waste Segregation Compliance in Campus Buildings', ['e4', 'e10'], 'maint', '2024-2025', 'sem2', null, 'Environmental Management Forum', 'Manila, Philippines', '2025-04-08'],
  ];
  // [title, authors, office, ay, sem, journal, issn, volume, year, doi, indexing, extras]
  const EPJ = [
    ['Records Digitization and Audit Readiness in Public Universities', ['e1'], 'acct', '2025-2026', 'sem1', 'Philippine Journal of Public Administration', '0031-7675', '69', 2025, '', 'ched', { hours: 45 }],
    ['Campus Security Perceptions Among Students and Staff', ['e2', 'e8'], 'sec', '2024-2025', 'sem2', 'Journal of Safety and Security Studies', '1550-7394', '11', 2025, '10.1000/jsss.2025.11.2', 'others'],
    ['Information Literacy Support for Early-Career Researchers', ['e5', 'e7'], 'lib', '2025-2026', 'sem1', 'Journal of Philippine Librarianship', '0115-9251', '44', 2025, '', 'ched'],
  ];

  const dateFor = (ay, sem, n) => {
    const [y1, y2] = ay.split('-').map(Number);
    const d = sem === 'sem1' ? new Date(Date.UTC(y1, 8 + (n % 3), 3 + ((n * 5) % 22), 9))
      : sem === 'sem2' ? new Date(Date.UTC(y2, 1 + (n % 3), 3 + ((n * 5) % 22), 9))
        : new Date(Date.UTC(y2, 5, 10 + (n % 10), 9));
    return d.toISOString();
  };
  const personCollege = (list, id) => list.find((p) => p.id === id);
  const OWNER = { f1: 'u-faculty', f2: 'u-faculty2', s1: 'u-student', s10: 'u-student2', e1: 'u-employee', e2: 'u-employee2' };
  const creatorOf = (lead, college) => OWNER[lead] || (college === 'ce' && lead === 'f9' ? 'u-ce' : college === 'cistm' ? 'u-cistm' : 'u-admin');

  // Legacy deactivated course (CIT): a few papers that the administrator can merge into, or split across, active courses.
  const CIT_FR = [
    ['Competency Mapping of Industrial Technology Graduates in Metro Manila', ['f24'], '2022-2023', 'sem2', null],
    ['Energy-Efficient Kiln Design for Small Ceramics Producers', ['f24'], '2023-2024', 'sem1', 'fa-dost'],
    ['Occupational Safety Practices in Manila Machine Shops', ['f24', 'f25'], '2023-2024', 'sem2', null],
  ];
  const CIT_PP = [['Work-Based Learning Models for Technical Programs', ['f25'], '2023-2024', 'sem1', null, 'Technical Education Research Forum', 'Cebu City, Philippines', '2023-11-17']];
  const CIT_PJ = [['Waste Heat Recovery in Small-Scale Food Processing', ['f24'], '2023-2024', 'sem1', 'Philippine Journal of Industrial Technology', '1655-1234', '8', 2023, '', 'ched']];
  const CIT_SR = [['Low-Cost Lathe Tool Wear Monitoring Using Vibration Sensors', ['s23', 's24'], '2023-2024', 'sem2']];

  // Keywords (Rev 5), index-aligned with the sample lists above.
  const KW = {
    FR: ['water quality, rivers, pollution monitoring', 'employee engagement, productivity, local government', 'teacher readiness, blended learning, public schools', 'disaster risk reduction, community resilience, urban poor',
      'media representation, Filipino identity, television', 'nurse staffing, patient outcomes, hospitals', 'drones, structural inspection, heritage buildings', 'COVID-19, SMEs, business recovery',
      'indigenous literature, semantics, Filipino language', 'physical fitness, remote learning, senior high school', 'seaweed, bioactive compounds, wound healing', 'artificial intelligence, flood prediction, early warning',
      'machine learning, K-12, assessment', 'phytochemistry, medicinal herbs, natural products', 'problem-based learning, nursing education, teaching strategies', 'renewable energy, urban communities, sustainability',
      'AI regulation, legal framework, technology law', 'mental health, urban youth, post-pandemic', 'waste management, smart systems, local government', 'language models, legal documents, summarization',
      'microplastics, Manila Bay, sediments', 'digital payments, market vendors, financial inclusion', 'solar power, microgrid, evacuation centers', 'flood early warning, sensor network, Marikina River',
      'passive cooling, residential buildings, energy efficiency', 'audit quality, financial reporting, SMEs', 'hypertension, urban poor, public health', 'stroke rehabilitation, physical therapy, community-based care',
      'citizen participation, barangay budget, local governance', 'heritage tourism, culinary tourism, Intramuros', 'judicial delay, access to justice, trial courts'],
    ER: ['records management, digital records, accounting office', 'incident reporting, campus security, process improvement', 'workload, work-life balance, registrar', 'waste segregation, compliance, campus sustainability',
      'library services, user satisfaction, survey', 'research support, junior faculty, needs assessment', 'telework, administrative offices, work arrangements', 'energy use, behavior change, energy conservation',
      'internal controls, research grants, disbursement', 'fatigue, security guards, incident response'],
    PP: ['smart water, urban water management, sensors', 'natural language processing, code-switching, Filipino text', 'digital assets, property law, legal status', 'interval training, metabolic syndrome, exercise',
      'digital literacy, senior citizens, training programs', 'lagundi, bacteriostatic, clinical isolates', 'sentiment analysis, Tagalog, typhoon', 'adaptive reuse, heritage structures, public libraries',
      'financial inclusion, mobile wallets, payments', 'AI writing assistants, teachers, classroom practice', 'heat illness, hospital readiness, climate', 'antimicrobial resistance, biosurveillance, waterways',
      'plant disease, edge devices, image detection'],
    PJ: ['convolutional neural networks, flood estimation, river systems', 'adaptive learning, collaborative filtering, higher education', 'Vitex negundo, inflammation, ethnopharmacology', 'research productivity, faculty, universities',
      'MSMEs, resilience, grounded theory', 'burnout, turnover intention, nurses', 'mother tongue, multilingual education, early grades', 'decolonization, graphic novels, narrative',
      'antioxidant, seaweed, marine natural products', 'UAV, photogrammetry, condition assessment', 'code-switching, language resources, social media', 'simulation training, interprofessional education, nursing',
      'digital entrepreneurship, youth, startups', 'algorithmic decision-making, regulation, legal perspective', 'exercise adherence, scoping review, urban adults'],
    SR: ['plant disease, convolutional neural networks, image classification', 'peer tutoring, mathematics, academic performance', 'social media, academic motivation, freshmen', 'solar panels, cost-benefit analysis, campus energy',
      'financial literacy, senior high school, money management', 'biochar, antimicrobial, coconut shell', 'telehealth, nurses, barangay health workers', 'chatbot, enrollment, web application',
      'cardiorespiratory fitness, lifestyle, student-athletes', 'structural health monitoring, footbridges, low-cost sensors', 'heavy metals, tap water, colorimetric assay', 'parasocial relationships, brand loyalty, Gen Z consumers',
      'language attitudes, Filipino, senior high school', 'smart parking, parking sensors, campus mobility'],
    SPP: ['plant disease, mobile devices, image classification', 'chatbot, enrollment, user queries', 'gamification, algorithms, senior high school', 'strain sensors, footbridge, structural monitoring',
      'solar roofs, public schools, renewable energy', 'microgrid, load forecasting, regression', 'social media, study habits, college freshmen', 'biochar, water treatment, household filters'],
    SPJ: ['lightweight models, leaf disease, classification', 'AI chatbots, student perceptions, university services', 'sensor networks, pedestrian bridges, monitoring', 'peer tutoring, math anxiety, grade 7', 'biochar, antimicrobial agent, coconut shell'],
    EPP: ['paperless workflows, accounting, state universities', 'internal controls, research grants, accountability', 'digitization, service records, records management', 'incident reporting, security guards, campus safety',
      'visitor management, open campuses, access control', 'evacuation drills, compliance, emergency preparedness', 'open access, library services, faculty researchers', 'waste segregation, compliance, campus sustainability'],
    EPJ: ['records digitization, audit readiness, public universities', 'campus security, perceptions, safety', 'information literacy, early-career researchers, library support'],
    CIT_FR: ['competency mapping, graduates, industry needs', 'energy efficiency, kiln design, small producers', 'occupational safety, machine shops, compliance'],
    CIT_PP: ['work-based learning, technical education'], CIT_PJ: ['waste heat, energy recovery, food processing'], CIT_SR: ['vibration, tool wear, sensors'],
  };
  // Placeholder for titles without sample text in ./samples: a short, generic summary built from the title and its keywords.
  const ABSTRACT = {
    'faculty-research': (o) => `This study addresses “${o.title}”. Data were gathered through surveys, interviews and document review at selected sites in Metro Manila and examined with descriptive and inferential methods. The results point to practical gaps and opportunities and are turned into recommendations for the institution and its partners. Key themes: ${o.kw}.`,
    'employee-research': (o) => `This employee-led study looks into “${o.title}” within the university's offices. It documents current practice through surveys and process review, identifies gaps and proposes improvements for the office concerned. Key themes: ${o.kw}.`,
    'presented-papers': (o) => `This paper, presented at an academic conference, discusses “${o.title}”. The authors outline the research problem, the approach taken and the main findings, and describe what they mean for practice and for the next steps of the work. Key themes: ${o.kw}.`,
    'published-journals': (o) => `This article reports on “${o.title}”. It reviews earlier work, describes the methodology, presents the results and discusses what they mean for the field, including limitations and directions for future work. Key themes: ${o.kw}.`,
    'student-research': (o) => `This research output examines “${o.title}”. The team followed a structured design, collected and analyzed its own data, and reports its findings with recommendations under the supervision of a faculty adviser. Key themes: ${o.kw}.`,
  };
  const OTHER_TYPE = { 'Philippine Journal of Linguistics': 'University-published refereed journal', 'Asian Journal of Sports Medicine': 'Directory of Open Access Journals (DOAJ)',
    'Journal of Educational Technology Research': 'Regional peer-reviewed journal', 'Journal of Safety and Security Studies': 'Professional association journal' };
  const slug = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '');
  const emailFor = (p) => { const w = p.name.split(/\s+/); return `${slug(w[0])}.${slug(w[w.length - 1])}@example.com`; }; // reserved example.com: never a real address

  const counters = {};
  const records = [];
  const push = (type, o, n, extras = {}) => {
    const t = TYPES[type];
    counters[type] = (counters[type] || 0) + 1;
    const kind = t.kinds ? (o.kind || t.people) : t.people;
    const byOffice = KINDS[kind].unit === 'office';
    const people = { faculty, students, employees }[kind];
    const lead = personCollege(people, o.authors[0]);
    const college = o.college !== undefined ? o.college : lead.college;
    const createdBy = creatorOf(o.authors[0], college);
    const createdAt = extras.hours ? hoursAgo(extras.hours) : dateFor(o.year, o.semester, n);
    records.push({
      id: `${t.prefix}-${String(counters[type]).padStart(4, '0')}`, type, title: o.title, authors: o.authors,
      authorKind: t.kinds ? kind : null,
      college: byOffice ? null : college, office: byOffice ? o.office : null,
      course: o.course || null, year: o.year, semester: o.semester,
      funded: !!o.fundingAgency, fundingAgency: o.fundingAgency || null,
      event: o.event || '', venue: o.venue || '', eventDate: o.eventDate || '',
      journal: o.journal || '', issn: o.issn || '', volume: o.volume || '', yearPublished: o.yearPublished || null,
      doi: o.doi || '', indexing: o.indexing || null, journalTypeOther: o.indexing === 'others' ? (OTHER_TYPE[o.journal] || 'Peer-reviewed journal') : '', driveLink: '',
      email: emailFor(lead), abstract: SAMPLES[o.title]?.[1] ?? ABSTRACT[type](o), keywords: SAMPLES[o.title]?.[0] ?? o.kw, honorifics: undefined, agendaOverride: null, moveNotes: [],
      status: 'uploaded', controlNo: '',
      createdAt, createdBy, updatedAt: createdAt, updatedBy: createdBy,
    });
  };
  FR.forEach((r, i) => push('faculty-research', { title: r[0], authors: r[1], year: r[2], semester: r[3], fundingAgency: r[4], kw: KW.FR[i] }, i, r[5]));
  ER.forEach((r, i) => push('employee-research', { title: r[0], authors: r[1], office: r[2], year: r[3], semester: r[4], fundingAgency: r[5], kw: KW.ER[i] }, i, r[6]));
  PP.forEach((r, i) => push('presented-papers', { title: r[0], authors: r[1], year: r[2], semester: r[3], fundingAgency: r[4], event: r[5], venue: r[6], eventDate: r[7], kw: KW.PP[i] }, i, r[8]));
  PJ.forEach((r, i) => push('published-journals', { title: r[0], authors: r[1], year: r[2], semester: r[3], journal: r[4], issn: r[5], volume: r[6], yearPublished: r[7], doi: r[8], indexing: r[9], kw: KW.PJ[i] }, i, r[10]));
  SR.forEach((r, i) => {
    const lead = students.find((s) => s.id === r[1][0]);
    push('student-research', { title: r[0], authors: r[1], year: r[2], semester: r[3], course: lead.course, kw: KW.SR[i] }, i, r[4]);
  });

  SPP.forEach((r, i) => push('presented-papers', { kind: 'students', title: r[0], authors: r[1], year: r[2], semester: r[3], fundingAgency: r[4], event: r[5], venue: r[6], eventDate: r[7], kw: KW.SPP[i] }, i + 20, r[8]));
  SPJ.forEach((r, i) => push('published-journals', { kind: 'students', title: r[0], authors: r[1], year: r[2], semester: r[3], journal: r[4], issn: r[5], volume: r[6], yearPublished: r[7], doi: r[8], indexing: r[9], kw: KW.SPJ[i] }, i + 20, r[10]));
  EPP.forEach((r, i) => push('presented-papers', { kind: 'employees', title: r[0], authors: r[1], office: r[2], year: r[3], semester: r[4], fundingAgency: r[5], event: r[6], venue: r[7], eventDate: r[8], kw: KW.EPP[i] }, i + 20, r[9]));
  EPJ.forEach((r, i) => push('published-journals', { kind: 'employees', title: r[0], authors: r[1], office: r[2], year: r[3], semester: r[4], journal: r[5], issn: r[6], volume: r[7], yearPublished: r[8], doi: r[9], indexing: r[10], kw: KW.EPJ[i] }, i + 20, r[11]));
  // legacy CIT papers
  CIT_FR.forEach((r, i) => push('faculty-research', { title: r[0], authors: r[1], year: r[2], semester: r[3], fundingAgency: r[4], kw: KW.CIT_FR[i] }, i + 40));
  CIT_PP.forEach((r, i) => push('presented-papers', { title: r[0], authors: r[1], year: r[2], semester: r[3], fundingAgency: r[4], event: r[5], venue: r[6], eventDate: r[7], kw: KW.CIT_PP[i] }, i + 40));
  CIT_PJ.forEach((r, i) => push('published-journals', { title: r[0], authors: r[1], year: r[2], semester: r[3], journal: r[4], issn: r[5], volume: r[6], yearPublished: r[7], doi: r[8], indexing: r[9], kw: KW.CIT_PJ[i] }, i + 40));
  CIT_SR.forEach((r, i) => push('student-research', { title: r[0], authors: r[1], year: r[2], semester: r[3], course: 'bsind', kw: KW.CIT_SR[i] }, i + 40));

  // A few per-paper title overrides (Rev 3), so the title editor has sample data: Dr. → Engr., Dr. → Prof., Prof. → "Hon." (Other)
  const rec = (id) => records.find((r) => r.id === id);
  rec('FR-0007').honorifics = { f9: { sel: 'Engr.', other: '' } };
  rec('FR-0002').honorifics = { f4: { sel: 'Prof.', other: '' } };
  rec('PJ-0008').honorifics = { f3: { sel: 'Other', other: 'Hon.' } };
  // One manual Research Agenda correction by the administrator (the rule-based tag was "Business"; it is really an education topic).
  rec('PJ-0004').agendaOverride = { agenda: 'education', sustainable: false, by: 'u-admin', at: hoursAgo(30) };

  // Placeholder Google Drive links (not real documents): about two thirds of the records, all contributor-owned ones included
  const OWNER_IDS = Object.values(OWNER);
  records.forEach((r, i) => {
    if (OWNER_IDS.includes(r.createdBy) || i % 3 !== 0) r.driveLink = `https://drive.google.com/file/d/PLACEHOLDER_${r.id.replace('-', '')}_SAMPLE/view?usp=sharing`;
  });

  // Control numbers (Rev 4): PLM-RMS-<year>-<6 digits>, in upload order, restarting every calendar year.
  const seq = {};
  [...records].sort((x, y) => (x.createdAt < y.createdAt ? -1 : 1)).forEach((r) => {
    const y = new Date(r.createdAt).getFullYear();
    seq[y] = (seq[y] || 0) + 1;
    r.controlNo = makeControlNo(y, seq[y]);
  });
  // The sent-email log: one Acknowledgement Letter per record, sent when it was uploaded.
  const shell = { colleges, offices, faculty, students, employees, semesters, indexing, records };
  const emails = [...records].sort((x, y) => (x.createdAt < y.createdAt ? 1 : -1)).map((r, i) => ({ id: `m${i + 1}`, ...makeEmail(shell, r, new Date(r.createdAt)) }));

  // ── Audit log: an upload entry per record + a handful of edits and sign-ins ──
  const collegeOf = (r) => r.college || offices.find((o) => o.id === r.office)?.college || null;
  const audit = [];
  let n = 0;
  const userName = (id) => users.find((u) => u.id === id)?.name || id;
  const roleOf = (id) => users.find((u) => u.id === id)?.role || 'admin';
  records.forEach((r, i) => {
    audit.push({ id: `a${++n}`, ts: r.createdAt, userId: r.createdBy, userName: userName(r.createdBy), role: roleOf(r.createdBy), action: 'create',
      module: TYPES[r.type].label, kind: metaOf(r).people, recordId: r.id, recordTitle: r.title, summary: `Uploaded and accredited. Acknowledgement Letter ${r.controlNo} emailed to ${r.email}`, college: collegeOf(r) });
    if (i % 6 === 0 && !r.createdAt.startsWith('2026')) {
      const ts = new Date(new Date(r.createdAt).getTime() + 2 * 86400e3).toISOString();
      audit.push({ id: `a${++n}`, ts, userId: 'u-admin', userName: userName('u-admin'), role: 'admin', action: 'update',
        module: TYPES[r.type].label, kind: metaOf(r).people, recordId: r.id, recordTitle: r.title, summary: 'Updated: title, semester', college: collegeOf(r) });
      r.updatedAt = ts; r.updatedBy = 'u-admin';
    }
  });
  users.filter((u) => u.status === 'active').forEach((u, i) => {
    const ts = hoursAgo(1 + i * 6);
    audit.push({ id: `a${++n}`, ts, userId: u.id, userName: u.name, role: u.role, action: 'login', module: 'Authentication', recordId: null, recordTitle: '', summary: 'Signed in', college: u.college });
    u.lastLogin = ts;
  });

  // ── Admin leave delegation (Rev 2): one active (the Research Office Staff login), one ended, one revoked early ──
  const day = (offset) => new Date(now + offset * 86400e3).toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' });
  const delegations = [
    { id: 'd1', adminId: 'u-admin', delegateId: 'u-staff', startDate: day(-2), endDate: day(28), note: 'Annual leave: the Research Office Administrator is away.', createdAt: hoursAgo(60), revokedAt: null },
    { id: 'd2', adminId: 'u-admin', delegateId: 'u-audit', startDate: day(-95), endDate: day(-81), note: 'Conference travel.', createdAt: hoursAgo(24 * 100), revokedAt: null },
    { id: 'd3', adminId: 'u-admin', delegateId: 'u-staff', startDate: day(-50), endDate: day(-36), note: 'Sick leave. Ended early on return.', createdAt: hoursAgo(24 * 52), revokedAt: hoursAgo(24 * 44) },
  ];
  const dAudit = (d, ts, action, summary) => audit.push({ id: `a${++n}`, ts, userId: 'u-admin', userName: userName('u-admin'), role: 'admin', action, module: 'Leave Delegation', recordId: null, recordTitle: userName(d.delegateId), summary, college: null });
  delegations.forEach((d) => {
    dAudit(d, d.createdAt, 'delegate-assign', `Delegated administrator access to ${userName(d.delegateId)} from ${d.startDate} to ${d.endDate}`);
    if (d.revokedAt) dAudit(d, d.revokedAt, 'delegate-revoke', `Revoked ${userName(d.delegateId)}'s administrator access (was ${d.startDate} to ${d.endDate})`);
  });
  // an action the active delegate took while acting for the administrator (shown with "acting for" in the audit log)
  const acted = rec('FR-0020');
  const actedAt = hoursAgo(20);
  audit.push({ id: `a${++n}`, ts: actedAt, userId: 'u-staff', userName: userName('u-staff'), role: 'auditor', actingFor: userName('u-admin'), action: 'update', module: TYPES[acted.type].label,
    kind: metaOf(acted).people, recordId: acted.id, recordTitle: acted.title, summary: 'Updated: keywords', college: collegeOf(acted) });
  acted.updatedAt = actedAt; acted.updatedBy = 'u-staff';
  audit.sort((x, y) => (x.ts < y.ts ? 1 : -1));

  return {
    version: SEED_VERSION,
    colleges, courses, offices, faculty, students, employees, semesters, academicYears, indexing, fundingAgencies,
    users, records, emails, delegations, audit,
    keywords: uniqueKeywords(records.flatMap((r) => splitKeywords(r.keywords))), // the saved keyword library
    settings: { activeYear: '2025-2026', defaultSemester: 'sem1', idleMinutes: 30 },
  };
}
