# CBC Nexus Learning Hub

# CBC NEXUS
## FINAL MASTER BLUEPRINT — DESIGN, FEATURES & DEVELOPMENT

**Version:** 2.0 — Final Visual Reference Edition  
**Product:** CBC NEXUS  
**Developer:** Daemyn Zaccur  
**Tagline:** Learn. Connect. Discover.  
**Initial market:** Kenya  
**Target grades:** Grade 6–12  
**Platform:** Responsive website first, mobile application later  
**Backend:** Appwrite  
**Design:** Premium Dark — Purple and Midnight Navy

---

# PART 1: PRODUCT IDENTITY

## 1.1 Vision

CBC NEXUS is a complete digital learning ecosystem that connects students, teachers and educational institutions through modern technology.

It combines:
- Digital learning.
- CBC curriculum support.
- Competency-based assessment.
- AI-powered study assistance.
- Digital educational resources.
- Career guidance.
- Teacher classroom management.
- Learning communities.
- Secure payments.
- Offline learning.

The platform should make learning more accessible, interactive and personalised.

## 1.2 Official branding

**Name:** CBC NEXUS

**Tagline:** Learn. Connect. Discover.

The approved logo should feature:
- An open book.
- A graduation cap.
- Purple and white branding.
- The CBC NEXUS wordmark.

The logo must remain consistent throughout the website, dashboards, login screens, mobile layouts and promotional materials.

## 1.3 Colour palette

| Colour | Hex | Application |
|---|---|---|
| Midnight Navy | #08051F | Main background |
| Deep Purple | #18083B | Sections and panels |
| Royal Purple | #7900FF | Primary buttons |
| Electric Violet | #A020F0 | Highlights |
| Light Purple | #C69AFF | Secondary accents |
| White | #FFFFFF | Main text |
| Muted Grey | #AAA4C0 | Secondary text |
| Teal | #36BFA0 | Success indicators |

Use purple gradients, subtle glow effects, rounded cards and clean typography.

Avoid excessive glow effects that affect readability or performance.

---

# PART 2: PUBLIC WEBSITE DESIGN

The second reference image is the primary reference for the landing page.

## 2.1 Navigation bar

The navigation should contain:

- CBC NEXUS logo.
- Home.
- About.
- Features.
- Pricing.
- Resources.
- Login.
- Create Account.
- Sign In.

Dropdown menus should provide access to relevant sections.

The navigation must be responsive on mobile devices.

## 2.2 Hero section

The hero section should follow the second reference image closely.

### Main heading

CBC NEXUS

### Tagline

Learn. Connect. Discover.

### Description

A complete digital learning ecosystem for Kenyan students, teachers and educational institutions, powered by innovation and aligned with the CBC curriculum.

### Buttons

- Start Learning Free.
- Watch Promo.

### Hero imagery

Use an educational Kenyan setting featuring:
- Kenyan students.
- A teacher supporting learners.
- A laptop displaying CBC NEXUS.
- A Kenyan flag/map visual.
- Purple lighting and cinematic atmosphere.

Use authentic, appropriate educational imagery. Avoid changing the approved logo.

## 2.3 Feature strip

Display seven key platform features:

1. Interactive Learning Hub.
2. NEXUS AI Study Assistant.
3. Digital Library.
4. Assessments and Quizzes.
5. Video Lessons.
6. Career Guidance.
7. Offline Learning.

Each item should link to its corresponding platform section.

## 2.4 Platform statistics strip

Display:
- Supported grade levels.
- Registered learners.
- Educational resources.
- Platform security.

Important: Statistics such as 100K+ learners must only appear once supported by actual verified records. Until then, use genuine platform capabilities rather than invented numbers.

## 2.5 Why choose CBC NEXUS?

Heading:

More Than Just a Learning Platform

Four feature cards:

**Personalised Learning**
Learn at your own pace.

**Track Progress**
Monitor your performance.

**Expert Resources**
Access approved educational materials.

**Future-Ready Skills**
Prepare for tomorrow.

## 2.6 Remaining public website sections

