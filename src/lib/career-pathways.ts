export type SeniorPathwayName = "STEM" | "Social Sciences" | "Arts and Sports Science";

export type CareerTrack = {
  id: string;
  databaseId: string;
  pathway: SeniorPathwayName;
  name: string;
  summary: string;
  subjectCombinations: string[];
  careers: string[];
  courses: string[];
};

export const MANDATORY_CORE_SUBJECTS = [
  "English",
  "Kiswahili / Kenyan Sign Language (KSL)",
  "Mathematics",
  "Community Service Learning / Life Skills",
  "Physical Education",
];

export const CAREER_PATHWAYS: {
  name: SeniorPathwayName;
  description: string;
  tone: "cyan" | "purple" | "amber";
}[] = [
  {
    name: "STEM",
    description:
      "For learners interested in innovation, scientific inquiry, technology, engineering, and problem-solving.",
    tone: "cyan",
  },
  {
    name: "Social Sciences",
    description:
      "Explore human behavior, society, languages, governance, law, communication, finance, and business.",
    tone: "purple",
  },
  {
    name: "Arts and Sports Science",
    description:
      "For learners drawn to creative and performing arts, design, media, physical education, and sports.",
    tone: "amber",
  },
];

export const CAREER_TRACKS: CareerTrack[] = [
  {
    id: "pure-sciences",
    databaseId: "7a000001-7000-4000-8000-000000000001",
    pathway: "STEM",
    name: "Pure Sciences",
    summary: "Scientific inquiry across biology, chemistry, physics, and related disciplines.",
    subjectCombinations: [
      "Physics, Chemistry, Biology",
      "Mathematics, Physics, Chemistry",
      "Biology, Chemistry, Agriculture",
      "Mathematics, Chemistry, Biology",
      "Physics, Chemistry, Geography",
    ],
    careers: [
      "Medical Doctor / Surgeon",
      "Pharmacist",
      "Dentist / Dental Surgeon",
      "Biochemist / Molecular Biologist",
      "Clinical Officer / Nurse",
      "Research Scientist",
      "Microbiologist",
      "Veterinarian",
      "Actuary / Statistician",
      "Environmental Scientist",
    ],
    courses: [
      "BSc Medicine & Surgery (MBChB)",
      "BSc Pharmacy / Nursing",
      "BSc Dental Surgery",
      "BSc Biochemistry / Biotechnology",
      "BSc Actuarial Science",
      "BSc Veterinary Medicine",
      "Diploma in Clinical Medicine",
    ],
  },
  {
    id: "applied-sciences",
    databaseId: "7a000001-7000-4000-8000-000000000002",
    pathway: "STEM",
    name: "Applied Sciences",
    summary: "Apply science and mathematics in computing, agriculture, nutrition, and laboratory fields.",
    subjectCombinations: [
      "Computer Science, Mathematics, Physics",
      "Computer Science, Business Studies, Mathematics",
      "Agriculture, Biology, Chemistry",
      "Home Science, Biology, Chemistry",
      "General Science, Agriculture, Home Science",
    ],
    careers: [
      "Software Developer / Engineer",
      "Data Analyst / Data Scientist",
      "Cybersecurity Specialist",
      "AI / Machine Learning Engineer",
      "Cloud / Systems Architect",
      "Agricultural Scientist / Agronomist",
      "Nutritionist / Dietitian",
      "Food Technologist",
      "Medical Lab Technologist",
    ],
    courses: [
      "BSc Computer Science / Software Engineering",
      "BSc Information Technology (IT)",
      "BSc Data Science & Analytics",
      "BSc Food Science & Nutrition",
      "BSc Agricultural Economics",
      "Diploma in Cybersecurity / Networking",
    ],
  },
  {
    id: "technical-studies-engineering",
    databaseId: "7a000001-7000-4000-8000-000000000003",
    pathway: "STEM",
    name: "Technical Studies & Engineering",
    summary: "Technical learning connected to engineering, aviation, construction, energy, and marine careers.",
    subjectCombinations: [
      "Aviation Technology, Physics, Mathematics",
      "Building Construction, Physics, Mathematics",
      "Electricity, Physics, Mathematics",
      "Power Mechanics, Physics, Mathematics",
      "Woodwork / Metalwork, Physics, Mathematics",
      "Marine & Fisheries Technology, Biology, Physics",
    ],
    careers: [
      "Civil / Structural Engineer",
      "Electrical / Electronics Engineer",
      "Mechanical Engineer",
      "Pilot / Aeronautical Engineer",
      "Architect / Quantity Surveyor",
      "Automotive Engineer",
      "Mechatronics / Robotics Technician",
      "Renewable Energy Engineer",
      "Marine Engineer",
    ],
    courses: [
      "BEng Civil / Mechanical / Electrical",
      "Bachelor of Architecture (BArch)",
      "BSc Aeronautical Engineering",
      "BSc Renewable Energy Technology",
      "Diploma in Automotive Engineering",
      "TVET Certification in Electrical Installation",
    ],
  },
  {
    id: "languages-literature",
    databaseId: "7a000001-7000-4000-8000-000000000004",
    pathway: "Social Sciences",
    name: "Languages & Literature",
    summary: "Language, literature, communication, and cultural studies.",
    subjectCombinations: [
      "English Literature, Kiswahili Literature, French",
      "English Literature, History & Citizenship, German",
      "Kiswahili Literature, Arabic, Religious Education (CRE / IRE / HRE)",
      "English Literature, Mandarin, Media Studies",
      "Kenyan Sign Language, English Literature, Sociology",
    ],
    careers: [
      "Journalist / News Anchor",
      "Translator / Interpreter",
      "Editor / Publisher",
      "Diplomat / Foreign Service Officer",
      "Public Relations Specialist",
      "Language Teacher / Lecturer",
      "Author / Copywriter / Content Strategist",
      "Speech Therapist",
    ],
    courses: [
      "BA Journalism & Mass Communication",
      "BA International Relations & Diplomacy",
      "BA Linguistics / Translation",
      "Bachelor of Education (Arts)",
      "Diploma in Public Relations",
      "Diploma in Foreign Languages",
    ],
  },
  {
    id: "humanities-business-studies",
    databaseId: "7a000001-7000-4000-8000-000000000005",
    pathway: "Social Sciences",
    name: "Humanities & Business Studies",
    summary: "Humanities, governance, law, economics, finance, and business.",
    subjectCombinations: [
      "History & Citizenship, Geography, Religious Education (CRE / IRE / HRE)",
      "Business Studies, Economics, Geography",
      "Business Studies, History & Citizenship, Economics",
      "Accounting, Business Studies, Economics",
      "Geography, History & Citizenship, Sociology",
    ],
    careers: [
      "Lawyer / Advocate / Magistrate",
      "Economist / Financial Analyst",
      "Accountant / Auditor (CPA)",
      "Human Resources Specialist",
      "Urban & Regional Planner",
      "Entrepreneur / Business Manager",
      "Social Worker / Counselor",
      "Policy Analyst / Economist",
      "Supply Chain / Logistics Manager",
    ],
    courses: [
      "Bachelor of Laws (LLB)",
      "Bachelor of Commerce (BCom)",
      "BSc Economics & Finance",
      "BA Urban & Regional Planning",
      "BA Sociology / Psychology",
      "CPA / ACCA / CIFA Certifications",
    ],
  },
  {
    id: "arts-visual-performing",
    databaseId: "7a000001-7000-4000-8000-000000000006",
    pathway: "Arts and Sports Science",
    name: "Arts (Visual & Performing Arts)",
    summary: "Visual, performing, design, media, and creative production disciplines.",
    subjectCombinations: [
      "Visual / Fine Arts, Media Studies, Design / Home Science",
      "Music, Dance, Theatre & Film",
      "Theatre & Film, Visual / Fine Arts, Media Studies",
      "Fine Arts, Fashion & Textile Design, Business Studies",
      "Music, Media Studies, Computer Science",
    ],
    careers: [
      "Creative / Art Director",
      "Film Producer / Director / Editor",
      "Musician / Sound Engineer",
      "Graphic Designer / UI-UX Designer",
      "Fashion & Textile Designer",
      "Interior Designer",
      "Actor / Choreographer / Playwright",
      "Animator / 3D Illustrator",
      "Photographer / Videographer",
    ],
    courses: [
      "BA Fine Art & Design",
      "BA Film & Theatre Arts",
      "BMus (Music & Audio Technology)",
      "BA Fashion Design & Marketing",
      "Diploma in Graphic Design / Animation",
      "Diploma in Sound Engineering",
    ],
  },
  {
    id: "sports-science",
    databaseId: "7a000001-7000-4000-8000-000000000007",
    pathway: "Arts and Sports Science",
    name: "Sports Science",
    summary: "Sports performance, coaching, rehabilitation, fitness, and recreation.",
    subjectCombinations: [
      "Physical Education & Sports, Biology, Health Education",
      "Physical Education & Sports, Geography, Tourism / Recreation",
      "Physical Education & Sports, Business Studies, Health Education",
      "Sports Science, Biology, Home Science (Nutrition)",
    ],
    careers: [
      "Sports Scientist / Biomechanist",
      "Professional Athlete / Footballer",
      "Sports Coach / Tactical Analyst",
      "Physiotherapist / Rehab Specialist",
      "Sports Manager / Agent",
      "Fitness Instructor / Personal Trainer",
      "Adventure Tourism & Safari Guide",
      "Sports Journalist / Broadcaster",
    ],
    courses: [
      "BSc Sports Science & Exercise",
      "BSc Physiotherapy",
      "BSc Recreation & Sports Management",
      "BA Tourism & Hospitality Management",
      "Diploma in Sports Coaching",
      "Personal Training Certifications",
    ],
  },
];
