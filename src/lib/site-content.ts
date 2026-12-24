import {
  BookOpen,
  Bot,
  CirclePlay,
  ClipboardCheck,
  Compass,
  Library,
  WifiOff,
  type LucideIcon,
} from "lucide-react";

export type Feature = { id: string; title: string; short: string; body: string; icon: LucideIcon };

export const features: Feature[] = [
  {
    id: "learning-hub",
    title: "Interactive Learning Hub",
    short: "Lessons and assignments by learning area.",
    body: "Courses organised by grade and CBC learning area, with lessons, assignments and a clear view of what to study next.",
    icon: BookOpen,
  },
  {
    id: "nexus-ai",
    title: "NEXUS AI Study Assistant",
    short: "Explanations matched to your grade.",
    body: "Ask for a simple explanation, revision questions or step-by-step guidance, adapted to the learner's grade level.",
    icon: Bot,
  },
  {
    id: "library",
    title: "Digital Library",
    short: "Search, preview and save resources.",
    body: "A searchable library of learning materials by subject and grade, uploaded by teachers and approved before publishing.",
    icon: Library,
  },
  {
    id: "assessments",
    title: "Assessments and Quizzes",
    short: "Competency-based assessment.",
    body: "Quizzes, projects and practical tasks recorded against CBC learning outcomes, with EE, ME, AE and BE achievement levels.",
    icon: ClipboardCheck,
  },
  {
    id: "video",
    title: "Video Lessons",
    short: "Watch, pause and pick up later.",
    body: "Video lessons by learning area with progress tracking, related videos and a save-for-later list.",
    icon: CirclePlay,
  },
  {
    id: "careers",
    title: "Career Guidance",
    short: "Explore STEM, Social Sciences, Arts and Sports.",
    body: "Explore the CBC senior school pathways, discover careers and see which learning areas and training routes lead to them.",
    icon: Compass,
  },
  {
    id: "offline",
    title: "Offline Learning",
    short: "Keep learning without data.",
    body: "Download permitted materials to read without a connection, then sync progress when you are back online.",
    icon: WifiOff,
  },
];

export type Plan = { name: string; summary: string; features: string[]; highlighted?: boolean };

/** Proposed plans. Prices are set by administrators and are not shown until confirmed. */
export const plans: Plan[] = [
  {
    name: "Free",
    summary: "Start learning at no cost.",
    features: ["Study materials", "Basic AI access", "Selected assessments", "Community access"],
  },
  {
    name: "Premium",
    summary: "More resources and deeper support.",
    features: [
      "Advanced AI",
      "More learning resources",
      "Assessments",
      "Progress tracking",
      "Priority support",
    ],
    highlighted: true,
  },
  {
    name: "Ultimate",
    summary: "Everything CBC NEXUS offers.",
    features: [
      "All eligible features",
      "Extended AI access",
      "Additional resources",
      "Advanced learning tools",
      "Priority support",
    ],
  },
];

export const paymentMethods = ["M-Pesa", "Visa", "Mastercard", "Airtel Money", "Bank transfer"];

export const faqs: { q: string; a: string }[] = [
  {
    q: "How do I create an account?",
    a: "Students and teachers will register with the Create Account button. Registration is not open yet; it opens when the platform launches.",
  },
  {
    q: "Is NEXUS AI free?",
    a: "The Free plan is planned to include basic access to NEXUS AI. Premium and Ultimate extend how much you can use it.",
  },
  {
    q: "How do I access learning materials?",
    a: "Once you are signed in, materials are found in My Courses and the Digital Library, filtered to your grade and learning areas.",
  },
  {
    q: "How do I make payments?",
    a: "Paid plans are planned to accept M-Pesa, Visa, Mastercard, Airtel Money and bank transfer. A subscription starts only after the payment is confirmed.",
  },
  {
    q: "How do I contact support?",
    a: "Official support contact details will be published on the Contact page before launch.",
  },
];
