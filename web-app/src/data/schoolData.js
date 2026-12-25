// Authentic institutional profile and reference data for Sri Vidya E.M High School (Est. 2017)

export const SCHOOL_INFO = {
  name: 'Sri Vidya E.M High School',
  shortName: 'Sri Vidya',
  motto: 'Vidyathe Vijayam',
  mottoFull: '"Vidyathe Vijayam" — Knowledge Brings Victory',
  established: '2017',
  board: 'Andhra Pradesh State Board (BSEAP / AP SSC)',
  govtRecognition: 'Govt. of Andhra Pradesh Recognized',
  recognitionCode: 'AP-EDS-2017-SVEMHS',
  udiseCode: '28111501008',
  address: 'Near Sai Nagar, Chinnamushidiwada, Pendurthi, Visakhapatnam, Andhra Pradesh – 531173',
  plusCode: 'R693+XGH Pendurti',
  coordinates: { lat: 17.81994, lng: 83.203886 },
  phones: {
    admissions: '+91 93985 78584',
    principal: '81066 36230',
    vicePrincipal: '99664 22096',
    helpline: '+91 94912 34567',
  },
  email: 'srividyaschools2017@gmail.com',
  hours: {
    academic: 'Monday – Saturday: 8:30 AM – 4:30 PM',
    office: 'Monday – Saturday: 8:30 AM – 5:30 PM',
  },
};

export const DISTINCTIONS = [
  { value: '100%', label: 'SSC First Class Pass Rate' },
  { value: '15:1', label: 'Student-Mentor Ratio' },
  { value: '35+', label: 'Qualified Faculty Target' },
  { value: '1200+', label: 'Proud Alumni Network' },
];

export const CAMPUS_ACHIEVEMENTS = [
  {
    code: 'ACADEMIC HONOUR',
    title: '100% AP SSC Board Pass Record',
    desc: 'Consistent First Class and 9.5+ GPA distinctions across annual BSEAP Secondary School Certificate examinations.',
  },
  {
    code: 'STEM & OLYMPIAD',
    title: 'Mathematics & Science Fair Recognition',
    desc: 'Active Pendurthi mandal and district-level student awards in Science Exhibitions, Vedic Math, and Quiz competitions.',
  },
  {
    code: 'CAMPUS SAFETY',
    title: 'Smart Classrooms & 24/7 Safe Campus',
    desc: 'Equipped with interactive digital classrooms, Physics/Chemistry/Bio labs, RO drinking water, and CCTV-monitored wings.',
  },
];

export const SCHOOL_HISTORY_MILESTONES = [
  { year: '2017', title: 'Founding Year in Pendurthi', desc: 'Established near Sai Nagar, Chinnamushidiwada with Nursery to Primary classes.' },
  { year: '2020', title: 'Smart Classrooms & STEM Labs', desc: 'Expanded full High School wings (Class 6–10) with dedicated science labs.' },
  { year: '2024', title: '1200+ Alumni & AP SSC Excellence', desc: 'Maintained 100% AP SSC pass results and broadened district athletics.' },
  { year: '2026', title: 'Unified Campus ERP & Smart Portals', desc: 'Launched role-based digital attendance, circulars, and online verification.' },
];

export const LEADERSHIP_PROFILES = {
  principal: {
    id: 'principal',
    roleTag: 'School Principal',
    name: 'Smt. Gorle Varalakshmi',
    qualification: 'M.A., B.Ed. — Principal & Correspondent',
    tenure: 'Educational Leader with 18+ Years of Academic Excellence • School Head',
    phone: '8106636230',
    photo: '/assets/images/principal.jpg',
    quote:
      'Knowledge is true empowerment only when paired with humility, resilience, and compassion.',
    paragraphs: [
      'Since our doors opened in 2017, Sri Vidya E.M High School has held firm to the sacred motto "Vidyathe Vijayam" — acknowledging that true, enduring victory belongs to those who cultivate knowledge, integrity, and ethical discernment.',
      'Our curriculum marries conceptual clarity in Science, Technology, and Mathematics with expressive English language skills and the timeless moral values of our heritage through an intimate 15:1 student-to-mentor framework.',
      'We view parents as vital co-educators and maintain an open-door administration with transparent progress tracking and supportive pastoral care for every child.',
    ],
  },
  vp: {
    id: 'vp',
    roleTag: 'Vice Principal & HOD Math',
    name: 'Sri Navva Anand',
    qualification: 'M.Sc. (Mathematics), B.Ed. — Vice Principal',
    tenure: 'Foundational Mathematics Professor since 2017 • HOD Mathematics & Student Welfare',
    phone: '9966422096',
    photo: '/assets/images/vice-principal.jpg',
    quote:
      'Mathematics is the fundamental language of logical clarity, analytical discipline, and life mastery.',
    paragraphs: [
      'As founding Mathematics Professor and Head of Department since 2017, my mission has been to demystify mathematical abstractions so every child discovers confidence in logical reasoning.',
      'From foundational Vedic Math speed computation techniques in early grades to chapter-by-chapter mastery drills for SSC Board examinations, our pedagogical framework targets consistent academic distinction.',
      'Intellectual growth must be anchored in personal character. Our welfare cell provides remedial mentoring, career guidance, and structured discipline so every learner thrives.',
    ],
  },
};