- About CBC NEXUS.
- Platform features.
- How it works.
- NEXUS AI introduction.
- Digital library preview.
- Video learning preview.
- Career guidance.
- Pricing.
- Testimonials, only when genuine.
- Frequently asked questions.
- Contact and support.
- Footer and social media links.

---

# PART 3: AUTHENTICATION AND REGISTRATION

Create a dedicated login and registration experience following the first reference image.

## Login interface

- CBC NEXUS logo.
- Welcome Back heading.
- Email or phone number.
- Password.
- Remember me.
- Forgot password.
- Sign In.
- Google sign-in, if configured.
- Phone authentication, if configured.
- Create Account link.

## Registration

Allow registration for:
- Students.
- Teachers.

Administrator accounts must be created or authorised through secure administrative processes.

Registration fields should be appropriate to each account type.

All authentication must use Appwrite or authorised authentication integrations.

---

# PART 4: STUDENT DASHBOARD

Follow the student dashboard in reference image 1.

## Sidebar

- Dashboard.
- My Courses.
- Library.
- Assignments.
- Assessments.
- NEXUS AI.
- Community.
- Profile.
- Settings.
- Logout.

## Dashboard layout

### Welcome section
Personalised greeting and profile.

### Learning journey
Show actual learning progress and recent activity.

### Statistics cards
- Courses.
- Assessments.
- Certificates.
- Study hours.

Only show verified records. Certificates must only appear when genuinely awarded.

### Continue learning
Display:
- Mathematics.
- Physical Science.
- Other enrolled learning areas.

Each card should contain:
- Course image.
- Subject.
- Current lesson.
- Learning progress.
- Continue button.

### Upcoming activities
- Upcoming assessments.
- Assignment deadlines.
- Science projects.
- Teacher announcements.

## Additional student features

- CBC achievement records.
- Teacher feedback.
- Learning progress by subject.
- Downloaded resources.
- Saved library items.
- Career exploration.
- AI study assistance.
- Learning community.
- Notification centre.

---

# PART 5: TEACHER DASHBOARD

Follow the teacher dashboard in reference image 1.

## Sidebar

- Dashboard.
- My Classes.
- Upload Resources.
- Create Assignment.
- Manage Students.
- Analytics.
- Messages.
- Settings.
- Logout.

## Overview cards

- My Classes.
- Students.
- Resources.
- Assessments.

## Recent activity

Display:
- New student enrolments.
- Uploaded resources.
- New submissions.
- Student messages.
- Assessment activity.

## Quick actions

- Upload Resource.
- Create Assessment.
- Create Assignment.
- View Analytics.

## Classroom management

Teachers must be able to:
- Access assigned classes.
- View learner profiles relevant to their classes.
- Create lessons.
- Manage assignments.
- Upload resources.
- Grade submissions.
- Record competencies.
- Provide feedback.
- Generate student reports.

---

# PART 6: CBC GRADING CENTRE

This is a core academic feature.

Support the four-level classroom achievement framework:

| Code | Meaning |
|---|---|
| EE | Exceeding Expectation |
| ME | Meeting Expectation |
| AE | Approaching Expectation |
| BE | Below Expectation |

Also support the eight-point KJSEA reporting structure:

| Code | Points |
|---|---:|
| EE1 | 8 |
| EE2 | 7 |
| ME1 | 6 |
| ME2 | 5 |
| AE1 | 4 |
| AE2 | 3 |
| BE1 | 2 |
| BE2 | 1 |

These must be distinct, configurable reporting frameworks.

## Grading interface

Allow teachers to:
- Select a class.
- Select a student.
- Select a learning area.
- Select a strand and sub-strand.
- Select the relevant learning outcome.
- Choose an achievement level.
- Add teacher observations.
- Record competency evidence.
- Submit assessment results.

## Reports

Generate:
- Individual student reports.
- Class reports.
- Termly reports.
- Learning progress reports.
- Competency reports.

Maintain a history of corrections and approvals.

---

# PART 7: ADMINISTRATOR DASHBOARD

Follow the administrator dashboard in reference image 1.

## Sidebar

- Dashboard.
- Users.
- Content.
- Payments.
- Analytics.
- Support.
- Settings.
- Logout.

Additional management sections should be accessible through these categories.

## Overview cards

