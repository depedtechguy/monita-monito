# Monita-Monito Wheel — Netlify deployment

A mobile-friendly 28-participant gift-exchange draw app. The public site is static HTML/CSS/JavaScript. Netlify Functions handle admin operations and private result lookup. Netlify Blobs stores shared data; no MySQL or XAMPP is needed.

## Important before using

- This starter requires **exactly 28 participants** when saving the list.
- Replace all sample rows with the real employee names, 4-digit PINs, and wishlists.
- Assign each employee a unique PIN and privately communicate it to them.
- The site displays participant names publicly, but only reveals the recipient after a valid name + PIN.
- The administrator password is a Netlify environment variable, not stored in the website.
- The draw is generated and stored server-side. Every recipient is unique and nobody is assigned themselves.
- Admin reset deletes the existing assignment map and permits a new draw. Use only before the activity or when you intentionally need to rerun it.

## Deploy to Netlify

1. Create a new site in Netlify by importing this folder from a Git repository, or deploy using Netlify CLI.
2. **Recommended:** connect a GitHub repository containing these files. Netlify Functions and Blobs are supported in this deployment flow.
3. In Netlify, open **Site configuration → Environment variables**.
4. Add `ADMIN_PASSWORD` with a strong, unique password. Do not use an employee PIN as the admin password.
5. Trigger a fresh deploy after adding the environment variable.
6. Open the site URL and select **Admin**.
7. Sign in with the `ADMIN_PASSWORD` value.
8. Import `participants-template.csv` or use the dashboard's CSV template. Enter each employee's name, unique 4-digit PIN, and wishlist. Wishlist items are separated with `|`.
9. Click **Save changes**, then **Generate & lock draw**.
10. Share the website URL or its QR code with participants.

## CSV format

Header:
`name,pin,wishlist`

Example:
`Alex Reyes,4821,"Tumbler | Navy blue | Small sling bag"`

The app's CSV importer supports quoted fields. Keep wishlist items separated by `|`.

## Local development

Requires Node.js 20+.

```bash
npm install
cp .env.example .env
# Edit .env and set ADMIN_PASSWORD
npx netlify dev
```

Open the local URL shown by Netlify CLI.

## Privacy and operational notes

- Do not share the administrator password.
- Each employee should enter their PIN privately. Avoid projecting the PIN entry or result.
- The public participants endpoint returns names only; it does not return PINs or assignments.
- Assignments are held in Netlify Blobs and are not sent to the browser until that employee authenticates.
- This is a practical event tool, not a formally audited cryptographic raffle platform. Protect the Netlify account and restrict admin access.
- If you change an employee's name after assignments are generated, reset and regenerate before anyone draws.