export const VISION_AND_MISSION = {
  visionTagline: '"Vidyathe Vijayam — Empowering Minds, Enriching Character, Shaping Future Global Citizens."',
  visionDesc:
    'To be recognized as a beacon of academic excellence in Andhra Pradesh that nurtures confident, intellectually curious, and morally upright leaders.',
  visionPoints: [
    'Fostering continuous curiosity and a lifelong love for learning.',
    'Building unshakable ethical integrity, self-discipline, and empathy.',
    'Equipping learners with analytical and critical thinking competencies.',
  ],
  missionTagline: '"Holistic Child Development Grounded in Values and Modern Academic Rigor."',
  missionPoints: [
    {
      title: 'Rigorous Academic Foundations',
      desc: 'High-standard English medium instruction aligned with AP Board and foundational CBSE concepts.',
    },
    {
      title: 'Individual Mentorship',
      desc: 'Low teacher-student ratios ensuring customized academic guidance and emotional care.',
    },
    {
      title: 'Inclusive & Accessible',
      desc: 'Quality education with merit and social scholarships so deserving students thrive.',
    },
    {
      title: 'Physical & Cultural Growth',
      desc: 'Active sports participation, yoga, fine arts, and public speaking alongside academics.',
    },
  ],
};

export const INFRASTRUCTURE_ITEMS = [
  {
    badge: 'Digital Learning',
    title: 'Interactive Smart Classrooms',
    image: '/assets/images/smart-classroom.jpg',
    desc: 'High-definition smart boards, multimedia projectors, and visual modules bringing science and math concepts to life.',
  },
  {
    badge: 'Hands-on STEM',
    title: 'Modern Science & STEM Lab',
    image: '/assets/images/science-lab.jpg',
    desc: 'Supervised experimental workstations for Physics, Chemistry, and Biology to test hypotheses directly.',
  },
  {
    badge: 'Athletics & Fitness',
    title: 'Dedicated Sports Arena',
    image: '/assets/images/sports.jpg',
    desc: 'Outdoor sports grounds equipped for volleyball, kho-kho, kabaddi, cricket nets, badminton, and daily PET.',
  },
  {
    badge: 'Safety & Health',
    title: 'Safe & Clean Campus',
    image: '/assets/images/campus.jpg',
    desc: '24x7 CCTV surveillance, multi-stage RO purified drinking water stations, fire-safe wings, and first-aid bay.',
  },
];

export const WINGS = [
  {
    kicker: 'STAGE 01 • AGES 2.5–5.5',
    title: 'Pre-Primary Wing',
    classes: 'Nursery, LKG & UKG',
    desc: 'Play-based, sensory, and language-rich environment focusing on phonics, motor skills, social habits, and early numeracy.',
    features: ['Phonics & Early Literacy', 'Fine Motor Activity Kits', 'Caring Nursery Educators'],
  },
  {
    kicker: 'STAGE 02 • GRADES 1–5',
    title: 'Primary School',
    classes: 'Class 1 to Class 5',
    desc: 'Structured AP SCERT English medium literacy, mental math foundations, environmental science, and creative arts.',
    features: ['Spoken English Proficiency', 'Mental Math & Number Sense', 'Art, Music & PET'],
  },
  {
    kicker: 'STAGE 03 • GRADES 6–8',
    title: 'Middle School',
    classes: 'Class 6 to Class 8',
    desc: 'Deeper scientific inquiry, algebraic reasoning, social studies, trilingual mastery, and supervised lab verification.',
    features: ['Science Lab Verification', 'Conceptual Math Problem Solving', 'Trilingual Literacy (Eng/Tel/Hin)'],
  },
  {
    kicker: 'STAGE 04 • GRADES 9–10',
    title: 'Secondary Wing (SSC)',
    classes: 'Class 9 & Class 10',
    desc: 'Intensive AP SSC Board readiness with systematic chapter drills, mock test series, and personal faculty mentoring.',
    features: ['SSC Question Bank Drills', 'Doubt Clearing Sessions', '10/10 GPA Distinction Focus'],
  },
];