- Total users.
- Active today.
- Revenue.
- Support tickets.

These must use live database calculations.

## Platform growth

Provide configurable analytics:
- User registrations.
- Active users.
- Subscription activity.
- Revenue trends.
- Learning activity.

## Recent transactions

Display:
- M-Pesa.
- Visa.
- Airtel Money.
- Other supported methods.

Show actual transaction references, amounts and statuses.

## Administration functions

- User management.
- Teacher verification.
- School management.
- Curriculum management.
- Content moderation.
- Payment management.
- Subscription management.
- AI configuration.
- Notification management.
- Support management.
- Security monitoring.
- Audit logs.

Provide a separate Super Administrator permission level.

---

# PART 8: NEXUS AI

Follow the AI interface in reference image 1.

## Interface

- Dedicated AI sidebar.
- New Chat.
- Chat History.
- Saved Conversations.
- Explore.
- Settings.

## Main screen

Show:
- NEXUS AI identity.
- AI assistant introduction.
- Suggested prompts.
- Chat input.
- Send button.

## Suggested prompts

- Explain photosynthesis in simple terms.
- Give me revision questions.
- Summarise this chapter.
- Help me understand mathematics.

## AI functionality

- Explain academic topics.
- Generate revision exercises.
- Assist with homework.
- Explain difficult concepts.
- Provide step-by-step guidance.
- Recommend resources.
- Adapt explanations to grade level.

Integrate a genuine AI API through secure backend functions.

No hardcoded AI replies.

---

# PART 9: DIGITAL LIBRARY

Follow the library design in reference image 1.

## Navigation

- Library.
- Subjects.
- Collections.
- Favourites.
- Downloads.
- Settings.

## Categories

- Mathematics.
- Science.
- English.
- Kiswahili.
- Social Studies.
- Other relevant learning areas.

Categories must be configurable.

## Resource cards

Each card should display:
- Cover image.
- Resource title.
- Subject.
- Grade.
- Resource type.
- Description.
- Download button.

## Features

- Search.
- Filtering.
- Preview.
- Download.
- Bookmark.
- Collections.
- Offline reading.
- Reading history.

Teachers can upload materials. Administrators can approve and publish them.

Respect content licensing and distribution rights.

---

# PART 10: ASSESSMENT CENTRE

Follow the assessment interface in reference image 1.

## Student view

- Available assessments.
- Mathematics quizzes.
- Science assessments.
- Completed assessments.
- Results.
- Feedback.

## Teacher view

- Create assessment.
- Manage questions.
- Set deadlines.
- Select learning outcomes.
- Create rubrics.
- Review submissions.
- Grade and publish results.

## Supported assessment types

- Multiple choice.
- Short answer.
- Structured questions.
- Projects.
- Practical activities.
- Research assignments.
- Oral assessments.
- Competency-based tasks.

Support automatic marking only for appropriate question types.

---

# PART 11: VIDEO LEARNING

Include the separate Video Learning screen shown in reference image 1.

## Features

- Video player.
- Lesson title.
- Description.
- Playback controls.
- Progress tracking.
- Related videos.
- Learning area categories.
- Search.
- Save for later.

Teachers and authorised content administrators can upload or manage videos.

Use licensed or authorised video sources.

---

# PART 12: CAREER GUIDANCE AND PATHWAYS

Follow the career screen in reference image 1.

## Main heading

Plan Your Future.

## Main sections

- University Pathways.
- Career Options.
- Skills Development.
- Job Opportunities.
- Explore Careers.

## CBC pathways

### STEM
Science, Technology, Engineering and Mathematics.

### Social Sciences
Humanities, languages and social sciences.

### Arts and Sports Science
Creative arts, performance and sporting development.

## Career features

- Interest questionnaire.
- Career discovery.
- Skills assessment.
- Career profiles.
- Education requirements.
- Related learning areas.
- Training pathways.
- Career alternatives.
- Goal tracking.

Career suggestions must be informative rather than restrictive.

---

# PART 13: PRICING AND PAYMENTS

Follow the pricing screen in reference image 1.

## Subscription options

### Free
Proposed features:
- Study materials.
- Basic AI access.
- Selected assessments.
- Community access.

