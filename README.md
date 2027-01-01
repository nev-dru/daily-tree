# Productivity tree

A panel for Infinitary that grows a tree from the work you finish. Each day is a branch, and each thing that happened that day, such as a pull request merged, is a flower. Flowers take their size and shape from the numbers of the work: how long it took, how many turns and tokens it used, and how long it waited on you.

![The Productivity tree: a glowing trunk with a branch for each day, covered in green, blue and turquoise flowers](pictures/tree.webp)

All pictures on this page are drawn by the panel's own code. The projects, tasks and numbers in them are invented.

## The flowers up close

There are thirteen flowers. Nine are crystal flowers, and their parts change with the numbers of the work. Here each one has the same numbers: 14 turns, 12 million tokens and no waiting.

<table>
<tr><td colspan="3"><img src="pictures/flowers-1.webp" alt="A ball of long pointed crystals, a round globe covered in stepped towers, and square frames stacked into a funnel"></td></tr>
<tr><td width="33%"><b>Star crystal</b></td><td width="33%"><b>City globe</b></td><td width="33%"><b>Turning frames</b></td></tr>
</table>

<table>
<tr><td colspan="3"><img src="pictures/flowers-2.webp" alt="A round lantern of curved ribs, a branching head with a four-pointed star at each tip, and a fan of plumes with diamond-shaped eyes"></td></tr>
<tr><td width="33%"><b>Lantern</b></td><td width="33%"><b>Forking stars</b></td><td width="33%"><b>Eyed plumes</b></td></tr>
</table>

<table>
<tr><td colspan="3"><img src="pictures/flowers-3.webp" alt="Square plates flying apart around a bright center, large and small pyramids hung together, and a tall tower of thin tiers"></td></tr>
<tr><td width="33%"><b>Breaking shell</b></td><td width="33%"><b>Stacked pyramids</b></td><td width="33%"><b>Crystal tower</b></td></tr>
</table>

Four are simple buds. They change only in size, by the time the work took.

<table>
<tr><td colspan="4"><img src="pictures/flowers-simple.webp" alt="A star of wide glass points, a glass globe in a net of lit corners, a cube and an octahedron of wire around a small core, and thin rays with a light at each end"></td></tr>
<tr><td width="25%"><b>Simple star</b></td><td width="25%"><b>Simple globe</b></td><td width="25%"><b>Simple cage</b></td><td width="25%"><b>Simple burst</b></td></tr>
</table>

You choose which flower stands for each of seven events: a pull request merged, work merged locally, a plan or answer delivered, work finished with no merge, a pull request opened, your choice on a card, and work dropped or replaced. The color comes from what you color the tree by.

## How a flower grows

Every flower is drawn from the numbers Infinitary recorded for that piece of work. This is one star crystal, from a very small task to a very large one:

<table>
<tr><td colspan="4"><img src="pictures/grows-all.webp" alt="The same star crystal four times, from one small crystal to a large ball of many twisted crystals"></td></tr>
<tr><td width="25%">4 minutes of work<br>1 turn<br>0.3M tokens<br>no waiting</td><td width="25%">30 minutes of work<br>6 turns<br>3M tokens<br>10 minutes waiting</td><td width="25%">2 hours of work<br>14 turns<br>15M tokens<br>1 hour waiting</td><td width="25%">8 hours of work<br>34 turns<br>100M tokens<br>8 hours waiting</td></tr>
</table>

Each number has its own effect. In the rows below, only that number changes.

**Turns add parts**, up to 34. Here they add pyramids.

<table>
<tr><td colspan="4"><img src="pictures/grows-turns.webp" alt="Stacked pyramids with one, then five, then fourteen, then thirty-four pyramids"></td></tr>
<tr><td width="25%">1 turn</td><td width="25%">5 turns</td><td width="25%">14 turns</td><td width="25%">34 turns</td></tr>
</table>

**Tokens open the flower**, from 0.3 million up to 100 million. Here they blow the shell apart.

<table>
<tr><td colspan="4"><img src="pictures/grows-tokens.webp" alt="A breaking shell, first closed like a ball, then with its plates flying further and further out"></td></tr>
<tr><td width="25%">0.3M tokens</td><td width="25%">3M tokens</td><td width="25%">20M tokens</td><td width="25%">100M tokens</td></tr>
</table>

**Time waiting on you twists it**, from 5 minutes up to 48 hours. Here it swirls the fan of plumes.

<table>
<tr><td colspan="4"><img src="pictures/grows-waiting.webp" alt="Eyed plumes, first in a straight fan, then turned further and further round"></td></tr>
<tr><td width="25%">No waiting</td><td width="25%">30 minutes</td><td width="25%">4 hours</td><td width="25%">48 hours</td></tr>
</table>

**Working time makes it larger**, up to 8 hours. This is true of the simple buds too. A pull request opened, a choice on a card and dropped work keep one size.

<table>
<tr><td colspan="4"><img src="pictures/grows-time.webp" alt="The same simple star in four sizes, each larger than the one before"></td></tr>
<tr><td width="25%">5 minutes</td><td width="25%">1 hour</td><td width="25%">3 hours</td><td width="25%">8 hours</td></tr>
</table>

