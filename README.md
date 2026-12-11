# ARSHIYA 3D SHOOTER

A playable browser-based 3D first-person shooter built with HTML, CSS, JavaScript and Three.js.

## Run locally

Three.js is loaded as an ES module from jsDelivr, so run the project through a local web server (do not open `index.html` as a `file://` URL).

### Option A — Python
```bash
python -m http.server 8000
```
Open http://localhost:8000

### Option B — VS Code
Install the **Live Server** extension, right-click `index.html`, and choose **Open with Live Server**.

## Deploy to GitHub Pages

1. Create a GitHub repository named `arshiya-3d-shooter`.
2. Upload `index.html`, `style.css`, `game.js`, and `README.md` to the repository root.
3. Open **Settings → Pages**.
4. Under **Build and deployment**, choose **Deploy from a branch**.
5. Select `main` and `/ (root)`, then Save.
6. Wait for GitHub Pages to publish the site.

No backend or API key is required.

## Controls

| Input | Action |
|---|---|
| WASD | Move |
| Mouse | Aim |
| Left click | Fire |
| 1–7 | Switch weapon |
| Space | Jump |
| Shift | Sprint |
| Ctrl | Crouch |
| R | Reload |
| Esc | Pause |

Click the game view to capture the mouse. Press Esc to release it and pause.

## Included gameplay

- Three.js 3D scene with city blocks, roads, cover, military outpost and desert perimeter.
- Seven weapon classes with different damage, fire rate, magazine size, spread, recoil and reload time.
- Procedurally assembled first-person weapon models.
- Enemy units that pursue the player and fire visible glowing projectiles from their weapons, with muzzle flashes and impact effects.\n- Synthesized enemy gunfire audio and incoming-hit feedback.
- Health, armor, ammo, kill count, score, minimap and wave HUD.
- Three progressively harder mission waves.
- Web Audio synthesized weapon sounds.
- Settings for mouse sensitivity, volume and quality selection.
- Best score stored locally in the browser.

## Notes

This is a complete playable starter game, not a AAA production. The weapon and enemy models are assembled from Three.js geometry rather than imported artist-made assets. Buildings are solid exterior structures; the layout includes alleys and open combat lanes, but fully modeled enterable interiors, advanced pathfinding, network multiplayer, motion-captured animations and professional recorded sound packs would require additional art and engineering work. The game is designed for desktop browsers with WebGL support.