### Premium
Proposed features:
- Advanced AI.
- More learning resources.
- Assessments.
- Progress tracking.
- Priority support.

### Ultimate
Proposed features:
- All eligible features.
- Extended AI access.
- Additional resources.
- Advanced learning tools.
- Priority support.

Pricing and entitlements must be dynamically managed by administrators.

## Payment methods

- M-Pesa.
- Visa.
- Mastercard.
- Airtel Money.
- Bank transfer.

## Payment functionality

- Checkout.
- Payment verification.
- Transaction history.
- Subscription activation.
- Renewal.
- Receipts.
- Refund management.
- Failed payment handling.

Never activate subscriptions based solely on a frontend success message.

---

# PART 14: CONTACT AND SUPPORT

Follow the contact interface in reference image 1.

## Contact page

- Name.
- Email.
- Subject.
- Message.
- Send Message.

## Contact information

- Official support email.
- Official support phone.
- WhatsApp support, if configured.
- Social media links.

All contact details must be editable.

## FAQ section

Include:
- How do I create an account?
- Is NEXUS AI free?
- How do I access learning materials?
- How do I make payments?
- How do I contact support?

## Support centre

- Submit tickets.
- Attach files.
- Track ticket status.
- Receive responses.
- Resolve issues.

---

# PART 15: ABOUT THE DEVELOPER

Follow the About the Developer card in reference image 1.

## Developer identity

**Daemyn Zaccur**

## Biography

Founder and Developer of CBC NEXUS.

A passionate technology enthusiast, dedicated to building innovative solutions through digital education and technology.

## Display

- Profile picture.
- Developer biography.
- Skills.
- Social media icons.
- Contact links.

## Skills section

Dynamically managed skills and technologies.

## Social media integration

Allow administrators to update:
- Instagram.
- GitHub.
- Other official social media profiles.
- Developer contact links.

The biography, profile image and social links must be editable without modifying source code.

---

# PART 16: NEXUS COMMUNITY

Include the community interface shown in reference image 1.

## Features

- Create a post.
- View discussions.
- Popular topics.
- Learning questions.
- Educational conversations.
- Comments.
- Reactions.
- Moderation and reporting.

Community access must be controlled by authentication and appropriate safeguarding policies.

---

# PART 17: PROFILE AND SETTINGS

Follow the profile settings screen in reference image 1.

## Personal information

- Display name.
- Username.
- Profile picture.
- Account details.

## Notification settings

- Academic notifications.
- Assessment notifications.
- Community notifications.
- Payment notifications.

## Security

- Password changes.
- Active sessions.
- Account security.

Allow users to update their permitted profile information.

---

# PART 18: NOTIFICATION CENTRE

Provide:
- Assignment reminders.
- Assessment deadlines.
- New grades.
- Teacher feedback.
- New resources.
- Payment confirmations.
- Subscription updates.
- Support replies.
- Security alerts.

Delivery:
- In-app.
- Email.
- Push notifications.
- SMS where configured.

---

# PART 19: OFFLINE LEARNING

Provide:
- Downloaded learning materials.
- Offline e-books.
- Saved lessons.
- Offline resource access.
- Synchronisation when connectivity returns.

Do not bypass access permissions, subscriptions or assessment security.

---

# PART 20: TECHNICAL ARCHITECTURE

## Primary backend

Appwrite.

Use:
- Authentication.
- Databases.
- Storage.
- Functions.
- Realtime.

## Proposed database collections

**Identity**
- profiles
- schools
- classes
- subjects
- enrollments

**Curriculum**
- curriculum
- grades
- strands
- substrands
- learning_outcomes

**Learning**
- lessons
- assignments
- submissions
- library_resources
- downloads

**Assessment**
- assessments
- questions
- rubrics
- grades
- competency_records
- feedback
- assessment_reports

**Career**
- career_profiles
- career_interests
- career_recommendations

**AI**
- ai_conversations
- ai_messages
- ai_usage_records

**Payments**
- subscription_plans
- subscriptions
- transactions
- payment_events
- refunds

**Communication**
- messages
- announcements
- notifications
- support_tickets
- support_replies
- community_posts
- comments