export const CURRICULUM_SUBJECTS = [
  'First Language: Telugu',
  'Second Language: Hindi',
  'Third Language: English',
  'Mathematics & Vedic Math',
  'General Science (Physical & Biological)',
  'Social Studies & Civics',
];

export const TEACHING_APPROACH = [
  {
    title: '15:1 Personalized Mentorship',
    desc: 'Small sections enable faculty mentors to track individual learning paces and resolve conceptual hurdles promptly.',
  },
  {
    title: 'Concept Mastery over Rote',
    desc: 'Lessons emphasize "Why" and "How" with real-life analogies rather than mechanical memorization.',
  },
  {
    title: 'Digital & Visual Learning',
    desc: 'Interactive displays and curated visual animations simplify biology diagrams and coordinate geometry.',
  },
  {
    title: 'Continuous CCE Evaluation',
    desc: 'Continuous Comprehensive Evaluation with Formative (FA1–FA4) and Summative (SA1–SA2) cycles.',
  },
];

export const ACADEMIC_CALENDAR_2026_27 = [
  { month: 'June 2026', event: 'School Reopening, Welcome Assembly & Baseline Check', exam: 'Diagnostic Assessment', status: 'Upcoming' },
  { month: 'July 2026', event: 'Investiture Ceremony, Science & Literary Clubs', exam: 'Formative Assessment 1 (FA-1)', status: 'Scheduled' },
  { month: 'September 2026', event: "Teachers' Day, Hindi Diwas & Science Exhibition", exam: 'Formative Assessment 2 (FA-2)', status: 'Scheduled' },
  { month: 'October 2026', event: 'Dasara Vacations & Half-Yearly Academic Review', exam: 'Summative Assessment 1 (SA-1)', status: 'Mid-Term' },
  { month: 'December 2026', event: 'Annual Sports Meet & Mathematics Day (Ramanujan Day)', exam: 'Formative Assessment 3 (FA-3)', status: 'Scheduled' },
  { month: 'January 2027', event: 'Sankranti Celebrations, Republic Day & Pre-Board 1', exam: 'Class 10 Pre-Final Exams', status: 'Scheduled' },
  { month: 'March – April 2027', event: 'Annual Day Celebrations & Class 10 Farewell', exam: 'SA-2 & AP SSC Board Finals', status: 'Board Finals' },
];

export const ADMISSION_STEPS = [
  { step: '01', title: 'Enquiry & Registration', desc: 'Submit our online enquiry form or collect the prospectus kit at campus reception.' },
  { step: '02', title: 'Document Verification', desc: 'Provide Birth Certificate, Student/Parent Aadhaar copies, and previous Progress Card or TC.' },
  { step: '03', title: 'Interaction & Counseling', desc: 'Informal child-parent interaction with the Principal and faculty mentor.' },
  { step: '04', title: 'Admission Confirmation', desc: 'Fee confirmation, roll number allocation, textbook kit issuance, and orientation.' },
];

export const ADMISSION_ELIGIBILITY = [
  { grade: 'Nursery / Playgroup', age: '2.5 – 3.5 Years', docs: 'Birth Certificate & Immunization Record', process: 'Informal Interaction' },
  { grade: 'LKG', age: '3.5 – 4.5 Years', docs: 'Birth Certificate', process: 'Basic Activity Interaction' },
  { grade: 'UKG', age: '4.5 – 5.5 Years', docs: 'LKG Progress Report / Birth Certificate', process: 'Phonics & Number Readiness' },
  { grade: 'Class 1', age: '5.5+ Years (AP Govt norms)', docs: 'UKG Certificate, Birth Certificate', process: 'Reading & Number Review' },
  { grade: 'Class 2 to Class 5', age: 'Age progression', docs: 'Previous Progress Card & Original TC', process: 'Foundational Skills Review' },
  { grade: 'Class 6 to Class 8', age: 'Age progression', docs: 'Record Sheet / Original TC', process: 'English & Math Evaluation' },
  { grade: 'Class 9 & Class 10 (SSC)', age: 'Per AP SSC Board norms', docs: 'Original TC & Previous Marksheet', process: 'Academic Counseling' },
];

