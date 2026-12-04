# RAGE ARENA

A two-player arcade fighter built with JavaScript, Phaser 4.2.1, and Vite 8.4.0. Play against a friend on one keyboard or face the computer in four arenas across Japan.

Created by **ARDHRA** and **ABIJITH**.

## Run the game

```sh
npm ci
npm run dev
```

Open `http://localhost:5173/`. To build and preview the production version, run `npm run build` followed by `npm run preview`, then open `http://localhost:4173/`.

## Controls

| Action | Player 1 | Player 2 |
| --- | --- | --- |
| Move | A / D | Left / Right |
| Jump | W | Up |
| Block | S | Down |
| Punch | F | K |
| Kick | G | L |
| Activate Rage | H | O |
| Weapon strike | J | P |

Use the menu with a pointer or Up, Down, and Enter. On the selection screen, each side chooses with its movement keys and locks with its punch key. Use V to cycle arenas and Enter to start once both sides are locked. In CPU mode, you can choose and lock the computer’s fighter. Press Escape during a fight to pause or resume.

The first side to win two rounds wins the match. A knockout wins the round. When the 60-second timer runs out, the higher remaining health percentage wins. Equal health percentages and simultaneous knockouts are draws.

E. Honda’s punch button performs Sumo Slam. He steps into a close grab, turns, and throws the opponent sideways for a knockdown. His windup, throw, and recovery use dedicated full-body sprite frames. Jumping or staying out of reach avoids the grab. It catches a standing guard.

Four clean hits charge each fighter’s Rage meter. Blocked attacks and misses give no charge. Activate a full meter for six seconds of 35% higher damage, rounded to the nearest point. The CPU can activate its own Rage. Unspent charge carries between rounds. An active boost ends when the next round begins.

The title screen plays **Japanese Dojo Brawl**. If autoplay is restricted, the first click or keypress starts it. Settings save CPU difficulty, music, and sound effects separately.

## Coins and equipment

Your local profile starts with 250 coins. Finish a local match to earn 120 coins. Easy, Normal, and Hard CPU wins earn 100, 150, and 225 coins. CPU losses earn 30, 45, and 65 coins. The results screen shows the payout and current balance.

Open the Armory from the title, selection, or results screen. Buying gear equips it for the selected player. One wallet and inventory serve both local players, and each player has a separate weapon and armor slot. Purchased gear can be re-equipped at no charge. The computer uses its standard loadout. Coins, ownership, and both loadouts are saved in the browser.

Weapon strikes use their own range, damage, and timing. Spark Knuckles cost 180 coins and deal 18 damage. The 3,800-coin Pulse Blade deals 42 damage and takes longer to start. Armor reduces damage on clean hits. Heavier armor also lowers movement speed.

## Fighters and assets

The title screen shows the 16 playable fighters on the cover. The stage selector cycles through Kyoto Temple Courtyard, Gion Lantern Lane, Fushimi Inari Gates, and Shinjuku Underground.

Fighter atlases use trimmed 336 × 240 pixel frames with a ground line at 205 pixels. Each fighter has separate full-body poses for forward and backward steps, jumps, guards, strikes, falls, and recovery. The walk cycle follows distance traveled. Fighter selection uses a shared idle atlas, and matches load the selected fighters’ combat atlases. In portrait view, the camera follows both fighters and zooms in when they close the distance.

The source art is in `characters/`. The atlas builder uses Pillow, NumPy, and OpenCV to render the motion profiles and the Kuro and Tora artwork. Run `python -B scripts/build_fighter_atlases.py` to rebuild the atlases.

The cover title uses Patrick H. Lauke’s digitization of the large pixel font from Capcom’s 1991 arcade release of *Street Fighter II: The World Warrior*. The glyphs are rendered into the cover with custom colors and outlines. [Font source](https://www.splintered.co.uk/experiments/1398) · [CC BY 3.0 license](https://creativecommons.org/licenses/by/3.0/)

Workbench and Trade Winds are bundled under the SIL Open Font License. [Workbench license](public/assets/ui/Workbench-OFL.txt) · [Trade Winds license](public/assets/ui/Trade-Winds-OFL.txt)

`Fighter.js` owns health, movement, and action state. `AttackSystem.js` tracks move timing and per-target connections. `CombatSystem.js` resolves fighter spacing, blocks, damage, and simultaneous hits. `FightScene.js` runs the simulation and match flow, while `FighterView.js` and `GameHUD.js` render that state. The backgrounds, hit spark, sound effects, and icon are bundled locally under `public/assets/`.

## Desktop entry point

`electron/main.cjs` is an optional Electron entry point for a future desktop distribution. With Electron available, run `npm run build` followed by `electron electron/main.cjs`. The entry point serves the local Vite build from a desktop app origin. Electron and a packaging tool can be added when desktop distribution begins.
