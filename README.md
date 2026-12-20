# AI Study Buddy

AI Study Buddy is a full-stack learning platform designed to help university students understand difficult study materials with clear, guided support. It combines document-based AI assistance, quizzes, flashcards, planning tools, progress tracking, and accessible study workflows in one learning studio.

## Highlights

- Upload study materials, including PDFs up to 50 MB.
- Generate structured, student-friendly summaries from uploaded materials.
- Support multimodal study analysis for text, diagrams, images, and mathematical content when present.
- Ask questions in the AI Assistant and receive explanations grounded in uploaded materials.
- Enable online search for direct explanations with references shown below the answer.
- Generate mixed-format quizzes with multiple-choice, true/false, and written-answer questions.
- Configure quiz lengths from 10 to 30 questions, with timing and detailed results.
- Review flashcards and quiz history.
- Plan study sessions with scheduled tasks, reminders, and calendar export support.
- Track topic-level progress and analytics.
- Share quiz results and study plans through links and downloadable PDFs.
- Use voice input, text-to-speech, theme preferences, language preferences, and accessibility controls.
- Sign in with Google or use email-based account access.

## Technology

- React 19 and TypeScript
- Vite
- Tailwind CSS 4
- Express
- tRPC
- Drizzle ORM
- MySQL/TiDB
- Gemini-compatible AI provider integration with source-grounded fallbacks
- Vitest for automated tests

## Getting started

### Requirements

- Node.js 20 or newer
- pnpm 10 or newer
- A MySQL-compatible database

### Install dependencies

```bash
pnpm install
```

### Configure environment variables

Create a `.env` file in the project root. Configure the database, authentication, email, search, storage, and AI provider values required by your deployment. Never commit `.env` files or secret keys.

Common integrations include:

- `DATABASE_URL`
- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`
- `GEMINI_API_KEY`
- `TAVILY_API_KEY`
- `SENDGRID_API_KEY`
- `SENDGRID_FROM_EMAIL`
- `RESEND_API_KEY`

### Prepare the database

```bash
pnpm db:push
```

### Start development

```bash
pnpm dev
```

The development server runs on port `3000` by default.

### Validate the project

```bash
pnpm check
pnpm test
pnpm build
```

## Application routes

| Route | Purpose |
| --- | --- |
| `/` | Home dashboard |
| `/materials` | Upload and study learning materials |
| `/assistant` | AI study assistant |
| `/planner` | Study planning and scheduled tasks |
| `/analytics` | Progress and topic analytics |
| `/settings` | Account, appearance, notification, and safety settings |
| `/quiz/:id` | Quiz session and results |
| `/share/:token` | Shared quiz or study-plan results |

## Project structure

```text
client/       React application and UI components
server/       Express server, tRPC procedures, auth, storage, and integrations
shared/       Shared types and application constants
drizzle/      Database migration metadata
```

## AI and privacy notes

AI features should remain grounded in the learner's uploaded material whenever possible. External provider keys belong only in server-side environment variables. Avoid committing credentials, private user data, uploaded documents, or generated secrets to the repository.

## Project status

AI Study Buddy is an active full-stack learning platform prototype prepared for continued product development, visual refinement, and future migration to a cinematic Next.js experience.

## License

This project is currently maintained as a private product repository. Add a license before public redistribution.
