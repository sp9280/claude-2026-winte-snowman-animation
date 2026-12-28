# Claude 2026 Winter & Snowman Animation

Self-contained winter snowfall, 15s corner frost formation (with 3s reverse-order retraction), interactive bottom-edge snow drift & snowman builder, and optional New Year 2027 banner + fireworks.

## Usage

Include the single script in your page:

`html
<script>
  window.WINTER_BG_CONFIG = {
    animate: true,
    showNewYear: false, // true for Jan 1 - Jan 15, 2027 or preview
    newYearText: 'Happy New Year 2027',
    preview: false
  };
</script>
<script src="claude-winter-snowman.js" defer></script>
`

Open preview.html to test Light/Dark themes, the 15s banner/frost timeline, and interactive snowball rolling & snowman stacking.
