# Character Ledger

## Run locally

From this folder, run:

```powershell
py server.py
```

Open <http://127.0.0.1:8765>. The localhost server stores characters and homebrew entries as individual JSON files. Character edits also save to browser storage as a fallback. Stop the server with Ctrl+C.

## Data layout

```text
data/
  characters/<character-uuid>.json
  homebrew/
    spells/<option-uuid>.json
    items/<option-uuid>.json
    monsters/<option-uuid>.json
    classes/<option-uuid>.json
    races/<option-uuid>.json
```

Each homebrew option is a separate editable JSON record. Character files keep the character's sheet and its selected spell and inventory entries together. Official 5e.tools catalogs are loaded from their source data at runtime; they are not copied into this workspace. The Library links to the sourcebooks and adventures on 5e.tools.

## Character progression

Use **Search items** in the inventory to find equipment by name or source. Skill rows show their current modifier, proficiency, and expertise; expertise applies double proficiency. Choose a class and subclass from the 5e.tools dropdowns; features for that path populate automatically through your character level. **Level up** opens a progression window, increases hit points, and pauses at ability-score-improvement levels so you can choose a score increase or a feat. The ancestry choices include Amethyst Greatwyrm (FTD); the Monster ancestry panel also lets you select a 5e.tools sourcebook and monster to apply its available stats and set it as your ancestry, or paste a stat block. Hit dice include d4 through d100.

The sheet includes quick d20 rolls for ability checks, saving throws, skills, and initiative. Choose normal, advantage, or disadvantage above the sheet; the last roll stays visible until dismissed. Inspiration and death-save successes/failures are saved with the character. Death saves can be rolled automatically while at 0 HP; a natural 20 restores 1 HP and a natural 1 counts as two failures.

## Appearance and source data

Open **Settings** on Home to choose a palette or edit individual colors. Palette choices are saved in this browser.

Use **Import source JSON** on Home for a user-provided 5e.tools-format data file. Supported collections are `spell`, `item`, `baseitem`, `monster`, `class`, `race`, and `subrace`. Each imported option becomes its own homebrew JSON file. This is the way to add licensed Humblewood data; this project does not bundle Humblewood book content.

## Imported file

Official class, race, spell, item, monster, feat, book, and adventure catalogs are fetched from the public 5etools-src mirror of the 5e.tools JSON data at runtime, with a direct 5e.tools fallback. The workspace's `5etools.json` is a browser-state export (saved filters and interface state), not the rules database; the app leaves it unchanged.
