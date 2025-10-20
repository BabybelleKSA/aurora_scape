# The Aurora-scape
A browser-based, kid-friendly fractal world that balances light and dark while guiding players through whimsical adventures.
## Features
- Procedurally generated terrain with mirrored noise seeds to keep the world balanced.
- Dynamic fractal sky domes with unique palettes per adventure.
- Click-to-expand terrain regions that preserve distant landscapes.
- Four default adventures (Zoo, Park, Space, Birthday Party) each with an exit node to the next scene.
- Playful Aurora avatar loaded from a `.glb` model with click-to-move and keyboard controls.
- Procedural ambient music layered with Tone.js and optional background track support.
## Getting Started
1. Install [Node.js](https://nodejs.org/) if it is not already available.
2. From the project root, install `live-server` if you do not already have it:
   ```bash
   npm install -g live-server
   ```
3. Start the local development server:
   ```bash
   npx live-server
   ```
4. Open the provided URL in your browser and click anywhere in the scene to begin the adventure and activate the audio.
## Assets
- Place Aurora's avatar model at `assets/models/aurora_avatar.glb`.
- (Optional) Add a soft ambient loop at `assets/audio/ambient.mp3` to layer beneath the procedural music.
## Deployment
The project is ready for static hosting providers such as Netlify. Deploy the contents of this directory directly and ensure assets are included in the `assets/` folder.
## Downloadable Package
If you just need a ready-to-deploy bundle, use the included `aurorascape.zip` archive. It contains the compiled static site along with the `assets/` directory structure so you can unzip and upload it directly to your preferred host. The previous `aurora_scape_release.zip` package remains available if you prefer the original naming.
## Extending the World
- Add new adventures by appending entries to the `adventures` object in `main.js`, implementing a custom `build()` method to populate the scene.
- Adjust the terrain generation parameters inside `world.js` to fine-tune fractal behavior or add new noise layers.
- Swap out the ambient palette or audio scales per scene for fresh moods.
Happy exploring!
