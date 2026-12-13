# Code Labs

Code Labs is a coding education platform for students, parents, and schools. Its learning path is designed to take students from their first block-based stories and games to building projects in JavaScript or Python. Schools can run their own coding programs on Code Labs, and parents can discover public courses from Code Labs and participating schools with one account.

## How the pilot works

- **Parents and students** can explore public courses or follow a school-branded signup link. A guardian can verify the email on the school roster to connect a learner and access that school’s private classes. The parent dashboard brings together upcoming sessions, enrollments, and teacher feedback. Guardians can invite learners they already manage to activate a student login.
- **Schools** create their own workspaces and submit them for Code Labs review. School admins can invite teachers, write courses or adopt Code Labs templates, set course prices, and schedule batches. Public batches appear in Explore. School-only batches are available to eligible learners linked to that school.
- **Teachers** use their dashboard to see assigned batches and sessions, record attendance, and share feedback with learners and their guardians.
- **Code Labs administrators** review schools, publish curriculum templates, and manage platform pricing. They can set the annual school subscription price, a default course commission, and a separate commission for an individual school.

The pilot records test orders, including the school and platform shares for a course purchase. Simulated checkout creates an enrollment or an annual subscription term and **collects no money**.

## The planned learning workspaces

| Workspace | Suggested starting point | What learners will build |
| --- | --- | --- |
| **Jr Blocks** | Classes 1–2 for Basic and Classes 3–4 for Advanced | Picture-led stories, music, and simple games that teach sequences and events |
| **Blocks** | Classes 4–7 | Games and animations, with optional advanced robotics and AI activities |
| **Coding** | Class 8 and above | JavaScript or Python exercises in Basic mode, progressing to multi-file projects and library management in Advanced mode |

Class levels are recommendations. The planned course template settings let course authors select multiple workspaces, and teachers will be able to enable them as learners progress. The landing pages show example projects today. The interactive workspaces and live payment processing are future milestones.

## Run locally

You’ll need Node.js 20.9 or newer and a development Supabase project.

1. Run `npm ci` to install dependencies.
2. Apply the SQL migrations in [supabase/migrations](./supabase/migrations) in order. Follow the [first-release setup guide](./docs/first-release.md) for the development environment variables, email delivery, platform administrator setup, and simulated checkout.
3. Run `npm run dev` and open [localhost:3000](http://localhost:3000). Use synthetic learners for testing.

```bash
npm run lint
npm run test:db
npm run build
```

## Project structure

Code Labs uses Next.js App Router, TypeScript, Tailwind CSS, and Supabase Auth with PostgreSQL. Custom styles use plain CSS and CSS Modules.

| Path | Responsibility |
| --- | --- |
| `src/app/(landing)` | Home, Parents, Schools, and Explore |
| `src/app/(auth)` | Login, signup, invitations, and account security |
| `src/app/(dashboard)` | Workspace dashboards and role-specific navigation |
| `src/components` | Shared UI and components for each area of the app |
| `src/features` | Cross-route feature logic, forms, and server operations |
| `supabase/migrations` | Versioned schema, database functions, and access policies |

See the [auth architecture notes](./docs/auth-architecture.md) for account and access details and [AGENTS.md](./AGENTS.md) for the project’s development conventions.