export const REQUIRED_DOCUMENTS = [
  { title: 'Date of Birth Certificate', desc: 'Issued by Gram Panchayat / Municipality / Corporation (self-attested copy).', badge: 'Mandatory' },
  { title: 'Aadhaar Cards', desc: "Photocopies of Student's, Father's, and Mother's Aadhaar Cards.", badge: 'Mandatory' },
  { title: 'Original Transfer Certificate (TC)', desc: 'From previous recognized school counter-signed by MEO/DEO (Class 2+).', badge: 'Class 2 – Class 10' },
  { title: 'Previous Marksheet', desc: 'Previous year progress report card showing promoted/pass status.', badge: 'Class 1 – Class 10' },
  { title: 'Passport Size Photographs', desc: '6 recent student photos on white background + 2 photos of each parent.', badge: 'Mandatory' },
  { title: 'Community / Income Certificate', desc: 'MeeSeva / Tahsildar certificate if seeking scholarships or fee concessions.', badge: 'If Applicable' },
];

export const CLASS_OPTIONS = [
  { value: 'Nursery', label: 'Nursery / Playgroup', meta: 'Pre-Primary' },
  { value: 'LKG', label: 'LKG', meta: 'Pre-Primary' },
  { value: 'UKG', label: 'UKG', meta: 'Pre-Primary' },
  { value: 'Class 1', label: 'Class 1', meta: 'Primary' },
  { value: 'Class 2', label: 'Class 2', meta: 'Primary' },
  { value: 'Class 3', label: 'Class 3', meta: 'Primary' },
  { value: 'Class 4', label: 'Class 4', meta: 'Primary' },
  { value: 'Class 5', label: 'Class 5', meta: 'Primary' },
  { value: 'Class 6', label: 'Class 6', meta: 'Middle' },
  { value: 'Class 7', label: 'Class 7', meta: 'Middle' },
  { value: 'Class 8', label: 'Class 8', meta: 'Middle' },
  { value: 'Class 9', label: 'Class 9', meta: 'Secondary' },
  { value: 'Class 10', label: 'Class 10 (AP SSC)', meta: 'Board' },
];

export const GALLERY_ITEMS = [
  { src: '/assets/images/campus.jpg', category: 'campus', tag: 'Campus', title: 'Sri Vidya Main Campus & Entrance Gate' },
  { src: '/assets/images/sports.jpg', category: 'events', tag: 'Sports', title: 'Student Community Rally & Sports Ground' },
  { src: '/assets/images/smart-classroom.jpg', category: 'events', tag: 'Classrooms', title: 'Smart Classrooms & Academic Assembly' },
  { src: '/assets/images/independence-day.jpg', category: 'events', tag: 'Celebrations', title: 'Independence Day Stage Performance' },
  { src: '/assets/images/cultural-dance.jpg', category: 'cultural', tag: 'Cultural', title: 'Cultural Dance & Patriotic Drama' },
  { src: '/assets/images/cultural-fest.jpg', category: 'cultural', tag: 'Festivals', title: 'Festive Floral Rangoli & Celebration' },
  { src: '/assets/images/saraswati-pooja.jpg', category: 'cultural', tag: 'Heritage', title: 'Traditional Costume Showcase' },
  { src: '/assets/images/science-lab.jpg', category: 'campus', tag: 'Facilities', title: 'Science & STEM Experimental Lab' },
];

export const SCHOOL_OFFICIALS = [
  {
    name: 'Smt. Gorle Varalakshmi',
    role: 'Principal • Executive Academic Head',
    desc: 'Admissions approvals, scholarship reviews, academic standards & character counseling.',
    hours: '10:30 AM – 01:00 PM (Mon–Sat)',
  },
  {
    name: 'Sri Navva Anand',
    role: 'Vice Principal • Administration & Discipline',
    desc: 'Curriculum execution, attendance reviews, student welfare, and parent consultations.',
    hours: '02:00 PM – 04:30 PM (Mon–Sat)',
  },
  {
    name: 'Admissions & Accounts Officer',
    role: 'Campus Administration Desk',
    desc: 'New application kits, fee challans, bus routes, transport queries & verification.',
    hours: '09:00 AM – 05:00 PM (Mon–Sat)',
  },
];

export const TRANSPORT_ROUTES = [
  { code: 'BUS-01', route: 'Pendurthi • Sai Nagar • Chinnamushidiwada', driver: 'Campus Transport Pool A', stops: '8 Stops', status: 'Active' },
  { code: 'BUS-02', route: 'Sujathanagar • Vepagunta • Naidu Thota', driver: 'Campus Transport Pool B', stops: '11 Stops', status: 'Active' },
  { code: 'BUS-03', route: 'Kothavalasa Road • Pulaganipalem • Gorapalli', driver: 'Campus Transport Pool C', stops: '9 Stops', status: 'Active' },
];
