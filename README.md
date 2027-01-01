# PLM Research Management System

A web app for the Research Office of Pamantasan ng Lungsod ng Maynila (PLM). It records faculty, student and employee research, presented papers and published journals, and turns them into lists, reports and Acknowledgement Letters.

> **Status:** in development. The app runs on sample data only. There is no real server or database yet, and every change resets when the page reloads.

![Dashboard](docs/dashboard.png)

## Features

- **Dashboard:** totals, outputs per course, yearly trend and recent activity, limited to what each role may see.
- **Research records:** add, edit, search, filter and sort five types of research. Papers are linked through Google Drive.
- **Acknowledgement Letter:** each uploaded paper gets a control number (`PLM-RMS-YYYY-NNNNNN`) and a printable letter.
- **Reports:** ten ready-made reports and a custom report builder, with Excel and PDF export.
- **Search all papers:** the All tab of Research Papers finds papers by title, author, keyword, course, year, research agenda or journal type.
- **Archive:** nothing is deleted directly. Archived items can be restored for 30 days, then they are deleted automatically.
- **Maintenance and Courses:** manage the lists behind every dropdown. Deactivate a course, then merge or split what belongs to it.
- **Administration:** one page that links to users and roles, leave delegation, import, keyword library, archive, courses, maintenance, audit log, email log and system settings.
- **Light and dark mode**, on desktop and phone. Some screens stay light until their new design is done.

Some parts are only simulated for now: no email is sent, and Import shows example rows instead of reading the chosen file.

## Roles

| Role | Access |
|---|---|
| Research Office Administrator | Everything |
| College Research Coordinator | Records and reports of their own college, except employee research |
| Faculty, Student or Employee Contributor | Only their own papers |
| Viewer / Auditor | All records, reports and the audit log, without editing. Google Drive links are hidden |

An administrator on leave can lend their access to another user for a set period.

## Getting started

You need [Node.js](https://nodejs.org) 24 or newer, and Python 3 for the start script.

```bash
git clone https://github.com/angelcms31/Research-Management-System.git
cd Research-Management-System
python run.py
```

The first run downloads the packages. The app then opens at http://localhost:5181. Press `Ctrl+C` to stop it.

Without Python:

```bash
npm install
npm run dev
```

To sign in, choose a person under **Role** in the brown bar at the bottom of the screen. The bar appears only during development. It can also preview the loading, error and empty screens.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Starts the app for development |
| `npm run check` | Checks the sample data and the shared rules |
| `npm run check:contrast` | Checks that the theme colors meet WCAG AA |
| `npm run build` | Builds the app into `client/dist` |

The build leaves out the sample data, so it needs a real server at `/api` before anyone can sign in.

## Project structure

```
client/
  public/           PLM seal, tab icon and fonts
  src/
    api/            Every request the screens make
      sample/       Sample server and data (development only)
    components/     Layout, forms, charts and shared parts
    pages/          One file per screen
    theme.css       All colors, the font and corner sizes
    index.css       Layout, tables and phone rules
shared/             Rules for the app and the future server: roles, validation, reports, letters
scripts/            Checks
run.py              Start script
```

Built with React, React Router, Vite, Chart.js and write-excel-file.

## Connecting a real server

The screens never touch the data directly. They call `client/src/api/index.js`, which lists every request.

1. Build a server that answers those requests under `/api`. `client/src/api/sample/server.js` shows the expected answers and role rules.
2. Check every permission on the server too. The rules are in `shared/perm.js`.
3. Run a daily job that deletes items archived for 30 days. The dates are in `shared/archive.js`.
4. Remove the sample data branch in `client/src/api/transport.js` and the `client/src/api/sample` folder. `client/src/dev` and `scripts/check.mjs` use that folder, so update them as well.

**Pictures and files:** the database stores text and links only. Pictures belong in a storage bucket, such as Supabase Storage, and the app receives an `https://` link. Use a private bucket with expiring links for photos of people. Research papers stay in Google Drive.

## Credits

The [Nunito](https://fonts.google.com/specimen/Nunito) font is used under the SIL Open Font License. See `client/public/fonts/OFL-Nunito.txt`.
