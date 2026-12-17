# IBA UNITED match room

The standalone archive contains the same React components and Three.js engine as the E: tracker, with a minimal Next.js shell. No backend, credentials or external character downloads are required.

## Run

Use Node 22 and npm. Extract the zip into its own folder. In that folder run

    npm install
    npm run dev

Open http://localhost:3000 or the port shown. On Windows use npm.cmd if PowerShell blocks npm.ps1. For production run npm run build then npm start. Run npm run typecheck for TypeScript. Exact direct dependency versions are in package.json. Runtime dependencies are Next.js, React, React DOM, Three.js and Lucide React. Development dependencies are TypeScript and types for Node, Three, React and React DOM.

In the existing tracker, open /replay for the isolated sample or sign in and open Squad and Matches. The live adapter uses the existing photo resolver and player records. No sample rows are saved to team data.

## Data and reuse

In the standalone project see app/model.ts and app/sample.json. In the tracker these live under app/replay. Replace sample.json or pass a Feed to MatchRoom in page.tsx. Change the Demo data label in results.tsx when switching to live data. To drop this into another React project copy model.ts, results.tsx, results.css, engine.ts and the crest and WebP assets in public, and install three, @types/three and lucide-react. Stage and Report are independently reusable. Report expects match, players, a close callback, and an optional async resolve(photo) function for private media.

Use unique string IDs. Match scores are [home, away]. Omit scores for fixtures. Store date as YYYY-MM-DD, time as local HH:MM, and events in display order. Supply lineup IDs when known. Otherwise both team rosters are shown. Goals use type Goal, scorerId, an optional minute such as 90+2 and an optional count for aggregate data. Non-goal events accept detail and team. Missing facts show a dash. No times or opposing scorers are invented from a final score.

Set photo to /players/name.jpg (file in public/players) or an HTTPS URL with CORS enabled. Use a square, tightly framed, front-facing portrait with permission. The browser center-crops and feathers the image onto a curved head. This is texture mapping, not face reconstruction. The demo uses six AI-generated fictional portraits. Live squads use their own photos. A missing or blocked photo leaves a generic 3D head. Use Full body or Close-up to switch camera framing. Set skin and kit to hex colors. Signed URLs are resolved only for visible players.

One scene displays up to three athletes. Distinct scorers enter in first-event order and repeated goals are grouped by player. Use Next players for another group. Walk cycles use joint rotation and eased translation. The renderer stops after arrival, redraws for photos and resizing, and releases GPU resources on unmount. With reduced motion the final pose appears immediately. WebGL2 failures fall back to jersey cards. Escape dismisses the dialog.
Set format on each match to "Futsal" or "11-a-side". Missing values default to 11-a-side. Formation excludes the goalkeeper.
