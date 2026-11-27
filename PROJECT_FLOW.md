# Project prompt and navigation flow

## Changes made

- Prompt submission trims input and ignores blank prompts or repeat submissions while a create request is running.
- Enter submits the prompt; Shift+Enter keeps its normal multiline behavior.
- The create-project mutation rejects action results containing an error and refreshes the `projects` query after creation.
- User lookup now keys off Clerk's authenticated `userId` and repairs a missing local user row through onboarding before returning Unauthorized.
- On mutation success, the prompt input navigates to `/projects/<created-project-id>`.
- Added the dynamic `/projects/[id]` page. It loads the project through `useGetProjectById` and displays its name and saved messages.

## Request flow

1. The user types a prompt and presses Enter or the submit button.
2. `PromptInput` trims and validates the text, then calls `useCreateProject`.
3. The hook calls the `createProject` server action. The action checks Clerk's authenticated user ID and looks up the matching local user. If the local row is missing, it runs onboarding and retries the lookup. It then creates a project and its initial user message, returning the created project (including its ID).
4. The hook invalidates the `projects` query so the dashboard list can refresh.
5. The mutation success callback receives the created project and pushes `/projects/${project.id}`.
6. The dynamic project page reads the ID from the URL, calls `getProjectById` through `useGetProjectById`, and renders the returned project and messages.

## Files involved

- `src/components/home/prompt-input.tsx` — submission validation and redirect.
- `src/features/projects/hooks/projects.ts` — create mutation and project queries.
- `src/features/projects/actions/index.ts` — server-side creation and lookup.
- `src/app/(root)/projects/[id]/page.tsx` — destination page for a project ID.