**The model sets the number of sides**: 3, 4, 5, 6 or 8. Here it sets the points of the forking stars.

<table>
<tr><td colspan="5"><img src="pictures/grows-model.webp" alt="Forking stars, five times: their stars have three, four, five, six and eight points"></td></tr>
<tr><td width="20%">3</td><td width="20%">4</td><td width="20%">5</td><td width="20%">6</td><td width="20%">8</td></tr>
</table>

**What happened along the way** grows on crystal flowers as well:

<table>
<tr><td colspan="5"><img src="pictures/grows-extras.webp" alt="Five lanterns: one with curls on its stem, one with red thorns, one with small panes, one with gold rods, one with a pale ring under it"></td></tr>
<tr><td width="20%"><b>Curls</b><br>your replies<br>(here 5)</td><td width="20%"><b>Thorns</b><br>failed or stopped runs<br>(here 6)</td><td width="20%"><b>Panes</b><br>cards shown to you<br>(here 3)</td><td width="20%"><b>Gold rods</b><br>rounds of review<br>(here 6)</td><td width="20%"><b>Ring</b><br>high priority</td></tr>
</table>

For each event you can strengthen, weaken or turn off the effect of turns, tokens and waiting, set the size, keep one number of sides for every model, and leave out any of these extras.

## The tree

<table>
<tr><td width="50%"><img src="pictures/week.webp" alt="The last seven days lit at the top of the tree"></td><td width="50%"><img src="pictures/today.webp" alt="Today's branch up close, with single flowers easy to see"></td></tr>
<tr><td><b>Week</b> lights the last seven days. A box sets any span from 2 to 180 days.</td><td><b>Today</b> moves in on one branch. The pointed buds are work still running, and an orange ring marks what waits on you.</td></tr>
</table>

**Watch it grow** plays your days from the first to the last, and the slider beside it stops at any moment:

<table>
<tr><td colspan="3"><img src="pictures/grow.webp" alt="A small tree with its first branches, the same tree about half grown, and the same tree with its newest branches still to come"></td></tr>
<tr><td width="33%"><b>Early</b></td><td width="33%"><b>Later</b></td><td width="33%"><b>Nearly there</b></td></tr>
</table>

**Color by** paints the same tree by what you want to know. The picture at the top is colored by type of work. Model and time taken are there too.

<table>
<tr><td colspan="3"><img src="pictures/colors.webp" alt="The same tree three times: with a color for each project, colored by tokens used, and colored by time waiting for an answer"></td></tr>
<tr><td width="33%"><b>Project</b></td><td width="33%"><b>Tokens used</b></td><td width="33%"><b>Waiting on you</b></td></tr>
</table>

## Labels and counts

<img src="pictures/labels.webp" width="354" alt="The whole panel with Labels on: dates and counts beside the branches, project names at the roots, and one day's branch lit with its counts below">

The other pictures have **Labels** off. With Labels on, the tree shows the date and count of its days and the names of projects at its roots, and the counts by type and project stand below. Point at a day, as here, or at a flower to read what was finished. **Chart** hides the row of days.

## Adjust the look

<table>
<tr><td colspan="4"><img src="pictures/presets.webp" alt="Four trees: turquoise and red flowers on a dark blue sky, straight pink branches with pale stars, tightly curled branches with pink and green flowers, and orange and red flowers with a warm glow"></td></tr>
<tr><td width="25%"><b>Peacock</b></td><td width="25%"><b>Frost</b></td><td width="25%"><b>Winding vines</b></td><td width="25%"><b>Night of lanterns</b></td></tr>
</table>

These are four of the eight **presets** that come with the panel, all on the same work. The menu under the tree changes each part:

<table>
<tr><td colspan="4"><img src="pictures/menus.webp" alt="The four tabs of the menu: a list of presets, a flower for each kind of event, eight colors with sets of colors, and the sliders of the tree"></td></tr>
<tr><td width="25%"><b>Presets</b><br>Pick a preset, save your own, or randomize everything.</td><td width="25%"><b>Flowers</b><br>Choose a flower for each kind of event.</td><td width="25%"><b>Colors</b><br>Change any of the eight colors, or take a whole set.</td><td width="25%"><b>Tree</b><br>Set how long a new bud and the replay take to grow, height, bloom size, wildness, twist, stars and more.</td></tr>
</table>

## What it reads

It reads, inside Infinitary and on your computer only:

- your task list, with each task's key, title, project, status and goal;
- the timeline lines of your tasks;
- token and cost use per task, with the model and account label used;
- your cards: which action closed each one and how many thread lines it has, without card bodies;
- the lines of your card threads, with who wrote each.

It sends nothing anywhere.

## Install

1. Ask your first mate to add the panel from this address: https://github.com/nev-dru/daily-tree
   To add a particular version, give its tag, branch or commit with the address.
2. Press **Add it** on the card that asks.

The panel appears on the left rail. Its name is Productivity tree.

## Updating

Ask your first mate to add the panel again from the same address. An added panel does not change until you add it again.