**Administration**
- audit_logs
- platform_settings
- role_permissions
- content_approvals

Adapt this schema to the existing Appwrite project. Do not duplicate existing collections.

---

# PART 21: MANDATORY PLATFORM-WIDE RULES

Every module must follow these requirements.

1. Dynamic content management: authorised administrators can update content without editing source code.
2. Real data only: no hardcoded users, fake statistics, mock transactions or simulated grades presented as live records.
3. Grade-aware learning: content and assessments must match the appropriate grade and curriculum.
4. Accessibility: readable text, keyboard navigation, appropriate contrast and screen-reader support.
5. Privacy and security: role-based permissions, protected student information and secure transactions.
6. Mobile-first: prioritise Android phones while supporting tablets and computers.
7. Kenyan CBC alignment: use applicable KICD curriculum structures and relevant KNEC assessment and reporting guidance.
8. Scalability: support growth in learners, teachers and institutions.
9. Backup and recovery: implement secure backup and recovery procedures.
10. API security: validate and protect backend endpoints.
11. Performance: optimise loading, database queries, images and storage.
12. Auditability: maintain records of important administrative, academic and financial changes.

---

# PART 22: DEVELOPMENT ROADMAP

### Phase 1: Foundation
- Branding.
- Public website.
- Authentication.
- Appwrite connection.
- Database.
- Permissions.

### Phase 2: Academic platform
- Student dashboard.
- Teacher dashboard.
- Class management.
- Lessons.
- Assignments.

### Phase 3: CBC engine
- Grading.
- Competency tracking.
- Assessment centre.
- Reports.

### Phase 4: Learning ecosystem
- Digital library.
- Video learning.
- NEXUS AI.
- Career guidance.
- Community.
- Offline learning.

### Phase 5: Business systems
- Pricing.
- Payments.
- Subscriptions.
- Notifications.
- Support.

### Phase 6: Administration
- Admin dashboard.
- Content management.
- Curriculum management.
- Analytics.
- Security logs.

### Phase 7: Testing and launch
- Functional testing.
- Security testing.
- Mobile testing.
- Performance testing.
- Deployment.
- Monitoring.

---

# PART 23: FINAL QUALITY REQUIREMENTS

Before launch, verify:

- All navigation works.
- All buttons perform their intended actions.
- All forms validate and save correctly.
- Data persists after refreshing.
- Student permissions work.
- Teacher permissions work.
- Administrator permissions work.
- CBC grading works correctly.
- Assessment records are accurate.
- Resources upload and download correctly.
- AI uses a genuine backend integration.
- Payments are verified securely.
- Notifications are delivered.
- Support tickets work.
- Community moderation works.
- Mobile responsiveness is correct.
- Offline resources work.
- Backups and security controls are established.

---

# FINAL DEVELOPMENT INSTRUCTION

The two supplied reference images are the official visual references for CBC NEXUS.

The second image determines the public landing page identity and hero composition.

The first image determines the application interface, dashboard layout and module presentation.

Maintain the same:
- Logo.
- Purple and midnight navy palette.
- Typography.
- Button styling.
- Rounded panels.
- Sidebar appearance.
- Visual hierarchy.
- Consistent icons and gradients.

Do not unnecessarily redesign approved interfaces.

Do not remove approved features.

Do not use hardcoded or fabricated data.

Do not build static demonstration dashboards and call them complete.

First inspect the existing project and Appwrite configuration. Preserve existing working code. Identify existing features and missing features before implementation. Extend the existing architecture without overwriting working functionality.

Implement every feature with its actual backend, permissions, database operations and error handling.

Make all dynamic content manageable through authorised administration interfaces.

The website must be responsive, secure, accessible, performant and optimised for Android devices.

## THE FINAL VISION

CBC NEXUS is not simply a website containing learning materials.

It is a complete digital learning ecosystem where students learn, teachers teach and assess, administrators manage, and technology supports the entire educational experience.

**CBC NEXUS**

**Learn. Connect. Discover.**

**Developed by Daemyn Zaccur.**

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://cbc-nexus-learning-hub.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/4fa31f4e-08a1-54d1-b92a-da54de05bf2f).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
